// cppHighlight.ts —— 轻量 C++ 语法着色分词器（白板编辑器覆盖层用）。
// 不引第三方高亮库（web 依赖最小化，06 开发约定「加依赖先确认」）：
// 单遍正则分词 + 两级关键字表（关键字 / 内建类型），够草稿纸场景用；
// 已知取舍：raw string 内嵌引号、digit separator 等边角不追求精确。

export type CppTokenKind = "plain" | "comment" | "preproc" | "string" | "number" | "keyword" | "type" | "fn";

export interface CppToken {
  text: string;
  kind: CppTokenKind;
}

const KEYWORDS = new Set([
  "alignas", "alignof", "and", "asm", "auto", "break", "case", "catch", "class", "co_await",
  "co_return", "co_yield", "concept", "const", "consteval", "constexpr", "constinit",
  "const_cast", "continue", "decltype", "default", "delete", "do", "dynamic_cast", "else",
  "enum", "explicit", "export", "extern", "false", "final", "for", "friend", "goto", "if",
  "inline", "mutable", "namespace", "new", "noexcept", "not", "nullptr", "operator",
  "private", "protected", "public", "register", "reinterpret_cast", "requires", "return",
  "sizeof", "static", "static_assert", "static_cast", "struct", "switch", "template", "this",
  "thread_local", "throw", "true", "try", "typedef", "typeid", "typename", "union", "using",
  "virtual", "volatile", "while", "override",
]);

const TYPES = new Set([
  "bool", "char", "char8_t", "char16_t", "char32_t", "double", "float", "int", "long", "short",
  "signed", "unsigned", "void", "wchar_t", "size_t", "ssize_t", "ptrdiff_t", "intptr_t",
  "uintptr_t", "int8_t", "int16_t", "int32_t", "int64_t", "uint8_t", "uint16_t", "uint32_t",
  "uint64_t", "std", "string", "string_view", "vector", "array", "deque", "list", "map",
  "unordered_map", "set", "unordered_set", "pair", "tuple", "optional", "variant", "bitset",
  "queue", "stack", "priority_queue", "function", "span", "ostream", "istream", "ostringstream",
  "istringstream", "stringstream", "cout", "cin", "cerr", "endl", "moves", "numeric_limits",
  "initializer_list", "unique_ptr", "shared_ptr", "make_unique", "make_shared", "min", "max",
  "swap", "sort", "lower_bound", "upper_bound", "begin", "end", "push_back", "emplace_back",
]);

// 分词顺序即优先级：块/行注释 → 预处理行 → 字符串/字符字面量 → 数字 → 标识符
const TOKEN_RE =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|(#[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\w'.]*)|([A-Za-z_]\w*)/g;

export function tokenizeCpp(src: string): CppToken[] {
  const out: CppToken[] = [];
  let last = 0;
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(src))) {
    if (m.index > last) out.push({ text: src.slice(last, m.index), kind: "plain" });
    const [full, comment, preproc, str, num, ident] = m;
    let kind: CppTokenKind = "plain";
    if (comment) kind = "comment";
    else if (preproc) kind = "preproc";
    else if (str) kind = "string";
    else if (num) kind = "number";
    else if (ident) {
      if (KEYWORDS.has(ident)) kind = "keyword";
      else if (TYPES.has(ident)) kind = "type";
      else kind = /^\s*\(/.test(src.slice(m.index + full.length)) ? "fn" : "plain";
    }
    out.push({ text: full, kind });
    last = m.index + full.length;
  }
  if (last < src.length) out.push({ text: src.slice(last), kind: "plain" });
  return out;
}
