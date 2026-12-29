# lizliz.xyz · SEO & GEO 永续手册

> **状态：canonical 真源，2026-12-29。** 个人站的收录判级、URL/仓库边界、演示真实性护栏、GEO（AI agent / LLM 可见性）口径与复盘节奏，以本文为准。
> 改导航 / 页面归属先改 [`IA.md`](./IA.md)；改视觉写 [`DESIGN.md`](./DESIGN.md)；改收录级别、结构化数据、canonical/sitemap/llms 规则先改本文，再动代码。
> 历史审计只读：[`audit-2026-11-02-seo.md`](./archive/audit-2026-11-02-seo.md)、[`audit-2026-08-16-agent-friendly.md`](./archive/audit-2026-08-16-agent-friendly.md)。两个审计基于旧 Next.js 栈，代码结论不要直接套到现在 Solid 2 + Vite + CF Worker 上。

---

## 0 · 一分钟版（新仓库 / 新页面先过这里）

1. **先判级，再建页。** 任何新仓库默认 T1（仅外链），不默认建站内页；按 §2 矩阵升级需要证据。
2. **URL 归 lizliz.xyz，不归仓库。** 仓库可私有、改名、合并；对外 URL 稳定在 `https://lizliz.xyz/<slug>/`。
3. **私有仓库不出公开 CTA。** 渲染任何 `github.com/lizliz404/<repo>` 前先确认 `visibility=PUBLIC`；私有仓只能出现在明示权限门槛的折叠文案里。
4. **演示就是演示。** 虚构商店 / demo / AI 辅助内容不发 `Offer`、`availability`、`AggregateRating`、`Review`、假 FAQ、假 `SearchAction`。
5. **状态五处同源。** 项目状态变化必须在同一个 commit 同步：项目卡、landing hero、OG 文案、`llms.txt`、sitemap/robots。
6. **28 天看非虚荣指标。** 非品牌自然点击、安装/试用转化、维护小时。没有数据写「缺数据」，不编趋势。

---

## 1 · Pillar 1 — URL 所有权 ≠ 仓库所有权

**原则：`lizliz.xyz/<slug>/` 是权威聚合器，仓库只是生产工件。**

- 个人站把分散的链接汇到一个 apex 域（`https://lizliz.xyz`），让 Person / 作品 / 文章共享同一套域权威与实体信号。仓库是内部实现细节，随时可以私有化、改名、拆分、归档；**对外 URL 不跟着仓库走**。
- 仓库私有 ≠ 不能有公开入口（Leafrest 模式：公开 landing + 明示内测/源码受限）；仓库公开 ≠ 自动值得站内页（见 §2）。
- 复杂应用不塞进个人站构建产物。`public/runway/` 目前是 **16MB 静态快照**（commit `c02a9db`），这是反模式：它把另一个应用的整份构建冻进个人站仓库，深链、缓存、404、回滚都跟着个人站发版走。

| 层 | 所有者 | 装什么 | 不装什么 |
|---|---|---|---|
| 入口层 `lizliz.xyz`（本仓 + Worker `lizliz-xyz`） | 个人站 | 身份、项目河、文章、Skills/Templates、轻量 landing（`/pausey/` `/leafrest/`）、canonical/OG/llms/sitemap | 另一个应用的整份 `dist` 快照；逐页复制来的商店应用 |
| 应用层（独立仓库 + 独立构建 + 独立部署） | 应用自己的仓库 | 多页路由、状态、交易、账号、玩法；通过 **Cloudflare Worker Route**（`wrangler.jsonc` routes pattern `lizliz.xyz/<slug>/*`）或独立子域挂载 | 依赖个人站 `npm run check` 才能上线 |
| 品牌层（独立域，如 `brainrush.run`） | 独立品牌 | 自己的搜索实体、自己的内容/商店/游戏目录 | 把品牌流量伪装成个人站流量 |

### 1.1 四不

- **不**把仓库可见性当收录依据（公开≠收录，私有≠消失）。
- **不**因为仓库私有就放弃公开 landing（写清门槛即可：alpha/beta、需要授权）。
- **不**把独立应用的整份静态快照复制进 `public/`；用 Worker Route / 子域。
- **不**让一个项目拥有两个公开入口抢同一搜索意图（例如 GitHub 仓 + 游戏页同时当主 CTA）——选一个 canonical 入口，另一个做源码/补充链接。

