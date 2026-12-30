import { existsSync, readFileSync } from 'node:fs';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { imageSize } from 'image-size';
import { articleSchema, catalogSchema, type Article } from '../src/model';

const SITE_ORIGIN = 'https://lizliz.xyz';
const HOME_TITLE = 'LizLiz — 写作与项目';
const HOME_DESCRIPTION = 'Liz（lizliz404）的个人站。写关于 AI Agent、商业、心理与系统的长文，也做浏览器游戏、桌面工具和开源 skills。';
const DEFAULT_OG_ALT = 'LizLiz — Essays, tools, and small experiments.';
const TEMPLATE_TITLE = `<title>${HOME_TITLE}</title>`;
const TEMPLATE_DESC = `<meta name="description" content="${HOME_DESCRIPTION}"/>`;

const catalog = catalogSchema.parse(JSON.parse(await readFile('src/generated/catalog.json', 'utf8')));
const template = await readFile('dist/index.html', 'utf8');
const { renderPage }: typeof import('../src/entry-server') = await import(pathToFileURL(path.resolve('.ssr/entry-server.js')).href);
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const dimensionsCache = new Map<string, { width: number; height: number } | null>();
function imageDimensions(publicPath: string) {
  if (dimensionsCache.has(publicPath)) return dimensionsCache.get(publicPath) ?? null;
  const diskPath = path.join('dist', publicPath.replace(/^\/+/, ''));
  const dims = existsSync(diskPath) ? imageSize(readFileSync(diskPath)) : null;
  const result = dims?.width && dims?.height ? { width: dims.width, height: dims.height } : null;
  dimensionsCache.set(publicPath, result);
  return result;
}
const homeJsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      url: `${SITE_ORIGIN}/`,
      name: 'LizLiz',
      alternateName: 'lizliz.xyz',
      description: HOME_DESCRIPTION,
      inLanguage: 'zh-CN',
      publisher: { '@id': `${SITE_ORIGIN}/#liz` },
    },
    {
      '@type': 'Person',
      '@id': `${SITE_ORIGIN}/#liz`,
      name: 'Liz',
      alternateName: ['LizLiz', 'lizliz404'],
      url: `${SITE_ORIGIN}/`,
      homeLocation: { '@type': 'Place', name: 'Hangzhou, China' },
      sameAs: [
        'https://github.com/lizliz404',
        'https://x.com/lizliz404',
        'https://okjk.co/znTaA1',
      ],
    },
  ],
}).replaceAll('<', '\\u003c');

const routes = ['/', '/articles/', '/pausey/', '/leafrest/', '/404/', ...catalog.articles.map(article => `/articles/${article.slug}/`)];
for (const route of routes) {
  const slug = /^\/articles\/([a-z0-9-]+)\/$/.exec(route)?.[1];
  const article: Article | undefined = slug ? articleSchema.parse(JSON.parse(await readFile(`.site-public/content/${slug}.json`, 'utf8'))) : undefined;
  const initial = { path: route, ...(article ? { article } : {}) };
  const { html, hydration } = renderPage(initial);
  const title = article
    ? `${article.title} — LizLiz`
    : route === '/'
      ? HOME_TITLE
      : `${route === '/articles/' ? '写作' : route === '/pausey/' ? 'Pausey' : route === '/leafrest/' ? 'Leafrest / 栖页' : '404'} — LizLiz`;
  const state = `<script type="application/json" id="initial-state">${JSON.stringify(initial).replaceAll('<', '\\u003c')}</script>`;
  let result = template.replace('<!--app-->', html).replace('<!--state-->', state).replace('</head>', `${hydration}</head>`).replace(TEMPLATE_TITLE, `<title>${escape(title)}</title>`);
  const product = route === '/leafrest/' ? {
    title: 'Leafrest 栖页 · Linux 原生 Markdown 编辑器',
    description: '直接编辑 Obsidian 或 Git 文件夹里的 Markdown，保存前检查外部修改。预览日夜主题、选字工具和大纲，查看 Linux 内测条件。',
    image: '/images/leafrest/paper.png',
    imageAlt: 'Leafrest 栖页 · Linux 原生 Markdown 编辑器',
    themeColor: '#F2EBDC',
  } : route === '/pausey/' ? {
    title: 'Pausey · Omarchy 休息提醒插件',
    description: '根据桌面活跃时间提醒你休息，使用麦克风时可以自动推迟。查看 Pausey 测试版的安装命令和源码。',
    image: '/og/pausey.png',
    imageAlt: 'Pausey · Omarchy 休息提醒插件',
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
          ? 'Liz 的长文与研究笔记，涵盖 AI Agent、SaaS 与出海、市场、心理学与系统思考。'
          : HOME_DESCRIPTION,
      image: '/og-image.png',
      imageAlt: article ? article.title : DEFAULT_OG_ALT,
    };
    const url = SITE_ORIGIN + route;
    const imageUrl = SITE_ORIGIN + meta.image;
    const dims = imageDimensions(meta.image);
    const ogType = article ? 'article' : 'website';
    const tags = [
      `<link rel="canonical" href="${url}"/>`,
      `<meta name="description" content="${escape(meta.description)}"/>`,
      '<meta property="og:site_name" content="LizLiz"/>',
      '<meta property="og:locale" content="zh_CN"/>',
      `<meta property="og:type" content="${ogType}"/>`,
      `<meta property="og:title" content="${escape(meta.title)}"/>`,
      `<meta property="og:description" content="${escape(meta.description)}"/>`,
      `<meta property="og:url" content="${url}"/>`,
      `<meta property="og:image" content="${imageUrl}"/>`,
      ...(dims ? [
        `<meta property="og:image:width" content="${dims.width}"/>`,
        `<meta property="og:image:height" content="${dims.height}"/>`,
      ] : []),
      `<meta property="og:image:alt" content="${escape(meta.imageAlt)}"/>`,
      ...(article ? [
        `<meta property="article:published_time" content="${article.publishedDate}"/>`,
        `<meta property="article:modified_time" content="${article.updatedDate}"/>`,
      ] : []),
      '<meta name="twitter:card" content="summary_large_image"/>',
      '<meta name="twitter:creator" content="@lizliz404"/>',
      `<meta name="twitter:title" content="${escape(meta.title)}"/>`,
      `<meta name="twitter:description" content="${escape(meta.description)}"/>`,
      `<meta name="twitter:image" content="${imageUrl}"/>`,
      ...(route === '/' ? [`<script type="application/ld+json">${homeJsonLd}</script>`] : []),
    ];
    result = result.replace(`<title>${escape(title)}</title>`, `<title>${escape(meta.title)}</title>`)
      .replace(TEMPLATE_DESC, tags.join(''));
  }
  const directory = path.join('dist', route);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'index.html'), result);
  if (route === '/404/') await writeFile('dist/404.html', result);
}
console.info(JSON.stringify({ event: 'prerender-complete', routes: routes.length }));
