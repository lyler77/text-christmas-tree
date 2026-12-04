# 文字圣诞树 · Text Christmas Tree

一棵可以送给别人、也可以和朋友一起填满的 3D 圣诞树。

## 产品方向

- **收集祝福**：创建自己的树，分享链接，让朋友挂上祝福，自己逐封拆阅。
- **赠送祝福**：为某个人准备一棵树，可以邀请其他人共同准备，再把阅读链接送给收件人。
- **共同创作**：后续支持邀请共同创作者，一起完成一份惊喜。

首版核心闭环：创建树 → 分享链接 → 好友写信 → 信封出现在 3D 树上 → 有权限的人拆信。

## 当前技术

- 前端：Vite + 原生 JavaScript + Three.js，构建为静态站点。
- 后端：Node.js 20.19 + Express，部署为腾讯云 SCF Web 函数（公网函数 URL）。
- 数据库：现有 CloudBase PostgreSQL，通过服务端 REST RPC 访问，不使用数据库公网连接或密码。
- 数据链路：浏览器 → SCF Web 函数 → Express API → CloudBase PostgreSQL RPC。

## 项目文档

- [产品 MVP 定义](docs/PRODUCT_MVP.md)
- [技术架构与 API 契约](docs/TECHNICAL_ARCHITECTURE.md)
- [长期视觉与交互规则](docs/DESIGN_RULES.md)
- [API 本地运行与 SCF 部署说明](functions/api/README.md)

## 本地前端开发

```bash
npm install
npm run dev
npm run build
```

## 后端开发

后端位于 `functions/api`。本地运行需要 CloudBase 环境 ID 和仅供服务端使用的 API Key。部署、环境变量和健康检查步骤见 [API README](functions/api/README.md)。

## 分支与验收

- 当前开发分支：`feat/3d-scene-foundation`
- 不擅自修改 `main` 或其他分支。
- 构建成功和代码检查不等于视觉验收成功；涉及 3D 场景的改动仍需真实浏览器验收。
