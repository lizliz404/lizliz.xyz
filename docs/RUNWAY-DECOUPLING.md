# RUNWAY-DECOUPLING — `/runway/*` 解耦与边缘缓存蓝图

**结论：选方案 A —— 在 `runway-commerce-ops` 仓库建独立 Worker `runway-commerce`（`assets.directory` 指向 Astro 构建产物），用 Cloudflare Worker Route `lizliz.xyz/runway/*` + `www.lizliz.xyz/runway/*` 接管；7 天 bake 期内 `lizliz.xyz` 继续保留 `public/runway/` 快照，回滚 = 一条 API 命令摘路由（~2 秒）。URL、canonical、sitemap、robots、llms 全部不动，只把缓存和 Range 修对，并砍掉 16 MB / 171 个文件在个人站仓库里的重复搬运。**

- 现状基线：2026-12-29，本地 `npm run check` 通过（50 路由 / 25 测试 / audit 0 错误），live 头已实测（见 §1）。
- 范围：本文件只是蓝图。不修改 lizliz.xyz 生产配置、不修改 `runway-commerce-ops`、不修改 `TODO.md`。

---

## 1. 现状证据（实测，2026-12-29）

| 观测 | 实测结果 | 说明 |
|---|---|---|
| `GET https://lizliz.xyz/runway/_astro/index.U9pjIGAm.js` | `200`，`cache-control: public, max-age=0, must-revalidate` | 指纹资源（`index.U9pjIGAm.js`）却没有任何长缓存 |
| `GET /runway/packs/apparel-demo/media/look-01-alpha.mp4`（带 `Range: bytes=0-99`） | `200`，`content-length: 433152`，**无** `content-range` / `accept-ranges` | Workers Static Assets 已知限制：Range 被忽略，整文件 200；Safari / iOS `<video>` 依赖 206 |
| `GET /runway/apparel/index.html` 尾斜杠变体 `/runway/apparel` | `307` → `/runway/apparel/` | `html_handling: auto-trailing-slash` 默认行为 |
| `GET /runway?x=1` | `307` → `/runway/?x=1` | 无斜杠 + query；切流后这条会落到 `lizliz-xyz` Worker（见 §6.1 兜底 guard） |
| `GET /runway/nonexistent-xyz` | `404`，空 body | `not_found_handling` 默认 `none` |
| `GET https://www.lizliz.xyz/runway/` | `200`，canonical `https://lizliz.xyz/runway/` | www 直出 200 + apex canonical，不做跳转 |
| `dist/`（本地构建） | 530 文件 / 45 MB；其中 `dist/runway/` = **171 文件 / 16 MB**（32.3% 文件、36% 体积） | 每次 lizliz.xyz 部署都要重传这 16 MB；清掉后剩 359 文件 / 29 MB |
| `public/runway` 资产结构 | 65 HTML、60 webp、14 jpg、12 mp4、8 json、5 js、3 svg、2 txt、1 xml、1 css | `_astro/` 6 个指纹文件 516 KB；`packs/` 9.0 MB；单个 clip 最大 867,570 B（`stack-01-alpha.mp4`） |
| 仓库归属 | `git ls-files public/runway` = 171 | 快照来自 runway 仓库 `99770c1`（mobile QA 文档记录：65 HTML / 171 files / 15.61 MB） |

文档依据（Cloudflare 官方，2026-12 版）：

- Static Assets Range 限制与官方绕法（`run_worker_first` + 自行 206）：<https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/>（Range requests 小节）
- 默认头 `Cache-Control: public, max-age=0, must-revalidate`、`_headers` 规则/去重/`! Header` 拆头、**`_headers` 不作用于 Worker 生成的响应**：<https://developers.cloudflare.com/workers/static-assets/headers/>
- `html_handling` / `not_found_handling` / `run_worker_first`：<https://developers.cloudflare.com/workers/static-assets/binding/>
- Route 优先级「最具体 pattern 胜出」，且匹配包含 query string：<https://developers.cloudflare.com/workers/configuration/routing/routes/>
- 静态资产请求免费且不限量；Service Binding 在 Standard 计费下不额外收请求费，但两个 Worker 的 CPU 都计费：<https://developers.cloudflare.com/workers/platform/pricing/>

---

## 2. 三方案对比（选 #1：方案 A）

