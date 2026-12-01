#!/usr/bin/env bash
# 裸机部署（方案 A）启动脚本：mysqld → pm2(server) → nginx → 公网隧道。
# 适用无 systemd 的容器环境；机器重启/进程退出后执行本脚本拉起全栈。
# 公网入口：跳板机 47.93.85.170:8080（其 nginx 转发到本隧道落点 127.0.0.1:18000，
# 见跳板机 /etc/nginx/conf.d/learning-forward.conf；认证走 root 的 ssh 公钥）。
set -euo pipefail

export PATH=/opt/node22/bin:$PATH
REPO=/mnt/workspace/aiinfra/ai-infra-lab

# 1. MySQL（仅本机回环）
if ! mysqladmin ping --silent 2>/dev/null; then
  mkdir -p /run/mysqld && chown mysql:mysql /run/mysqld
  (mysqld_safe >/var/log/mysqld-safe.log 2>&1 &)
  for i in $(seq 1 30); do
    mysqladmin ping --silent 2>/dev/null && break
    sleep 1
  done
fi
mysqladmin ping --silent || { echo "mysqld 启动失败，看 /var/log/mysqld-safe.log" >&2; exit 1; }

# 2. server（pm2 守护，进程清单经 pm2 save 持久化；tsx 直跑源码，与 Docker
#    形态一致，无独立构建产物。注：不用 .bin/tsx——那是 shell 包装，pm2 默认
#    node 解释器会报语法错，直接指向 cli.mjs）
if ! pm2 pid ailab-server >/dev/null 2>&1 || ! kill -0 "$(pm2 pid ailab-server)" 2>/dev/null; then
  pm2 resurrect 2>/dev/null || pm2 start node --name ailab-server --cwd "$REPO/apps/server" -- node_modules/tsx/dist/cli.mjs src/index.ts
fi

# 3. nginx（web/docs 静态 + 反代）
nginx -t >/dev/null 2>&1 || { echo "nginx 配置校验失败" >&2; exit 1; }
if ! pgrep -x nginx >/dev/null; then
  nginx
fi

# 4. 反向 SSH 隧道（autossh 守护：本机 :80 → 跳板机 127.0.0.1:18000）
if ! pgrep -f "autossh.*-R 127.0.0.1:18000" >/dev/null; then
  autossh -M 0 -f -N \
    -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
    -o ExitOnForwardFailure=yes -o StrictHostKeyChecking=accept-new \
    -R 127.0.0.1:18000:127.0.0.1:80 root@47.93.85.170
fi

# 5. 探活
sleep 2
curl -fsS http://localhost/healthz && echo " <- 栈已就绪"
curl -fsS -o /dev/null -w "公网入口 http://47.93.85.170:8080/healthz: %{http_code}\n" -m 10 http://47.93.85.170:8080/healthz
