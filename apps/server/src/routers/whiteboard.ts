import { TRPCError } from "@trpc/server";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { whiteboardRunSchema, whiteboardFormatSchema } from "@ailab/contracts";
import { authedProcedure, router } from "../trpc.js";

// 白板写题：自由 C++ 草稿纸（编译 + 运行 + 打印输出），无题目/用例/队列上下文。
// 编译器 g++-13（-std=c++20，完整支持 concepts/ranges/coroutines；宿主经
// ubuntu-toolchain-r/test PPA 安装）。执行姿态与 server 内置 in-process worker
// （judge/worker.ts → judge-core 本机 exec）一致——宿主直跑：裸机/内网形态可用；
// Docker 形态的 server 镜像不含编译器，spawn 失败时返回可读错误。限额与截断口径
// 对齐 algo 评测（run.py）：编译 30s / 运行 8s / stdout 8KB / stderr 2KB / 编译错误 4KB。
const COMPILE_TIMEOUT_MS = 30_000;
const RUN_TIMEOUT_MS = 8_000;
const STDOUT_LIMIT = 8 * 1024;
const STDERR_LIMIT = 2 * 1024;
const COMPILE_ERROR_LIMIT = 4 * 1024;
/** 并发上限（防编译炸弹占满宿主 CPU；对齐 JUDGE_CONCURRENCY 的防守思路） */
const MAX_IN_FLIGHT = 4;

let inFlight = 0;

/** 白板预置头（-include 注入，用户源码免写 include/using）：
 *  常用 STL 头 + using namespace std，等价主流刷题模板。 */
const PRELUDE = `#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
#include <map>
#include <unordered_map>
#include <set>
#include <queue>
#include <stack>
#include <deque>
#include <cmath>
#include <cstring>
#include <utility>
#include <functional>
using namespace std;
`;

interface ExecResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  spawnError: boolean;
}

/** spawn 执行并收集输出（无 shell 拼接，argv 固定；超时 SIGKILL；输出截断） */
function exec(
  command: string,
  args: string[],
  cwd: string,
  timeoutMs: number,
  stdoutLimit: number,
): Promise<ExecResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let spawnError = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      if (stdout.length < stdoutLimit) stdout += chunk.slice(0, stdoutLimit - stdout.length);
    });
    child.stderr.on("data", (chunk: string) => {
      if (stderr.length < STDERR_LIMIT) stderr += chunk.slice(0, STDERR_LIMIT - stderr.length);
    });
    child.on("error", (err) => {
      spawnError = true;
      stderr += String(err);
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr, timedOut, spawnError });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut, spawnError });
    });
  });
}

/** clang-format 风格：LLVM 基座 + 4 空格缩进；ColumnLimit 0 关闭重排（保留用户断行，只修缩进/大括号/空格） */
const CLANG_FORMAT_STYLE = "{BasedOnStyle: LLVM, IndentWidth: 4, ColumnLimit: 0}";

function runClangFormat(source: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("clang-format", ["--style", CLANG_FORMAT_STYLE], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), 10_000);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (c: string) => {
      out += c;
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (c: string) => {
      if (err.length < STDERR_LIMIT) err += c.slice(0, STDERR_LIMIT - err.length);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(
        new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `宿主未安装 clang-format，格式化不可用（${String(e)}）`,
        }),
      );
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else
        reject(
          new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: err.trim() || `clang-format 退出码 ${code}`,
          }),
        );
    });
    child.stdin.end(source, "utf8");
  });
}

export const whiteboardRouter = router({
  /** 一键格式化：clang-format（4 空格缩进、贴行大括号、ColumnLimit 0 保留用户断行），
   *  经 stdin/stdout 直传不落盘；不执行代码。宿主无 clang-format 时返回可读错误。 */
  format: authedProcedure.input(whiteboardFormatSchema).mutation(async ({ input }) => {
    const formatted = await runClangFormat(input.source);
    return { formatted };
  }),

  /** 编译并运行一段自由 C++：编译失败返回 compileError；成功返回 stdout / stderr / 退出码 / 耗时 */
  run: authedProcedure.input(whiteboardRunSchema).mutation(async ({ input }) => {
    if (inFlight >= MAX_IN_FLIGHT) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "白板编译并发已达上限，请稍后再试" });
    }
    inFlight += 1;
    const startedAt = Date.now();
    try {
      const dir = await mkdtemp(path.join(tmpdir(), "ailab-whiteboard-"));
      try {
        const src = path.join(dir, "main.cpp");
        const prelude = path.join(dir, "prelude.hpp");
        const bin = path.join(dir, "main");
        await writeFile(src, input.source, "utf8");
        await writeFile(prelude, PRELUDE, "utf8");

        // -include 注入预置头：用户源码里看不到 include/using，同时编译错误行号
        // 仍对应用户 main.cpp（预置头是独立文件，不改变用户源码行号）
        const compile = await exec(
          "g++-13",
          ["-std=c++20", "-O2", "-include", prelude, "-o", bin, src],
          dir,
          COMPILE_TIMEOUT_MS,
          0,
        );
        if (compile.spawnError) {
          return {
            ok: false as const,
            stage: "compile" as const,
            compileError: "宿主未安装 g++-13（当前部署形态不支持白板写题）",
            stdout: "",
            stderr: "",
            exitCode: null,
            runtimeMs: Date.now() - startedAt,
            timedOut: false,
          };
        }
        if (compile.timedOut) {
          return {
            ok: false as const,
            stage: "compile" as const,
            compileError: `编译超时（>${COMPILE_TIMEOUT_MS / 1000}s）`,
            stdout: "",
            stderr: "",
            exitCode: null,
            runtimeMs: Date.now() - startedAt,
            timedOut: true,
          };
        }
        if (compile.code !== 0) {
          return {
            ok: false as const,
            stage: "compile" as const,
            compileError:
              compile.stderr.slice(0, COMPILE_ERROR_LIMIT).trim() || `g++ 退出码 ${compile.code}`,
            stdout: "",
            stderr: "",
            exitCode: compile.code,
            runtimeMs: Date.now() - startedAt,
            timedOut: false,
          };
        }

        const run = await exec(bin, [], dir, RUN_TIMEOUT_MS, STDOUT_LIMIT);
        return {
          ok: true as const,
          stage: "run" as const,
          compileError: "",
          stdout: run.stdout,
          stderr: run.timedOut ? "" : run.stderr,
          exitCode: run.code,
          runtimeMs: Date.now() - startedAt,
          timedOut: run.timedOut,
        };
      } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => {});
      }
    } finally {
      inFlight -= 1;
    }
  }),
});
