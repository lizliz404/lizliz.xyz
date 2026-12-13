export interface ArticleMeta {
  slug: string;
  title: string;
  description: string;
  publishedDate: string;
  updatedDate: string;
  tags: string[];
  categories: string[];
  minutes: number;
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

export interface Skill {
  slug: string;
  name: string;
  tagline: string;
  taglineZh: string;
  features: { label?: string; text: string }[];
  featuresZh: { label?: string; text: string }[];
  iconUrl: string;
  repoUrl: string;
}

export interface TemplatesPack {
  name: string;
  nameZh: string;
  tagline: string;
  taglineZh: string;
  iconUrl: string;
  repoUrl: string;
  areas: { name: string; nameZh: string; blurb: string; blurbZh: string; repoUrl: string }[];
}

export interface Catalog {
  articles: ArticleMeta[];
  projects: Project[];
  skills: Skill[];
  templates: TemplatesPack;
}

export interface ClientCatalog {
  articles: ArticleMeta[];
  projects: Project[];
  skills: Pick<Skill, 'slug' | 'name' | 'repoUrl'>[];
  templates: { areas: Pick<TemplatesPack['areas'][number], 'name' | 'nameZh' | 'repoUrl'>[] };
}

export type Language = 'zh' | 'en';
export type View = 'home' | 'articles' | 'skills' | 'templates' | 'missing';
export type Route = { kind: 'page'; view: View } | { kind: 'article'; slug: string };

export function parseRoute(path: string): Route {
  const segments = path.split('/').filter(Boolean);
  if (segments[0] === 'articles' && segments.length === 2 && /^[a-z0-9-]+$/.test(segments[1] ?? '')) {
    return { kind: 'article', slug: segments[1] ?? '' };
  }
  const first = segments[0] ?? '';
  const view = first === '' ? 'home' : first === 'articles' || first === 'skills' || first === 'templates' ? first : 'missing';
  return { kind: 'page', view: segments.length > 1 ? 'missing' : view };
}

export function normalize(text: string) {
  return text.normalize('NFKC').toLocaleLowerCase().trim();
}

export function filterArticles(articles: ArticleMeta[], query: string, category: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return articles.filter(article => (!category || article.categories.includes(category) || article.tags.includes(category)) && terms.every(term => normalize(`${article.title} ${article.description} ${article.tags.join(' ')}`).includes(term)));
}
