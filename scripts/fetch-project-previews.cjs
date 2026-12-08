#!/usr/bin/env node
/**
 * Build-time project showcase data.
 * Live product pages are scraped for OG/title/favicon.
 * Skill packs and non-HTML artifacts use static entries.
 */
const fs = require("fs");
const path = require("path");
const { COPY } = require("./showcase-copy-registry.cjs");

/** Live product / demo sites — order = showcase order. */
const PROJECT_URLS = [
  "https://brainrush.run/holopinch/",
  "https://acriva.lizliz.xyz/",
  "https://reddit-viral.lizliz.xyz/",
  "https://agent-crm.lizliz.xyz/",
  "https://cutting-die.lizliz.xyz/",
  "https://shelfplan.lizliz.xyz/",
  "https://brainrush.run/flappy/",
  "https://brainrush.run/",
  "https://brainrush.run/afterbell/",
  "https://brainrush.run/rewire/",
  "https://pep-words.lizliz.xyz/",
  "https://vibe-gba.lizliz.xyz/",
  "https://bitcoin-whitepaper.lizliz.xyz/",
  "https://pausey.lizliz.xyz/",
  "https://lizliz.xyz/adventurex-2026/",
];

const FALLBACKS = {
  "https://brainrush.run/holopinch/": {
    title: "HoloPinch — Hold a hologram between your hands",
    description:
      "Browser AR: sculpt a living hologram with mouse, touch, keyboard, or camera hand-tracking. MediaPipe + WebGL. No install.",
    iconUrl: "https://brainrush.run/holopinch/favicon.svg?v=20260801b",
    ogImage: "https://brainrush.run/holopinch/og.png?v=20260801b",
  },
  "https://acriva.lizliz.xyz/": {
    title: "融销通 — 借得到 · 卖得出 · 问得着",
    description:
      "融销通（Acriva）是给土老板和合作社的一张经营台：农贷能申请、货盘能上架、专家能问到——钱、货、技术同台办成。",
    iconUrl: "https://acriva.lizliz.xyz/icon.svg",
    ogImage: "https://acriva.lizliz.xyz/og-image.png",
  },
  "https://reddit-viral.lizliz.xyz/": {
    title: "Reddit Viral — Market on Reddit without getting suspended",
    description:
      "Reddit marketing automation for founders and SaaS teams: high-karma accounts, AI-written posts, safe pacing — without agency prices.",
    iconUrl: "https://reddit-viral.lizliz.xyz/favicon.svg",
    ogImage: "https://reddit-viral.lizliz.xyz/og.png?v=20260801b",
  },
  "https://agent-crm.lizliz.xyz/": {
    title: "Agent CRM — The CRM for agentic revenue",
    description:
      "The agentic CRM that builds pipeline, advances deals, and grows accounts around the clock.",
    iconUrl: "https://agent-crm.lizliz.xyz/icon.svg",
    ogImage: "https://agent-crm.lizliz.xyz/og-image.png",
  },
  "https://cutting-die.lizliz.xyz/": {
    title: "Foldy — Packaging Dielines, Drafted in 30 Seconds",
    description:
      "For merchandisers who wait on no one. Pick a box style, enter dimensions, get cut lines and fold lines. Export SVG/DXF/PDF drafts — factory verifies before die-making.",
    iconUrl: "https://cutting-die.lizliz.xyz/favicon-32x32.png",
    ogImage: "https://dieline-generator.lizliz.xyz/og.png",
  },
  "https://shelfplan.lizliz.xyz/": {
    title: "ShelfPlan — From Empty Shell to Procurement List",
    description:
      "零售空间规划工具：从空房子到可执行采购清单。报价引擎，不是3D渲染工具。",
    iconUrl: "https://shelfplan.lizliz.xyz/favicon.svg",
    ogImage: "https://shelfplan.lizliz.xyz/og-image.png",
  },
  "https://brainrush.run/flappy/": {
    title: "Flappy FPV — First-Person Flappy Bird",
    description:
      "Flappy Bird in first person. Fly through the pipes from inside the bird. Three.js, no install.",
    // Liz 2026-08-07: PNG only — favicon.svg was dropped from the repo (73fd4a2);
    // the old SVG still lingered on the CDN edge and rendered as the ugly stale icon.
    iconUrl: "https://brainrush.run/flappy/favicon.png",
    ogImage: "https://brainrush.run/flappy/og.png?v=20261208a",
  },
  "https://brainrush.run/": {
    title: "BrainRush Arcade · Five browser games by Liz",
    description:
      "Five free browser games by Liz: Afterbell, Rewire City, Brain Rush, Flappy FPV, and HoloPinch — puzzle, arcade, study, and browser AR.",
    iconUrl: "https://brainrush.run/brain-rush-icon.svg",
    ogImage: "https://brainrush.run/brain-rush-social.png",
  },
  "https://brainrush.run/afterbell/": {
    title: "Afterbell · 下课铃后 — 用日常科学耍鬼脱身",
    description:
      "晚自习停电了！用手电折光、铜铃引怪、金属搭电路、浇水催藤，把日常科学变成脱身绝招。",
    iconUrl: "https://brainrush.run/afterbell/favicon.svg",
    ogImage: "https://brainrush.run/afterbell/og-image.png",
  },
  "https://brainrush.run/rewire/": {
    title: "Rewire City · 重连之城",
    description:
      "Restore a flooded subway grid with real physics: bridge live water with steel, block surges with wood, and break rusted doors with the 07:15 train.",
    iconUrl: "https://brainrush.run/rewire/favicon.svg",
    ogImage: "https://brainrush.run/rewire/og-image.png",
  },
  "https://pep-words.lizliz.xyz/": {
    title: "PEP 英语词汇｜小学初中单词检索、卡片与测试",
    description:
      "人教版 PEP 单词工具：检索释义、收藏导出、卡片复习、快速测试。免费。",
    iconUrl: "https://pep-words.lizliz.xyz/pep-words-logo.svg",
    ogImage: "https://pep-words.lizliz.xyz/pep-words-screenshot.png",
  },
  "https://vibe-gba.lizliz.xyz/": {
    title: "vibe-gba — Scratch-built Rust GBA emulator",
    description:
      "A Rust Game Boy Advance emulator prototype with Emerald education objective mode. Bring your own legal ROM — no ROMs included.",
    iconUrl: "https://vibe-gba.lizliz.xyz/favicon.svg",
    ogImage: "https://vibe-gba.lizliz.xyz/og-image.png",
  },
  "https://bitcoin-whitepaper.lizliz.xyz/": {
    title: "比特币白皮书中文翻译 2025 | Liz",
    description:
      "《Bitcoin: A Peer-to-Peer Electronic Cash System》中文翻译 2025 版，保留白皮书结构、图示、公式与参考文献。",
    iconUrl: "https://bitcoin-whitepaper.lizliz.xyz/assets/favicon.svg",
    ogImage: "https://bitcoin-whitepaper.lizliz.xyz/assets/og-image.png",
  },
  "https://pausey.lizliz.xyz/": {
    title: "Pausey — Minimal pause & breathing",
    description: "A minimal pause and breathing tool.",
    // Prefer existing svg (~3KB) over pausey-icon-512.png (~331KB) — tile icons are 28px.
    iconUrl: "https://pausey.lizliz.xyz/favicon.png",
    // Interim host until pausey.lizliz.xyz ships /og-image.png (asset also in pausey repo).
    ogImage: "https://pausey.lizliz.xyz/og-image.png",
  },
  "https://lizliz.xyz/adventurex-2026/": {
    title: "AdventureX 2026 志愿者频道 — 数据侧写",
    description:
      "106 位志愿者、4779 条消息、23 天：一个群聊如何临时承担了一场活动的全部运转。中英双语数据叙事。",
    iconUrl: "https://lizliz.xyz/favicon.svg",
    ogImage: "https://lizliz.xyz/adventurex-2026/og.png",
  },
};

