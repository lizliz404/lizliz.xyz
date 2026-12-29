# lizliz.xyz · Repository & Build Hygiene Contract

> Living canonical contract. Automated checks live in `scripts/audit.ts` and run on every `npm run check`.

## 1. `docs/` Root Discipline

Only living canonical contracts belong at `docs/` root:

- `DESIGN.md` — visual design system
- `IA.md` — information architecture and route ownership
- `SEO-GEO-PLAYBOOK.md` — indexing, structured data, GEO, and 28-day review contract
- `RUNWAY-DECOUPLING.md` — `/runway/*` Worker decoupling blueprint
- `HYGIENE.md` — this contract

Historical audits, checklists, and dated decisions (`audit-*.md`, `site-audit-*.md`, `reading-audit-*.md`, `craft-checklist-*.md`, `og-seo-craft-*.md`, `decision-*.md`, or any `*-2026-*.md`) MUST live under `docs/archive/`. Topic subdirectories `docs/design/` and `docs/frontier/` are preserved.

**Automated gate:** `scripts/audit.ts` fails if any `audit-*.md`, `site-audit-*.md`, `reading-audit-*.md`, or `*-2026-*.md` exists at `docs/` root.

## 2. `public/` Foreign Build Snapshot Guard

- `public/` stores only static site assets under allowlisted top-level directories: `images`, `textures`, `favicons`, `fonts`, `icons`, `audio`, `downloads`.
- No other top-level directory may contain `_astro/` or exceed **2 MB** (2,097,152 bytes).
- Temporary exception: `public/runway/` is allowlisted pending `docs/RUNWAY-DECOUPLING.md` Plan A cutover.
- Grandfathered legacy exceptions (must not gain `_astro/` or grow past baseline):
  - `public/articles/` (5,645,248 B — duplicate `universe-mayor` PNGs; remove after confirming no external hotlinks)
  - `public/share/` (2,110,532 B — frozen legacy Next.js share decks)

**Automated gate:** `scripts/audit.ts` scans `public/` top-level directories on every build.

## 3. Canonical, OG, and Robots Gates

- Every indexable prerendered route (`/`, `/articles/`, `/pausey/`, `/leafrest/`, `/articles/<slug>/`) MUST emit:
  - `<link rel="canonical" href="https://lizliz.xyz/...">`
  - non-empty `meta[property="og:title"]`, `meta[property="og:description"]`, `meta[property="og:url"]`, and `meta[property="og:image"]`
  - `meta[name="robots"]` containing `index, follow`
- `/404/` (`dist/404.html`) MUST emit `meta[name="robots"]` containing `noindex`.
- Unlisted share decks (`/share/*`) use `X-Robots-Tag: noindex, follow` in `public/_headers` (preserving link equity while excluding from search indexes).

**Automated gate:** `scripts/audit.ts` verifies canonical, OG title/description/url/image, and robots meta across all prerendered routes.

## 4. Single-Source Status & Catalog Sync

- Project status (`public` / `private` / `alpha` / `beta` / `demo` / `archived`) and entry kind must match across `src/generated/project-previews.json`, landing pages/prerender metadata, `public/og/*`, `public/llms.txt`, and `scripts/content.ts` (`sitemapUrls`) in the same commit.
- `client-catalog.json` filters strictly by `project.kind === 'site'` (no silent hardcoded URL exclusions). Standalone brand domains like `https://brainrush.run/` use `kind: 'brand'`.

## 5. Branch & Worktree Cleanup

- Work on short-lived feature branches/worktrees (e.g., `feat/<topic>-<MMDD>`).
- Never commit `node_modules/`, `.unipi/`, `.site-public/`, `.ssr/`, or `dist/`.
- Delete merged worktrees and stale local branches promptly after merge to keep the repo surface auditable.
