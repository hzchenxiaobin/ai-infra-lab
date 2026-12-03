// sync-interview.mts —— cpp 面试题单页站拷贝（GitHub Pages 部署，见
// .github/workflows/pages-cpp-interview.yml）。
// 内容不进 apps/docs Git 目录重复存放（dev/content-site.md §8），拷贝属于构建流程：
//   topics/cpp/cpp-interview-questions.md → cpp-interview/src/index.md（站点根路径 /）
// 正文只有页内锚点链接，无站内相对链接，纯拷贝。
// 运行：pnpm --filter docs sync:interview（build:interview 前置自动执行）
import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(
  here,
  "../../../packages/content/learn/topics/cpp/cpp-interview-questions.md",
);
const DEST = path.resolve(here, "../cpp-interview/src");

await rm(DEST, { recursive: true, force: true });
await mkdir(DEST, { recursive: true });
await cp(SRC, path.join(DEST, "index.md"));

console.log(`== sync-interview ==\n${SRC}\n→ ${DEST}/index.md`);