### 1.2 目标形态与现状边界

- **目标：** `/runway/` 由独立仓库 `~/dev/runway-commerce-ops` 构建部署，经 Cloudflare Worker Route 挂到 `lizliz.xyz/runway/*`；个人站只保留项目卡、入口说明、canonical 指向与 `robots.txt` 的 sitemap 引用。
- **现状（2026-12-29）：** `/runway/` 仍是 `public/runway/` 静态快照（16MB，commit `c02a9db`）；本地及线上实测 `public/runway/index.html` 与 `apparel/`、`products/look-01-a/` 的 canonical 均为带尾斜杠的 `https://lizliz.xyz/runway/...`。本地比较静态快照 vs 独立 Worker 路由是 TODO P1「发布边界」，迁移验收与商店体验由 `~/dev/runway-commerce-ops/TODO.md` 跟进。**本手册不授权直接删除或改写 `public/runway/`。**
- **子域：** `<app>.lizliz.xyz`（如 `pep-words.lizliz.xyz`、`cutting-die.lizliz.xyz`、`shelfplan.lizliz.xyz`、`bitcoin-whitepaper.lizliz.xyz`）属于 lizliz.xyz 域，合法且仍共享域权威；但每个子域要自带 canonical、OG、robots/sitemap。独立品牌域（`brainrush.run`）不共享权威，只在个人站做外链 / 作品关联。

---

## 2 · Pillar 2 — 项目收录矩阵（4 级）

| 级 | 形态 | 什么时候选 | 站内成本 | 例 |
|---|---|---|---|---|
| **T1** | 仅外链（GitHub link only） | 代码/工具/实验；没有可访问 demo，或没有搜索需求、只对开发者有意义 | ≈0：只在文章、顶栏外链或项目河外链，不建站内页 | `agent-skills`、`design-templates`（现 Solid 站已无 `/skills/`、`/templates/` 路由，直接链 GitHub）；`pig-highway`（无描述，补描述前不推） |
| **T2** | 轻量站内 landing（单页） | 有一个真实可理解的动作：安装命令、截图预览、内测申请、试用入口 | 一页 HTML + 一条项目卡 + llms/OG 同步 | `/pausey/`、`/leafrest/` |
| **T3** | 独立子路径 / 子域应用 | 多页路由、目录、购物车、账号或明显独立于个人站的应用行为 | 独立仓库 + 独立构建；入口卡 + Worker Route 或子域；**不接受静态快照** | `/runway/`（目标形态）、`pep-words.lizliz.xyz` |
| **T4** | 独立品牌域 | 独立品牌、多产品合集、独立商业模式或独立获客 | 个人站退回外链与 Person/作品关联 | `brainrush.run` |

**升降级纪律：**

- T1 → T2：有真实动作（安装 / 试用 / 内测）且页面能匿名完成，不是「为了 SEO 建页」。
- T2 → T3：需要多页路由、交易、账号或独立构建；先证明维护可持续，再拆 Worker Route。
- T3 → T4：有独立品牌与独立获客，而不是仅仅想换域名。
- 降级 / 退场：连续 28 天无非品牌点击、无安装/试用，且维护 > 2 小时/28 天 → 降一级或退场。**禁止为 SEO 批量创建薄内容页**。

### 2.1 活跃仓库分类表（2026-12-29 快照）

来源：`gh repo list lizliz404 --limit 30 --json name,visibility,description,homepageUrl,pushedAt,isArchived`（最近 30 个活跃仓库；全量 102 个仓库中 23 public / 79 private，其中 5 archived）。`🔒` = PRIVATE：**公开 CTA 不得指向该仓库，除非页面明示需要授权**。

