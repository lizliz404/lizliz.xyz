# LizLiz 个人站

## 设计基线

- **宽度指内容净宽**。首页与长文从 712px 加宽到 768px，产品展示页上限 1040px。常规每侧留 24px，600px 及以下留 20px。页头、正文、页脚文字共用同一条内容边。参考 [间距模板](https://github.com/lizliz404/design-templates/blob/main/templates/spacing-audit-checklist.md)。
- **两种主题都服务于长时间阅读**。参考 [色彩与表面研究](https://github.com/lizliz404/design-templates/blob/main/templates/design-color-surface-preferences.md) B 带。暖纸与暖炭灰都避免极端黑白。颜色以 src/global.css 为准，具体值可以根据实际体验调整。
- **场景可以独立选择**。海岸是保留资产。当前亮色默认落日海岸，暗色默认月下城市列车。未来可以有完全不同的构图、题材和互动。用 wl.do 比较画面层次，不照搬题材。

## 待办与验收

> SEO / GEO 收录判级、演示真实性护栏、GEO 口径与 28 天复盘命令见 [docs/SEO-GEO-PLAYBOOK.md](docs/SEO-GEO-PLAYBOOK.md)（2026-12-29 真源）。

- [ ] **P0 阅读复核**。用同一篇中文长文、英文段落和代码块，在明亮和昏暗环境下分别读。记录刺眼、字边发晕、换行找不到下一行、次级信息难辨的具体位置。在 320、390、768、1280、1440、1920px 检查内容净宽、两侧对齐、表格和代码溢出。避免为扩大边距而收窄正文。
- [ ] **P0 页脚与主题**。对比日夜截图，检查字标、前中后景、换景按钮、低动态偏好和滚动停止后的负载。评估长文中是否要进一步减少动态干扰。标明哪些选择适合长期保留，哪些只适合作为可选资产。
- [ ] **P1 产品介绍页**。核对 Leafrest 内测权限与 Pausey 安装路径。验证匿名访问首屏是否能理解产品、看到实际效果、完成一个有效操作。状态变化同步项目卡、正文、分享摘要和 llms.txt。
- [x] **P1 项目取舍与 SEO（判级框架）**。已用 gh repo list lizliz404 查最近 30 个活跃仓库，按用户用途、公开状态与搜索需求分级，固化为 playbook §2 的 4 级矩阵 + 分类表 + 私有仓库 CTA 红线；不批量创建薄内容页。
- [ ] **P1 28 天复盘（数据补齐）**。按 playbook §5 记 2026-12-29 基线，对比两个 28 天窗口的非品牌点击、安装或试用和维护小时；缺数据单独列出。首轮窗口 2026-12-29 → 2027-01-26。
- [ ] **P1 SEO 技术补齐**。按 playbook §3.4：全预渲染路由补 canonical/OG、原生 JSON-LD（只发可见事实）、`/share/*` 改 `noindex, follow`、BrainRush 卡片与 client catalog 二选一；`agent-skills`/`design-templates` 的 GitHub `homepageUrl` 仍指向旧 `/skills`、`/templates` 可择机更新。`www → apex` 与 AI 爬虫策略属 Cloudflare 控制台，需 Liz 拍板。
- [ ] **P1 发布边界**。保留 /runway/ 地址，在本地比较当前静态快照与独立 Worker 路由。核对深链、资源路径、缓存、404、canonical、站点地图和回滚成本。个人站负责入口与路由，商店体验与独立构建由 ~/dev/runway-commerce-ops/TODO.md 跟进。

## 可直接派工的 Prompt

> 在 ~/dev/lizliz.xyz 先读 TODO.md、docs/DESIGN.md 和当前 git diff，保留未提交修改。先完成 P0 阅读和页脚复核，再整理近期项目的收录决策。以同一篇长文的日夜截图和实际行宽为证据。用隔离浏览器 :9223，运行 npm run check。只改个人站源文件，Runway 专项见独立仓 TODO.md。交付已验证的变化、剩余问题和收益最高的一项后续工作。不要提交、推送、改仓库可见性或生产配置。
