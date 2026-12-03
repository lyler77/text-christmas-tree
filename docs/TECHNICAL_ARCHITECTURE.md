# 文字圣诞树：MVP 技术架构

> 状态：产品边界和数据模型已确定；CloudBase 体验环境已开通，数据库 schema 已初始化。HTTP API / RPC 迁移代码已进入开发分支，仍需执行 SQL、运行自动化测试并完成云函数真实部署验收。
> 当前开发分支：`feat/3d-scene-foundation`

## 1. 当前项目现状

- 前端是 Vite + 原生 JavaScript + Three.js。
- 3D 场景作为展示和交互层保留。
- 在线数据通过独立 HTTP API 读写。
- CloudBase PostgreSQL 已创建 `trees`、`wishes`、`rate_limit_buckets` 三张表。

## 2. 推荐架构

采用「静态前端 + HTTP 云函数 API + CloudBase PostgreSQL」：

- 前端：继续使用 Vite + Three.js，构建产物仍为静态文件。
- 前端托管：保留现有静态站点/域名部署方式。
- API：Node.js + Express，部署为 CloudBase HTTP 云函数。
- 数据库：CloudBase PostgreSQL。
- 数据访问：后端通过 CloudBase PostgreSQL HTTP API 调用 PostgREST RPC；不使用数据库公网连接地址或数据库密码。
- 文件存储：首版不允许用户上传图片，不需要新增对象存储。
- 实时能力：首版不启用 WebSocket，页面进入/刷新时读取最新状态。

### 数据库调用与事务

CloudBase PostgreSQL HTTP API 支持通过 `/v1/rdb/rest/rpc/{function_name}` 调用数据库函数。项目使用 `public.tree_api` 统一执行数据库业务动作。

采用 RPC 的原因：
- 写信涉及限流计数、锁定树记录、检查收信状态、分配 branch_slot 和插入信件，必须原子执行。
- 多次独立 HTTP CRUD 请求无法保证这组操作处于同一个数据库事务。
- RPC 函数内部执行完整事务，HTTP 请求结束后由 PostgreSQL 提交或回滚。

安全设计：
- 云函数使用服务端 API Key（对应 `service_role`），只放在云函数环境变量。
- RPC 函数采用 `SECURITY DEFINER`，并在函数体内显式检查 JWT role 必须为 `service_role`。
- 不把 RPC 的 URL 隐蔽性或 `GRANT EXECUTE` 当作安全边界。
- 管理凭证和阅读凭证仍由应用层生成，数据库只保存 SHA-256 哈希。
- 服务端 API Key 绝不进入浏览器。