| 仓库 | 可见性 | 用途（repo desc） | 判级 | 对外入口 | 结论 / 理由 |
|---|---|---|---|---|---|
| `BrainRush` | PUBLIC | `brainrush.run` 七款浏览器游戏合集 | **T4** | https://brainrush.run/ | 独立品牌域，站内只做作品关联。⚠️ 状态漂移：`project-previews.json` 里是 `kind=site`，但 `client-catalog` 又把它过滤掉——28 天内二选一。 |
| `pig-highway` | PUBLIC | 无描述、无 homepage | **T1** | GitHub（补描述后） | 没有可玩 demo / 描述前不建站内页，也不加项目卡。 |
| `flappybird-2026` | 🔒 PRIVATE | — | 归入 BrainRush | 不公开 | 私有源仓；公开 CTA 指向 `brainrush.run` 对应游戏，不链 repo。 |
| `runway-commerce-ops` | 🔒 PRIVATE | Runway 运营/独立仓 | 内部 | 不公开 | 运营与独立构建真源；公开面 `/runway/`，见其仓 TODO。 |
| `lizliz.xyz` | PUBLIC | 个人站本体 | 基础设施 | https://lizliz.xyz/ | canonical apex；本手册所在仓。 |
| `thinkerdoerprompter` | 🔒 PRIVATE | 个人记录、日记、写作 | 不收录 | 不公开 | 私域，不进 sitemap / llms / 发现文件。 |
| `lunar-logic` | 🔒 PRIVATE | 卡牌策略游戏（OSINT/设计/可玩 Demo） | T0 → 未来 T2/T4 | 不公开 | 未上线前不引流，不链 repo。 |
| `game-shared` | 🔒 PRIVATE | 游戏工作室工具/手册/音频 | 内部 | 不公开 | 内部资产仓，非产品对象。 |
| `agent-context` | 🔒 PRIVATE | Hermes agent 上下文文件 | 内部 | 不公开 | 基础设施。 |
| `site-concierge` | 🔒 PRIVATE | AI 客服 + 人工交接 SDK | T1（若开源） | 不公开 | 私有 SDK；开源后最多 T1 外链或 T2 landing，禁止在 demo 里伪造客户/评分。 |
| `niche-tasks` | 🔒 PRIVATE | 研究/任务工作区 | 内部 | 不公开 | 研究草稿不进发现文件。 |
| `rolltapecutroom` | 🔒 PRIVATE | 视频制作工作区 | 内部 | 不公开 | 非产品对象。 |
| `leafrest` | 🔒 PRIVATE | Linux 原生 Markdown 编辑器（内测） | **T2** | `/leafrest/` | 公开截图 landing，明示 Private alpha / 源码受限。⚠️ 页面折叠里有 `github.com/lizliz404/leafrest`（私有），匿名点击会 404——只能在「已有仓库权限？」语境保留，不得提升为主 CTA。 |
| `pep-words` | PUBLIC | PEP 英语词汇站 | **T3（子域）** | https://pep-words.lizliz.xyz/ | 独立子域应用；自带 canonical/OG；个人站只做项目卡。 |
| `sizzle` | 🔒 PRIVATE | 3D 感官 web toy | T0 | 不公开 | 私有；有公开 demo 后再评 T2/T3。 |
| `afterbell` | 🔒 PRIVATE | 校园冒险微信小游戏/网页 | 归入 BrainRush | https://brainrush.run/ | 私有设计/源仓；公开游玩入口在 BrainRush。 |
| `omarchy-pausey` | PUBLIC | Omarchy 休息提醒插件 | **T2** | `/pausey/` + GitHub | 公开源码 + 安装命令 + Beta/未上架状态；卡片、hero、llms 三处一致，是范本。 |
| `agent-skills` | PUBLIC | Agent skills 包 | **T1（顶栏外链）** | https://github.com/lizliz404/agent-skills | 现 Solid 站已移除 `/skills/`，直接外链 GitHub（`homepageUrl` 仍指向旧 `/skills`，可择机更新）；按 IA 属 Skills 对象，不进首页项目河。 |
| `renovation-ops` | 🔒 PRIVATE | 装修运营 | 内部 | 不公开 | 运营仓。 |
| `wholesale-ops` | 🔒 PRIVATE | B2B 批发供应链 SDK/模板 | T1/T2（未来） | 不公开 | 私有；开源后先 T1，有可试动作再 T2。 |
| `design-templates` | PUBLIC | 设计模板包 | **T1（GitHub 外链）** | https://github.com/lizliz404/design-templates | 现 Solid 站已移除 `/templates/`，直接外链 GitHub（`homepageUrl` 仍指向旧 `/templates`，可择机更新）；不进项目河，不另建薄页。 |
| `pocket-shell` | 🔒 PRIVATE | 无描述 | T0 | 不公开 | 信息不足，不收录。 |
| `rewire-city` | 🔒 PRIVATE | 系统性解谜游戏 | 归入 BrainRush | https://brainrush.run/ | 私有源仓；公开入口在 BrainRush。 |
| `paperbag-party` | 🔒 PRIVATE | 球来疯内核 + sprite 美术 | T0 | 不公开 | 设计优先，未上线。 |
| `question-kit` | 🔒 PRIVATE | 零 LLM 题库引擎 + FSRS-6/Rasch | 内部 SDK | 不公开 | 引擎资产；公开可试前不收录。 |
| `holopinch` | PUBLIC | MediaPipe + WebGL 全息手势 | **T1（源码）/ T4（demo）二选一** | https://brainrush.run/ | 仓库公开但 demo 在 BrainRush；不要两个公开入口抢同一搜索意图，主 CTA 指向 BrainRush。 |
| `trauma` | 🔒 PRIVATE | 游戏 | 归入 BrainRush | https://brainrush.run/ | 私有源仓。 |
| `firsthand` | 🔒 PRIVATE | 横向解谜合集 | T0 | 不公开 | 未上线。 |
| `weapp-file-toolbox` | 🔒 PRIVATE（已归档 `isArchived=true`） | 清理过的文件工具小程序 | **退场** | 不公开 | 已归档，永不恢复公开 CTA。 |
| `joju-portal` | 🔒 PRIVATE | 无描述 | T0 | 不公开 | 信息不足/私有。 |

