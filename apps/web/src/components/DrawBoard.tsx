import { useEffect, useRef, useState } from "react";
import { Button } from "./ui";

// DrawBoard —— 自由画板（白板页「画图」弹层用）。
// canvas + pointer 事件描线；笔迹/文字存 entries（点列或文本），撤销/清空/画布
// 尺寸变化时全量重绘，拖动过程增量画段保证跟手；devicePixelRatio 缩放保高清，
// touch-action: none 让触屏不滚动页面。
// 工具：画笔 / 文字（点击画布落点，输入框回车落墨、Esc 取消）。
// 尺寸三档：常规 460px / 放大 70vh / 全屏（Fullscreen API，画布 flex 填满）。

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  kind: "stroke";
  color: string;
  width: number;
  points: Point[];
}

interface TextEntry {
  kind: "text";
  color: string;
  size: number;
  text: string;
  x: number;
  y: number;
}

type Entry = Stroke | TextEntry;

interface TextEdit {
  x: number;
  y: number;
  value: string;
}

const PALETTE = ["#e6e9ef", "#58a6ff", "#3fb950", "#f85149", "#d29922", "#bc8cff"];
const WIDTHS = [2, 4, 8];
const CANVAS_HEIGHT = 460;
/** 文字字号跟随线宽档（笔粗 ≈ 字大，选色共用画笔调色板） */
const FONT_FOR_WIDTH: Record<number, number> = { 2: 16, 4: 22, 8: 32 };
const CANVAS_FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function applyStyle(g: CanvasRenderingContext2D, s: Stroke) {
  g.strokeStyle = s.color;
  g.lineWidth = s.width;
  g.lineCap = "round";
  g.lineJoin = "round";
}

function paintStroke(g: CanvasRenderingContext2D, s: Stroke) {
  if (s.points.length === 0) return;
  applyStyle(g, s);
  const [p0, ...rest] = s.points;
  g.beginPath();
  g.moveTo(p0.x, p0.y);
  for (const p of rest) g.lineTo(p.x, p.y);
  if (rest.length === 0) g.lineTo(p0.x + 0.01, p0.y + 0.01);
  g.stroke();
}

function paintText(g: CanvasRenderingContext2D, t: TextEntry) {
  g.fillStyle = t.color;
  g.font = `${t.size}px ${CANVAS_FONT}`;
  g.textBaseline = "top";
  g.fillText(t.text, t.x, t.y);
}

