# API 服务（腾讯云 SCF Web 函数）

这是文字圣诞树的独立后端，不影响根目录的 Vite + Three.js 前端。

## 当前部署架构

`浏览器 → SCF Web 函数（公网函数 URL）→ Express API → CloudBase PostgreSQL REST RPC`

- 运行环境：Node.js 20.19
- 函数类型：Web 函数
- 启动入口：仓库中的 `scf_bootstrap`
- 监听地址：`0.0.0.0:9000`
- 数据库：现有 CloudBase PostgreSQL，不迁移、不新建实例
- 数据访问：CloudBase PostgreSQL HTTP API（PostgREST RPC）
- 不使用数据库直连地址、数据库密码、`pg` 驱动或 API Gateway 触发器

## 本地运行

在 `functions/api` 目录执行：

```bash
npm install
```

配置本地环境变量（不要提交真实密钥）：

```bash
export CLOUDBASE_ENV_ID=your-cloudbase-environment-id
export CLOUDBASE_API_KEY=your-server-side-api-key
export ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
# 可选；不设置时使用服务端 API Key 作为 HMAC 限流密钥
# export RATE_LIMIT_SECRET=replace-with-a-long-random-secret
```

启动与测试：

```bash
npm start
npm test
```

API 默认监听 `http://localhost:9000`。运行前，CloudBase PostgreSQL 中必须已经执行 `schema.sql` 和 `cloudbase_rpc.sql`。

## 腾讯云 SCF 部署

### 函数配置

| 配置项 | 值 |
|---|---|
| 地域 | 上海 |
| 函数类型 | Web 函数 |
| 运行环境 | Node.js 20.19 |
| 函数 URL | 开启，公网访问 |
| 监听端口 | 9000 |
| 启动文件 | `scf_bootstrap` |

不需要启用内网访问，也不需要创建 API Gateway 触发器。

### 环境变量

在 SCF 函数配置中设置：

| 名称 | 说明 |
|---|---|
| `CLOUDBASE_ENV_ID` | CloudBase 环境 ID |
| `CLOUDBASE_APIKEY` | CloudBase 服务端 API Key，只能保存在 SCF 环境变量中 |
| `ALLOWED_ORIGINS` | 前端允许跨域访问的完整 Origin，多个值用英文逗号分隔 |
| `RATE_LIMIT_SECRET` | 可选；不设置时由服务端 API Key 派生限流 HMAC 密钥 |

当前前端尚未部署，临时白名单为：

```text
http://localhost:5173,http://127.0.0.1:5173
```

前端正式部署后，将 `ALLOWED_ORIGINS` 更新为正式站点的 Origin（只填协议、域名和必要端口，不带路径），然后重新发布/重启函数使配置生效。

### 部署代码包

部署包根目录必须直接包含：

- `package.json`
- `package-lock.json`
- `scf_bootstrap`
- `src/`
- `node_modules/`

必须保留 `scf_bootstrap` 的可执行权限。不要将以下内容打包：

- `.env.local`、任何 `.env*` 文件
- `.git/`
- `cloudbaserc.json`
- 前端源码和仓库根目录文件

启动脚本使用 SCF Node.js 20 运行时路径：

```bash
#!/bin/bash
set -e
export PORT=9000
export NODE_ENV=production
/var/lang/node20/bin/node src/server.js
```

### 部署验收

健康检查：

```bash
curl -i https://<函数URL>/health
```

预期 HTTP 200，响应包含：

```json
{"ok":true,"data":{"status":"healthy","database":"connected"}}
```

业务验收还应覆盖创建树、公开读取、提交祝福、管理摘要、阅读正文、标记已读、关闭收信和权限隔离。涉及创建树的公网测试会写入持久化数据，应使用专用测试树并记录清理情况。

## API 路由

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/health` | 公开健康检查 |
| POST | `/api/trees` | 公开创建树 |
| GET | `/api/trees/:publicId` | 公开读取树与信封摘要 |
| POST | `/api/trees/:publicId/wishes` | 公开提交祝福（收信开放时） |
| GET | `/api/trees/:publicId/manage` | Bearer 管理凭证 |
| DELETE | `/api/trees/:publicId/wishes/:wishId` | Bearer 管理凭证 |
| PATCH | `/api/trees/:publicId/settings` | Bearer 管理凭证 |
| GET | `/api/trees/:publicId/read` | Bearer 阅读凭证 |
| PATCH | `/api/trees/:publicId/read/:wishId` | Bearer 阅读凭证 |

## 密钥与权限安全

- 服务端 API Key 只放在 SCF 环境变量中，绝不进入浏览器代码、前端构建变量、Git 或聊天消息。
- 不要使用 Publishable Key 代替服务端 API Key。
- 管理凭证和阅读凭证使用高熵随机数生成，数据库只保存 SHA-256 哈希。
- 公开树接口只返回信件摘要，不返回正文。
- 赠送型树的管理凭证不能读取正文；只有阅读凭证可以读取。
- PostgreSQL RPC 使用 `SECURITY DEFINER`，并显式校验 JWT role 为 `service_role`。
- 当前不需要配置 PostgreSQL 公网连接、安全组、数据库账号或数据库密码。
