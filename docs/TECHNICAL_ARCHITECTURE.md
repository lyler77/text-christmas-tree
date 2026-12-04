# 文字圣诞树：MVP 技术架构

> 状态：CloudBase PostgreSQL、RPC 和业务 API 已完成真实连通；独立腾讯云 SCF Web 函数已部署，公网健康检查、CORS 和无凭证鉴权冒烟检查通过。前端 API 客户端、创建/分享、访客写信、管理与阅读链路已接入代码，待本地构建和浏览器验收。
> 当前开发分支：`feat/3d-scene-foundation`

## 1. 当前项目现状

- 前端：Vite + 原生 JavaScript + Three.js，现有 3D 场景保留。
- API：Node.js 20.19 + Express，独立部署为腾讯云 SCF Web 函数。
- 数据库：现有 CloudBase PostgreSQL，表为 `trees`、`wishes`、`rate_limit_buckets`。
- 数据访问：SCF 后端通过 CloudBase PostgreSQL REST RPC 调用 `public.tree_api`。
- SCF 函数 URL 已启用公网访问；健康检查已验证 HTTP 200 且数据库 connected。
- 当前前端尚未正式部署，CORS 暂时允许本地 Vite 地址。

## 2. 运行架构

`浏览器 → SCF Web 函数（公网函数 URL）→ Express API → CloudBase PostgreSQL REST RPC`

- 前端：Vite + Three.js，构建产物为静态文件；`src/api.js` 封装 SCF API 请求，默认指向当前函数 URL，可通过 `VITE_API_BASE_URL` 覆盖。
- API：Node.js 20.19 Web 函数，使用 `scf_bootstrap` 启动，监听 `0.0.0.0:9000`。
- 数据库：复用现有 CloudBase PostgreSQL，不新建实例、不迁移数据。
- 数据访问：CloudBase PostgreSQL HTTP API 的 PostgREST RPC；不使用数据库直连地址或密码。
- 首版不启用 WebSocket；页面进入/刷新时读取最新状态。

### SCF 配置

- 地域：上海。
- 函数类型：Web 函数。
- 运行环境：Node.js 20.19。
- 函数 URL：公网访问；无需启用内网访问或 API Gateway 触发器。
- 环境变量：
  - `CLOUDBASE_ENV_ID`：现有 CloudBase 环境 ID。
  - `CLOUDBASE_APIKEY`：服务端 API Key，只存放在 SCF。
  - `ALLOWED_ORIGINS`：前端 Origin 白名单；正式域名确定后更新。
  - `RATE_LIMIT_SECRET`：可选，缺省时使用服务端 API Key 作为 HMAC 限流密钥。

## 3. 数据库调用与事务

项目使用 `public.tree_api` 统一执行数据库业务动作。

采用 RPC 的原因：
- 写信涉及限流计数、锁定树记录、检查收信状态、分配 branch_slot 和插入信件，必须原子执行。
- 多次独立 HTTP CRUD 请求无法保证这组操作处于同一个数据库事务。
- RPC 函数内部执行完整事务，HTTP 请求结束后由 PostgreSQL 提交或回滚。

安全设计：
- SCF 使用服务端 API Key，对应 `service_role`，只放在 SCF 环境变量。
- RPC 函数采用 `SECURITY DEFINER`，并在函数体内显式检查 JWT role 必须为 `service_role`。
- 不把 RPC URL 隐蔽性或 `GRANT EXECUTE` 当作安全边界。
- 管理凭证和阅读凭证由应用层生成，数据库只保存 SHA-256 哈希。

## 4. 服务边界

### 前端负责
- 3D 树、信封、信纸、动画和交互。
- 创建流程、公开树页面、管理页面和阅读页面。
- 表单输入和基础客户端校验。
- 根据 API 返回的数据渲染信封，并将 `branch_slot` 映射到固定 3D 挂点。
- 管理凭证和阅读凭证只在对应会话中使用，不写入公开树数据。
- 分享链接中的凭证应通过 URL fragment 传递；前端读取后尽快清理地址栏。

### API 负责
- 创建树并生成公开 ID、管理凭证和阅读凭证。
- 校验公开 ID、创建者管理凭证和收件人阅读凭证。
- 返回公开树信息与信封摘要，不返回正文。
- 接收访客祝福并校验收信状态。
- 管理端只返回信件摘要，允许删除信件、关闭或重新开放收信。
- 阅读端返回信件正文并标记已读。
- 限流、内容长度校验和统一错误响应。

### 数据库负责
- 持久化 Tree/Wish 数据。
- 通过外键和索引维护数据关系。
- 通过 RPC 原子执行涉及多步读写的业务事务。

## 5. API 契约

所有 API 统一使用 JSON。

成功：
```json
{ "ok": true, "data": {} }
```

失败：
```json
{ "ok": false, "error": { "code": "INVALID_INPUT", "message": "请求内容不合法" } }
```

### 公共接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/health` | API 与数据库健康检查 |
| POST | `/api/trees` | 创建树，返回公开 ID、管理凭证和阅读凭证 |
| GET | `/api/trees/:publicId` | 获取公开树信息、信封摘要和数量 |
| POST | `/api/trees/:publicId/wishes` | 访客提交祝福 |

### 创建者管理接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/trees/:publicId/manage` | 获取管理端可见的信件摘要，不返回正文 |
| DELETE | `/api/trees/:publicId/wishes/:wishId` | 删除信件 |
| PATCH | `/api/trees/:publicId/settings` | 修改收信开关 |

