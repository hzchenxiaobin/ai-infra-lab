// cpp-interview 单页配置（GitHub Pages 部署，.github/workflows/pages-cpp-interview.yml）。
// - base /ai-infra-lab/：项目 Pages URL（https://hzchenxiaobin.github.io/ai-infra-lab/）
// - 默认 VitePress 主题（learn 分区的自定义 theme/ 与本页无关）
// - 答案折叠：内容里 ::: details 容器由 VitePress 原生渲染为 <details>，默认收起、点击展开
import { defineConfig } from "vitepress";

export default defineConfig({
  title: "C++ 面试题整理",
  description: "面向校招/社招 C++ 后台与通用开发岗的面试题整理（含折叠答案）",
  lang: "zh-CN",
  base: "/ai-infra-lab/",
  srcDir: "src",
  outDir: "dist",
  ignoreDeadLinks: true, // 目录/正文锚点为手写中文锚点，不强校验
  appearance: "dark", // 对齐 learn 分区默认暗色，用户仍可切换
  head: [
    [
      "link",
      {
        rel: "icon",
        href: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='0.9em' font-size='90'>📚</text></svg>",
      },
    ],
  ],
  markdown: {
    lineNumbers: true,
  },
  themeConfig: {
    outline: { level: [2, 3], label: "本页目录" },
    search: { provider: "local" },
    darkModeSwitchLabel: "外观",
    sidebarMenuLabel: "菜单",
    returnToTopLabel: "回到顶部",
    docFooter: { prev: "上一页", next: "下一页" },
  },
});