官方参考：
- [CloudBase PostgreSQL RPC](https://docs.cloudbase.net/database/postgresql/rpc)
- [CloudBase PostgreSQL HTTP API](https://docs.cloudbase.net/http-api/pgdb/postgresql-restful-api)
- [CloudBase PG 身份认证](https://docs.cloudbase.net/authentication-v2/auth/auth-pg)
- [CloudBase PostgreSQL 连接方式](https://docs.cloudbase.net/database/postgresql/connecting-to-postgresql)

## 3. 服务边界

### 前端负责
- 3D 树、信封、信纸、动画和交互。
- 首页创建流程、公开树页面、管理页面。
- 表单输入和基础客户端校验。
- 根据 API 返回的数据渲染信封。
- 公开分享链接和管理链接的路由处理。
- 管理凭证只在管理会话中使用，不写入公开树数据。

### API 负责
- 创建树并生成公开 ID、管理凭证。
- 校验公开 ID、创建者管理凭证和收件人阅读凭证。
- 返回公开树信息与信封摘要，不返回正文。
- 接收访客祝福并校验树是否开放收信。
- 只向通过阅读凭证鉴权的请求返回信件正文。
- 创建者管理接口只返回信件摘要，允许删除信件、关闭/重新开放收信。
- 阅读者接口返回信件正文并标记已读。
- 限流、内容长度校验、错误响应和日志记录。

### 数据库负责
- 持久化 Tree/Wish 数据。
- 通过外键和索引维护数据关系。
- 通过 RPC 原子执行涉及多步读写的业务事务。

## 4. 初版 API 契约

所有 API 统一使用 JSON，统一返回结构：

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
| POST | `/api/trees` | 创建树，返回公开 ID、创建者管理凭证和阅读凭证 |
| GET | `/api/trees/:publicId` | 获取公开树信息、信封摘要和数量 |
| POST | `/api/trees/:publicId/wishes` | 访客提交祝福 |

### 创建者管理接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/trees/:publicId/manage` | 获取创建者可见的信件摘要，不返回正文 |
| DELETE | `/api/trees/:publicId/wishes/:wishId` | 删除信件 |
| PATCH | `/api/trees/:publicId/settings` | 修改收信开关等设置 |

### 收件人阅读接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/trees/:publicId/read` | 获取当前阅读者有权查看的信件正文 |
| PATCH | `/api/trees/:publicId/read/:wishId` | 标记信件已读 |

创建者管理接口使用 `Authorization: Bearer <manager-token>`；阅读接口使用 `Authorization: Bearer <reader-token>`。收集型两种凭证对应同一主体；赠送型分别发给组织者和收件人。数据库只保存凭证哈希。

## 5. 管理链接安全设计

- `public_id` 只用于公开访问，不授予管理权限。
- 创建树时生成高熵随机管理凭证和阅读凭证，只向创建者展示一次。
- 收集型的阅读凭证与管理凭证属于同一主体；赠送型为收件人生成独立阅读凭证。
- 服务端分别存储 `owner_token_hash` 与 `reader_token_hash`，不保存明文。
- 管理链接与阅读链接都使用 URL fragment 携带凭证，避免凭证进入 HTTP 请求路径、Referer 和常规服务端访问日志。
- 前端首次读取 fragment 后应尽快清理地址栏，并将 token 放入当前会话；不得写入公开树数据。
- 公开链接不授予管理或阅读权限。
- 凭证遗失时，首版不支持找回；创建流程必须提示用户妥善保存对应链接。

## 6. 数据库结构

数据库初始化文件为 `functions/api/schema.sql`，CloudBase RPC 函数为 `functions/api/cloudbase_rpc.sql`。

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

## 7. 安全与滥用控制

- 所有写操作必须由 API 服务端执行，浏览器不持有数据库高权限凭证。
- 公开写信接口限制正文长度、署名长度和请求频率。
- 对同一 IP、同一树设置速率限制；数据库只保存 HMAC 后的 bucket key。
- 正文按纯文本展示，禁止直接注入 HTML。
- 所有 API 使用 HTTPS。
- 管理凭证使用密码学安全随机数生成，并用 SHA-256 哈希存储。
- 公开树接口只返回信封摘要，不返回祝福正文。
- 删除信件采用软删除，公开接口不再返回。
- 每棵树最多 24 封信，避免无限写入和 3D 性能退化。

## 8. 分阶段实施

### M0：产品和架构基线
- [x] 明确收集型、赠送型、共创型场景。
- [x] 明确首版权限与功能边界。
- [x] 记录数据模型和 API 契约。
- [x] 开通 CloudBase 体验环境并初始化三张数据表。

### M1：后端最小闭环
- [x] 建立数据库表和索引。
- [x] 完成 Node.js API 路由与业务校验代码。
- [x] 完成 CloudBase HTTP RPC 适配层代码。
- [x] 编写 CloudBase RPC SQL 函数。
- [x] 为输入校验、凭证工具和 RPC adapter 编写基础单元测试。
- [ ] 在 CloudBase SQL 编辑器执行 `cloudbase_rpc.sql`。
- [ ] 运行后端自动化测试并修复问题。
- [ ] 部署 HTTP 云函数并验证 `/health`。
- [ ] 通过真实 API 完成创建树、写信、管理和拆信验收。

### M2：前端接入
- [ ] 创建树入口和创建流程。
- [ ] 公开树路由。
- [ ] 写信表单与提交成功状态。
- [ ] 将持久化 Wish 映射到稳定的 3D branch slot。
- [ ] 主人管理入口与拆信权限。

### M3：发布前检查
- [ ] 多浏览器和手机适配。
- [ ] 权限绕过测试、限流测试、异常输入测试。
- [ ] 数据备份与费用告警。
- [ ] 分享链接与管理链接安全检查。

## 9. 不做的事

- 不为在线功能重写现有 Three.js 场景。
- 不在前端写入数据库管理员密钥。
- 不把公开分享链接当成主人凭证。
- 不在未核对费用前启用生产付费资源。
- 不以构建成功替代真实浏览器和多人链路验收。
