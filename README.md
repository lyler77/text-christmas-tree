# 文字圣诞树 · Text Christmas Tree

一棵可以送给别人、也可以和朋友一起填满的 3D 圣诞树。

## 产品方向

- **收集祝福**：创建自己的树，分享链接，让朋友挂上祝福，自己逐封拆阅。
- **赠送祝福**：为某个人准备一棵树，可以邀请其他人共同准备，再把阅读链接送给收件人。
- **共同创作**：后续支持邀请共同创作者，一起完成一份惊喜。

首版核心闭环：创建树 → 分享链接 → 好友写信 → 信封出现在 3D 树上 → 有权限的人拆信。

## 当前技术

- 前端：Vite + 原生 JavaScript + Three.js
- 后端：独立 Node.js API，准备部署为 CloudBase HTTP 云函数
- 数据库：PostgreSQL
- 现有 3D 场景保留为展示和交互层，在线能力通过 API 加载和保存树、信件数据。

## 项目文档

- [产品 MVP 定义](docs/PRODUCT_MVP.md)
- [技术架构与 API 契约](docs/TECHNICAL_ARCHITECTURE.md)
- [长期视觉与交互规则](docs/DESIGN_RULES.md)
- [API 本地运行与部署说明](functions/api/README.md)

## 本地前端开发

```bash
npm install
npm run dev
npm run build
```

## 后端开发

后端位于 `functions/api`，需要 Node.js 20+ 和 PostgreSQL。运行步骤见 [API README](functions/api/README.md)。

## 分支与验收

- 当前开发分支：`feat/3d-scene-foundation`
- 不擅自修改 `main` 或其他分支。
- 构建成功和代码检查不等于视觉验收成功；涉及 3D 场景的改动仍需真实浏览器验收。
