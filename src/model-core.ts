export interface ArticleMeta {
  slug: string;
  title: string;
  description: string;
  publishedDate: string;
  updatedDate: string;
  tags: string[];
  categories: string[];
  minutes: number;
  words?: number;
  hasAudio?: boolean;
}

export interface Article extends ArticleMeta {
  html: string;
  headings: { id: string; text: string; depth: number }[];
}

export interface Project {
  title: string;
  url: string;
  description: string;
  iconUrl: string;
  ogImage?: string;
  kind: string;
}

export interface Catalog {
  articles: ArticleMeta[];
  projects: Project[];
}

export interface ClientCatalog {
  articles: ArticleMeta[];
  projects: Project[];
}

export type Language = 'zh' | 'en';
export type View = 'home' | 'articles' | 'pausey' | 'leafrest' | 'missing';
export type Route = { kind: 'page'; view: View } | { kind: 'article'; slug: string };

export function parseRoute(path: string): Route {
  const segments = path.split('/').filter(Boolean);
  if (segments[0] === 'articles' && segments.length === 2 && /^[a-z0-9-]+$/.test(segments[1] ?? '')) {
    return { kind: 'article', slug: segments[1] ?? '' };
  }
  const first = segments[0] ?? '';
  const view = first === '' ? 'home' : first === 'articles' ? 'articles' : first === 'pausey' ? 'pausey' : first === 'leafrest' ? 'leafrest' : 'missing';
  return { kind: 'page', view: segments.length > 1 ? 'missing' : view };
}

export function normalize(text: string) {
  return text.normalize('NFKC').toLocaleLowerCase().trim();
}

/** Articles without a category still get a real, filterable bucket instead of vanishing from the pills. */
export const UNCATEGORIZED = '其他';

export function filterArticles(articles: ArticleMeta[], query: string, category: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const inCategory = (article: ArticleMeta) => !category
    || (category === UNCATEGORIZED ? article.categories.length === 0 : article.categories.includes(category) || article.tags.includes(category));
  return articles.filter(article => inCategory(article) && terms.every(term => normalize(`${article.title} ${article.description} ${article.tags.join(' ')}`).includes(term)));
}

/** Shared tags/categories rank first; remaining slots are filled with the newest other articles so the end always has cards. */
export function relatedArticles(articles: ArticleMeta[], current: ArticleMeta, limit = 3) {
  const tags = new Set(current.tags.map(normalize));
  const categories = new Set(current.categories);
  const others = articles.filter(article => article.slug !== current.slug);
  const ranked = others
    .map(article => ({ article, score: article.tags.filter(tag => tags.has(normalize(tag))).length * 2 + article.categories.filter(category => categories.has(category)).length }))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.article.publishedDate.localeCompare(a.article.publishedDate))
    .map(entry => entry.article);
  const rest = others.filter(article => !ranked.includes(article)).sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
  return [...ranked, ...rest].slice(0, limit);
}
