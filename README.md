# AI Infra Lab

AI Infra 方向（推理系统 / CUDA 内核 / 大模型工程化）的学—练—面闭环备战平台。

## 仓库结构

```
ai-infra-lab/
├── apps/
│   ├── server/          # API 服务（Hono + tRPC + Drizzle）
│   ├── web/             # 门户前端（React 19）
│   ├── ios/             # iOS 原生客户端（SwiftUI，功能对等 web）
│   ├── docs/            # docs 内容站（VitePress）
│   ├── judge-worker/    # 评测沙箱
│   └── cli/             # 管理 CLI
├── packages/
│   ├── content-kit/     # 内容管线与工作流
│   ├── content/         # 统一内容资产
│   ├── contracts/       # 前后端共享类型
│   └── judge-core/      # 评测核心逻辑
├── deploy/              # Docker 部署配置
└── docs/                # 产品设计文档
```

## 快速开始

```bash
pnpm install
pnpm dev          # 启动 server + web + docs 开发服务
pnpm build        # 构建所有应用
pnpm test         # 运行测试
pnpm db:generate  # 生成数据库迁移
pnpm db:migrate   # 执行数据库迁移
```

## 部署

标准形态为 **Docker Compose 单机**（六服务编排，见 [dev/deployment.md](docs/dev/deployment.md)）；
**当前线上环境为裸机方案 A**（宿主无 Docker 容器环境的机器），全部组件宿主直跑，一键拉起脚本
`deploy/scripts/start-baremetal.sh`。

### 拓扑（当前线上）

```
公网 http://47.93.85.170:8080  ── 阿里云跳板机 nginx（转发到隧道落点 127.0.0.1:18000）
   └─ 反向 SSH 隧道（autossh 守护，root 公钥认证）
        └─ 部署机 nginx :80
             ├─ /trpc、/healthz、/metrics/*      → server :3001（pm2 守护，tsx 直跑源码）
             ├─ /learn/*、/problems/{algo,gpu,contest}/*、/problems/lists/*.html → docs 静态
             │    （/srv/ailab/docs/{learn,problems} → apps/docs/*/dist 符号链接）
             └─ /（其余，SPA 精确路由）           → web 静态（apps/web/dist）
        └─ MySQL 8（mysqld_safe，仅 127.0.0.1:3306）
评测执行：server 内置 in-process worker（JUDGE_INPROCESS_WORKER=true）+ 白板写题
whiteboard.run 均为宿主 g++-13 直跑（无容器沙箱，仅内网/自用形态）
```

### 宿主组件

| 组件 | 版本 / 来源 | 职责 |
|---|---|---|
| Node.js | v22.14（/opt/node22，npmmirror tarball） | server 运行时与构建 |
| pnpm | 11.18.0（corepack 固定） | workspace 包管理 |
| MySQL | 8.0（apt mysql-server，mysqld_safe 启动） | 数据库（ailab 库；备份 deploy/scripts/backup.sh 兼容） |
| nginx | 1.18（apt；站点 /etc/nginx/sites-available/ailab + snippets/ailab-spa.conf） | 静态托管 + 反代 |
| g++-13 | 13.1（ubuntu-toolchain-r/test PPA，arm64） | 评测与白板编译（-std=c++20） |
| pm2 | 7（npm -g，pm2 save 持久化进程清单） | server 守护（进程名 ailab-server） |
| autossh | apt | 公网隧道守护（断线自动重连） |

### 初始化（首次）

```bash
cp .env.example .env    # 必改：DATABASE_URL、SESSION_SECRET、ADMIN_EMAILS、CLI_TOKEN、LLM_*、SMTP_*
corepack enable && pnpm install
pnpm --filter @ailab/server db:migrate
pnpm --filter @ailab/content-kit sync      # 产出 dist/contents|problems|lists.json（docs 构建依赖）
pnpm --filter web build && pnpm --filter @ailab/docs build
bash deploy/scripts/start-baremetal.sh     # mysqld → pm2(server) → nginx → 公网隧道 一键拉起
# 建管理员（ADMIN_EMAILS 对应邮箱；注册走 web，SMTP 不可达时可经 server 的
# hashPassword 直插 users 表），随后入库内容元数据与种子题：
AILAB_SERVER_URL=http://127.0.0.1:3001 AILAB_USER=ops@example.com \
CLI_TOKEN=<同 server .env> node apps/cli/bin/ailab.mjs content:sync
AILAB_SERVER_URL=... AILAB_USER=... node apps/cli/bin/ailab.mjs seed
```

### 日常运维

```bash
# 机器重启 / 进程退出后：一键恢复全栈（含公网隧道）
bash deploy/scripts/start-baremetal.sh

# 版本升级（升级即迁移，先备份）
bash deploy/scripts/backup.sh
git pull && pnpm install
pnpm --filter @ailab/content-kit sync
pnpm --filter web build && pnpm --filter @ailab/docs build
pm2 restart ailab-server
AILAB_SERVER_URL=http://127.0.0.1:3001 AILAB_USER=ops@example.com \
CLI_TOKEN=<同 server .env> node apps/cli/bin/ailab.mjs content:sync
curl -fsS http://localhost/healthz          # 探活；公网 http://47.93.85.170:8080/healthz
```

## 文档

| 文档 | 内容 |
|---|---|
| [01-product-design.md](docs/01-product-design.md) | 产品定位、目标用户、功能模块 |
| [02-architecture.md](docs/02-architecture.md) | 技术选型、monorepo 结构、部署架构 |
| [03-data-model.md](docs/03-data-model.md) | 数据模型、统一 ID 方案 |
| [04-migration.md](docs/04-migration.md) | 资产迁移、去重策略 |
| [05-roadmap.md](docs/05-roadmap.md) | 里程碑与验收标准 |
| [06-development.md](docs/06-development.md) | 开发环境、约定 |
| [07-backlog.md](docs/07-backlog.md) | 待办清单 |
| [08-ios-app-design.md](docs/08-ios-app-design.md) | iOS App 设计（架构 / 功能映射 / 里程碑） |

模块开发文档：[server](docs/dev/server.md) · [web](docs/dev/web.md) · [content-site](docs/dev/content-site.md) · [cli](docs/dev/cli.md) · [judge-worker](docs/dev/judge-worker.md) · [content-kit](docs/dev/content-kit.md) · [database](docs/dev/database.md) · [deployment](docs/dev/deployment.md) · [iOS App](../apps/ios/README.md)

## 技术栈

- **运行时**：Node.js >= 20
- **包管理**：pnpm 11 + workspaces
- **后端**：Hono + tRPC + Drizzle + MySQL
- **前端**：React 19 + Vite
- **内容站**：VitePress
- **评测**：容器沙箱隔离（裸机方案 A 为宿主 g++ 直跑，仅内网/自用）
- **部署**：Docker Compose 单机（标准形态）/ 裸机方案 A（当前线上，start-baremetal.sh）