/** Skill packs — landing pages (zip remains the download target on each page). */
const SKILL_PACKS = [
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#doubao-tts",
    title: "Doubao TTS Skill — 豆包语音 TTS / Podcast / ASR",
    description:
      "Turn articles into speech, dual-speaker podcasts, and ASR transcripts via Volcengine 豆包. For writing pipelines.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/doubao-tts.svg?v=2",
    ogImage: "https://lizliz.xyz/og/skills/doubao-tts.png",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#geo-job-hunt",
    title: "Geo Job Hunt Skill — 地理围栏找工作",
    description:
      "Find Liepin jobs inside an Amap radius, reverse-check companies, watch new roles, batch-apply with rate limits.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/geo-job-hunt.svg?v=2",
    ogImage: "https://lizliz.xyz/og/skills/geo-job-hunt.png",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#landing-page-replication-v5",
    title: "Landing Page Replication v5 — 高保真落地页复刻",
    description:
      "Copy a marketing landing page with measurable gates: capture, density, micro-parity, offline behavior probes.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/landing-page-replication-v5.svg?v=2",
    ogImage: "https://lizliz.xyz/og/skills/landing-page-replication-v5.png",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#video-script-conversion",
    title: "Video Script Conversion Skill — 文章→口播脚本",
    description:
      "Turn articles into spoken short-video scripts: rebuild, refine, clean transcripts, audit for a human voice.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/video-script-conversion.svg?v=2",
    ogImage: "https://lizliz.xyz/og/skills/video-script-conversion.png",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#design-md-visual-system",
    title: "DESIGN.md Visual System Skill — 实现级视觉系统 · tokens+prose",
    description:
      "Write Genre-A DESIGN.md for coding agents: YAML tokens, Signature Treatments, Do/Don't, CJK — lint with @google/design.md.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/design-md-visual-system.svg?v=2",
    ogImage: "https://lizliz.xyz/og/skills/design-md-visual-system.png",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#webgl-threejs-background-animation",
    title:
      "WebGL Three.js Background Animation Skill — 融入页面的 3D 背景动画与游戏动效",
    description:
      "Three.js page backgrounds and game juice: batched draws, TUNING config, dissolve, parallax, zero GPU when off-screen.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/webgl-threejs-background-animation.svg?v=2",
    ogImage: "https://lizliz.xyz/og/skills/webgl-threejs-background-animation.png",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#interactive-projects-stream",
    title: "Interactive Projects Stream Skill — 连续可点内容流 / lane-track",
    description:
      "Continuous clickable content stream — lane-track transport, focus→static interaction mode, pause/resume, D/H/P popup. Zero new deps.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/interactive-projects-stream.svg?v=2",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#seo-master",
    title: "SEO Master Skill — 全站 SEO/GEO 审计与生成式引擎引用测量",
    description:
      "Full-site SEO/GEO audit plus generative-engine citation measurement — one workflow, evidence over vibes.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/seo-master.svg?v=2",
  },
  {
    kind: "skill",
    url: "https://lizliz.xyz/skills#github-telegram-feedback-pipeline",
    title: "GitHub Telegram Feedback Pipeline — CF Pages 反馈 → GitHub + Telegram",
    description:
      "Same-origin CF Pages feedback to GitHub Issues and/or Telegram — header chrome, dual-channel degrade, not a SaaS FAB.",
    iconUrl: "https://lizliz.xyz/assets/icons/skills/github-telegram-feedback-pipeline.svg?v=1",
  },
  {
    kind: "templates",
    url: "https://lizliz.xyz/templates",
    title: "Design Templates Pack — 设计模板资源包",
    description:
      "Reusable design systems, landing templates, UI micro-patterns, and craft checklists — DESIGN.md + HTML/CSS/TS sources. Unzip and reuse.",
    iconUrl: "https://lizliz.xyz/assets/icons/templates.svg",
    ogImage: "https://lizliz.xyz/og/templates.png",
  },
];

