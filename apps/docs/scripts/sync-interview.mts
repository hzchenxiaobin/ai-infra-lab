// sync-interview.mts —— 面试题多页站拷贝（GitHub Pages 部署，见
// .github/workflows/pages-interview.yml）。
// 内容不进 apps/docs Git 目录重复存放（dev/content-site.md §8），拷贝属于构建流程：
//   topics/cpp/cpp-interview-questions.md   → interview/src/cpp/index.md  （url /cpp/）
//   topics/java/java-interview-questions.md → interview/src/java/index.md（url /java/）
// 正文只有页内锚点链接，无站内相对链接，纯拷贝；站点首页按页面清单生成。
// 新增面试题文档：往 PAGES 加一行即可（拷贝、首页链接、workflow 路径同步补）。
// 运行：pnpm --filter docs sync:interview（build:interview 前置自动执行）
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "../../../packages/content/learn/topics");
const DEST = path.resolve(here, "../interview/src");

// 页面清单（dir 即子目录与 URL 段；sub 为首页一行说明）
const PAGES = [
  { src: "cpp/cpp-interview-questions.md", dir: "cpp", label: "C++ 面试题整理", sub: "57 题 + 7 道高频手撕代码，按主题分类" },
  { src: "java/java-interview-questions.md", dir: "java", label: "Java 经典面试题（精选版）", sub: "25 道出现率最高的经典题，按板块分类" },
];

await rm(DEST, { recursive: true, force: true });
await mkdir(DEST, { recursive: true });

for (const page of PAGES) {
  const dir = path.join(DEST, page.dir);
  await mkdir(dir, { recursive: true });
  await cp(path.join(SRC, page.src), path.join(dir, "index.md"));
}

// 站点首页（入口聚合页，非内容快照）
await writeFile(
  path.join(DEST, "index.md"),
  `---
title: 面试题整理
---

<div align="center">

# 面试题整理

${PAGES.map((p) => p.label.split("（")[0]).join(" · ")} 经典面试题 · 答案默认折叠，点击展开

</div>

${PAGES.map((p) => `- [${p.label}](/${p.dir}/) —— ${p.sub}`).join("\n")}
`,
);

console.log(
  `== sync-interview ==\n${SRC} → ${DEST}\n` + PAGES.map((p) => `${p.src} → ${p.dir}/index.md`).join("\n"),
);
