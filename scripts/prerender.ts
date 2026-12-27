import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { articleSchema, catalogSchema, type Article } from '../src/model';

const catalog = catalogSchema.parse(JSON.parse(await readFile('src/generated/catalog.json', 'utf8')));
const template = await readFile('dist/index.html', 'utf8');
const { renderPage }: typeof import('../src/entry-server') = await import(pathToFileURL(path.resolve('.ssr/entry-server.js')).href);
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const routes = ['/', '/articles/', '/pausey/', '/leafrest/', '/404/', ...catalog.articles.map(article => `/articles/${article.slug}/`)];
for (const route of routes) {
  const slug = /^\/articles\/([a-z0-9-]+)\/$/.exec(route)?.[1];
  const article: Article | undefined = slug ? articleSchema.parse(JSON.parse(await readFile(`.site-public/content/${slug}.json`, 'utf8'))) : undefined;
  const initial = { path: route, ...(article ? { article } : {}) };
  const { html, hydration } = renderPage(initial);
  const title = article ? `${article.title} — LizLiz` : route === '/' ? 'LizLiz' : `${route === '/articles/' ? '写作' : route === '/pausey/' ? 'Pausey' : route === '/leafrest/' ? 'Leafrest / 栖页' : '404'} — LizLiz`;
  const state = `<script type="application/json" id="initial-state">${JSON.stringify(initial).replaceAll('<', '\\u003c')}</script>`;
  let result = template.replace('<!--app-->', html).replace('<!--state-->', state).replace('</head>', `${hydration}</head>`).replace('<title>LizLiz</title>', `<title>${escape(title)}</title>`);
  if (route === '/leafrest/') {
    result = result.replace('<meta name="description" content="Liz 的写作与项目。"/>', '<meta name="description" content="Leafrest / 栖页 — A calm, native Markdown editor built with Go and MyGo. A stronger Omawrite, not a smaller ArcMD."/><meta property="og:title" content="Leafrest / 栖页 — Calm, native Markdown editor"/><meta property="og:description" content="One quiet opaque paper card, floating Liquid Glass sidebar and outline, live inline Markdown without rewriting untouched bytes, and conflict-safe auto-save."/><meta property="og:image" content="https://lizliz.xyz/images/leafrest/paper.png"/><meta name="twitter:card" content="summary_large_image"/>');
  }
  if (route === '/404/') {
    result = result.replace('<meta name="robots" content="index, follow"/>', '<meta name="robots" content="noindex, nofollow"/>');
  }
  const directory = path.join('dist', route);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'index.html'), result);
  if (route === '/404/') await writeFile('dist/404.html', result);
}
console.info(JSON.stringify({ event: 'prerender-complete', routes: routes.length }));
