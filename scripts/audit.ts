import { createHash } from 'node:crypto';
import { readFile, readdir, stat, access } from 'node:fs/promises';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { catalogSchema } from '../src/model';

const SITE_ORIGIN = 'https://lizliz.xyz/';
const PUBLIC_DIR_ALLOWLIST = new Set([
  'images',
  'textures',
  'favicons',
  'fonts',
  'icons',
  'audio',
  'downloads',
  // TODO: remove after RUNWAY-DECOUPLING.md Plan A cutover
  'vitrine',
]);
const PUBLIC_DIR_MAX_BYTES = 2 * 1024 * 1024;
const LEGACY_PUBLIC_DIR_CAPS: Record<string, number> = {
  // Duplicate universe-mayor PNGs (5.65 MB); verify no external hotlinks before deleting
  articles: 5_645_248,
  // Frozen legacy Next.js share decks (2.11 MB); keep capped so it cannot grow
  share: 2_110_532,
};
const DISALLOWED_DOCS_ROOT_PATTERNS = [
  /^audit-.*\.md$/,
  /^site-audit-.*\.md$/,
  /^reading-audit-.*\.md$/,
  /.*-2026-.*\.md$/,
];

async function measureDir(dir: string): Promise<{ bytes: number; hasAstro: boolean }> {
  let bytes = 0;
  let hasAstro = false;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '_astro') hasAstro = true;
      const nested = await measureDir(fullPath);
      bytes += nested.bytes;
      hasAstro = hasAstro || nested.hasAstro;
    } else if (entry.isFile()) {
      bytes += (await stat(fullPath)).size;
    }
  }
  return { bytes, hasAstro };
}

// Gate 2: docs/ root hygiene — historical audits/decisions must live in docs/archive/
const docsEntries = await readdir('docs', { withFileTypes: true });
for (const entry of docsEntries) {
  if (!entry.isFile()) continue;
  if (DISALLOWED_DOCS_ROOT_PATTERNS.some(pattern => pattern.test(entry.name))) {
    throw new Error(`docs/ root hygiene violation: move docs/${entry.name} to docs/archive/`);
  }
}

// Gate 3: public/ foreign build snapshot guard
let checkedPublicDirs = 0;
for (const entry of await readdir('public', { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  checkedPublicDirs++;
  if (PUBLIC_DIR_ALLOWLIST.has(entry.name)) continue;
  const { bytes, hasAstro } = await measureDir(path.join('public', entry.name));
  if (hasAstro) {
    throw new Error(`Foreign build snapshot detected: public/${entry.name}/ contains _astro/`);
  }
  const limit = LEGACY_PUBLIC_DIR_CAPS[entry.name] ?? PUBLIC_DIR_MAX_BYTES;
  if (bytes > limit) {
    throw new Error(`public/${entry.name}/ exceeds size cap (${bytes} > ${limit} bytes)`);
  }
}

const catalog = catalogSchema.parse(JSON.parse(await readFile('.site-public/catalog.json', 'utf8')));
const routes = ['', 'articles', 'pausey', 'leafrest', '404', ...catalog.articles.map(article => `articles/${article.slug}`)];
let checkedReferences = 0;
for (const route of routes) {
  const html = await readFile(`dist/${route ? `${route}/` : ''}index.html`, 'utf8');
  const page = new JSDOM(html); const doc = page.window.document;
  if (!doc.querySelector('h1')?.textContent) throw new Error(`Missing heading on static page: /${route}`);
  const robots = doc.querySelector('meta[name=robots]')?.getAttribute('content') ?? '';
  if (route === '404' ? !robots.includes('noindex') : !robots.includes('index, follow')) throw new Error(`Unexpected robots meta on /${route}: ${robots}`);
  // Gate 1: Canonical & OG gate for all indexable prerendered routes
  if (route !== '404') {
    const canonical = doc.querySelector('link[rel=canonical]')?.getAttribute('href') ?? '';
    if (!canonical.startsWith(SITE_ORIGIN)) throw new Error(`Missing or invalid canonical on /${route}: ${canonical}`);
    const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() ?? '';
    if (!ogTitle) throw new Error(`Missing og:title on /${route}`);
    const ogDescription = doc.querySelector('meta[property="og:description"]')?.getAttribute('content')?.trim() ?? '';
    if (!ogDescription) throw new Error(`Missing og:description on /${route}`);
    const ogUrl = doc.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? '';
    if (!ogUrl.startsWith(SITE_ORIGIN)) throw new Error(`Missing or invalid og:url on /${route}: ${ogUrl}`);
    const ogImage = doc.querySelector('meta[property="og:image"]')?.getAttribute('content')?.trim() ?? '';
    if (!ogImage.startsWith(SITE_ORIGIN)) throw new Error(`Missing or invalid og:image on /${route}: ${ogImage}`);
    await access(`dist${new URL(ogImage).pathname}`);
    checkedReferences++;
    if (!doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content')?.trim()) throw new Error(`Missing twitter:title on /${route}`);
    if (!doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content')?.trim()) throw new Error(`Missing twitter:image on /${route}`);
  }
  const initial = doc.getElementById('initial-state'); if (!initial?.textContent) throw new Error(`No hydration data: /${route}`);
  JSON.parse(initial.textContent);
  for (const element of Array.from(doc.querySelectorAll('script[src],link[rel=stylesheet],link[rel=modulepreload],link[rel=icon],link[rel=apple-touch-icon],link[rel=manifest],img[src],source[srcset],a[download]'))) {
    const reference = element.getAttribute('src') ?? element.getAttribute('href') ?? element.getAttribute('srcset');
    if (!reference || !reference.startsWith('/') || reference.startsWith('//')) continue;
    await access(`dist${reference.split('?')[0]}`); checkedReferences++;
  }
  if (route.startsWith('articles/') && !doc.querySelector('.prose')?.textContent?.trim()) throw new Error(`Empty article: ${route}`);
  page.window.close();
}
await access('dist/agent-manifest.json'); await access('dist/404.html');
const resumePdf = await readFile('dist/resume.pdf');
const expectedResumeSha = (await readFile('dist/resume.pdf.sha256', 'utf8')).trim().split(/\s+/)[0];
const actualResumeSha = createHash('sha256').update(resumePdf).digest('hex');
if (!expectedResumeSha || actualResumeSha !== expectedResumeSha) {
  throw new Error(`dist/resume.pdf sha256 mismatch: expected ${expectedResumeSha || '(empty)'}, got ${actualResumeSha}`);
}
console.info(JSON.stringify({ event: 'artifact-audit-passed', routes: routes.length, publicDirsChecked: checkedPublicDirs, docsRootChecked: true, localAssetReferences: checkedReferences, resumeSha256: actualResumeSha.slice(0, 12), errors: 0 }));
