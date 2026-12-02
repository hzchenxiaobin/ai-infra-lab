import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { trpc } from "../lib/trpc";
import { Button, Card, Modal } from "../components/ui";
import { CodeEditor } from "../components/CodeEditor";
import { DrawBoard } from "../components/DrawBoard";
import "./landing.css";
import "./interview.css";

const DEFAULT_SOURCE = `int main() {
    cout << "hello, whiteboard" << endl;
    return 0;
}
`;

export default function WhiteboardPage() {
  const [source, setSource] = useState(DEFAULT_SOURCE);
  const [drawOpen, setDrawOpen] = useState(false);
  const [drawEnlarged, setDrawEnlarged] = useState(false);
  const run = useMutation(trpc.whiteboard.run.mutationOptions());
  const format = useMutation(
    trpc.whiteboard.format.mutationOptions({ onSuccess: (d) => setSource(d.formatted) }),
  );

  const data = run.data;
  const running = run.isPending;

  return (
    <div className="itv">
      <main className="landing-main">
        <p className="hero-subtitle text-center">
          自由编写并运行 C++（g++-13 -std=c++20 -O2，常用头与 using namespace std 已预置），即时查看打印输出
        </p>
        <div className="mt-4 space-y-4">
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-muted">C++ 源码</span>
              <div className="flex items-center gap-3">
                {running && <span className="text-xs text-muted">编译运行中…</span>}
                {run.error && <span className="err-text text-xs">{run.error.message}</span>}
                {format.error && <span className="err-text text-xs">{format.error.message}</span>}
                <Button
                  variant="ghost"
                  disabled={format.isPending || source.trim() === ""}
                  onClick={() => format.mutate({ source })}
                >
                  {format.isPending ? "格式化…" : "格式化"}
                </Button>
                <Button
                  variant="ghost"
                  disabled={source === DEFAULT_SOURCE}
                  title="清空当前代码并恢复模板"
                  onClick={() => {
                    setSource(DEFAULT_SOURCE);
                    run.reset();
                  }}
                >
                  清空
                </Button>
                <Button variant="ghost" onClick={() => setDrawOpen(true)}>
                  画图
                </Button>
                <Button onClick={() => run.mutate({ source })} disabled={running || source.trim() === ""}>
                  {running ? "运行中…" : "编译运行"}
                </Button>
              </div>
            </div>
            <CodeEditor value={source} onChange={setSource} className="h-[85vh] min-h-96" />
          </Card>

          {drawOpen && (
            <Modal title="画板" onClose={() => setDrawOpen(false)} wide={!drawEnlarged} full={drawEnlarged}>
              <DrawBoard enlarged={drawEnlarged} onToggleEnlarge={() => setDrawEnlarged((b) => !b)} />
            </Modal>
          )}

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
