# API 服务（CloudBase HTTP 云函数）

这是文字圣诞树的独立后端，不影响根目录的 Vite + Three.js 前端。

## 本地运行

需要 Node.js 20+ 和 PostgreSQL。

```bash
cd functions/api
npm install
```

配置环境变量（不要提交真实密码）：

```bash
export PG_HOST=127.0.0.1
export PG_PORT=5432
export PG_DATABASE=text_christmas_tree
export PG_USER=postgres
export PG_PASSWORD=your-local-password
export PG_SSL=false
export RATE_LIMIT_SECRET=replace-with-a-long-random-secret
export ALLOWED_ORIGINS=http://localhost:5173
```

先执行 schema.sql，再启动：

```bash
npm start
npm test
```

API 默认监听 http://localhost:9000。

## CloudBase 部署准备

1. 创建 CloudBase PostgreSQL 环境。
2. 在数据库控制台执行 schema.sql。
3. 创建 HTTP 云函数，运行时选择 Node.js 24。
4. 将本目录作为函数代码目录部署，启动脚本为 scf_bootstrap。
5. 配置函数环境变量：PG_HOST、PG_PORT、PG_DATABASE、PG_USER、PG_PASSWORD、PG_SSL、RATE_LIMIT_SECRET、ALLOWED_ORIGINS。
6. 数据库连接信息以 CloudBase 控制台显示为准；函数和数据库应部署在兼容的地域/网络环境中。
7. 先通过 /health 验证函数和数据库连接，再配置前端 API 地址。

## 权限凭证

创建树接口只返回一次管理凭证和阅读凭证：

- 收集型：创建者同时管理和阅读，两种凭证对应同一人。
- 赠送型：创建者持管理凭证；收件人持独立阅读凭证。创建者默认只能看信件摘要，不能提前查看祝福正文。
- 公开分享链接只允许浏览和提交祝福，不授予管理或阅读权限。

不要把数据库密码、管理 token 或 RATE_LIMIT_SECRET 写入前端环境变量或 Git 仓库。