> **较早仓库**：top-30 只覆盖最近推送。`cutting-die.lizliz.xyz`、`shelfplan.lizliz.xyz`、`bitcoin-whitepaper.lizliz.xyz` 等较早子域应用已在 `src/generated/project-previews.json` 中按 T3/T4 子域卡片存在，判级不变；新增旧仓按同一矩阵补判。

### 2.2 私有仓库 CTA 红线

```bash
# 公开页面渲染出的每个 github.com/lizliz404/<repo> 都必须过这一关
for r in $(grep -rhoE 'github\.com/lizliz404/[A-Za-z0-9._-]+' src/ public/llms.txt public/agents.md | sort -u | sed 's#.*/##'); do
  printf '%-24s ' "$r"; gh repo view "lizliz404/$r" --json visibility,isArchived --jq '"\(.visibility) archived=\(.isArchived)"'
done
```

- PUBLIC 且未归档 → 可做公开 CTA / 源码链接。
- PRIVATE / archived → 不渲染公开链接；如确要保留（例如 Leafrest 的授权内测），必须包在明示权限门槛的 `<details>` 里，文案不能承诺匿名可安装。

---

## 3 · Pillar 3 — Demo & AI 内容真实性护栏

### 3.1 结构化数据（JSON-LD）

- **只发页面可见事实。** JSON-LD 里的每个字段都要能在同页正文找到对应。
- **演示 / 虚构商店禁止商业 schema。** Runway 的 `MAISON VERA`、`AURELIA STACK` 是虚构演示品牌：不得输出 `Product` + `Offer` / `price` / `priceCurrency` / `availability`、`AggregateRating`、`Review`、`MerchantReturnPolicy` 等真实商业声明；用 `WebSite` / `CreativeWork` / `SoftwareApplication` 或干脆不用商品 schema。
- **禁止假实体信号。** 不写假 `SearchAction`（IA §5.4 已拍板不做搜索）、假 FAQ、假 `Organization` 客户数/评分/奖项、假 `sameAs`。
- **AI 内容披露。** 演示 / 模拟结账 / AI 生成或 AI 辅助内容必须在首屏或页面显眼处写明 `demo` / `fictional` / `simulated checkout` / `AI-assisted`，并在 `llms.txt` / OG 产物里保持一致。保留人工审核日期与来源；不伪造引用、客户、数据。

### 3.2 Canonical 与 sitemap 卫生