| 维度 | **A. Worker Route → 独立 `runway-commerce` Worker（推荐）** | B. Service Binding：`lizliz-xyz` → `runway-commerce` | C. 现状：`public/runway/` 静态快照 |
|---|---|---|---|
| 请求路径 | 边缘直接命中 `runway-commerce`（`/runway/*` 比 `lizliz.xyz/*` 更具体，Cloudflare 文档明确最具体 route 胜出） | 先进 `lizliz-xyz` Worker，再经 binding 调 `runway-commerce` | 进 `lizliz-xyz` 静态资产层 |
| URL / canonical / sitemap 连续性 | 100% 不变（同域、同路径、同 HTML） | 100% 不变 | 基线 |
| `/runway/_astro/*` immutable | ✅ `_headers` 一条规则 | ✅ 同样可配（但要动 lizliz 配置） | ❌ 现状 `max-age=0`（实测） |
| 视频 Range / 206（Safari） | ✅ 独立 Worker 只对 `/runway/packs/*` 切片 206 | ⚠️ 能做，但两条 Worker 都要跑 | ❌ 现状返回 200 整文件（实测） |
| 部署耦合 / 爆炸半径 | ✅ 解耦：runway 改动只构建/部署 runway 仓库（Astro 静态构建，秒级）；lizliz 发文章不再重传 16 MB runway | ❌ 仍是耦合：binding、路由、缓存逻辑任何改动都要发 `lizliz-xyz` | ❌ 每次双向耦合：`git rm -r public/runway` 剥掉 171 文件只是清理，日常仍要快照覆盖 |
| 每请求成本 | 静态资产命中 **免费且不限次数**；只有 `/runway/packs/*` 进 Worker（免费额度 10 万/天，够用几个数量级） | 所有 `/runway/*` 都成为一次计费 Worker 请求（静态资产不再免费直出），CPU 两个 Worker 累加 | 静态资产免费，但缓存/Range 都是错的 |
| 延迟 | 0 额外 hop | +1 次 Worker 调用（同机内，延迟可忽略） | 基线 |
| 回滚 | bake 期内：1 条 API 命令摘路由（~2s），流量回落到 `lizliz-xyz` 快照 | 需要回滚/重发 `lizliz-xyz`（绑定变了） | 基线 |
| 运维复杂度 | 低：1 个 Worker + 4 条 route + 1 个 `_headers` + 30 行切片代码 | 中：两个仓库配置互相引用 | 低但错 |
| 主要风险 | 路由与 `lizliz.xyz/*` 重叠（官方语义明确，风险可控）；`/runway?query` 边界（有兜底 guard） | 把 lizliz Worker 变成 runway 的必经故障域 | 缓存与 Safari 视频问题永久存在；仓库持续膨胀 |

**为什么 A 是 ROI 第一：**

1. 解耦是这个任务的目标，B 只把「快照搬家」换成「配置搬家」，路由/缓存任何调整仍必须发 `lizliz-xyz`，没有拿到独立部署节奏。
2. A 的静态资产命中不花请求费（Cloudflare 定价注 3），B 让每个 `/runway/` 导航和每个 `_astro/*.js` 都变成计费 Worker 调用，成本方向相反。
3. A 一次配置同时修掉两个已实测缺陷（`_astro` 无 immutable；mp4 无 206 / Accept-Ranges），B 也能修但代价是每次都要动 lizliz。
4. A 的迁移风险被 bake 期快照抵消：路由可 2 秒摘掉，且切换前后字节一致（parity gate）。

> 何时才考虑 B：账号策略禁止同 zone 多 Worker 路由，或未来必须在入口做统一鉴权/限流/CSP 注入。那时再加 4 行 service binding 即可，资产布局和 `_headers` 都可复用，属于后续增量，不是现在的最优解。

---

## 3. 目标拓扑（方案 A）

```
浏览器 / 爬虫 / Agent
        │  https://lizliz.xyz/runway/*
        ▼
Cloudflare 边缘（zone: lizliz.xyz）
        ├── route  lizliz.xyz/runway      ─┐
        ├── route  lizliz.xyz/runway/*    ─┤ 最具体 route 胜出
        ├── route  www.lizliz.xyz/runway  ─┼──▶ Worker runway-commerce（独立仓库）
        └── route  www.lizliz.xyz/runway/*─┘        ├─ 静态资产层 edge/runway/*（免费直出，_headers 生效）
                                                     └─ /runway/packs/* 走 run_worker_first → 206 切片（worker/index.js）
        ├── route  lizliz.xyz/*          ──▶ Worker lizliz-xyz（个人站，无 runway 资产）
        └── route  www.lizliz.xyz/*      ──▶ Worker lizliz-xyz
```

- 资产目录布局必须是 `edge/runway/{index.html,_astro/,apparel/,...}`，因为静态资产层按**请求路径**匹配 manifest（`/runway/...`）。Astro 现在 `ASTRO_BASE=/runway` 只改 HTML 里的链接，构建产物仍输出在 `dist/` 根（`dist/index.html`），所以需要 `publish-edge.mjs` 搬运一层前缀。
- `edge/_headers` 放资产根；规则路径写完整请求路径（含 `/runway` 前缀）。
- Worker 部署走 **Cloudflare Workers Builds Git**（AGENTS.md 红线：生产只允许 Git 连接部署，禁止本地直传）。本蓝图所有部署动作都通过 `git push` 触发。

---

## 4. 配置成品（copy-paste）

### 4.1 `runway-commerce-ops/wrangler.jsonc`（仓库根，新建）

```jsonc
{
  "name": "runway-commerce",
  "compatibility_date": "2026-11-24",
  "main": "apps/storefront/worker/index.js",
  "assets": {
    "directory": "./apps/storefront/edge",
    "binding": "ASSETS",
    "html_handling": "auto-trailing-slash",
    "not_found_handling": "404-page",
    "run_worker_first": ["/runway/packs/*"]
  },
  // 阶段 1（验收，无流量影响）：先不要写 routes，临时 workers_dev: true，用 workers.dev 地址验证
  // 阶段 2（切流）：打开下面 4 条 routes + 关掉 workers_dev
  "routes": [
    { "pattern": "lizliz.xyz/runway", "zone_name": "lizliz.xyz" },
    { "pattern": "lizliz.xyz/runway/*", "zone_name": "lizliz.xyz" },
    { "pattern": "www.lizliz.xyz/runway", "zone_name": "lizliz.xyz" },
    { "pattern": "www.lizliz.xyz/runway/*", "zone_name": "lizliz.xyz" }
  ],
  "workers_dev": false,
  "preview_urls": false,
  "observability": { "enabled": true }
}
```

