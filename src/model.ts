import { z } from 'zod/mini';
import type { ArticleMeta } from './model-core';

const date = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));
export const articleMetaSchema = z.object({
  slug: z.string().check(z.regex(/^[a-z0-9-]+$/)), title: z.string().check(z.minLength(1)),
  description: z.string(), publishedDate: date, updatedDate: date,
  tags: z.array(z.string()), categories: z.array(z.string()), minutes: z.number().check(z.int(), z.positive()),
});
export const articleSchema = z.extend(articleMetaSchema, {
  html: z.string(), headings: z.array(z.object({ id: z.string(), text: z.string(), depth: z.number() })),
});
export const projectSchema = z.object({
  title: z.string(), url: z.url(), description: z.string(), iconUrl: z.string(), ogImage: z.optional(z.string()),
  kind: z._default(z.enum(['site', 'skill', 'templates']), 'site'),
});
const feature = z.object({ label: z.optional(z.string()), text: z.string() });
export const skillSchema = z.object({
  slug: z.string(), name: z.string(), tagline: z.string(), taglineZh: z.string(),
  features: z.array(feature), featuresZh: z.array(feature), iconUrl: z.string(), repoUrl: z.string(),
});
export const templatesSchema = z.object({
  name: z.string(), nameZh: z.string(), tagline: z.string(), taglineZh: z.string(), iconUrl: z.string(), repoUrl: z.string(),
  areas: z.array(z.object({ name: z.string(), nameZh: z.string(), blurb: z.string(), blurbZh: z.string(), repoUrl: z.string() })),
});
export const catalogSchema = z.object({
  articles: z.array(articleMetaSchema), projects: z.array(projectSchema), skills: z.array(skillSchema),
  templates: templatesSchema,
});

export { filterArticles, normalize, parseRoute } from './model-core';
export type { Article, ArticleMeta, Catalog, ClientCatalog, Language, Project, Route, Skill, TemplatesPack, View } from './model-core';

export const sourceUrl = (slug: string) => `https://lizliz.xyz/articles/${slug}/`;
export function exportContext(articles: ArticleMeta[]): string {
  return ['# LizLiz — reading context', '', ...articles.flatMap(article => [
    `## ${article.title}`, `Source: ${sourceUrl(article.slug)}`, `Published: ${article.publishedDate}`, `Tags: ${article.tags.join(', ')}`, '', article.description, '',
  ])].join('\n');
}