function decodeEntities(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function absoluteUrl(value, base) {
  if (!value) return "";
  try {
    return new URL(value, base).toString();
  } catch {
    return "";
  }
}

function metaContent(html, selector) {
  const attrPattern = "(?:property|name|itemprop)=[\\\"']" + selector + "[\\\"']";
  const re = new RegExp("<meta[^>]+" + attrPattern + "[^>]+content=[\\\"']([^\\\"']+)[\\\"'][^>]*>", "i");
  const reverse = new RegExp("<meta[^>]+content=[\\\"']([^\\\"']+)[\\\"'][^>]+" + attrPattern + "[^>]*>", "i");
  return html.match(re)?.[1] || html.match(reverse)?.[1] || "";
}

function titleContent(html) {
  return html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() || "";
}

function faviconUrl(html, base) {
  const icon = html.match(
    /<link[^>]+rel=["'][^"']*(?:icon|shortcut icon|apple-touch-icon)[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>/i,
  )?.[1];
  const reverse = html.match(
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*(?:icon|shortcut icon|apple-touch-icon)[^"']*["'][^>]*>/i,
  )?.[1];
  return absoluteUrl(icon || reverse || "", base);
}

async function fetchPreview(url) {
  const fallback = FALLBACKS[url] || {};
  // Prefer curated bitcoin fallback (stable assets).
  if (url === "https://bitcoin-whitepaper.lizliz.xyz/") {
    return { kind: "site", url, ...fallback, title: decodeEntities(fallback.title || url), description: decodeEntities(fallback.description || "Project by Liz.") };
  }
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "lizliz.xyz build-time OG preview generator" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const scrapedIcon = faviconUrl(html, url);
    const scrapedTitle = metaContent(html, "og:title") || titleContent(html) || "";
    const scrapedDesc =
      metaContent(html, "og:description") || metaContent(html, "description") || "";
    // Prefer curated title when scrape is just a short brand name.
    const title =
      fallback.title && scrapedTitle && scrapedTitle.length < 18 && fallback.title.length > scrapedTitle.length
        ? fallback.title
        : scrapedTitle || fallback.title || url;
    return {
      kind: "site",
      url,
      title: decodeEntities(title),
      description: decodeEntities(scrapedDesc || fallback.description || "Project by Liz."),
      iconUrl: scrapedIcon || fallback.iconUrl || "",
      ogImage: absoluteUrl(metaContent(html, "og:image"), url) || fallback.ogImage || "",
    };
  } catch (error) {
    console.warn(`project preview fallback used for ${url}: ${error.message}`);
    return {
      kind: "site",
      url,
      title: decodeEntities(fallback.title || url),
      description: decodeEntities(fallback.description || "Project by Liz."),
      iconUrl: fallback.iconUrl || "",
      ogImage: fallback.ogImage || "",
    };
  }
}

async function main() {
  const sites = await Promise.all(PROJECT_URLS.map(fetchPreview));
  // Registry = single source of truth for card copy (also feeds sync-og-copy.cjs).
  for (const p of sites) {
    const copy = COPY[p.url];
    if (!copy) continue;
    if (copy.title) p.title = copy.title;
    if (copy.description) p.description = copy.description;
  }
  // Curated final word for icon/og after scrape + fallbacks.
  const CURATED = {
    "https://brainrush.run/holopinch/": {
      iconUrl: "https://brainrush.run/holopinch/favicon.svg?v=20260801b",
      ogImage: "https://brainrush.run/holopinch/og.png?v=20260801b",
    },
    "https://reddit-viral.lizliz.xyz/": {
      iconUrl: "https://reddit-viral.lizliz.xyz/favicon.svg?v=20260801b",
      ogImage: "https://reddit-viral.lizliz.xyz/og.png?v=20260801b",
    },
    "https://brainrush.run/flappy/": {
      iconUrl: "https://brainrush.run/flappy/favicon.png",
      ogImage: "https://brainrush.run/flappy/og.png?v=20261208a",
    },
    "https://brainrush.run/": {
      iconUrl: "https://brainrush.run/brain-rush-icon.svg",
      ogImage: "https://brainrush.run/brain-rush-social.png",
    },
    "https://brainrush.run/afterbell/": {
      iconUrl: "https://brainrush.run/afterbell/favicon.svg",
      ogImage: "https://brainrush.run/afterbell/og-image.png",
    },
    "https://brainrush.run/rewire/": {
      iconUrl: "https://brainrush.run/rewire/favicon.svg",
      ogImage: "https://brainrush.run/rewire/og-image.png",
    },
    "https://pep-words.lizliz.xyz/": {
      iconUrl: "https://pep-words.lizliz.xyz/pep-words-logo.svg",
      ogImage: "https://pep-words.lizliz.xyz/pep-words-screenshot.png",
    },
    "https://pausey.lizliz.xyz/": {
      iconUrl: "https://pausey.lizliz.xyz/favicon.png",
      ogImage: "https://pausey.lizliz.xyz/og-image.png",
    },
    "https://vibe-gba.lizliz.xyz/": {
      iconUrl: "https://vibe-gba.lizliz.xyz/favicon.svg",
      ogImage: "https://vibe-gba.lizliz.xyz/og-image.png",
    },
  };
  for (const p of sites) {
    const c = CURATED[p.url];
    if (!c) continue;
    if (c.iconUrl) p.iconUrl = c.iconUrl;
    if (c.ogImage) p.ogImage = c.ogImage;
  }

  // Prefer fallback icon when scrape is empty.
  for (const p of sites) {
    if (!p.iconUrl && FALLBACKS[p.url]?.iconUrl) {
      p.iconUrl = FALLBACKS[p.url].iconUrl;
    }
    if (!p.iconUrl && p.ogImage) {
      p.iconUrl = p.ogImage;
    }
  }
  const projects = [...sites, ...SKILL_PACKS];
  const outPath = path.join(__dirname, "..", "src", "generated", "project-previews.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(projects, null, 2) + "\n");
  console.log(`Project previews: ${projects.length} generated (${sites.length} sites + ${SKILL_PACKS.length} skills)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