要点：
- `html_handling: "auto-trailing-slash"` = 现状（`/runway/apparel` → 307 `/runway/apparel/`）。
- `not_found_handling: "404-page"` 需要资产根存在 `404.html`（见 §4.5）。**如果不加 404 页，就写 `"none"`**，得到与今天完全一致的「404 空 body」。
- `run_worker_first: ["/runway/packs/*"]` 只让 packs 进 Worker；其余 `/runway/*` 留在免费静态资产层。用前缀通配而不是中间通配（`/runway/packs/*/media/*`），避免 glob 语义不确定性。
- `workers_dev: false` + `preview_urls: false`：避免 `runway-commerce.*.workers.dev` 暴露一份同内容副本被搜索引擎收录（重复内容风险）。
- 4 条 route 缺一不可：`/runway/*` 不匹配不带斜杠的 `/runway`；Route 匹配包含 query string，所以 `/runway?x=1` 由 §4.6 的 lizliz 兜底 guard 接管。

Workers Builds 配置（Dashboard → Workers & Pages → Create → Workers Builds，连接 `lizliz404/runway-commerce-ops`）：

```
Worker name     : runway-commerce
Root directory  : （仓库根）
Build command   : pnpm install --frozen-lockfile && ASTRO_BASE=/runway SITE_ORIGIN=https://lizliz.xyz pnpm --filter @runway-commerce/storefront build && node apps/storefront/scripts/publish-edge.mjs
Deploy command  : npx wrangler deploy
```

### 4.2 `apps/storefront/worker/index.js`（新建，完整文件）

```js
/**
 * runway-commerce 边缘 Worker —— 只承接 /runway/*（由 routes 保证）。
 *
 * 为什么需要它：Workers Static Assets 不支持 Range（带 Range 的请求返回 200 + 整文件，
 * 没有 Content-Range / Accept-Ranges），Safari / iOS 的 <video> 依赖 206 才能正常播放。
 * 因此 /runway/packs/* 配了 run_worker_first，在这里用 env.ASSETS.fetch() 自己切 206；
 * 其余 /runway/* 仍走静态资产层直出（免费、不限次数），缓存/安全头由 edge/_headers 控制。
 *
 * 注意：_headers 不会作用于 Worker 代码生成的响应，所以这里的响应必须自己设 Cache-Control。
 */
const MEDIA_CACHE = 'public, max-age=2592000, stale-while-revalidate=86400'; // 30d + SWR
const META_CACHE = 'public, max-age=600, stale-while-revalidate=86400';     // packs 内 json/jpg
const ERROR_CACHE = 'no-store';

/** 只处理单段 Range；多段/非法单位按 RFC 忽略（回 200 整文件）。 */
function parseSingleRange(header, size) {
  if (!header || !Number.isFinite(size)) return 'ignore';
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return 'ignore';
  const [, rawStart, rawEnd] = match;
  if (rawStart === '' && rawEnd === '') return 'unsatisfiable';
  if (rawStart === '') {
    const suffix = Number(rawEnd); // bytes=-N
    if (!Number.isFinite(suffix) || suffix <= 0) return 'unsatisfiable';
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(rawStart);
  const end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);
  if (!Number.isFinite(start) || start >= size || end < start) return 'unsatisfiable';
  return { start, end };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return new Response('Bad request', { status: 400, headers: { 'cache-control': ERROR_CACHE } });
    }

    // routes 只挂 /runway*，这里是纵深防御
    if (!pathname.startsWith('/runway/')) {
      return new Response('Not found', { status: 404, headers: { 'cache-control': ERROR_CACHE } });
    }

    // 非 packs 资产：静态资产层直出，缓存/安全头来自 edge/_headers
    if (!pathname.startsWith('/runway/packs/')) return env.ASSETS.fetch(request);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const isMedia = pathname.includes('/media/');

    // 资产层对 HEAD 不给 Content-Length，统一用 GET 取头再丢掉 body
    const asset = await env.ASSETS.fetch(
      request.method === 'HEAD'
        ? new Request(request.url, { method: 'GET', headers: request.headers })
        : request,
    );

    // 条件请求命中：转发 304，但保留正确的缓存语义（不能用 no-store）
    if (asset.status === 304) {
      const headers = new Headers(asset.headers);
      headers.set('cache-control', isMedia ? MEDIA_CACHE : META_CACHE);
      headers.set('accept-ranges', 'bytes');
      return new Response(null, { status: 304, headers });
    }

    if (!asset.ok) {
      return new Response(request.method === 'HEAD' ? null : asset.body, {
        status: asset.status,
        headers: {
          'content-type': asset.headers.get('content-type') ?? 'text/plain; charset=utf-8',
          'cache-control': ERROR_CACHE,
        },
      });
    }

    const headers = new Headers(asset.headers); // 保留 Content-Type（video/mp4、image/webp）、ETag、Last-Modified
    headers.set('cache-control', isMedia ? MEDIA_CACHE : META_CACHE);
    headers.set('accept-ranges', 'bytes');
    headers.set('x-content-type-options', 'nosniff');

    const size = Number(headers.get('content-length'));
    const range = isMedia ? parseSingleRange(request.headers.get('range'), size) : 'ignore';

    if (range === 'unsatisfiable') {
      headers.delete('content-length');
      headers.set('content-range', `bytes */${size}`);
      headers.set('cache-control', ERROR_CACHE);
      return new Response(null, { status: 416, headers });
    }

    if (range === 'ignore' || !range) {
      return new Response(request.method === 'HEAD' ? null : asset.body, { status: asset.status, headers });
    }

    // 单个 clip 最大 867 KB（实测），整段读入内存切片安全。
    // 若未来单文件 > 10 MB，改走 R2（lizliz-xyz worker/index.js 已有原生 Range 写法）。
    const whole = await asset.arrayBuffer();
    const body = whole.slice(range.start, range.end + 1);
    headers.set('content-range', `bytes ${range.start}-${range.end}/${size}`);
    headers.set('content-length', String(body.byteLength));
    return new Response(request.method === 'HEAD' ? null : body, { status: 206, headers });
  },
};
```

