# API 服务（CloudBase HTTP 云函数）

这是文字圣诞树的独立后端，不影响根目录的 Vite + Three.js 前端。

## 技术方式

- Node.js 24.11（按当前 CloudBase 控制台可选运行时部署）
- Express HTTP API
- CloudBase PostgreSQL HTTP API（PostgREST RPC）
- 不使用数据库直连地址、数据库密码或 `pg` 驱动
- 所有数据库业务操作通过 `public.tree_api` RPC 执行
- 创建祝福、限流计数、树行锁和挂点分配在同一个 PostgreSQL 函数调用中完成

## 本地运行

安装依赖：

```bash
cd functions/api
npm install
```

配置环境变量（不要提交真实密钥）：

```bash
export CLOUDBASE_ENV_ID=your-cloudbase-environment-id
export CLOUDBASE_API_KEY=your-server-side-api-key
export RATE_LIMIT_SECRET=replace-with-a-long-random-secret
export ALLOWED_ORIGINS=http://localhost:5173
```

本地开发仍使用 `CLOUDBASE_API_KEY`；云函数部署时启用控制台的 CloudBase API Key 注入，平台默认注入变量名为 `CLOUDBASE_APIKEY`。服务端会优先读取平台注入变量，并兼容本地变量名。

启动 API：

```bash
npm start
npm test
```

API 默认监听 http://localhost:9000。运行 API 前，CloudBase PostgreSQL 中必须已经执行 `schema.sql` 和 `cloudbase_rpc.sql`。

## CloudBase 部署步骤

1. 使用已经创建的 CloudBase 环境和 PostgreSQL 数据库，不要另建独立 PostgreSQL 实例。
2. 确认项目原有 `schema.sql` 已执行，表为 `trees`、`wishes`、`rate_limit_buckets`。
3. 在 CloudBase PostgreSQL SQL 编辑器中执行本目录的 `cloudbase_rpc.sql`，创建后端专用 RPC 函数。
4. 创建 HTTP 云函数，运行时选择 **Node.js 24.11**（按控制台实际提供的版本选择）。
5. 在 CloudBase 云函数创建页启用独立的 **API Key 设置**，选择服务端 API Key。平台默认注入环境变量 `CLOUDBASE_APIKEY`。不要再手动添加同名或旧名的密钥变量。
6. 普通环境变量配置：
   - `CLOUDBASE_ENV_ID)：CloudBase 环境 ID
   - `RATE_LIMIT_SECRET)：随机长密钥
   - `ALLOWED_ORIGINS)：允许访问 API 的前端域名，多个值用逗号分隔；暂时只做健康检查时可以先不设置
7. 在本地仓库根目录同步最新分支后，进入 `functions/api`，执行 `bash scripts/package-cloudbase.sh`。脚本会按 `package-lock.json` 安装生产依赖，并生成 `dist/text-christmas-tree-api.zip`。
8. 将该 ZIP 上传为 HTTP 云函数代码包。压缩包根目录必须直接包含 `package.json`、`package-lock.json`、`scf_bootstrap`、`src/` 和 `node_modules/`，不要把整个 `functions/api` 文件夹再套一层目录。
9. 启动脚本通过 `/var/lang/node24/bin/node` 启动服务，并监听 `0.0.0.0:9000`。云函数端口配置需与 9000 一致。
10. 访问 `/health`，确认返回数据库 connected 后，再配置前端 API 地址。

## 密钥安全

- 云函数 API Key 注入对应高权限服务端授权，只能用于后端。
- 不要将服务端 API Key 放到前端变量、浏览器代码、Git 仓库或聊天消息中。
- Publishable Key 不用于本项目的后端数据库调用。
- 不需要为当前方案配置 PostgreSQL 公网地址、安全组、数据库账号或数据库密码。
- RPC 使用 `SECURITY DEFINER`，函数内部显式校验 JWT role 必须为 `service_role`；不能把 RPC URL 的可访问性或 `GRANT EXECUTE` 单独当作安全边界。

## 权限凭证

创建树接口只返回一次管理凭证和阅读凭证：

- 收集型：创建者同时管理和阅读，两种凭证对应同一人。
- 赠送型：创建者持管理凭证；收件人持独立阅读凭证。创建者默认只能看信件摘要，不能提前查看祝福正文。
- 公开分享链接只允许浏览和提交祝福，不授予管理或阅读权限。
- 数据库只保存凭证 SHA-256 哈希。服务端 API Key、管理 token、阅读 token 和 `RATE_LIMIT_SECRET` 都不得写入前端代码或 Git 仓库。
