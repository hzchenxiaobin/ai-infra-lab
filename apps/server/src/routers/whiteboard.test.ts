import { describe, expect, it } from "vitest";
import { appRouter } from "./index.js";

// ---------------------------------------------------------------------------
// whiteboard.run 集成测试：真实 g++ 编译执行（宿主直跑，与 in-process worker 同姿态）。
// g++ 不可用时跳过（Docker 形态 server 镜像不含编译器）。
// ---------------------------------------------------------------------------

async function gppAvailable(): Promise<boolean> {
  const caller = appRouter.createCaller({ userId: 1 });
  const r = await caller.whiteboard.run({ source: "int main() { return 0; }" });
  return !(r.ok === false && r.stage === "compile" && r.compileError.includes("未安装"));
}

const available = await gppAvailable();
const run = available ? describe : describe.skip;

const TEST_USER = 987_654_321;

run("whiteboard", () => {
  const caller = appRouter.createCaller({ userId: TEST_USER });

  it("hello world：编译运行并返回 stdout（预置头注入：免 include/using）", async () => {
    const r = await caller.whiteboard.run({
      source: `int main() { cout << "hello, whiteboard" << endl; return 0; }`,
    });
    expect(r.ok).toBe(true);
    expect(r.stage).toBe("run");
    expect(r.stdout).toBe("hello, whiteboard\n");
    expect(r.exitCode).toBe(0);
    expect(r.timedOut).toBe(false);
  });

  it("用户自带 include 与预置头共存", async () => {
    const r = await caller.whiteboard.run({
      source: `#include <iostream>\n#include <vector>\nusing namespace std;\nint main() { vector<int> v{1, 2}; cout << v.size() << endl; }`,
    });
    expect(r.ok).toBe(true);
    expect(r.stdout).toBe("2\n");
  });

  it("编译错误行号对应用户源码（预置头不改行号）", async () => {
    const r = await caller.whiteboard.run({ source: "int main() {\n  bad syntax\n}" });
    expect(r.ok).toBe(false);
    expect(r.compileError).toContain("main.cpp:2:");
  });

  it("编译错误：返回 stage=compile 与截断后的编译错误信息", async () => {
    const r = await caller.whiteboard.run({ source: "int main() { syntax error }" });
    expect(r.ok).toBe(false);
    expect(r.stage).toBe("compile");
    expect(r.compileError.length).toBeGreaterThan(0);
    expect(r.compileError.length).toBeLessThanOrEqual(4 * 1024);
    expect(r.stdout).toBe("");
  });

  it("格式化：clang-format 归一化缩进/大括号/空格", async () => {
    const r = await caller.whiteboard.format({ source: "int main(){if(1){cout<<1;}return 0;}" });
    expect(r.formatted).toContain("int main() {");
    expect(r.formatted).toContain("    cout << 1;");
    expect(r.formatted).toContain("    return 0;");
  });

  it("运行非零退出码与 stderr 透传", async () => {
    const r = await caller.whiteboard.run({
      source: `#include <iostream>\nint main() { std::cerr << "boom"; return 3; }`,
    });
    expect(r.ok).toBe(true);
    expect(r.stderr).toBe("boom");
    expect(r.exitCode).toBe(3);
  });

  it("死循环：运行超时强杀，stdout 仍返回已截断输出", async () => {
    const r = await caller.whiteboard.run({
      source: `#include <iostream>\nint main() { while (true) { std::cout << "x"; } }`,
    });
    expect(r.ok).toBe(true);
    expect(r.timedOut).toBe(true);
    expect(r.stdout.length).toBeLessThanOrEqual(8 * 1024);
  }, 20_000);
});