### 4.3 `apps/storefront/worker/_headers`（新建，构建时复制到 `edge/_headers`）

```
# runway-commerce 静态资产头。规则路径 = 请求路径（含 /runway 前缀）。
# 重叠规则会合并头，冲突的 Cache-Control 必须用 "! Cache-Control" 先拆再设。
# /runway/packs/* 由 worker/index.js 返回，不走这里。

/runway/*
  X-Frame-Options: SAMEORIGIN
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Cache-Control: public, max-age=0, must-revalidate

# 1) Astro 指纹资源（文件名含内容哈希）：永久 immutable
/runway/_astro/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable

# 2) HTML 文档：每次 revalidate（ETag → 304）。不设长 TTL：新 HTML 引用新哈希资产，
#    旧哈希资产在新版本 manifest 里可能已不存在（version skew），长缓存会造成白屏/断样式。
/runway/
  ! Cache-Control
  Cache-Control: public, max-age=0, must-revalidate

/runway/apparel/*
  ! Cache-Control
  Cache-Control: public, max-age=0, must-revalidate

/runway/jewelry/*
  ! Cache-Control
  Cache-Control: public, max-age=0, must-revalidate

# 3) 爬虫 / Agent 入口文件：短缓存 10 分钟
/runway/sitemap.xml
  ! Cache-Control
  Cache-Control: public, max-age=600

/runway/robots.txt
  ! Cache-Control
  Cache-Control: public, max-age=600

/runway/llms.txt
  ! Cache-Control
  Cache-Control: public, max-age=600

# 4) 机器可读目录：5 分钟
/runway/catalog.json
  ! Cache-Control
  Cache-Control: public, max-age=300

/runway/concierge-chunks.json
  ! Cache-Control
  Cache-Control: public, max-age=300

/runway/apparel/concierge-chunks.json
  ! Cache-Control
  Cache-Control: public, max-age=300

/runway/jewelry/concierge-chunks.json
  ! Cache-Control
  Cache-Control: public, max-age=300
```

> 临时验收头（仅 bake 期）：在 `/runway/*` 块里加一行 `X-Runway-Edge: runway-commerce`，用来证明流量确实命中新 Worker；清理阶段（§8）删除。

### 4.4 `apps/storefront/scripts/publish-edge.mjs`（新建）

```js
#!/usr/bin/env node
// 把 Astro 构建产物搬到 Worker 资产目录的 /runway 前缀下，并把 _headers 放到资产根。
import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const storefront = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = path.join(storefront, 'dist');
const edge = path.join(storefront, 'edge');

// 守卫：没有 ASTRO_BASE=/runway 的构建产物里是 /_astro/，不是 /runway/_astro/，
// 直接部署会全站 404 —— 这里直接让构建失败。
const indexHtml = await readFile(path.join(dist, 'index.html'), 'utf8');
if (!indexHtml.includes('/runway/_astro/')) {
  throw new Error('dist/ 不是 ASTRO_BASE=/runway 的构建产物：缺少 /runway/_astro/ 引用');
}

await rm(edge, { recursive: true, force: true });
await mkdir(path.join(edge, 'runway'), { recursive: true });
await cp(dist, path.join(edge, 'runway'), { recursive: true });
await cp(path.join(storefront, 'worker', '_headers'), path.join(edge, '_headers'));
console.info(JSON.stringify({ event: 'edge-published', edge }));
```

`astro.config.mjs` **不需要改**（`base` 已读 `ASTRO_BASE`，`site` 已读 `SITE_ORIGIN`）；`edge/` 加进 `.gitignore`。

### 4.5 404 页（推荐，`apps/storefront/src/pages/404.astro`）

现状是 404 空 body；加上这个文件后 `not_found_handling: "404-page"` 才生效（Astro 固定输出 `dist/404.html` → `edge/runway/404.html`，状态码仍是 404 + `noindex`）：