### 收件人阅读接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/trees/:publicId/read` | 获取当前阅读者有权查看的信件正文 |
| PATCH | `/api/trees/:publicId/read/:wishId` | 标记信件已读 |

创建者管理接口使用 `Authorization: Bearer <manager-token>`；阅读接口使用 `Authorization: Bearer <reader-token>`。收集型两种凭证对应同一主体；赠送型分别发给组织者和收件人。数据库只保存凭证哈希。

## 6. 管理链接安全设计

- `public_id` 只用于公开访问，不授予管理权限。
- 创建树时生成高熵随机管理凭证和阅读凭证，只向创建者展示一次。
- 收集型的阅读凭证与管理凭证对应同一主体；赠送型为收件人生成独立阅读凭证。
- 服务端分别存储 `owner_token_hash` 与 `reader_token_hash`，不保存明文。
- 管理链接与阅读链接使用 URL fragment 携带凭证，避免凭证进入 HTTP 请求路径、Referer 和常规服务端访问日志。
- 前端首次读取 fragment 后立即清理地址栏，将 token 放入 `sessionStorage`；链接保留非敏感的 `access=manage/read` 角色标记，以便同一标签页刷新后恢复会话。公开分享链接不带该标记，也不会因为同一标签页曾打开管理链接而自动继承管理权限。
- 公开链接不授予管理或阅读权限。
- 凭证遗失时，首版不支持找回；创建流程必须提示用户妥善保存对应链接。

## 7. 数据库结构

数据库初始化文件为 `functions/api/schema.sql`，RPC 函数为 `functions/api/cloudbase_rpc.sql`。

### trees
- `id` UUID PRIMARY KEY
- `public_id` VARCHAR(32) UNIQUE NOT NULL
- `title` VARCHAR(80) NOT NULL
- `mode` VARCHAR(16) CHECK IN ('collect', 'gift')
- `recipient_name` VARCHAR(40) NULL
- `theme` VARCHAR(16) NOT NULL
- `owner_token_hash` CHAR(64) NOT NULL
- `reader_token_hash` CHAR(64) NOT NULL
- `accepting_wishes` BOOLEAN NOT NULL DEFAULT TRUE
- `next_branch_slot` INTEGER NOT NULL DEFAULT 0
- `reveal_at` TIMESTAMPTZ NULL
- `created_at` / `updated_at` TIMESTAMPTZ NOT NULL

### wishes
- `id` UUID PRIMARY KEY
- `tree_id` UUID REFERENCES trees(id) ON DELETE CASCADE
- `sender_name` VARCHAR(40) NOT NULL
- `content` VARCHAR(1000) NOT NULL
- `envelope_style` VARCHAR(24) NOT NULL
- `branch_slot` INTEGER NOT NULL
- `is_read` BOOLEAN NOT NULL DEFAULT FALSE
- `status` VARCHAR(16) NOT NULL DEFAULT 'active'
- `created_at` TIMESTAMPTZ NOT NULL

### rate_limit_buckets
- `bucket_key` CHAR(64) PRIMARY KEY
- `window_started_at` TIMESTAMPTZ NOT NULL
- `request_count` INTEGER NOT NULL DEFAULT 0

## 8. 安全与滥用控制

- 所有写操作由 API 服务端执行，浏览器不持有数据库高权限凭证。
- 公开写信接口限制正文长度、署名长度和请求频率。
- 对同一 IP、同一树设置速率限制；数据库只保存 HMAC 后的 bucket key。
- 正文按纯文本展示，禁止直接注入 HTML。
- 所有 API 使用 HTTPS。
- 管理凭证使用密码学安全随机数生成，并用 SHA-256 哈希存储。
- 公开树接口只返回信封摘要，不返回祝福正文。
- 删除信件采用软删除，公开接口不再返回。
- 每棵树最多 24 封信。

## 9. 分阶段实施状态

### M0：产品和架构基线
- [x] 明确收集型、赠送型、共创型场景。
- [x] 明确首版权限与功能边界。
- [x] 记录数据模型和 API 契约。
- [x] 开通 CloudBase 体验环境并初始化三张数据表。

### M1：后端最小闭环
- [x] 建立数据库表和索引。
- [x] 完成 Node.js API 路由与业务校验代码。
- [x] 完成 CloudBase HTTP RPC 适配层。
- [x] 编写 CloudBase RPC SQL 函数。
- [x] 本地后端自动化测试通过（此前记录为 18/18）。
- [x] 独立 SCF Web 函数部署成功。
- [x] 公网 `/health` 返回 HTTP 200 且数据库 connected。
- [ ] 完成公网业务 API 与权限隔离验收。

### M2：前端接入
- [x] 创建树入口和创建流程（代码已接入，待浏览器验收）。
- [x] 公开树路由（使用 `?tree=<publicId>`，待浏览器验收）。
- [x] 写信表单与提交成功状态（待真实写入验收）。
- [x] 将持久化 Wish 映射到稳定的 3D branch slot（待视觉验收）。
- [x] 主人管理入口、信件删除/收信开关与拆信权限（待权限链路验收）。

### M3：发布前检查
- [ ] 多浏览器和手机适配。
- [ ] 权限绕过测试、限流测试、异常输入测试。
- [ ] 数据备份与费用检查。
- [ ] 分享链接与管理链接安全检查。

## 10. 不做的事

- 不为在线功能重写现有 Three.js 场景。
- 不在前端写入数据库管理员密钥。
- 不把公开分享链接当成主人凭证。
- 不以构建成功替代真实浏览器和多人链路验收。