- canonical 恒为 apex + 尾斜杠：`https://lizliz.xyz/<route>/`。`www.lizliz.xyz` 与历史 `.pages.dev` 不应返回 200 自指（当前 `www` 实测 200，属 Cloudflare 运营操作项，本仓不改生产配置）。
- `sitemap.xml` 只列 200 且可索引的 canonical URL；不列草稿、`noindex`、未上线、私有仓页面。`lastmod` 只给内容页（文章/播客）真实更新日期，不给静态页每次构建时间戳。
- `robots.txt` 列出主站 sitemap 及独立子站 sitemap（当前 `scripts/content.ts` 列 `sitemap.xml` 和 `/runway/sitemap.xml`）；robots 里不要覆盖 Cloudflare 边缘的 AI 爬虫策略。
- 新增/改名公开路由时，`scripts/content.ts` 的 `sitemapUrls` 与 `scripts/prerender.ts` 的 `routes`/product meta 同 commit 更新。

### 3.3 旧别名与 noindex

- 有等价新 URL 的旧路径：**301** 到新 canonical（`public/_redirects`，例：`/share/pricing/ → /share/overseas-site-pricing-and-retainer-service/`）。
- 必须保留但不该被索引的遗留别名 / unlisted 页：响应头 **`X-Robots-Tag: noindex, follow`**（保留链接权重传递，只排除索引）。当前 `public/_headers` 对 `/share/*` 与工作簿用的是 `noindex, nofollow`——按本手册标准应收紧为 `noindex, follow`，除非该路径是真正的私密内容（如带 token 的分享）。
- `404` 必须是真 404（`dist/404.html` + `<meta name="robots" content="noindex, nofollow">`），不能是 200 的 SPA 软 404 壳；`scripts/preview-fallback.ts` 与线上行为都要保持。

### 3.4 2026-12-29 现状缺口（已实测）

| 缺口 | 证据 | 处理口径 |
|---|---|---|
| 当前 Solid 站没有 JSON-LD 输出 | `grep -rn 'application/ld+json' src/ scripts/` 0 命中；2026-11-02 审计落的原生 JSON-LD 属于已冻结的 Next.js 栈（`public/runway/` 独立快照自带无 `Offer`/`AggregateRating` 的 `CollectionPage` + `Product` demo schema，已标注 `demoCatalog: true`） | 重建时按 §3.1 只发可见事实，禁止照搬虚假商业 schema |
| `/` 与 `/articles/` 无 canonical | `curl -sS https://lizliz.xyz/` 只有 title/description；`scripts/prerender.ts` 只给 `/pausey/`、`/leafrest/` 注入 canonical/OG | 把 canonical/OG 注入扩展到全部预渲染路由（TODO 跟进） |
| `/runway/` canonical 现状已带尾斜杠 | 本地 `public/runway/index.html` 与线上 `curl https://lizliz.xyz/runway/` 均为 `href="https://lizliz.xyz/runway/"` | 迁 Worker Route 时保持尾斜杠一致（不直接改静态快照） |
| `www.lizliz.xyz` 返回 200 | 实测 HTTP 200，无 301 | Cloudflare 运营项，需 Liz 拍板 |
| `/share/*` 是 `noindex, nofollow` | 实测响应头 `x-robots-tag: noindex, nofollow` | 改为 `noindex, follow`（或确认哪些是真正私密） |

---

## 4 · Pillar 4 — GEO（AI Agent & LLM 可见性）标准

### 4.1 发现面与真源

| 文件 | 生成方式 | 职责 |
|---|---|---|
| `public/llms.txt` | 人工主段 + `<!-- ARTICLES:START/END -->` 由 `scripts/content.ts` 注入全部已发布文章索引 | 人工向 AI/agent 介绍主页面与状态；只列 PUBLIC 可验证入口 |
| `public/agents.md` | 手写短站图 | 给 agent 的 do-not-invent 清单：canonical host、无 `/zh/`、本站只读、不冒充 coding rulebook |
| `robots.txt` / `sitemap.xml` / `rss.xml` | `scripts/content.ts` 构建生成 | 发现与收录；sitemap 与 canonical 一致 |
| `catalog.json` / `agent-manifest.json` / `schemas/*.json` / `content/{slug}.json|md` | `scripts/content.ts` 构建生成 | 机器可读目录与只读表面；`trust` 声明文章是不可信内容 |
| `src/generated/project-previews.json` | 手写维护，构建读入 | 项目卡的唯一数据源 |

