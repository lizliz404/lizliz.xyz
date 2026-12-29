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
  const product = route === '/leafrest/' ? {
    title: 'Leafrest 栖页 · Linux 原生 Markdown 编辑器',
    description: '直接编辑 Obsidian 或 Git 文件夹里的 Markdown，保存前检查外部修改。预览日夜主题、选字工具和大纲，查看 Linux 内测条件。',
    image: '/images/leafrest/paper.png',
    themeColor: '#F2EBDC',
  } : route === '/pausey/' ? {
    title: 'Pausey · Omarchy 休息提醒插件',
    description: '根据桌面活跃时间提醒你休息，使用麦克风时可以自动推迟。查看 Pausey 测试版的安装命令和源码。',
    image: '/og/pausey.png',
    themeColor: '#0B0E11',
  } : null;
  if (product) {
    result = result.replace('<meta name="theme-color" content="#f9f4e9"/>', `<meta name="theme-color" content="${product.themeColor}"/>`);
  }
  if (route === '/404/') {
    result = result.replace('<meta name="robots" content="index, follow"/>', '<meta name="robots" content="noindex, nofollow"/>');
  } else {
    const meta = product ?? {
      title,
      description: article
        ? article.description
        : route === '/articles/'
          ? 'Liz 的写作、研究笔记与随笔归档。'
          : 'Liz 的写作与项目。',
      image: '/og-image.png',
    };
    const url = 'https://lizliz.xyz' + route;
    const ogType = article ? 'article' : 'website';
    result = result.replace(`<title>${escape(title)}</title>`, `<title>${escape(meta.title)}</title>`)
      .replace('<meta name="description" content="Liz 的写作与项目。"/>', [
        `<link rel="canonical" href="${url}"/>`,
        `<meta name="description" content="${escape(meta.description)}"/>`,
        `<meta property="og:type" content="${ogType}"/>`,
        `<meta property="og:title" content="${escape(meta.title)}"/>`,
        `<meta property="og:description" content="${escape(meta.description)}"/>`,
        `<meta property="og:url" content="${url}"/>`,
        `<meta property="og:image" content="https://lizliz.xyz${meta.image}"/>`,
        '<meta name="twitter:card" content="summary_large_image"/>',
      ].join(''));
  }
  const directory = path.join('dist', route);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'index.html'), result);
  if (route === '/404/') await writeFile('dist/404.html', result);
}
console.info(JSON.stringify({ event: 'prerender-complete', routes: routes.length }));
