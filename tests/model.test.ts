import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { catalogSchema, articleSchema, parseRoute, filterArticles, relatedArticles, UNCATEGORIZED, exportContext } from '../src/model';
import data from '../src/generated/catalog.json';
import { readFile, readdir } from 'node:fs/promises';

const catalog = catalogSchema.parse(data);
const ids = new Set(catalog.articles.map(article => article.slug));

describe('real catalog contracts', () => {
  it('contains published original content, not filler', () => {
    expect(catalog.articles.length).toBeGreaterThanOrEqual(44);
    expect(catalog.projects.length).toBe(9);
    expect(catalog.projects.filter(p => p.kind === 'site').length).toBe(8);
    expect(catalog.projects.filter(p => p.kind === 'brand').length).toBe(1);
    expect(ids.size).toBe(catalog.articles.length); expect(catalog.articles.find(a => a.slug === 'agent-loop')?.title).toBe('Prompt 是一句话，Loop 是一个制度');
  });
  it('every article body validates, has unique TOC targets, and no active script', async () => {
    for (const file of (await readdir('.site-public/content')).filter(file => file.endsWith('.json'))) {
      const article = articleSchema.parse(JSON.parse(await readFile(`.site-public/content/${file}`, 'utf8')));
      expect(ids.has(article.slug)).toBe(true);
      expect(article.html).not.toMatch(/<script|<iframe|onerror\s*=|javascript:/i);
      expect(new Set(article.headings.map(h => h.id)).size).toBe(article.headings.length);
      for (const heading of article.headings) { expect(article.html).toContain(`id="${heading.id}"`); expect(heading.text).not.toMatch(/&(amp|lt|gt|quot);/); }
      expect(article.html, article.slug).not.toMatch(/\[\^[^\]\s]+\]|<h1/);
    }
  });
  it('only valid page and article routes are accepted', () => {
    expect(parseRoute('/articles/agent-loop/')).toEqual({ kind: 'article', slug: 'agent-loop' });
    expect(parseRoute('/skills')).toEqual({ kind: 'page', view: 'missing' });
    expect(parseRoute('/templates')).toEqual({ kind: 'page', view: 'missing' });
    expect(parseRoute('/pausey/')).toEqual({ kind: 'page', view: 'pausey' });
    expect(parseRoute('/leafrest/')).toEqual({ kind: 'page', view: 'leafrest' });
    expect(parseRoute('/articles/../../foo')).toEqual({ kind: 'page', view: 'missing' });
  });
});

describe('bounded deterministic article filtering', () => {
  it('composes category and text filters rather than silently broadening', () => {
    expect(filterArticles(catalog.articles, '', 'unknown-category')).toEqual([]);
    expect(filterArticles(catalog.articles, 'Loop', '').some(a => a.slug === 'agent-loop')).toBe(true);
    expect(filterArticles(catalog.articles, 'zzzzzzz', '')).toEqual([]);
    expect(filterArticles(catalog.articles, '', '技术').every(a => a.categories.includes('技术'))).toBe(true);
    expect(filterArticles(catalog.articles, 'Ｌｏｏｐ', '')).toEqual(filterArticles(catalog.articles, 'loop', ''));
  });
  it('handles adversarial input without regex interpretation or unbounded results', () => {
    fc.assert(fc.property(fc.string({ maxLength: 300 }), query => {
      const found = filterArticles(catalog.articles, query, '');
      expect(found.length).toBeLessThanOrEqual(catalog.articles.length);
      expect(filterArticles(catalog.articles, query, '')).toEqual(found);
      expect(found.every(article => ids.has(article.slug))).toBe(true);
    }), { numRuns: 120 });
  });
  it('keeps exported context source-grounded', () => {
    const context = exportContext(catalog.articles.filter(a => a.slug === 'agent-loop'));
    expect(context).toContain('https://lizliz.xyz/articles/agent-loop/');
    expect(context).toContain('Prompt 是一句话，Loop 是一个制度');
  });
});

describe('related articles and the 其他 bucket', () => {
  it('buckets uncategorized articles instead of dropping them', () => {
    const other = filterArticles(catalog.articles, '', UNCATEGORIZED);
    expect(other.length).toBeGreaterThan(10);
    expect(other.every(article => article.categories.length === 0)).toBe(true);
    const categorized = catalog.articles.filter(article => article.categories.length > 0).length;
    expect(other.length + categorized).toBe(catalog.articles.length);
  });
  it('only returns articles that really share tags, never filler, never itself', () => {
    let withRelated = 0;
    for (const article of catalog.articles) {
      const related = relatedArticles(catalog.articles, article);
      expect(related.length).toBeLessThanOrEqual(3);
      expect(related.some(other => other.slug === article.slug)).toBe(false);
      for (const other of related) expect(other.tags.some(tag => article.tags.map(t => t.toLowerCase()).includes(tag.toLowerCase())) || other.categories.some(c => article.categories.includes(c))).toBe(true);
      if (related.length) withRelated++;
    }
    expect(withRelated).toBeGreaterThan(5);
    expect(relatedArticles(catalog.articles, { ...catalog.articles[0]!, slug: 'x', tags: ['zzz-none'], categories: [] })).toEqual([]);
  });
});