```astro
---
// apps/storefront/src/pages/404.astro
---
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>404 — Runway Commerce</title>
  </head>
  <body>
    <main style="font-family: system-ui; padding: 4rem 1.5rem; max-width: 40rem; margin: 0 auto;">
      <h1>404</h1>
      <p>This runway page does not exist. <a href={import.meta.env.BASE_URL}>Back to Runway Commerce</a></p>
    </main>
  </body>
</html>
```

不加这一页时，把 `wrangler.jsonc` 的 `not_found_handling` 改成 `"none"`（与今天逐字节一致）。

### 4.6 `lizliz.xyz/worker/index.js` 兜底 guard（切流后 `/runway?query` 用）

Route `lizliz.xyz/runway`（精确）不匹配带 query 的 `/runway?x=1`（Route 匹配包含 query string），这条请求会落到 `lizliz-xyz` Worker。清理掉 `public/runway` 后它会变成 404，所以在 `worker/index.js` 的 `fetch` 顶部加 3 行：

```js
    const url = new URL(request.url);
    // 精确 route 不覆盖带 query 的 /runway?x=1；保持现状 307 → /runway/?x=1
    if (url.pathname === '/runway') {
      return Response.redirect(new URL(`/runway/${url.search}`, url), 307);
    }
```

`lizliz.xyz/wrangler.jsonc` **不需要改**：`lizliz.xyz/*` 与 `lizliz.xyz/runway/*` 可共存，最具体 route 胜出；`run_worker_first: ["/audio/*"]` 不受影响。`public/_headers` 也无需新增 runway 规则（清理后不存在 runway 资产）。

---

## 5. 缓存 / 响应语义矩阵（切流后目标值）

| 路径 | 提供方 | 状态码 | Cache-Control | Range / 其它 |
|---|---|---|---|---|
| `/runway/_astro/*`（5 js + 1 css，指纹名） | 静态资产层 | 200 / 304 | `public, max-age=31536000, immutable` | 免费直出 |
| `/runway/`、`/runway/apparel/`、`/runway/jewelry/` 及所有 look / product HTML | 静态资产层 | 200 / 304 | `public, max-age=0, must-revalidate` | ETag 304 复用；防 version skew |
| `/runway/packs/*/media/*.mp4` | Worker（`run_worker_first`） | 200 / 206 / 304 / 416 | `public, max-age=2592000, stale-while-revalidate=86400` | `Accept-Ranges: bytes`、`Content-Range`、`Content-Type: video/mp4`、`Content-Length` |
| `/runway/packs/*/media/**/*.webp`、`og-*.jpg` | Worker | 200 / 304 | 同上（30d + SWR） | `Content-Type: image/webp` / `image/jpeg` 原样透传 |
| `/runway/packs/*/{store.json,looks.json}` 等 | Worker | 200 / 304 | `public, max-age=600, stale-while-revalidate=86400` | JSON 随部署变，短缓存 |
| `/runway/sitemap.xml`、`/runway/robots.txt`、`/runway/llms.txt` | 静态资产层 | 200 / 304 | `public, max-age=600` | Content-Type: `application/xml` / `text/plain` |
| `/runway/catalog.json`、`/runway/concierge-chunks.json`、`/runway/apparel|jewelry/concierge-chunks.json` | 静态资产层 | 200 / 304 | `public, max-age=300` | Content-Type: `application/json` |
| `/runway`、`/runway/apparel`（无尾斜杠） | 静态资产层 / lizliz guard | 307 | — | `Location: /runway/()`、`/runway/apparel/()`，保留 query |
| `/runway/<不存在>` | 静态资产层（404-page）或 `none` | 404 | `no-store`（404 页加 noindex） | 不加 404 页 = 现行为空 404 |
| `www.lizliz.xyz/runway/*` | 同一 Worker（4 条 route 含 www） | 同 apex | 同 apex | 保持 200 + apex canonical（与今天一致，不新增跳转） |

关于 media 为什么不是 `immutable`：`packs/<pack-id>/media/look-01-alpha.mp4` 文件名不含内容哈希，如果换素材而不改名，`immutable` 会让老访客永久看旧视频。30 天 + SWR + ETag 是安全上界；将来给 pack 文件名加内容版本（或改成 R2 + 版本化 key）再升 `immutable`。

---

## 6. 尾斜杠 / 404 / canonical / sitemap / robots / llms 精确处理

### 6.1 尾斜杠与 query

- `html_handling: "auto-trailing-slash"` 与现状一致：`/runway` → 307 `/runway/`，`/runway/apparel` → 307 `/runway/apparel/`，保留 query。
- 精确 route `lizliz.xyz/runway` 不匹配 `/runway?x=1`，故 §4.6 在 `lizliz-xyz` Worker 加 3 行 guard，结果仍为 307 → `/runway/?x=1`（实测现状）。
- 所有 canonical / sitemap URL 均带尾斜杠，与 307 目标一致，不会产生新重定向链。

### 6.2 404

- 现状：空 body 404（实测 `/runway/nonexistent-xyz`）。
- 目标：加 `404.astro` + `not_found_handling: "404-page"` → 404 状态码 + `dist/404.html`（`noindex, nofollow`），仍不返回 200。不加 404 页时用 `"none"` 保持逐字节一致。
- `/runway/packs/*` 的缺失资产由 Worker 原样返回资产层 404（`cache-control: no-store`）。

