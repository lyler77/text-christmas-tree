# 文字圣诞树：MVP 技术架构

> 状态：架构方向已确定；云服务开通和真实费用核对后再接入生产环境。
> 当前开发分支：`feat/3d-scene-foundation`

## 1. 当前项目现状

- 前端是 Vite + 原生 JavaScript + Three.js。
- 当前没有后端、数据库、用户身份或持久化数据层。
- 当前祝福内容和信封交互仍在前端代码中。
- 现有 3D 场景作为产品展示层保留，不为增加在线能力而重写。

## 2. 推荐架构

首版采用「静态前端 + Serverless API + PostgreSQL」：

- 前端：继续使用 Vite + Three.js，构建产物仍为静态文件。
- 前端托管：先保留现有静态站点/域名部署方式，不因增加后端而强制迁移。
- API：由云函数提供 HTTPS HTTP API。
- 数据库：PostgreSQL，保存 Tree、Wish、Invitation 等业务对象。
- 文件存储：首版不允许用户上传图片，不需要新增对象存储。
- 实时能力：首版不启用 WebSocket，页面进入/刷新时读取最新状态。

### 云服务候选：腾讯云 CloudBase

CloudBase 当前提供云函数和 PostgreSQL。首版后端采用 HTTP 云函数 + PostgreSQL 原生连接（Node.js `pg` 驱动），数据库连接信息通过函数环境变量注入；HTTP 云函数监听 9000 端口。这样不需要把管理员密钥或数据库连接信息放到浏览器。

首轮优先验证 CloudBase 的原因：
- 可以避免自行维护常驻服务器。
- API 与数据库处在同一服务体系内，减少部署和运维环节。
- PostgreSQL 适合 Tree/Wish/Invitation 之间的关系和权限查询。
- 现有 Vite 前端可以继续独立部署，只调用 API。

注意：
- CloudBase 的免费体验环境有使用限制，不能把它当作长期生产免费方案。
- CloudBase 新计费采用基础套餐与资源用量计费等规则，开通付费环境前必须核对当前套餐、资源点、数据库容量、函数调用和公网流量费用。
- 先使用可用的体验环境做验证；未确认实际账单前，不开通高规格资源、不绑定生产数据。
- 如果 CloudBase 的费用或国内访问验证不符合预期，再比较阿里云函数计算 + 数据库方案；不提前锁死厂商 SDK。

官方参考：
- CloudBase 产品能力：https://cloud.tencent.com/document/product/876/18431
- 云函数：https://cloud.tencent.com/document/product/876/46899
- HTTP 云函数编写与 9000 端口：https://docs.cloudbase.net/cloud-function/develop/how-to-writing-functions-code
- PostgreSQL 连接方式：https://docs.cloudbase.net/database/postgresql/connecting-to-postgresql
- CloudBase 新手指引与接入方式：https://cloud.tencent.com/document/product/876/56375
- 资源点与计费说明：https://cloud.tencent.com/document/product/876/140498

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
- 返回公开树信息与信封摘要，不返回信件正文。
- 接收访客祝福并校验树是否开放收信。
- 只向通过阅读凭证鉴权的请求返回信件正文。
- 创建者管理接口只返回信件摘要，允许删除信件、关闭/重新开放收信。
- 阅读者接口返回信件正文并标记已读。
- 限流、内容长度校验、错误响应和日志记录。

### 数据库负责
- 持久化 Tree/Wish/Invitation 数据。
- 通过外键和索引维护数据关系。
- 不存储 Three.js 运行时对象和模型资源。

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

## 6. 数据库初步结构

### trees
- `id` UUID PRIMARY KEY
- `public_id` TEXT UNIQUE NOT NULL
- `title` VARCHAR(80) NOT NULL
- `mode` TEXT CHECK IN ('collect', 'gift')
- `recipient_name` VARCHAR(40) NULL
- `theme` TEXT NOT NULL
- `owner_token_hash` TEXT NOT NULL（创建者管理凭证哈希）
- `reader_token_hash` TEXT NOT NULL（收件人阅读凭证哈希）
- `accepting_wishes` BOOLEAN NOT NULL DEFAULT TRUE
- `reveal_at` TIMESTAMPTZ NULL
- `created_at` TIMESTAMPTZ NOT NULL
- `updated_at` TIMESTAMPTZ NOT NULL

### wishes
- `id` UUID PRIMARY KEY
- `tree_id` UUID REFERENCES trees(id)
- `sender_name` VARCHAR(40) NOT NULL
- `content` VARCHAR(1000) NOT NULL
- `envelope_style` TEXT NOT NULL
- `branch_slot` INTEGER NOT NULL
- `is_read` BOOLEAN NOT NULL DEFAULT FALSE
- `status` TEXT NOT NULL DEFAULT 'active'
- `created_at` TIMESTAMPTZ NOT NULL

### invitations（后续里程碑）
- `id` UUID PRIMARY KEY
- `tree_id` UUID REFERENCES trees(id)
- `token_hash` TEXT NOT NULL
- `role` TEXT NOT NULL
- `permissions` JSONB NOT NULL
- `expires_at` TIMESTAMPTZ NULL
- `created_at` TIMESTAMPTZ NOT NULL

索引：
- `trees(public_id)` 唯一索引。
- `wishes(tree_id, created_at)` 组合索引。
- `invitations(tree_id)` 索引。

## 7. 安全与滥用控制

- 所有写操作必须由 API 服务端执行，不能让浏览器直接拥有数据库管理权限。
- 公开写信接口限制正文长度、署名长度和请求频率。
- 对同一 IP、同一树设置合理的速率限制；不要把 IP 永久作为用户身份。
- 对 HTML 做安全转义，正文按纯文本展示，禁止直接注入 HTML。
- 所有 API 使用 HTTPS。
- 管理凭证使用密码学安全随机数生成，并用安全哈希存储。
- 公开树接口只返回信封数量、署名（按产品设置决定是否公开）和挂点等摘要；不返回祝福正文。
- 删除信件采用软删除或保留必要审计字段，避免公开接口继续返回。
- 为树和信件设置合理的最大数量，防止无限写入和 3D 性能退化。

## 8. 分阶段实施

### M0：产品和架构基线
- [x] 明确收集型、赠送型、共创型场景。
- [x] 明确首版权限与功能边界。
- [x] 记录数据模型和 API 契约。
- [ ] 完成 CloudBase 体验环境、地域和实际计费核验。

### M1：后端最小闭环
- [x] 建立数据库表和索引。
- [x] 实现创建树、公开读取、提交祝福。
- [x] 实现创建者管理鉴权、收件人阅读鉴权、删除和关闭收信。
- [x] 为输入校验和凭证工具编写基础单元测试。
- [ ] 在真实 PostgreSQL 环境运行测试并完成 API 部署。

### M2：前端接入
- 创建树入口和创建流程。
- 公开树路由。
- 写信表单与提交成功状态。
- 将持久化 Wish 映射到稳定的 3D branch slot。
- 主人管理入口与拆信权限。

### M3：发布前检查
- 多浏览器和手机适配。
- 权限绕过测试、限流测试、异常输入测试。
- 数据备份与费用告警。
- 分享链接与管理链接安全检查。

## 9. 不做的事

- 不为在线功能重写现有 Three.js 场景。
- 不在前端写入数据库管理员密钥。
- 不把公开分享链接当成主人凭证。
- 不在未核对费用前启用生产付费资源。
- 不以构建成功替代真实浏览器和多人链路验收。