export function DrawBoard({
  enlarged = false,
  onToggleEnlarge,
}: {
  /** 放大档：画布高度取视口 7 成（工具条 + 弹层内边距占其余） */
  enlarged?: boolean;
  onToggleEnlarge?: () => void;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entriesRef = useRef<Entry[]>([]);
  const currentRef = useRef<Stroke | null>(null);
  const textEditRef = useRef<TextEdit | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [tool, setTool] = useState<"pen" | "text">("pen");
  const [color, setColor] = useState(PALETTE[1]);
  const [width, setWidth] = useState(4);
  const [entryCount, setEntryCount] = useState(0);
  const [textEdit, setTextEdit] = useState<TextEdit | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasHeight = enlarged
    ? Math.max(CANVAS_HEIGHT, Math.round(window.innerHeight * 0.7))
    : CANVAS_HEIGHT;
  const fontSize = FONT_FOR_WIDTH[width] ?? 20;

  const repaint = () => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const entry of entriesRef.current) {
      if (entry.kind === "stroke") paintStroke(g, entry);
      else paintText(g, entry);
    }
  };

  // 画布尺寸自适应（DPR 高清；尺寸来源为容器——常规/放大定高、全屏 flex 填满），
  // 任何尺寸变化（档位切换/窗口缩放）由 ResizeObserver 触发重绘
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      const g = canvas.getContext("2d");
      if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
      repaint();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // —— 全屏（Fullscreen API；Esc 退出由浏览器兜底）——
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(document.fullscreenElement === boardRef.current);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = () => {
    const el = boardRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else {
      (el as unknown as { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen?.();
    }
  };

  // —— 文字工具：点击落点 → 覆盖输入框 → 回车/失焦落墨，Esc 取消 ——
  const openTextEditor = (x: number, y: number) => {
    commitText();
    const next = { x, y, value: "" };
    textEditRef.current = next;
    setTextEdit(next);
  };

  // 打开输入框后显式聚焦：pointerdown 的原生聚焦会抢走 autoFocus 的焦点并触发
  // blur→commit，输入框闪现即关（配合 canvas pointerdown 的 preventDefault 双保险）
  useEffect(() => {
    if (!textEdit) return;
    requestAnimationFrame(() => inputRef.current?.focus());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textEdit?.x, textEdit?.y]);

  const commitText = () => {
    const t = textEditRef.current;
    if (!t) return;
    textEditRef.current = null;
    setTextEdit(null);
    if (t.value.trim()) {
      entriesRef.current.push({ kind: "text", color, size: fontSize, text: t.value, x: t.x, y: t.y });
      setEntryCount(entriesRef.current.length);
      repaint();
    }
  };

  const cancelText = () => {
    textEditRef.current = null;
    setTextEdit(null);
  };

  const pos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === "text") {
      // 阻止原生点击聚焦（会把焦点从刚打开的输入框上抢走，触发 blur 即关）
      e.preventDefault();
      openTextEditor(pos(e).x, pos(e).y);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const g = e.currentTarget.getContext("2d");
    if (!g) return;
    currentRef.current = { kind: "stroke", color, width, points: [pos(e)] };
    paintStroke(g, currentRef.current);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = currentRef.current;
    if (!cur) return;
    const g = e.currentTarget.getContext("2d");
    if (!g) return;
    const p = pos(e);
    const prev = cur.points[cur.points.length - 1];
    cur.points.push(p);
    applyStyle(g, cur);
    g.beginPath();
    g.moveTo(prev.x, prev.y);
    g.lineTo(p.x, p.y);
    g.stroke();
  };

  const onPointerUp = () => {
    if (!currentRef.current) return;
    entriesRef.current.push(currentRef.current);
    currentRef.current = null;
    setEntryCount(entriesRef.current.length);
  };

  const undo = () => {
    entriesRef.current.pop();
    setEntryCount(entriesRef.current.length);
    repaint();
  };

  const clear = () => {
    entriesRef.current = [];
    currentRef.current = null;
    setEntryCount(0);
    repaint();
  };

  return (
    <div
      ref={boardRef}
      className={isFullscreen ? "flex h-screen w-screen flex-col bg-surface p-4" : ""}
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          {(
            [
              { key: "pen", label: "画笔" },
              { key: "text", label: "文字" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                commitText();
                setTool(t.key);
              }}
              className={`rounded-md border px-2.5 py-1 text-xs transition-colors duration-150 ${
                tool === t.key ? "border-accent-500 bg-accent-50 text-ink" : "border-line text-muted hover:bg-divider"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="h-4 w-px bg-divider" />
        <div className="flex items-center gap-1.5">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`颜色 ${c}`}
              className={`size-5 rounded-full border transition-transform duration-150 ${
                color === c ? "scale-125 border-transparent ring-2 ring-accent-500" : "border-line"
              }`}
              style={{ background: c }}
            />
          ))}
        </div>
        <div className="h-4 w-px bg-divider" />
        <div className="flex items-center gap-1">
          {WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              title={tool === "text" ? `字号 ${FONT_FOR_WIDTH[w]}` : `线宽 ${w}`}
              onClick={() => setWidth(w)}
              className={`grid size-7 place-items-center rounded-md border transition-colors duration-150 ${
                width === w ? "border-accent-500 bg-accent-50" : "border-line hover:bg-divider"
              }`}
            >
              <span className="rounded-full bg-ink" style={{ width: w + 2, height: w + 2 }} />
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={toggleFullscreen}>
            {isFullscreen ? "退出全屏" : "全屏"}
          </Button>
          {onToggleEnlarge && !isFullscreen && (
            <Button variant="ghost" size="sm" onClick={onToggleEnlarge}>
              {enlarged ? "还原" : "放大"}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={undo} disabled={entryCount === 0}>
            撤销
          </Button>
          <Button variant="ghost" size="sm" onClick={clear} disabled={entryCount === 0}>
            清空
          </Button>
        </div>
      </div>

      <div
        className={`relative mt-3 min-h-0 ${isFullscreen ? "flex-1" : ""}`}
        style={isFullscreen ? undefined : { height: canvasHeight }}
      >
        <canvas
          ref={canvasRef}
          className={`h-full w-full touch-none rounded-lg border border-line bg-page ${
            tool === "text" ? "cursor-text" : "cursor-crosshair"
          }`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        {textEdit && (
          <input
            key={`${textEdit.x},${textEdit.y}`}
            ref={inputRef}
            autoFocus
            value={textEdit.value}
            onChange={(e) => {
              const next = { ...textEdit, value: e.target.value };
              textEditRef.current = next;
              setTextEdit(next);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitText();
              else if (e.key === "Escape") cancelText();
            }}
            onBlur={commitText}
            spellCheck={false}
            placeholder="输入文字…"
            style={{ left: textEdit.x, top: textEdit.y, color, fontSize }}
            className="absolute z-10 max-w-full border border-dashed border-accent-500 bg-transparent px-0.5 font-mono outline-none placeholder:text-muted"
          />
        )}
      </div>
    </div>
  );
}
