# MapYourStars 开发与发布交接

- 站点为 https://mapyourstars.com/ ，源码在GitHub 仓库 https://github.com/HLong93/mapyourstars 。Cloudflare Pages 项目为 `mapyourstars`。
- 开发可以继续。先用 `git status --short --branch` 确认工作区，保留其他人未提交的修改。多人开发时使用独立工作树或分支。
- 完成后执行 `npm test` 和 `npm run build`，交接改动范围、测试结果及待确认事项。未经站点负责人明确安排，开发任务到此为止，不要自行合并或推送到 `main`。
- 正式发布由发布负责人统一处理。推送到 `main` 或在 `main` 手动运行 [Pages 工作流](https://github.com/HLong93/mapyourstars/actions/workflows/pages.yml) 将在测试和构建成功后发布到现有 Pages 项目。PR 只运行验证。其他分支和本地保存不会自动上线。
- 仓库变量 `CLOUDFLARE_ACCOUNT_ID`、发布开关 `PAGES_DEPLOY_ENABLED` 和 Actions 密钥 `CLOUDFLARE_API_TOKEN` 由发布负责人维护。密钥和本机配置不可提交。前端的 `VITE_*` 变量会公开给访客。
- 山海司用于同步项目、域名和仓库信息。当前生产域名指向 `mapyourstars.pages.dev`，请保留该绑定，避免另行切换到 Worker 路由或用平台草稿覆盖现有代码。
- 判断上线请核对 GitHub Actions 的生产作业、Cloudflare Pages 部署记录及正式域名的 HTTPS 资源。仓库绑定或本地测试成功均不足以证明新版已上线。
