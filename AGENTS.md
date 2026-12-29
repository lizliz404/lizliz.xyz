# AGENTS.md — lizliz.xyz

Single Solid 2 + Vite personal site repository for lizliz.xyz. Production deploys from `dist/` via Cloudflare Workers Builds Git (`wrangler.jsonc`). The frozen Next.js codebase is preserved under git tag `nextjs-freeze-2026-12-02`.

## Build & Check

- `npm run dev` — local Vite dev server (`:4179`)
- `npm run check` — compile content into `.site-public/`, typecheck, ESLint/StyleX check, Vite client + SSR build, prerender `dist/`, Vitest suite, and static artifact audit.

## Article Image Publishing

1. Put source images under `public/images/articles/<article-slug>/<image-name>.png`.
2. Reference them in Markdown with `/images/articles/<article-slug>/<image-name>.png`.
3. Run `node scripts/optimize-images.cjs` before commit to emit `.avif` and `.webp` siblings.
4. Verify live `.png`, `.avif`, and `.webp` URLs return `200` after push.

## Deployment

This site is served by Cloudflare Worker `lizliz-xyz` through Workers Builds Git (`assets.directory = "./dist"` in `wrangler.jsonc`). Deploy by committing and pushing to GitHub; do not use direct Cloudflare upload unless Liz explicitly asks.

## Media and download artifacts

Large distribution media do not belong in git or `dist/`. Article/podcast MP3s live in the `lizliz-site-media` R2 bucket under `audio/...`, served by `worker/index.js` at `/audio/...`. Skill and template packs link directly to their GitHub repos.

## Templates & OSINT Reuse (Mandatory)

Before any UI/IA/landing-page/design task, read `~/dev/repos/design-templates/templates/README.md` and select the matching template/DD doc instead of designing from scratch. After finishing reusable research or OSINT/DD, write it back to `~/dev/repos/design-templates/templates/` (with a routing line in `README.md`) so knowledge compounds across sessions.