### 6.3 Canonical / OG / www

- canonical 与 `og:url` 由 Astro 在构建期用 `SITE_ORIGIN=https://lizliz.xyz` + `ASTRO_BASE=/runway` 写成绝对 apex URL（已核对快照：`https://lizliz.xyz/runway/apparel/`、`https://lizliz.xyz/runway/apparel/looks/look-01/`）。
- 构建变量必须与快照一致（Workers Builds 里固定 `SITE_ORIGIN=https://lizliz.xyz`、`ASTRO_BASE=/runway`）；parity gate（§7.4）会 diff HTML，写错常量会立刻暴露。
- www 继续由同一 Worker 返回 200（canonical 指 apex），与今天一致；不加新跳转，避免改变已抓取结果。
- `og:image` 指向 `/runway/packs/<pack>/og-*.jpg`，路径不变，由 Worker 长缓存直出。

### 6.4 sitemap / robots / llms

- 根 `/robots.txt`（lizliz `scripts/content.ts:104`）已声明 `Sitemap: https://lizliz.xyz/sitemap.xml` **和** `Sitemap: https://lizliz.xyz/runway/sitemap.xml` → **保持不动**，URL 未变。
- 根 `/sitemap.xml` 只含 `/runway/` hub 一条（`scripts/content.ts:111`）→ 保持不动；65 条深层 URL 由 `/runway/sitemap.xml` 负责，切流后归属 `runway-commerce` 仓库，URL 不变。
- `/runway/robots.txt` 内容含 `Sitemap: https://lizliz.xyz/runway/sitemap.xml` 与 `LLMs: https://lizliz.xyz/runway/llms.txt` → 继续由 runway 资产层提供，URL 未变。
- 根 `/llms.txt` 里 `[Runway Commerce](https://lizliz.xyz/runway/)` 与 `/runway/llms.txt` 都保持不动。
- robots meta 保持现状：hub / apparel / jewelry 为 `index,follow`；`apparel-demo` / `jewelry-demo` 为 `noindex,follow`。
- `workers_dev: false` 确保不存在 `*.workers.dev` 第二入口被收录。

---

## 7. 零停机切换 Runbook（Git 连接部署，全程不本地 `wrangler deploy`）

### 阶段 0 —— 准备（不影响线上）

1. 在 `runway-commerce-ops` 开 PR-A（只加文件，不改线上）：
   - `wrangler.jsonc`（§4.1，**先不写 routes**，`workers_dev: true`）
   - `apps/storefront/worker/index.js`（§4.2）、`apps/storefront/worker/_headers`（§4.3）
   - `apps/storefront/scripts/publish-edge.mjs`（§4.4）
   - `apps/storefront/src/pages/404.astro`（§4.5，可选）+ `.gitignore` 加 `apps/storefront/edge/`
2. 本地构建取证（只读产物，不部署）：
   ```bash
   cd ~/dev/runway-commerce-ops
   pnpm install --frozen-lockfile
   ASTRO_BASE=/runway SITE_ORIGIN=https://lizliz.xyz pnpm --filter @runway-commerce/storefront build
   node apps/storefront/scripts/publish-edge.mjs
   find apps/storefront/edge/runway -type f | wc -l   # 期望 171（加 404 页则 172）
   ```
3. **Parity gate（必须通过，否则停止）**：与 lizliz 快照逐文件 sha256 比对，除新增 `404.html` 外必须零差异：
   ```bash
   diff <(cd ~/dev/repos/lizliz.xyz/public/runway && find . -type f -exec sha256sum {} + | sort -k2) \
        <(cd ~/dev/runway-commerce-ops/apps/storefront/edge/runway && find . -type f ! -name 404.html -exec sha256sum {} + | sort -k2)
   ```
   （若快照落后于 runway 仓库 HEAD，先在 PR-A 里把差异（`_astro` 哈希、HTML）审一遍并写进 PR 描述，再继续。）

### 阶段 1 —— 独立 Worker 上线（无流量影响）

4. Dashboard → Workers & Pages → Create → Workers Builds：连接 `lizliz404/runway-commerce-ops`，填 §4.1 的 build / deploy 命令，保存并触发构建。
5. 在 `https://runway-commerce.<account>.workers.dev/runway/` 跑 §7.6 的验证矩阵（只把域名换成 workers.dev）。确认：200、`_astro` immutable、`206` + `Content-Range`、`trailing slash 307`、404 状态码。

### 阶段 2 —— 切流（一次 Git 提交，秒级生效）

6. PR-B（在 PR-A 合并后的 main 上）：`wrangler.jsonc` 加上 4 条 `routes`，改 `workers_dev: false`、`preview_urls: false`；`_headers` 临时加 `X-Runway-Edge: runway-commerce`。合并 → Workers Builds 自动部署，route 生效。
7. 立刻在 `https://lizliz.xyz` 跑 §7.6 验证矩阵（含 `X-Runway-Edge` 命中证据）。**此时 `lizliz.xyz` 仓库的 `public/runway/` 原封不动**。
8. 观察 7 天（bake）：看 Workers Analytics（`runway-commerce` 4xx/5xx）、GSC 抓取、iOS 真机视频播放。任一项不达标 → 执行 §8 一键回滚。**bake 期内禁止清理 `public/runway`。**

