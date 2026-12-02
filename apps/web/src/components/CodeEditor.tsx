import { useEffect, useMemo, useRef } from "react";
import { tokenizeCpp, type CppTokenKind } from "../lib/cppHighlight";

// CodeEditor —— 带语法着色的代码编辑器（textarea + 高亮 pre 覆盖层，白板写题用）。
// 原理：textarea 文字透明、背景透明，光标/输入/选区由原生 textarea 承担；下方
// 同字体的 pre 渲染着色 token，滚动位置随 textarea 同步。两者 padding / 字号 /
// 行高 / 换行策略（wrap="off" + whitespace-pre）严格一致，保证逐字符对齐。
// 键盘格式化：回车继承缩进（{ 加一级、} 下移对齐）、成对符号自动补全/跨越/
// 整对删除、敲 } 回退缩进（IME 组合输入不劫持）。

/** One Dark 系配色（itv 板块为 GitHub 暗色底，此配色与其同族） */
const KIND_CLASS: Record<CppTokenKind, string> = {
  plain: "",
  comment: "text-[#7f848b] italic",
  preproc: "text-[#e06c75]",
  string: "text-[#98c379]",
  number: "text-[#d19a66]",
  keyword: "text-[#c678dd]",
  type: "text-[#e5c07b]",
  fn: "text-[#61afef]",
};

/** Tab 插入 4 空格（草稿纸手感优先，不与焦点遍历冲突——textarea 本就不是 tab 序的常用目标） */
const TAB_SPACES = "    ";

/** 自动补全的成对符号（开 → 闭） */
const CLOSE_PAIRS: Record<string, string> = {
  "(": ")",
  "[": "]",
  "{": "}",
  '"': '"',
  "'": "'",
};

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** 高度等尺寸类作用在外层壳（.input）上，如 h-[70vh] min-h-96 */
  className?: string;
}

export function CodeEditor({ value, onChange, className = "" }: CodeEditorProps) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const tokens = useMemo(() => tokenizeCpp(value), [value]);
  const lineCount = useMemo(() => value.split("\n").length, [value]);

  const syncScroll = () => {
    const ta = taRef.current;
    const pre = preRef.current;
    if (!ta || !pre) return;
    pre.scrollTop = ta.scrollTop;
    pre.scrollLeft = ta.scrollLeft;
    // 行号槽纵向跟随（行高与代码行严格同字体同行高，translateY 即可对齐）
    if (gutterRef.current) gutterRef.current.style.transform = `translateY(${-ta.scrollTop}px)`;
  };

  // 内容变化（长行折返/行数增减）后保持覆盖层视口同步
  useEffect(syncScroll, [value]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return; // IME 组合输入不劫持（输入法确认键等）
    const ta = e.currentTarget;
    const { selectionStart: s, selectionEnd: en, value: v } = ta;
    const setCaret = (pos: number) =>
      requestAnimationFrame(() => ta.setSelectionRange(pos, pos));

    // Tab：插入 4 空格缩进
    if (e.key === "Tab") {
      e.preventDefault();
      onChange(v.slice(0, s) + TAB_SPACES + v.slice(en));
      setCaret(s + TAB_SPACES.length);
      return;
    }

    // 回车：继承当前行缩进；行尾 { 追加一级；光标后紧跟 } 时 } 下移一行并对齐外层缩进
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const lineStart = v.lastIndexOf("\n", s - 1) + 1;
      const before = v.slice(lineStart, s);
      const after = v.slice(en);
      const base = (before.match(/^[ \t]*/) ?? [""])[0];
      const opened = /\{\s*$/.test(before);
      const inner = base + (opened ? TAB_SPACES : "");
      const closing = opened && /^\s*\}/.test(after) ? "\n" + base : "";
      onChange(v.slice(0, s) + "\n" + inner + closing + v.slice(en));
      setCaret(s + 1 + inner.length);
      return;
    }

    // 以下格式化仅在无选区时生效
    if (s !== en) return;

    // Backspace：光标夹在成对符号中间 → 整对删除
    if (e.key === "Backspace" && s > 0 && CLOSE_PAIRS[v[s - 1]] === v[s]) {
      e.preventDefault();
      onChange(v.slice(0, s - 1) + v.slice(s + 1));
      setCaret(s - 1);
      return;
    }

    // 敲 } 且本行此前只有缩进空白：自动回退一级对齐（与回车加缩进配套）
    if (e.key === "}") {
      const lineStart = v.lastIndexOf("\n", s - 1) + 1;
      const prefix = v.slice(lineStart, s);
      if (/^ +$/.test(prefix) && prefix.length >= TAB_SPACES.length) {
        e.preventDefault();
        const outer = prefix.slice(0, prefix.length - TAB_SPACES.length);
        onChange(v.slice(0, lineStart) + outer + "}" + v.slice(en));
        setCaret(lineStart + outer.length + 1);
        return;
      }
    }

    // 敲闭合符且光标后就是同一个字符：跨越过去而非重复插入
    if ((e.key === ")" || e.key === "]" || e.key === "}" || e.key === '"' || e.key === "'") && v[s] === e.key) {
      e.preventDefault();
      setCaret(s + 1);
      return;
    }

    // 敲开符号：自动补全成对（引号仅在光标后为空白/分隔符时补，避免词中误伤）
    const close = CLOSE_PAIRS[e.key];
    if (
      close &&
      (e.key === "(" || e.key === "[" || e.key === "{" || v[en] === undefined || /[\s)\]};,]/.test(v[en]))
    ) {
      e.preventDefault();
      onChange(v.slice(0, s) + e.key + close + v.slice(en));
      setCaret(s + 1);
    }
  };

  return (
    <div className={`input relative overflow-hidden p-0 ${className}`}>
      <div className="absolute inset-0 flex">
        {/* 行号槽：与代码同字体/行高，纵向随 textarea 滚动平移 */}
        <div className="w-10 shrink-0 overflow-hidden border-r border-line bg-surface py-3 text-right font-mono text-[13px] leading-relaxed text-muted select-none">
          <div ref={gutterRef}>
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i} className="pr-2">
                {i + 1}
              </div>
            ))}
          </div>
        </div>
        <div className="relative min-w-0 flex-1">
          <pre
            ref={preRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre p-3 font-mono text-[13px] leading-relaxed text-ink"
          >
            {tokens.map((t, i) => (
              <span key={i} className={KIND_CLASS[t.kind]}>
                {t.text}
              </span>
            ))}
            {"\n"}
          </pre>
          <textarea
            ref={taRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={onKeyDown}
            spellCheck={false}
            wrap="off"
            aria-label="代码编辑器"
            className="absolute inset-0 resize-none whitespace-pre bg-transparent p-3 font-mono text-[13px] leading-relaxed text-transparent caret-ink outline-none"
          />
        </div>
      </div>
    </div>
  );
}
