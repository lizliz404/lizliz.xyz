---
version: active
name: LizLiz Coastal Daylight
description: Bright, airy, low-intrusion editorial personal site with sunlit sea-air paper default, cool moonlit slate night toggle, coral-vermilion koi strictly excluded from text blocks, GitHub heatmap BFS snake game, and a Pareto-optimal Canvas 2D Bayer-dithered coastal horizon footer.
updated: "2026-12-27"
colors:
  light:
    background: "#f7faf9"
    surface: "#ffffff"
    hover: "#ebf2f0"
    foreground: "#152229"
    muted: "#4f6470"
    border: "#d8e3e1"
    accent: "#df5b36"
    accent2: "#2279b5"
    heatmap: ["#e7efed", "#bce3cd", "#76c89d", "#39a46b", "#1d7546"]
  dark:
    background: "#0e1621"
    surface: "#14202e"
    hover: "#192838"
    foreground: "#e9f1f7"
    muted: "#92a8ba"
    border: "#233447"
    accent: "#ff8c66"
    accent2: "#6ab7f2"
    heatmap: ["#182530", "#1d4b37", "#287a52", "#41b379", "#7de0a8"]
typography:
  display: "Instrument Serif (Latin) + CJK sans fallback"
  body: "Lora + CJK sans fallback"
  ui: "Poppins + CJK sans fallback"
  mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
layout:
  maxWidth: "760px"
  order:
    - masthead-and-connect
    - selected-projects-river
    - writing
    - activity-heatmap-snake
    - coastal-horizon-footer
rules:
  - Default theme is bright coastal daylight (`#f7faf9`); night mode (`data-theme="dark"`) is an optional cool ocean-slate toggle persisted in `localStorage['liz-theme']`.
  - Pausey lives inside the project river marquee (`ProjectsMarquee`), never as a dangling note below `#projects`.
  - Koi canvas strictly excludes EVERY `[data-koi-block]` (masthead, connect row, writing, activity, footer) across ALL viewport widths with scroll-synced `measureContent()` and hard positional clamping/reflection.
  - Scenic footer uses plain Canvas 2D over a `3-4px` logical cell grid (0 KB external images, no WebGL2, 0% idle CPU offscreen, radial Bayer dither wave on theme switch).
  - Never copy `wl.do`'s full-section `filter: blur()` reveal or unoptimized raster assets.
  - OG images use English as primary headline (Chinese optional corner sub-label), verified visually at 1200x630.
---

# LizLiz Design Contract (`2026-12-27`)

- **Core feel**: 清爽、明亮、轻盈、低侵入（airy coastal daylight），取代旧版偏沉闷暗褐的 `#1c1a16`。
- **Palette (4 main tones)**: 海雾白底 `#f7faf9` · 深青灰墨 `#152229` · 珊瑚橙 `#df5b36` · 晴空蓝 `#2279b5`；夜间模式为清澈海夜 `#0e1621`。
- **Signature interactions**:
  1. `Koi.tsx` — 实时网格锦鲤，点击空白处显隐；硬碰撞反弹 + 滚动即时同步边界，绝不侵入正文、`#activity` 或页脚。
  2. `HeatmapSnake.tsx` — 真实 GitHub 贡献热力图（`scripts/update-heatmap.mjs` 更新静态 JSON，零运行时后端），自带 BFS 自动巡航 + `Play a round` 可玩穿墙贪吃蛇。
  3. `HorizonFooter.tsx` — 清晨海风/月夜海岸（Canvas 2D 低分辨率 Bayer 有序抖动，0 外链图、无 WebGL2、顶边透明融底、切换主题径向扩散波、点击海面泛涟漪）。
  4. `Delights.tsx` — 手绘 SVG 划痕下划线 + 倾斜便利贴气泡、复制图标变勾 + `role="status"` 无障碍播报、轻声问候轮播（`你好 / Hello`）。
