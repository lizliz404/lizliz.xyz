import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import * as stylex from '@stylexjs/stylex';
import { Button } from '@ui-sdk/solid/button';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@ui-sdk/solid/dialog';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/solid/menu';
import catalogData from './generated/catalog.json';
import quickIndexData from './generated/search-index.json';
import en from './i18n/en';
import zh from './i18n/zh';
import { catalogSchema, filterArticles, parseRoute, search, searchIndexSchema, type Article, type ArticleMeta, type Language } from './model';
import { s } from './styles';
import { Icon } from './Icon';
import { ProjectsMarquee } from './ProjectsMarquee';
import { installDialogTrace, traceDialogChange } from './dialog-trace';

function ReadingProgress() {
  let bar: HTMLDivElement | undefined;
  createEffect(() => true, () => {
    const onScroll = () => { const el = document.documentElement; const max = el.scrollHeight - el.clientHeight; if (bar) bar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0})`; };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  });
  return <div class="reading-progress" aria-hidden="true"><div class="reading-progress-bar" ref={bar}/></div>;
}

export interface AppProps { path: string; article?: Article }
const catalog = catalogSchema.parse(catalogData);
const SEARCH_DOCUMENTS = searchIndexSchema.parse(quickIndexData);

export function App(props: AppProps) {
  const route = parseRoute(props.path);
  const [language, setLanguage] = createSignal<Language>('zh');
  const [query, setQuery] = createSignal('');
  const [category, setCategory] = createSignal('');
  const [searchQuery, setSearchQuery] = createSignal('');
  const [searchOpen, setSearchOpen] = createSignal(false);
  let filterInput: HTMLInputElement | undefined;
  const t = () => language() === 'zh' ? zh : en;
  const isZh = () => language() === 'zh';
  const say = (chinese: string, english: string) => isZh() ? chinese : english;
  const active = route.kind === 'article' ? 'articles' : route.view;
  const filtered = createMemo(() => filterArticles(catalog.articles, query(), category()));
  const categories = [...new Set(catalog.articles.flatMap(article => article.categories))].sort();
  const categoryCount = (name: string) => catalog.articles.filter(article => article.categories.includes(name)).length;
  const siteProjects = catalog.projects.filter(project => project.kind === 'site');
  const bandProjects = siteProjects.filter(project => project.url !== 'https://brainrush.run/');

  const hits = createMemo(() => search(SEARCH_DOCUMENTS, searchQuery()));

  createEffect(() => true, () => {
    try {
      const storedLanguage = localStorage.getItem('liz-frontier-language');
      if (storedLanguage === 'en' || storedLanguage === 'zh') setLanguage(storedLanguage);
    } catch { /* Preferences are optional. */ }
    const stopTrace = installDialogTrace();
    const sync = () => { const params = new URLSearchParams(window.location.search); setQuery(params.get('q') ?? ''); const legacy = params.get('c'); setCategory(params.get('category') ?? (legacy === null ? '' : ({ psychology: '心理', tech: '技术', society: '社会', business: '商业' })[legacy] ?? legacy)); };
    sync();
    window.addEventListener('popstate', sync);
    const keys = (event: KeyboardEvent) => {
      if (event.key === '/' && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement) && !searchOpen() && filterInput) { event.preventDefault(); filterInput.focus(); }
    };
    window.addEventListener('keydown', keys);
    return () => { stopTrace?.(); window.removeEventListener('popstate', sync); window.removeEventListener('keydown', keys); };
  });
  createEffect(() => language(), value => { document.documentElement.lang = value; });

  function setFilter(value: string, nextCategory = category()) {
    setQuery(value); setCategory(nextCategory);
    const url = new URL(window.location.href); url.searchParams.delete('c');
    if (value) url.searchParams.set('q', value); else url.searchParams.delete('q');
    if (nextCategory) url.searchParams.set('category', nextCategory); else url.searchParams.delete('category');
    window.history.replaceState(null, '', url);
  }
  function changeLanguage() {
    const next = isZh() ? 'en' : 'zh'; setLanguage(next);
    try { localStorage.setItem('liz-frontier-language', next); } catch { /* Preference is optional. */ }
  }
  const ArticleRows = (p: { articles: ArticleMeta[] }) => <ul {...stylex.attrs(s.list)}><For each={p.articles}>{article => <li {...stylex.attrs(s.articleRow)}><time {...stylex.attrs(s.date)} datetime={article.publishedDate}>{article.publishedDate}</time><div><a href={`/articles/${article.slug}/`} {...stylex.attrs(s.articleTitle)}>{article.title}</a><p {...stylex.attrs(s.description)}>{article.description}</p><time {...stylex.attrs(s.dateMobile)} datetime={article.publishedDate}>{article.publishedDate} · {article.minutes} {say('分钟', 'min')}</time></div></li>}</For></ul>;
  const PageHeading = (p: { title: string; description?: string }) => <header><h1 {...stylex.attrs(s.pageTitle)}>{p.title}</h1><Show when={p.description}><p {...stylex.attrs(s.lede)}>{p.description}</p></Show></header>;
  const CategoryPills = () => <nav aria-label={say('分类', 'Categories')} {...stylex.attrs(s.pills)}><a href="/articles/" {...stylex.attrs(s.pill, !category() && s.pillActive)} aria-current={!category() ? 'page' : undefined} onClick={event => { event.preventDefault(); setFilter(query(), ''); }}>{say('全部', 'All')}<span {...stylex.attrs(s.pillCount)}>{catalog.articles.length}</span></a><For each={categories}>{item => <a href={`/articles/?category=${encodeURIComponent(item)}`} {...stylex.attrs(s.pill, category() === item && s.pillActive)} aria-current={category() === item ? 'page' : undefined} onClick={event => { event.preventDefault(); setFilter(query(), item); }}>{item}<span {...stylex.attrs(s.pillCount)}>{categoryCount(item)}</span></a>}</For></nav>;
  const Filters = () => <div {...stylex.attrs(s.filterBar)}><label {...stylex.attrs(s.inputWrap)}><span class="sr-only">{say('筛选文章', 'Filter articles')}</span><input ref={filterInput} {...stylex.attrs(s.input)} type="search" placeholder={say('搜索标题、摘要、标签…  /', 'Filter titles, summaries, tags…  /')} value={query()} onInput={event => { if (!event.isComposing) setFilter(event.currentTarget.value); }} onCompositionEnd={event => setFilter(event.currentTarget.value)} aria-keyshortcuts="/"/></label></div>;

  return <>
    <a class="skip" href="#main">{t()['a11y.skip_to_content']}</a>
    <header {...stylex.attrs(s.header)}><div {...stylex.attrs(s.shell, s.headerInner)}>
      <a href="/" {...stylex.attrs(s.brand)} aria-label="LizLiz — Home">LizLiz</a>
      <nav aria-label={t()['nav.primary']} {...stylex.attrs(s.nav)}>
        <a href="/articles/" {...stylex.attrs(s.navLink, active === 'articles' && s.navCurrent)} aria-current={active === 'articles' ? 'page' : undefined}>{t()['nav.writing']}</a>
        <a href="/skills/" {...stylex.attrs(s.navLink, (active === 'skills' || active === 'templates') && s.navCurrent)} aria-current={active === 'skills' || active === 'templates' ? 'page' : undefined}>{t()['nav.skills']}</a>
        <a href="https://brainrush.run/" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.navLink)}>{t()['nav.games']} <Icon name="OpenInWindow"/></a>
        <Menu><MenuTrigger {...stylex.attrs(s.navLink, s.navMenu)}>{t()['nav.connect']} <Icon name="NavArrowDown"/></MenuTrigger><MenuContent {...stylex.attrs(s.menu)}><MenuItem render={itemProps => <a {...itemProps} href="https://github.com/lizliz404" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.menuItem)}>GitHub <Icon name="OpenInWindow"/></a>}/><MenuItem render={itemProps => <a {...itemProps} href="https://x.com/lizliz404" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.menuItem)}>X <Icon name="OpenInWindow"/></a>}/><MenuItem render={itemProps => <a {...itemProps} href="https://okjk.co/znTaA1" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.menuItem)}>{say('即刻', 'Jike')} <Icon name="OpenInWindow"/></a>}/><MenuItem render={itemProps => <a {...itemProps} href="https://lizliz.xyz/rss.xml" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.menuItem)}>RSS <Icon name="OpenInWindow"/></a>}/></MenuContent></Menu>
      </nav>
      <div {...stylex.attrs(s.tools)}>
        <Dialog closeOnOutsidePress={true} open={searchOpen()} onOpenChange={(open, details) => { traceDialogChange(open, details); setSearchOpen(open); if (!open) setSearchQuery(''); }}>
          <DialogTrigger shortcut="mod+k" {...stylex.attrs(s.button, s.quiet, s.iconButton)} aria-label={say('搜索全站，Command 或 Control K', 'Search site, Command or Control K')}><Icon name="Search" size="lg"/></DialogTrigger>
          <DialogBackdrop {...stylex.attrs(s.backdrop)}/><DialogContent {...stylex.attrs(s.dialog)}>
            <DialogDescription class="sr-only">{say('搜索文章与项目。', 'Search articles and projects.')}</DialogDescription>
            <div {...stylex.attrs(s.row, s.between)}><DialogTitle {...stylex.attrs(s.heading)}>{say('搜索', 'Search')}</DialogTitle><DialogClose {...stylex.attrs(s.button, s.quiet)} aria-label={say('关闭搜索', 'Close search')}><Icon name="Xmark" size="lg"/></DialogClose></div>
            <label><span class="sr-only">{say('搜索词', 'Search query')}</span><input autofocus {...stylex.attrs(s.input)} type="search" value={searchQuery()} placeholder={say('搜文章、项目…', 'Search articles, projects…')} onInput={event => { if (!event.isComposing) setSearchQuery(event.currentTarget.value); }} onCompositionEnd={event => setSearchQuery(event.currentTarget.value)}/></label>
            <div {...stylex.attrs(s.searchResults)}><For each={hits()}>{hit => <a href={hit.href} target={hit.href.startsWith('/') ? undefined : '_blank'} rel={hit.href.startsWith('/') ? undefined : 'noopener noreferrer'} {...stylex.attrs(s.result)}><span {...stylex.attrs(s.resultKind)}>{say(({ article: '文章', project: '项目', skill: 'Skill', template: '模板' })[hit.kind], hit.kind)}</span><div {...stylex.attrs(s.resultTitle)}>{hit.title}</div></a>}</For><Show when={searchQuery() && hits().length === 0}><p {...stylex.attrs(s.description)}>{say('没有匹配。', 'No matches.')}</p></Show></div>
          </DialogContent>
        </Dialog>
        <Button {...stylex.attrs(s.button, s.quiet, s.iconButton)} onClick={changeLanguage} aria-label={isZh() ? 'Switch to English' : '切换中文'}><Icon name="Translate" size="lg"/></Button>
      </div>
    </div></header>
    <main id="main" tabindex="-1" {...stylex.attrs(s.shell, s.main)}>
      <Show when={route.kind === 'page' && route.view === 'home'}>
        <div class="paper-grain" aria-hidden="true"/>
        <header {...stylex.attrs(s.hero)}><h1 {...stylex.attrs(s.title)}>LizLiz</h1></header>
        <section id="projects" aria-label={t()['section.projects']} {...stylex.attrs(s.streamSection)}>
          <ProjectsMarquee projects={bandProjects} label={t()['section.projects']}/>
        </section>
      </Show>
      <Show when={route.kind === 'page' && route.view === 'articles'}>
        <PageHeading title={t()['section.writing']}/>
        <Filters/><CategoryPills/><p aria-live="polite" {...stylex.attrs(s.small)}>{filtered().length} {say('篇文章', 'articles')}</p>
        <Show when={filtered().length} fallback={<div {...stylex.attrs(s.empty)}><h2 {...stylex.attrs(s.heading)}>{say('没有匹配的文章', 'No matching articles')}</h2><p {...stylex.attrs(s.description)}>{say('试着换个词，或清除筛选。', 'Try another word or clear your filters.')}</p></div>}><ArticleRows articles={filtered()}/></Show>
      </Show>
      <Show when={route.kind === 'page' && (route.view === 'skills' || route.view === 'templates')}>
        <PageHeading title="Skills"/>
        <ul {...stylex.attrs(s.list, s.resourceList)}>
          <For each={catalog.skills}>{skill => <li {...stylex.attrs(s.resourceItem)}><a href={skill.repoUrl} target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.resourceLink)}><span {...stylex.attrs(s.cardTitle)}>{skill.name}</span><Icon name="OpenInWindow"/></a></li>}</For>
          <For each={catalog.templates.areas}>{area => <li {...stylex.attrs(s.resourceItem)}><a href={area.repoUrl} target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.resourceLink)}><span {...stylex.attrs(s.cardTitle)}>{isZh() ? area.nameZh : area.name}</span><Icon name="OpenInWindow"/></a></li>}</For>
        </ul>
      </Show>
      <Show when={props.article}>{article => <article {...stylex.attrs(s.reader)}><ReadingProgress/><a href="/articles/" {...stylex.attrs(s.small)}>{t()['articles.back']}</a><h1 {...stylex.attrs(s.readerTitle)}>{article().title}</h1><div {...stylex.attrs(s.readerMeta)}><time datetime={article().publishedDate}>{article().publishedDate}</time><span>{article().minutes} {t()['articles.min_read']}</span><Show when={article().updatedDate !== article().publishedDate}><span>{say('更新', 'Updated')} {article().updatedDate}</span></Show></div><p {...stylex.attrs(s.readerLede)}>{article().description}</p><Show when={article().headings.filter(h => h.depth <= 3).length > 2}><nav aria-label={say('文章目录', 'On this page')} {...stylex.attrs(s.toc)}><h2 {...stylex.attrs(s.tocHeading)}>{say('本文目录', 'On this page')}</h2><ul {...stylex.attrs(s.tocList)}><For each={article().headings.filter(h => h.depth <= 3)}>{heading => <li {...stylex.attrs(heading.depth > 2 && s.tocIndent)}><a href={`#${heading.id}`}>{heading.text}</a></li>}</For></ul></nav></Show><div class="prose" innerHTML={article().html}/><nav aria-label={say('文章导航', 'Article navigation')} {...stylex.attrs(s.articleNav)}>{(() => { const idx = catalog.articles.findIndex(other => other.slug === article().slug); const newer = idx > 0 ? catalog.articles[idx - 1] : undefined; const older = catalog.articles[idx + 1]; return <>{older ? <a href={`/articles/${older.slug}/`} {...stylex.attrs(s.articleNavCard)}><span {...stylex.attrs(s.articleNavLabel)}>{t()['articles.nav_older']}</span><span {...stylex.attrs(s.articleNavTitle)}>← {older.title}</span></a> : <div/>}{newer ? <a href={`/articles/${newer.slug}/`} {...stylex.attrs(s.articleNavCard, s.articleNavRight)}><span {...stylex.attrs(s.articleNavLabel)}>{t()['articles.nav_newer']}</span><span {...stylex.attrs(s.articleNavTitle)}>{newer.title} →</span></a> : <div/>}</>; })()}</nav><section {...stylex.attrs(s.related)}><h2 {...stylex.attrs(s.relatedLabel)}>{t()['articles.related']}</h2><div class="related-scroller"><div {...stylex.attrs(s.relatedStrip)}><For each={catalog.articles.filter(other => other.slug !== article().slug).sort((a, b) => b.tags.filter(tag => article().tags.includes(tag)).length - a.tags.filter(tag => article().tags.includes(tag)).length).slice(0, 6)}>{related => <a href={`/articles/${related.slug}/`} {...stylex.attrs(s.relatedItem, s.relatedCard)}><span {...stylex.attrs(s.relatedTitle)}>{related.title}</span><span {...stylex.attrs(s.relatedDesc)}>{related.description}</span></a>}</For></div></div></section></article>}</Show>
      <Show when={(route.kind === 'article' && !props.article) || (route.kind === 'page' && route.view === 'missing')}><PageHeading title={t()['not_found.title']} description={t()['not_found.body']}/><a href="/" {...stylex.attrs(s.button)}>{t()['not_found.home']}</a></Show>
    </main>
    <footer {...stylex.attrs(s.shell, s.footer)}><span>lizliz.xyz © 2026</span></footer>
  </>;
}
