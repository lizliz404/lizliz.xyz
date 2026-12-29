# lizliz.xyz 技术栈选型判决 — 2026-11-12

- **判决：留 Next.js `output:"export"` + CF Pages Git，不迁栈。** 形态不变；立即做减重清单（§6），设翻案信号（§5）。
- **独立复核结论：与 `docs/archive/audit-2026-08-16-stack.md` 和 design-templates pack 的 `site-stack-decision.md` §7 演绎同向。** 一致不是复述——本次重跑了取证，发现两处前作事实有误（§4），并补上了前作没量化的真实成本（§3）。核心判据（无写路径、迁移成本>收益、i18n 最贵）经独立核对仍然成立。
- **口径**：agent-friendly/human-friendly 作为站点正交项已剥离（llms.txt、agents.md、.md 镜像不计入）。下文「agent 语料最厚」只作为**维护成本**输入——维护者是 Liz + agent，栈的 agent 维护性属于"维护者是谁/长期维护成本"，不是站点友好度加分。
- **关联文档**：`docs/archive/audit-2026-08-16-stack.md`（前次栈审计，同结论；本文补量化证据与 6 个月行动项）。

---

## 1 · 站点真实需求画像（实测，非复述）

| 维度 | 实测事实 | 证据 |
|---|---|---|
| 站型 | 内容站 + 少量定制交互页。44 篇 MD 文章、1 个 podcast、1 个 workbook、skills/templates 数据驱动展示、5 个 bespoke share 提案页（React/TSX，trade-fairs 页挂 FairExplorer 岛） | `content/`、`src/app/` 12 路由、59 个静态页 |
| 写路径 | **零。** 无 route.ts / middleware / actions / 'use server' / api 目录；share/ 全部是 commit 进仓的静态产物 | `find src` + grep 全零命中 |
| 服务端需求 | **零。** `output:"export"` + `trailingSlash` + `images.unoptimized`；SSR/RSC 流/ISR/next-image 全未用 | `next.config.ts` |
| 交互密度 | 25 个 `'use client'` 文件，但分布是 chrome 级（TopBar/i18n/ReadingProgress/Heatmap/Marquee/shader 背景）+ 单页岛（FairExplorer），不是 app 级 | `grep -rln "use client" src/` = 25；`next/dynamic` 仅 1 处 |
| i18n | client-side overlay（LangProvider context + boot script 防闪），canonical 是英文 HTML，无 `/zh/` 路由 | `src/i18n/index.tsx`、`out/agents.md` |
| 内容管线 | 手糊但紧凑：gray-matter + react-markdown，`src/lib/*` 全管线合计 ~1,056 行 | `src/lib/articles.ts` 等 |
| 构建 | **`next build` 实测 7.5s**（compile 1.9s / TS 2.7s / 59 页生成 707ms，Turbopack，15 workers） | 本次实跑 |
| 部署 | CF Pages Git；`public/_headers`、`_redirects`；无 wrangler/functions/D1 | repo 根 |
| 维护者 | Liz + agent 为主；git log 显示高频小步迭代，最近重心在 share/ 展会/提案页 | `git log --oneline -15` |
| CI | push 即跑 typecheck + lint + check:resume（真重新生成 PDF）+ build | `.github/workflows/ci.yml` |

**画像结论**：这是一个「Markdown 内容站 + React 写的定制页 + client overlay i18n」的混合体。它不是纯 Markdown 站（share/ 和 skills/templates 是 TS/TSX），也不是应用（零写路径零鉴权）。选型判据因此不是「内容站 vs 应用」二选一，而是「当前壳税 vs 迁移成本」。

## 2 · Next 壳的真实成本（本次量化，前作未量）

