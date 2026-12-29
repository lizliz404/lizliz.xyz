---
version: active
name: LizLiz Reading Themes
description: Warm paper and charcoal reading themes, coral koi, a playable GitHub heatmap and interchangeable pixel scenes.
updated: "2026-12-29"
colors:
  light:
    background: "#f9f4e9"
    surface: "#fcfaf4"
    hover: "#eee8dc"
    foreground: "#382e26"
    muted: "#635951"
    border: "#dcd5c8"
    accent: "#df5b36"
    accent2: "#286c69"
    heatmap: ["#edeee5", "#bce3cd", "#76c89d", "#39a46b", "#1d7546"]
  dark:
    background: "#2c2824"
    surface: "#36322d"
    hover: "#403b35"
    foreground: "#e5e1d7"
    muted: "#b2ada3"
    border: "#514b44"
    accent: "#ff8c66"
    accent2: "#94cfc0"
    heatmap: ["#3d3932", "#1d4b37", "#287a52", "#41b379", "#7de0a8"]
typography:
  display: "Instrument Serif (Latin) + CJK sans fallback"
  body: "Lora + CJK sans fallback"
  ui: "Poppins + CJK sans fallback"
  mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
layout:
  maxWidth: "816px (product 1088px), gutters 24px / 20px up to 600px"
  order:
    - masthead-and-connect
    - selected-projects-river
    - writing
    - activity-heatmap-snake
    - scenic-footer
rules:
  - Store the reading theme in localStorage[liz-theme]. The default light scene is a coast and the default dark scene is a city. Either scene can be swapped on the page.
  - Pausey lives inside the project river marquee (`ProjectsMarquee`), never as a dangling note below `#projects`.
  - Koi canvas strictly excludes EVERY `[data-koi-block]` (masthead, connect row, writing, activity, footer) across ALL viewport widths with scroll-synced `measureContent()` and hard positional clamping/reflection.
  - Render scenes in Canvas 2D. The city is static. Pause coastal animation offscreen and respect reduced motion.
  - Keep the pixel wordmark solid (supersampled mask, one-cell drop shadow) and clear of the horizon. Repaint once when fonts finish loading. The night coast uses warm charcoal-to-mauve sky and deep teal sea, not cold blue; the scene toggle is a pill button.
  - Never copy `wl.do`'s full-section `filter: blur()` reveal or unoptimized raster assets.
  - OG images use English as primary headline (Chinese optional corner sub-label), verified visually at 1200x630.
---

# LizLiz Design Contract (`2026-12-29`)

- 以长时间阅读为目标，页面和卡片采用同一暖色系，避免纯白、纯黑和高亮反差。
- 参考 `design-templates/templates/design-color-surface-preferences.md` B 带。`src/global.css` 中的 OKLCH 为准，上表 Hex 为近似值。夜间纸色明度从示例的 0.20 提到 0.28。
- 次级文字与元信息使用实色 `--secondary`（不再叠加 opacity，亮度对比 ≥6:1）；正文链接用 `--accent-2` + 可见下划线（≥3:1）；代码块用 `--code-bg` 与纸色区分。手机长文目录折叠为 `<details>`，桌面默认展开。
- **Signature interactions**:
  1. `Koi.tsx` — 实时网格锦鲤，点击空白处显隐；硬碰撞反弹 + 滚动即时同步边界，绝不侵入正文、`#activity` 或页脚。
  2. `HeatmapSnake.tsx` — 真实 GitHub 贡献热力图（`scripts/update-heatmap.mjs` 更新静态 JSON，零运行时后端），自带 BFS 自动巡航 + `Play a round` 可玩穿墙贪吃蛇。
  3. `HorizonFooter.tsx` 与 `CityScene.ts` — 暖霞海岸与城市列车可单独切换。海景保留日夜版本与点击涟漪。场景不限定未来主题。
  4. `Delights.tsx` — 手绘 SVG 划痕下划线 + 倾斜便利贴气泡、复制图标变勾 + `role="status"` 无障碍播报、轻声问候轮播（`你好 / Hello`）。
