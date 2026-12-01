import { useState } from "react";
import { Link } from "react-router";
import { useMutation } from "@tanstack/react-query";
import { trpc } from "../lib/trpc";
import { Button, Card } from "../components/ui";
import { buttonClass } from "../lib/button";
import "./interview.css";

const DEFAULT_SOURCE = `#include <iostream>

int main() {
    std::cout << "hello, whiteboard" << std::endl;
    return 0;
}
`;

export default function WhiteboardPage() {
  const [source, setSource] = useState(DEFAULT_SOURCE);
  const run = useMutation(trpc.whiteboard.run.mutationOptions());

  const data = run.data;
  const running = run.isPending;

  return (
    <div className="itv">
      {/* 标题区：与题库/评测页同款 hero（工作台紧凑版） */}
      <section className="hero hero--slim">
        <div className="hero-inner">
          <div className="hero-eyebrow">刷题 · 白板写题</div>
          <h1 className="hero-title">
            <span className="hero-title-accent">C++ 草稿纸</span>
          </h1>
          <p className="hero-subtitle">
            自由编写并运行 C++（g++ -std=c++17 -O2），即时查看打印输出；不关联题目与用例。
          </p>
          <div className="hero-actions">
            <Link to="/problems/algo" className={buttonClass("ghost", "sm")}>
              返回题库
            </Link>
          </div>
        </div>
      </section>

      <main className="landing-main">
        <div className="space-y-4">
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-muted">C++ 源码</span>
              <div className="flex items-center gap-3">
                {running && <span className="text-xs text-muted">编译运行中…</span>}
                {run.error && <span className="err-text text-xs">{run.error.message}</span>}
                <Button onClick={() => run.mutate({ source })} disabled={running || source.trim() === ""}>
                  {running ? "运行中…" : "编译运行"}
                </Button>
              </div>
            </div>
            <textarea
              value={source}
              onChange={(e) => setSource(e.target.value)}
              spellCheck={false}
              placeholder="在这里写任意 C++ 代码…"
              className="input h-[70vh] min-h-96 w-full resize-y font-mono text-xs leading-relaxed"
            />
          </Card>

          {data && (
            <Card>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-muted">运行结果</span>
                <span className="text-xs text-muted">
                  {data.ok
                    ? data.timedOut
                      ? `运行超时（>${8}s，已强杀）· ${data.runtimeMs}ms`
                      : `退出码 ${data.exitCode ?? "—"} · ${data.runtimeMs}ms`
                    : "编译失败"}
                </span>
              </div>

              {!data.ok && (
                <pre className="whitespace-pre-wrap break-all rounded-lg bg-page p-3 font-mono text-xs text-ink">
                  {data.compileError}
                </pre>
              )}

              {data.ok && (
                <div className="space-y-2">
                  <div>
                    <div className="mb-1 text-xs font-medium text-muted">stdout</div>
                    <pre className="whitespace-pre-wrap break-all rounded-lg bg-page p-3 font-mono text-xs text-ink">
                      {data.stdout || "（无输出）"}
                    </pre>
                  </div>
                  {data.stderr && (
                    <div>
                      <div className="mb-1 text-xs font-medium text-muted">stderr</div>
                      <pre className="whitespace-pre-wrap break-all rounded-lg bg-page p-3 font-mono text-xs text-ink">
                        {data.stderr}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
