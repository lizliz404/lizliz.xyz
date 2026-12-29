# Reading & Footer Audit — 2026-12-29

Worktree: `/home/liz/.paseo/worktrees/1hepw2o5/lizliz-reading-1229` (base `origin/main` cd469de). Browser: isolated headless Chrome on `:9223`, preview on `:4189` (`vite preview`).

## What changed

- `src/HorizonFooter.tsx`: supersampled (3x) wordmark mask at 0.44h/0.185w, baseline 0.53h, solid strokes with 1-cell drop shadow; horizon lowered to 0.65h so the wordmark never clips; top sky fade is alpha-feathered into paper instead of checkerboard dots; night coast palette warmed (charcoal→mauve sky, deep teal sea, warm moon/glints/beam); lighthouse beam toned down and kept clear of the wordmark; repaint on `document.fonts.ready` for coast and city.
- `src/CityScene.ts`: subtle moon halo for depth; font-ready repaint handled by footer.
- `src/global.css` / `src/styles.ts`: removed opacity from reader meta, lede, article-nav labels, related labels/descriptions (now solid `--secondary`); prose links use `--accent-2` with a visible `--link-underline`; new `--code-bg`, code/table overflow + header surface; footer scene toggle is a pill button (44px target); TOC `<details>` styling and mobile spacing; accent text token for heatmap "玩一局".
- `src/App.tsx`: collapsible TOC (`ArticleToc`, closed by default ≤700px, open on desktop; keeps all links in DOM); Pausey hero shows beta/plugin-marketplace status.
- `src/products.css`: shared product status line style.
- `src/generated/project-previews.json`: Pausey card says "Beta · … Install from GitHub."; Leafrest card says "Private Linux alpha · …". Matches `/pausey/`, `/leafrest/` meta/OG descriptions and `llms.txt`.

## Measured evidence

Content net width (`.prose`, CSS px; 15px scrollbar accounts for inner drop at 768):

| Viewport | Article prose | Left | Page overflow |
|---|---|---|---|
| 320 | 280 | 20 | none (320/320) |
| 390 | 350 | 20 | none (390/390) |
| 768 | 705 (avail 753 − 48) | 24 | none |
| 1280 | 768 | 249 | none |
| 1440 | 768 | 329 | none |
| 1920 | 768 | 569 | none |

Product hero net width at 1280 / 1440 / 1920 = 1040px, no page overflow. Table at 320px scrolls inside `.prose` (366 > 280) without overflowing the document.

Contrast (WCAG, computed from rendered colors):

| Element | Light before | Light after | Dark before | Dark after |
|---|---|---|---|---|
| `.readerMeta` (secondary) | 3.95 | 6.22 | 4.76 | 6.55 |
| `.articleNavLabel` / `.relatedLabel` | 2.39 | 6.22 | 3.03 | 6.55 |
| `.relatedDesc` | 3.55 | 6.22 | 4.37 | 6.55 |
| Prose link text | ink 12.0 (no color cue) | 5.57 teal | 11.2 | 8.32 mint |
| Prose/TOC link underline | 1.33 border | 3.55 | 1.70 border | 5.59 |
| Code block text vs `--code-bg` | — | 11.25 | — | 12.42 |
| Accent text `玩一局` | 3.36 accent | 5.41 `--accent-text` | 6.4 | 6.4+ |

## Interaction & performance checks

- Footer scene toggle click + keyboard: `coast ↔ city` switches, button label flips (`看城市` ↔ `看海岸`); stage `data-scene` updates.
- Coast animation: on-screen canvas frames change; after scrolling to top (footer offscreen) canvas frames are identical over 500 ms (rAF stopped); with `prefers-reduced-motion: reduce` frames are identical and footer draws once.
- Mobile article (`390×844`): TOC starts collapsed behind "本文目录 9"; tapping expands all headings.
- Focus: 2px solid `rgb(40,108,105)` outline, 4px offset, 44px minimum button height on footer toggle.
- `npm run check`: typecheck, ESLint/StyleX, client+SSR build, prerender (50 routes), 25 Vitest tests, artifact audit — all pass.

## Not verified / remaining

- Project marquee hover popup copy not exercised in headless Chrome because `(hover: hover) and (pointer: fine)` is false there; verified via built `dist/catalog.json` instead. Needs a quick human/fine-pointer check.
- Real-device (iOS/Android) font rasterization and low-light display are not covered; screenshots are headless Chrome at DPR 1/2.
- P1 repo-selection / 28-day traffic comparison and `/runway/` static-vs-Worker boundary review in `TODO.md` are untouched; Pausey/Leafrest gated access themselves were not re-verified from this repo.