### 阶段 3 —— 清理（见 §9）

9. bake 满 7 天且矩阵复测通过 → 做 §9 清理 PR，重新部署 lizliz.xyz，再复测一次矩阵（此时证明不再依赖快照）。

### 7.6 验证矩阵（复制即用）

```bash
# 1) 交通与内容类型
for p in /runway/ /runway/apparel/ /runway/jewelry/ /runway/apparel/looks/look-01/ \
         /runway/sitemap.xml /runway/robots.txt /runway/llms.txt /runway/catalog.json \
         /runway/favicons/runway-hub.svg /runway/packs/apparel-demo/store.json; do
  curl -sS -o /dev/null -w "%{http_code} %{content_type} $p\n" "https://lizliz.xyz$p"
done
# 期望全部 200，类型分别 text/html / application/xml / text/plain / application/json / image/svg+xml / application/json

# 2) Range → 206（修复点）
curl -sS -o /dev/null -D - -H 'Range: bytes=0-99' \
  https://lizliz.xyz/runway/packs/jewelry-demo/media/stack-01-alpha.mp4 |
  grep -iE 'HTTP/|content-range|accept-ranges|content-length|content-type|cache-control'
# 期望：HTTP/2 206；content-range: bytes 0-99/867570；content-length: 100；accept-ranges: bytes；
#       content-type: video/mp4；cache-control: public, max-age=2592000, stale-while-revalidate=86400
curl -sS -o /dev/null -D - -H 'Range: bytes=999999999-' \
  https://lizliz.xyz/runway/packs/jewelry-demo/media/stack-01-alpha.mp4 | grep -iE 'HTTP/|content-range'
# 期望：HTTP/2 416；content-range: bytes */867570

# 3) 指纹资源 immutable
curl -sS -o /dev/null -D - https://lizliz.xyz/runway/_astro/RunwayApp.DHTKfITq.js | grep -i cache-control
# 期望：public, max-age=31536000, immutable

# 4) HTML revalidate
for p in /runway/ /runway/apparel/ /runway/jewelry/; do
  curl -sS -o /dev/null -D - "https://lizliz.xyz$p" | grep -i cache-control
done
# 期望：public, max-age=0, must-revalidate

# 5) 尾斜杠 / 404 / 存在性
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://lizliz.xyz/runway        # 307 .../runway/
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' 'https://lizliz.xyz/runway?x=1'  # 307 .../runway/?x=1
curl -sS -o /dev/null -w '%{http_code}\n' https://lizliz.xyz/runway/apparel                # 307
curl -sS -o /dev/null -w '%{http_code}\n' https://lizliz.xyz/runway/not-real/              # 404
curl -sS -o /dev/null -w '%{http_code}\n' https://lizliz.xyz/runway/apparel-demo/          # 200（noindex demo）

# 6) canonical / sitemap / robots / llms 未变
curl -sS https://lizliz.xyz/runway/apparel/ | grep -o '<link rel="canonical"[^>]*>'
# 期望：<link rel="canonical" href="https://lizliz.xyz/runway/apparel/">
curl -sS https://lizliz.xyz/robots.txt | grep runway                 # Sitemap: .../runway/sitemap.xml
curl -sS https://lizliz.xyz/runway/robots.txt | grep -E 'Sitemap|LLMs'
curl -sS -o /dev/null -w '%{http_code}\n' https://lizliz.xyz/runway/sitemap.xml   # 200

# 7) 命中新 Worker 的证据（bake 期临时头；清理后删掉此检查）
curl -sSI https://lizliz.xyz/runway/ | grep -i x-runway-edge   # runway-commerce

# 8) www 行为与切流前一致（不新增跳转、200 + apex canonical）
curl -sS -o /dev/null -D - https://www.lizliz.xyz/runway/ | grep -iE 'HTTP/|location'
curl -sS https://www.lizliz.xyz/runway/ | grep -o '<link rel="canonical"[^>]*>'
```

---

## 8. 一键回滚（~2 秒，bake 期内）

**触发条件**：任一 `/runway/*` 5xx/404 抬头、Range 非 206/416、canonical/sitemap 变化、真机视频不播、`X-Runway-Edge` 异常。

摘掉 `runway-commerce` 的 4 条 Route，流量立刻回落到 `lizliz-xyz`（`public/runway/` 快照还在）：

```bash
# 一条命令：列出并删除 runway-commerce 的全部 Route（ZONE_ID / token 从 ~/.agents/secrets 注入，不写进仓库）
ZONE_ID='<lizliz.xyz 的 Zone ID>' CF_API_TOKEN='<Workers Routes:Edit 权限 token>' bash -c 'curl -sS "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/workers/routes" -H "Authorization: Bearer $CF_API_TOKEN" | jq -r ".result[] | select(.script==\"runway-commerce\") | .id" | while read -r id; do curl -sS -X DELETE "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/workers/routes/$id" -H "Authorization: Bearer $CF_API_TOKEN" -H "Content-Type: application/json"; echo; done'
```

- `ZONE_ID` 从 Dashboard 域名概览页右栏取（`lizliz.xyz` 的 Zone ID）；不要把 token 写进仓库，从 `~/.agents/secrets/` 注入。
- 回滚验证：
  ```bash
  curl -sSI https://lizliz.xyz/runway/ | grep -i x-runway-edge   # 应为空（不再走新 Worker）
  curl -sS -o /dev/null -w '%{http_code}\n' https://lizliz.xyz/runway/apparel/looks/look-01/   # 200
  ```
