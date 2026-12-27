import { createHash } from 'node:crypto';
import { readFile, access } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { catalogSchema } from '../src/model';

const catalog = catalogSchema.parse(JSON.parse(await readFile('.site-public/catalog.json', 'utf8')));
const routes = ['', 'articles', 'pausey', 'leafrest', '404', ...catalog.articles.map(article => `articles/${article.slug}`)];
let checkedReferences = 0;
for (const route of routes) {
  const html = await readFile(`dist/${route ? `${route}/` : ''}index.html`, 'utf8');
  const page = new JSDOM(html); const doc = page.window.document;
  if (!doc.querySelector('h1')?.textContent) throw new Error(`Missing heading on static page: /${route}`);
  const robots = doc.querySelector('meta[name=robots]')?.getAttribute('content') ?? '';
  if (route === '404' ? !robots.includes('noindex') : !robots.includes('index, follow')) throw new Error(`Unexpected robots meta on /${route}: ${robots}`);
  const initial = doc.getElementById('initial-state'); if (!initial?.textContent) throw new Error(`No hydration data: /${route}`);
  JSON.parse(initial.textContent);
  for (const element of Array.from(doc.querySelectorAll('script[src],link[rel=stylesheet],link[rel=modulepreload],img[src],source[srcset],a[download]'))) {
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
console.info(JSON.stringify({ event: 'artifact-audit-passed', routes: routes.length, localAssetReferences: checkedReferences, resumeSha256: actualResumeSha.slice(0, 12), errors: 0 }));