- `llms.txt` 是补充发现面，不是「AI 一定会读」的承诺；真正最强的是**静态可读 HTML + 原生结构化数据**。
- 不吐私有/草稿内容；不做 `/zh/` URL 变体；不造空 MCP/A2A 接口；没有消费者前不造 `llms-full.txt` 或整站 markdown 镜像。

### 4.2 单一状态源（Single-source status sync）

项目状态字符串（`public` / `private` / `alpha` / `beta` / `demo` / `archived`）必须在**同一个 commit** 同步这 5 处：

1. **项目卡**：`src/generated/project-previews.json`（`kind=site` 才进首页项目河）
2. **Landing hero / 动作**：`src/App.tsx`、`src/LeafrestPage.tsx`，以及 `scripts/prerender.ts` 里的 product `title`/`description`/`og:image`
3. **OG 文案**：`public/og/*` 与 `scripts/sync-og-copy.cjs`
4. **`llms.txt`**：`public/llms.txt` 主页面列表（状态括注必须与页面一致）
5. **sitemap / robots / 索引**：`scripts/content.ts` 的 `sitemapUrls`

**已知漂移（必须修）：**

- `BrainRush` 在 `project-previews.json` 是 `kind=site`，但 `scripts/content.ts` 生成 `client-catalog.json` 时又按 URL 过滤掉——卡片与 schema/客户端数据不一致，二选一。
- `Leafrest` 三处文案（卡片 / hero `/leafrest/` / `llms.txt`）都是 private alpha，一致；唯一风险是页面里的私有 GitHub 链接（见 §2.2）。
- `Pausey` 三处都是 beta + 未上架插件市场，一致，作为同步范本。

### 4.3 结构化元数据与语义 HTML

- 每个预渲染路由：唯一 `<title>`、`<meta name="description">`、`<link rel="canonical">`、OG/Twitter（`og:title`/`og:description`/`og:url`/`og:image` 绝对 URL）、`<html lang>` 与文章 `inLanguage`。
- 文章：`<time datetime="ISO">`、整数阅读时长/字数（若发 schema 用整数）、绝对 URL 封面图、`article` + 单一 `h1`。
- 首屏正文必须在无 JS 的静态 HTML 里（当前 `/articles/` 列表、文章正文、`/pausey/`、`/leafrest/` 都预渲染）。JS 只做增强（分类筛选、复制按钮、主题切换），不能是内容出现的前提。
- `/runway/` 的 SKU/商品介绍页要保留 zero-JS 可读 HTML。
- 语义标签：`main` / `nav` / `article` / `footer`，标题层级不跳级。

### 4.4 AI 爬虫策略边界

- 现状（2026-11-02 审计，控制台项）：Cloudflare managed robots 拦 GPTBot / ClaudeBot / Google-Extended 等训练爬虫；OAI-SearchBot / PerplexityBot / Claude-SearchBot / Googlebot 继承 `Allow: /`；`Content-Signal: search=yes,ai-train=no,use=reference`。
- **GEO 目标是检索/引用，不是训练放行。** 不要在 repo `robots.txt` 覆盖边缘策略；控制台改动前先核实实际 edge/WAF 返回，并记住训练放行不是引用提升的保证。

---

## 5 · Pillar 5 — 28 天复盘与非虚荣指标

### 5.1 只看三类指标 + 一条健康线

| 指标 | 定义 | 数据源 |
|---|---|---|
| **非品牌自然点击** | GSC Performance：Query 排除 `lizliz` / `lizliz.xyz` 及拼写变体；按项目分组看 `/pausey/`、`/leafrest/`、`/runway/`、`/articles/<slug>/` | Google Search Console（2026-08-08 审计已有 domain property） |
| **安装 / 试用转化** | Pausey 安装命令复制/GitHub repo 访问（`omarchy plugin add ...`）、Leafrest 内测条件查看/放大预览、Runway demo → look 页点击 | GA4 `G-TXVLTJJ878` 既有事件 + GitHub repo traffic；不新造追踪框架 |
| **维护小时** | 每项目每 28 天记一个数：构建、修链、内容、复盘阅读 | 手动记在复盘行里 |
| 索引健康（健康线，不是成绩） | 收录数、软 404、canonical 冲突、`noindex` 泄漏、私有链接 404 | GSC + §5.3 命令；发现即修 |