| 成本项 | 实测值 | 定性 |
|---|---|---|
| 每页 JS | **~670KB raw / ~200KB gzip**，文章页同此数（React+Next runtime 每页必带 hydration） | 每个访客每页付一次；文章是核心表面也是重灾区 |
| 每篇文章 HTML | ~89–119KB，其中 **`self.__next_f` RSC 序列化载荷 ~51KB**——约一半 HTML 是把已渲染的树再序列化一遍 | 内容页 HTML 体积近乎翻倍 |
| 依赖树 | node_modules **902M**；`three`+`@types/three` 只服务死代码 HeroCanvas | 安装/CI 缓存成本 |
| 死代码 | **HeroCanvas(887行)+HomeAmbientBg(550)+HomeReadingStage(453)+HomeV5(569) ≈ 2,459 行无任何路由引用**；skill zip 内自带 HeroCanvas 副本（27.5KB），删 src 不破坏下载物 | 纯负资产，可白拿回收 |
| 构建期 Chrome | puppeteer-core + @puppeteer/browsers 每次 build 生成 resume.pdf；`.cache/puppeteer` **408M**；CI 的 check:resume 强制重生成 → CI 每跑一次可能下载一遍 Chrome | 管线成本，与框架无关但属实 |
| 概念税 | RSC server/client 边界、`'use client'` 纪律、Next 版本更迭（16.2→16.4 已发，proxy.ts 改名等） | 每次改动的认知成本 |

**对账**：这些成本全部真实，但量级是「每页 ~200KB gzip JS + ~50KB HTML 冗余 + 902M 依赖 + 概念税」，不是「站不能用」。构建速度不是成本——7.5s 已经是秒级。

## 3 · 站型判据：为什么不是「内容站 → Astro」

本站表面构成决定它不满足「纯内容站」的默认答案：

- **share/ 是 React 写的定制页**（5 个 bespoke 提案页，含交互岛），不是 Markdown 内容——迁 Astro 这些也要重写。
- **skills/templates 是 TS 数据驱动的展示页**（`src/lib/skills.ts` 447 行等），同样非纯内容。
- **i18n 是 client-side React context overlay**——这是全站最贵的单项，Astro islands 互相隔离没有跨岛 context 免费方案，要逐岛包 provider 或改 vanilla store。
- 剩下的确实是内容面（44 篇文章 + podcast + workbook），但占比不足以让「内容站默认 Astro」成立——混合体里 React 资产占比太高，迁移是重写不是搬家。

## 4 · 对前作的独立复核：一致的部分 + 两处事实修正

**仍然成立的判据**（我独立核对过，不是采信）：
- 重开条件（写路径/auth/D1）至今未触发——share/ 仍是静态产物，无 API/鉴权/服务端。
- 迁移成本估算量级正确：12 个路由壳 + i18n context 跨岛重接（Astro islands 隔离是结构性难点）+ share/ 定制页 + 全站视觉回归 ≈ 数个 agent 工作日 + Liz 验收。
- i18n 是最贵单项：client-side React context 在 Next 免费，迁 Astro 要逐岛包 provider 或改 vanilla store。
- 「新栈存在 ≠ 迁移理由」：Astro 的增量收益（0-JS 默认、content collections、构建更快）对本站全是效率/心智项，无功能解锁。

**两处事实修正**（不改变结论，但影响论证质量）：
1. **前作「构建分钟级→秒级」不成立。** 实测 `next build` 全程 7.5s（59 页 707ms）。即使 CI 冷构建含 pnpm install 也是分钟级管线问题而非框架问题。构建速度在 Astro 的收益清单里应划掉——它本来就是本站最不痛的点。
2. **死代码比前作报的多。** 前作只标了 HeroCanvas/three；实际 4 个组件共 ~2,459 行无引用（HomeAmbientBg/HomeReadingStage/HomeV5 连 three 都不用，是 canvas-2d 实验残留）。减重清单的回收量比前作估的大一个量级。

## 5 · 三条最强反对意见及应答

**反对 1：「每页 ~200KB gzip JS + 每篇 ~51KB RSC 冗余是可测量的真实性能税，文章页是核心流量表面；Astro 能把它清零，这不是审美是数据。」**
应答：数据属实（§2 是我实测的）。但定价要对账：内容已在初始 HTML 里，JS 是 deferred 不阻塞 LCP；真实读者在 CF+Brotli 下感知≈无；agent 读 HTML 根本不跑 JS。Astro 消掉的是 ~250KB/页的传输与 hydration 成本，买的是一个用户基本感知不到的收益，价是 3–4 天重写 + 全站回归 + i18n 结构性重接。**这是真实存在的差异，所以它进翻案信号（§5-4）而不是被忽略**——若数据证明文章页跳出/性能受损，它就是迁移的正当理由。

