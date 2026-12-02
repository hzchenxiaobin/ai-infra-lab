import { useEffect, useRef, useState } from "react";
import { Button } from "./ui";

// DrawBoard —— 自由画板（白板页「画图」弹层用）。
// canvas + pointer 事件描线；笔迹存点列（strokesRef），撤销/清空/画布尺寸变化时
// 全量重绘，拖动过程增量画段保证跟手；devicePixelRatio 缩放保高清，
// touch-action: none 让触屏不滚动页面。

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  width: number;
  points: Point[];
}

const PALETTE = ["#e6e9ef", "#58a6ff", "#3fb950", "#f85149", "#d29922", "#bc8cff"];
const WIDTHS = [2, 4, 8];
const CANVAS_HEIGHT = 460;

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

export function DrawBoard({
  enlarged = false,
  onToggleEnlarge,
}: {
  /** 放大档：画布高度取视口 7 成（工具条 + 弹层内边距占其余） */
  enlarged?: boolean;
  onToggleEnlarge?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentRef = useRef<Stroke | null>(null);
  const [color, setColor] = useState(PALETTE[1]);
  const [width, setWidth] = useState(4);
  const [strokeCount, setStrokeCount] = useState(0);

  const canvasHeight = enlarged
    ? Math.max(CANVAS_HEIGHT, Math.round(window.innerHeight * 0.7))
    : CANVAS_HEIGHT;

  const repaint = () => {
    const g = canvasRef.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, canvasRef.current!.width, canvasRef.current!.height);
    for (const s of strokesRef.current) paintStroke(g, s);
  };

  // 画布尺寸自适应（DPR 高清），尺寸变化（含放大/还原档切换）时重绘已有笔迹
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvasHeight * dpr);
      const g = canvas.getContext("2d");
      if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
      repaint();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasHeight]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const g = e.currentTarget.getContext("2d");
    if (!g) return;
    currentRef.current = { color, width, points: [pos(e)] };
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
    strokesRef.current.push(currentRef.current);
    currentRef.current = null;
    setStrokeCount(strokesRef.current.length);
  };

  const undo = () => {
    strokesRef.current.pop();
    setStrokeCount(strokesRef.current.length);
    repaint();
  };

  const clear = () => {
    strokesRef.current = [];
    currentRef.current = null;
    setStrokeCount(0);
    repaint();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`画笔颜色 ${c}`}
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
              title={`线宽 ${w}`}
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
          {onToggleEnlarge && (
            <Button variant="ghost" size="sm" onClick={onToggleEnlarge}>
              {enlarged ? "还原" : "放大"}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={undo} disabled={strokeCount === 0}>
            撤销
          </Button>
          <Button variant="ghost" size="sm" onClick={clear} disabled={strokeCount === 0}>
            清空
          </Button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        style={{ height: canvasHeight }}
        className="mt-3 w-full touch-none rounded-lg border border-line bg-page"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
    </div>
  );
}