- 也可在 Dashboard → Workers Routes 删除 4 条规则（等价操作）。
- **顺序注意**：摘路由是回滚第一步；**不要 `wrangler delete` Worker**（会连带删掉资产和版本，重建慢且不是 Git 路径）。
- 清理完成（`public/runway` 已删）之后的回滚：`cd ~/dev/lizliz.xyz && git revert --no-edit <cleanup-commit> && git push`（Workers Builds 自动把快照部署回来，分钟级）；恢复后再按上面 API 摘路由。

---

## 9. 上线后清理清单（bake ≥ 7 天后，单独一个 PR）

- [ ] **lizliz.xyz 删除快照**：`git rm -r public/runway`（171 文件 / 16 MB，一次提交，提交信息写老板视角结果：`Serve /runway from runway-commerce Worker`）。不重写 git 历史（16 MB 留在历史里不值得 `filter-repo`）。
- [ ] **更新测试** `tests/preview.test.ts`：本地预览 200 列表里移除 `/runway/`、`/runway/apparel/`、`/runway/jewelry/`、`/runway/apparel/looks/look-01/`（保留 `/catalog.json`）。这些路径现在由外部 Worker 提供，本地 `dist/` 不再有。`tests/app.test.tsx` 的 marquee `href="/runway/"` 断言**保留**（URL 仍有效）。
- [ ] **`scripts/audit.ts`**：无需改动 —— 已核对 `routes` 列表（50 条）不含 `/runway`，`localAssetReferences`（138 条）不含 `/runway`；`dist/index.html` 里 runway 只以 `<a href="/runway/">` 出现，不在 audit 校验的选择器里。可选加一行守卫防止快照回流：`if (existsSync('dist/runway')) throw new Error('/runway snapshot must not be in lizliz dist');`。
- [ ] **必须保留**（切了会掉 SEO / 掉链接）：`scripts/content.ts:104` 的双 `Sitemap:` 行、`scripts/content.ts:111` 的 `/runway/` hub sitemap 条目、`public/llms.txt` 的 runway 链接、`src/generated/project-previews.json` 的 `url` 与 `ogImage: /runway/packs/apparel-demo/og-share.jpg`（客户端加载，走新 Worker，URL 有效）。
- [ ] 部署 lizliz.xyz（Git push → Workers Builds），复查：`dist` 从 530 文件 / 45 MB 降到 **359 文件 / 29 MB**；`npm run check` 全绿（content 45 篇 / prerender 50 路由 / 25 测试 / audit 0 错误）。
- [ ] 清理后复测 §7.6 全矩阵（第 7 项改回普通 200 校验），并确认 `/robots.txt`、`/sitemap.xml`、`/llms.txt`、`/runway/sitemap.xml` 全部 200。
- [ ] **runway 仓库收尾**：删除 `_headers` 里的临时 `X-Runway-Edge` 头；确认 `workers_dev: false`、`preview_urls: false`；在 `DEPLOYMENT-DD.md` 补一段「/runway 由独立 Worker + Route 提供」的事实记录（不写品牌硬编码）。
- [ ] lizliz.xyz `AGENTS.md` 的 Deployment 段补 1 行：`/runway/*` 由 `runway-commerce` Worker 通过 Routes 提供（`public/runway` 已移除）。
- [ ] GSC 复查：`/runway/sitemap.xml` 覆盖数不变；不必重新提交 sitemap（URL 未变）。

---

## 10. 风险与后续

| 风险 | 现状/触发 | 处置 |
|---|---|---|
| 路由重叠争议 | `lizliz.xyz/*` 与 `lizliz.xyz/runway/*` 同 zone 两个 Worker | Cloudflare 文档明确最具体 pattern 胜出；切流后矩阵第 7 项用临时头证明流量走向；异常即摘路由 |
| `/runway?query` 落回 lizliz | 精确 route 不匹配 query | §4.6 三行 guard（清理前就上线），保持 307 |
| 大视频内存 | 当前单 clip 最大 867 KB，整段读入切片安全 | 单文件 > 10 MB 时把 packs media 迁到 R2（复用 `lizliz-xyz` worker 的 `MEDIA` 绑定与原生 Range 写法），Worker 只做 302 或直读 R2 |
| 指纹资源 immutable 后旧版本 | 旧 HTML 缓存（riffle）引用旧哈希 | HTML 保持 `max-age=0, must-revalidate`，浏览器每次拿新 HTML；不设 HTML 长 TTL |
| 构建变量写错（缺 `ASTRO_BASE`） | 产物路径是 `/_astro/`，部署后全站 404 | `publish-edge.mjs` 断言 `/runway/_astro/` 存在直接 fail；parity gate 再兜一层 |
| 部署路径违规 | 本地 `wrangler deploy` 会绕开 Git 连接 | 所有部署走 Workers Builds Git；回滚只用 Routes API（不发代码），不触碰直传 |
| 两仓版本错配 | runway 重建后 `_astro` 哈希变化 | 同一份提交先跑 parity gate；不一致时审 diff 并写进 PR 再切 |