**反对 2：「手糊 gray-matter 没有 schema 校验，44 篇且会涨；content collections 白拿 zod 校验+类型+查询，是框架内置答案。」**
应答：管线 142 行、字段少且稳定（title/date/tags/description），写错会在页面上显性暴露（日期空、tag 丢），不是静默灾难。content collections 的真增量是多作者、draft preview、复杂查询——本站单作者 + client overlay i18n，用不上。80% 收益可以在 Next 内用 ~20 行 zod build 期校验白拿，不必迁栈（见 §7-2）。

**反对 3：「Next 概念税 + SoJS 满意度最大跌幅 + 902M 依赖 = 每次改动都在为不用的能力付理解税；维护者是 agent，每个未来修改都可能在 RSC 边界上踩坑，长期认知成本 > 一次性迁移成本。」**
应答：概念税真实，但要分清「已付」与「将付」。站点结构已定型（12 路由、25 个 client 组件、模式稳定），agent 工作流已适应，边际认知成本趋零——没有人在新边界上挣扎。迁移成本是确定的 3–4 天 + 回归风险，收益是消掉一个已被适应的税。且 React/Next 是 agent 语料最厚的栈，对「维护者是 agent」的站，留在语料最厚处降低的是**未来每次修改的出错率**——这是维护成本轴，不是站点 agent-friendly 加分（口径已剥离站点侧）。若未来改动频率上升到「每周都在 RSC 边界踩坑」，此条升级为翻案理由。

## 6 · 翻案信号（任一出现即重开选型）

1. **写路径/鉴权/D1 出现在本域**——两份前作共同的扳机，仍是头号信号。前哨是 share/：它是全站增长最快、交互最重的表面（5 个 bespoke 页、FairExplorer、近期 git 重心），一旦出现表单提交/评论/登录需求 → 重审（注意：那时答案可能是该表面拆出或上 Workers 静态资产，不一定是全站迁 Astro）。
2. **Next 升级税变成真实事件**——大版本 breaking change 逼到全站大修，或 static export 能力被实质削弱。
3. **内容规模越过手糊管线**——多作者、draft preview 需求、文章量到需要查询/过滤层的程度。
4. **性能伤害被数据证实**——文章页 JS/hydration 导致可测的跳出或 LCP 伤害（目前无此证据，属预防性信号）。
5. **反正要全站重做**——下次 redesign/大改版时顺势换栈，迁移成本被重写成本吸收。

## 7 · 若维持现状，未来 6 个月最该做的 3 件事

1. **死代码清算（几小时，纯收益）**：删 `HeroCanvas.tsx`/`HomeAmbientBg.tsx`/`HomeReadingStage.tsx`/`HomeV5.tsx`（~2,459 行无引用）+ `three`/`@types/three`（仅 HeroCanvas 使用；skill zip 自带副本，不受影响）。顺手全仓审计一遍 dead exports。回收的是依赖树和认知噪音，不改任何行为。
2. **管线加 20 行 schema 闸 + share/ 按准写路径演进**：frontmatter 在 build 期过 zod（拿 content collections 80% 收益不迁栈）；share/ 保持 static-first，任何「要提交/登录/服务端」的需求出现时按 §6-1 走翻案流程而不是就地糊 workaround。
3. **CI/构建管线降本**：Puppeteer Chrome（408M）给 CI 加 `PUPPETEER_CACHE_DIR` 缓存或让 resume PDF 按需重生成——现在每次 CI 都可能为一页 PDF 付全量浏览器下载；同时盯 Next 16.x patch（proxy.ts 改名等），把升级税摊薄在小版本里。

## 8 · 判决一句话

站点付给 Next 的壳税（~200KB gzip JS/页、~50KB HTML 冗余、902M 依赖、概念税）全部真实但有限且大部分已被适应；迁 Astro 的收益全是效率/心智项、无功能解锁，成本是数天重写 + i18n 结构性重接 + 全站回归。**留 Next export，把省下的迁移预算花在减重清单和管线闸门上；写路径信号一响再翻案。**

**置信度：高。** 与两份前作同结论，但本次为独立实测（构建计时、逐页 JS/HTML 载荷、死代码全量清点、zip 自包含验证），并修正了前作两处事实误差。主要残余不确定：CI 冷构建里 Puppeteer Chrome 的实际下载耗时未实测（ci.yml 无 PUPPETEER_CACHE_DIR 配置，推断每次重下，标【Assumption】待 CI 日志证实）。
**Next checkpoint：** §6 五条信号任一出现，或 6 个月后复核 §7 三件事的执行结果。