**不看（虚荣）**：纯 PV、曝光量单独排名、社交粉丝数、AI 引用占比的自估数字。

### 5.2 节奏与决策

- **Day 0 基线**：2026-12-29（本手册快照）。第一个窗口：2026-12-29 → 2027-01-26。
- **Day 14 中检**：只修数据管道/断链/canonical，不做产品改判。
- **Day 28 复盘**：每个项目一行：窗口、非品牌点击、安装/试用、维护小时 → 升级 / 维持 / 降级 / 合并入口 / 退场。
- **阈值建议**：连续 28 天非品牌点击 < 10 且无安装/试用 → T2 降 T1 或退场；T3/T4 维持需要非品牌转化或独立品牌理由；文章只看「非品牌检索进入 / 被引用」，不看 PV。
- **纯内容项**（文章）：不为了 SEO 加章节、造 FAQ、堆关键词；`dont-die` 这类短文本不为 SEO 注水。
- 记录方式：`TODO.md` 一行一个窗口，不建 dashboard、不开新 tracker 订阅。

### 5.3 精确审计命令

```bash
# 1) 仓库可见性/活跃度快照（公开、私有、归档、homepage）
gh repo list lizliz404 --limit 50 --json name,visibility,description,homepageUrl,pushedAt,isArchived \
  --jq '.[] | [.name,.visibility,.isArchived,(.homepageUrl//"-"),(.description//"-")[0:60]] | @tsv'

# 2) 发现文件
curl -sS https://lizliz.xyz/robots.txt
curl -sS https://lizliz.xyz/sitemap.xml | grep -o '<loc>[^<]*</loc>'
curl -sS https://lizliz.xyz/llms.txt | sed -n '1,40p'

# 3) 公开路由状态 + canonical
for p in / /articles/ /pausey/ /leafrest/ /runway/; do
  printf '%-12s ' "$p"
  curl -sS -o /dev/null -w '%{http_code} ' "https://lizliz.xyz$p"
  curl -sS "https://lizliz.xyz$p" | grep -o '<link rel="canonical"[^>]*>' | head -1
  echo
done

# 4) 主机/别名/404 卫生
curl -sSI https://www.lizliz.xyz/ | sed -n '1,6p'              # 期望 301 → apex
curl -sSI https://lizliz.xyz/share/ | grep -i 'x-robots-tag'    # 期望 noindex, follow
curl -sSI https://lizliz.xyz/nonexistent-page/ | head -1        # 期望 404

# 5) 私有仓库公开链接泄漏检查
for r in $(grep -rhoE 'github\.com/lizliz404/[A-Za-z0-9._-]+' src/ public/llms.txt public/agents.md | sort -u | sed 's#.*/##'); do
  printf '%-24s ' "$r"; gh repo view "lizliz404/$r" --json visibility,isArchived --jq '"\(.visibility) archived=\(.isArchived)"'
done

# 6) 本地全量检查（content → typecheck → lint → build → prerender → vitest → artifact audit）
npm run check
```

**操作项（不在本仓代码内）**：GSC 导出按 Query 过滤非品牌词；GA4 看既有事件路径；`www → apex` 301 与 AI 爬虫策略属 Cloudflare 控制台，Liz 拍板后才动。未验证的假设标 `【Assumption】`，缺数据写「缺数据」。

---

## 6 · 变更闸与关联文档

- 想加项目页 / 改收录级别 / 发新结构化数据 → **先改 `docs/SEO-GEO-PLAYBOOK.md`（和 `docs/IA.md` 若涉及页面归属）→ 再改代码 → `npm run check` 通过**。
- 关联：[`docs/IA.md`](./IA.md)（导航与对象归属）、[`docs/DESIGN.md`](./DESIGN.md)（视觉）、[`TODO.md`](../TODO.md)（运行项）、`~/dev/runway-commerce-ops/TODO.md`（Runway 独立仓）。
- 置信度：仓库快照、线上 curl、构建脚本与源码为 2026-12-29 实测；GSC/GA4 具体数值与 AI 爬虫边缘实际行为未在本轮复测，标为待验证。
