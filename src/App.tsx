import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import * as stylex from '@stylexjs/stylex';
import catalogData from './generated/client-catalog.json';
import en from './i18n/en';
import zh from './i18n/zh';
import { filterArticles, parseRoute, relatedArticles, UNCATEGORIZED, type Article, type ArticleMeta, type ClientCatalog, type Language } from './model-core';
import { s } from './styles';
import { Icon } from './Icon';
import { enhanceGalleries } from './gallery';
import { Koi } from './Koi';
import { ProjectsMarquee } from './ProjectsMarquee';
import { HeatmapSnake } from './HeatmapSnake';
import { HorizonFooter } from './HorizonFooter';
import { ScribbleLink, ThemeToggle } from './Delights';
import { LeafrestPage } from './LeafrestPage';
import { PauseyPage } from './PauseyPage';

function ReadingProgress() {
  let bar: HTMLDivElement | undefined;
  createEffect(() => true, () => {
    const onScroll = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      if (bar) bar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0})`;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  });
  return <div class="reading-progress" aria-hidden="true"><div class="reading-progress-bar" ref={bar}/></div>;
}

/** One list, two placements: a collapsible block inside the column, or a sticky rail in the left gutter on wide screens. */
function ArticleToc(props: { headings: { id: string; text: string; depth: number }[]; isZh: boolean }) {
  const [open, setOpen] = createSignal(true);
  const [active, setActive] = createSignal('');
  createEffect(() => true, () => {
    if (window.matchMedia('(max-width: 700px)').matches) setOpen(false);
    const onScroll = () => {
      let current = '';
      for (const heading of props.headings) {
        const element = document.getElementById(heading.id);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= 140) current = heading.id; else break;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  });
  const title = () => props.isZh ? '本文目录' : 'On this page';
  const links = () => (
    <For each={props.headings}>{heading => (
      <li class={heading.depth > 2 ? 'toc-sub' : undefined}><a href={`#${heading.id}`} aria-current={active() === heading.id ? 'location' : undefined}>{heading.text}</a></li>
    )}</For>
  );
  return <>
    <nav class="toc-inline" aria-label={props.isZh ? '文章目录' : 'On this page'}>
      <details class="toc-details" open={open()} onToggle={event => setOpen(event.currentTarget.open)}>
        <summary><span class="toc-title">{title()}</span><span class="toc-count">{props.headings.length}</span></summary>
        <ul class="toc-list">{links()}</ul>
      </details>
    </nav>
    <nav class="toc-rail" aria-label={props.isZh ? '文章目录' : 'On this page'}>
      <div class="toc-rail-inner"><p class="toc-title">{title()}</p><ul class="toc-list">{links()}</ul></div>
    </nav>
  </>;
}

const shortDate = (iso: string) => iso.replace(/^\d{2}(\d{2}-\d{2}-\d{2})$/, '$1');
const formatWords = (words: number, isZh: boolean) => isZh
  ? (words >= 10000 ? `${(words / 10000).toFixed(1)} 万字` : `${words} 字`)
  : `${words.toLocaleString('en')} words`;

export interface AppProps { path: string; article?: Article }
const catalog = catalogData as ClientCatalog;

export function App(props: AppProps) {
  const route = parseRoute(props.path);
  const [language, setLanguage] = createSignal<Language>('zh');
  const [theme, setTheme] = createSignal<'light' | 'dark'>('light');
  const [query, setQuery] = createSignal('');
  const [category, setCategory] = createSignal('');
  const t = () => language() === 'zh' ? zh : en;
  const isZh = () => language() === 'zh';
  const say = (chinese: string, english: string) => isZh() ? chinese : english;
  const active = route.kind === 'article' ? 'articles' : route.view;
  const isProduct = route.kind === 'page' && (route.view === 'leafrest' || route.view === 'pausey');
  const isHome = route.kind === 'page' && route.view === 'home';
  const filtered = createMemo(() => filterArticles(catalog.articles, query(), category()));
  const named = [...new Set(catalog.articles.flatMap(article => article.categories))];
  const categoryCount = (name: string) => name === UNCATEGORIZED ? catalog.articles.filter(article => article.categories.length === 0).length : catalog.articles.filter(article => article.categories.includes(name)).length;
  const categories = [...named.sort((a, b) => categoryCount(b) - categoryCount(a) || a.localeCompare(b)), ...(categoryCount(UNCATEGORIZED) ? [UNCATEGORIZED] : [])];
  const homeArticles = catalog.articles.slice(0, 4);
  const latest = catalog.articles[0]?.publishedDate ?? '';

  createEffect(() => true, () => {
    try {
      const storedLanguage = localStorage.getItem('liz-frontier-language');
      if (storedLanguage === 'en' || storedLanguage === 'zh') setLanguage(storedLanguage);
      if (localStorage.getItem('liz-theme') === 'dark') setTheme('dark');
    } catch { /* Preferences are optional. */ }
    const sync = () => {
      const params = new URLSearchParams(window.location.search);
      setQuery(params.get('q') ?? '');
      const legacy = params.get('c');
      setCategory(params.get('category') ?? (legacy === null ? '' : ({ psychology: '心理', tech: '技术', society: '社会', business: '商业' })[legacy] ?? legacy));
    };
    sync();
    // `/` jumps to the article filter, Escape leaves it (never while typing, never mid-IME).
    const onKey = (event: KeyboardEvent) => {
      if (route.kind !== 'page' || route.view !== 'articles' || event.isComposing) return;
      const input = document.querySelector<HTMLInputElement>('main input[type=search]');
      if (!input) return;
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return;
        event.preventDefault(); input.focus(); input.select();
      } else if (event.key === 'Escape' && document.activeElement === input) input.blur();
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener('keydown', onKey); };
  });
  createEffect(() => props.article?.slug, () => {
    const prose = document.querySelector<HTMLElement>('article[data-reader] .prose');
    if (!prose) return;
    return enhanceGalleries(prose);
  });
  createEffect(() => language(), value => { document.documentElement.lang = value; });
  createEffect(() => theme(), value => {
    if (value === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    if (isProduct) return;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    metaTheme?.setAttribute('content', value === 'dark' ? '#2c2824' : '#f9f4e9');
  });

  function setFilter(value: string, nextCategory = category()) {
    setQuery(value);
    setCategory(nextCategory);
    const url = new URL(window.location.href);
    url.searchParams.delete('c');
    if (value) url.searchParams.set('q', value); else url.searchParams.delete('q');
    if (nextCategory) url.searchParams.set('category', nextCategory); else url.searchParams.delete('category');
    window.history.replaceState(null, '', url);
  }
  function changeLanguage() {
    const next = isZh() ? 'en' : 'zh';
    setLanguage(next);
    try { localStorage.setItem('liz-frontier-language', next); } catch { /* Preference is optional. */ }
  }
  function toggleTheme() {
    const next = theme() === 'light' ? 'dark' : 'light';
    setTheme(next);
    try { localStorage.setItem('liz-theme', next); } catch { /* Preference is optional. */ }
  }

  const ArticleRows = (p: { articles: ArticleMeta[] }) => (
    <ul {...stylex.attrs(s.list)}>
      <For each={p.articles}>{article => (
        <li {...stylex.attrs(s.articleRow)}>
          <time {...stylex.attrs(s.date)} datetime={article.publishedDate}>{shortDate(article.publishedDate)}</time>
          <div>
            <a href={`/articles/${article.slug}/`} {...stylex.attrs(s.articleTitle)}>{article.title}</a>
            <p {...stylex.attrs(s.description)}>{article.description}</p>
            <time {...stylex.attrs(s.dateMobile)} datetime={article.publishedDate}>{shortDate(article.publishedDate)}{article.words ? ` · ${formatWords(article.words, isZh())}` : ''}</time>
          </div>
        </li>
      )}</For>
    </ul>
  );
  const PageHeading = (p: { title: string; description?: string }) => (
    <header><h1 {...stylex.attrs(s.pageTitle)}>{p.title}</h1><Show when={p.description}><p {...stylex.attrs(s.lede)}>{p.description}</p></Show></header>
  );
  const monthLabel = (key: string) => {
    const [year = '', month = '1'] = key.split('-');
    return { month: isZh() ? `${Number(month)} 月` : new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleString('en', { month: 'short', timeZone: 'UTC' }), year };
  };
  const ArticleGroups = (p: { articles: ArticleMeta[] }) => {
    const groups = createMemo(() => {
      const byMonth = new Map<string, ArticleMeta[]>();
      for (const article of p.articles) {
        const key = article.publishedDate.slice(0, 7);
        const list = byMonth.get(key);
        if (list) list.push(article); else byMonth.set(key, [article]);
      }
      return [...byMonth.entries()];
    });
    return (
      <div class="ix-groups">
        <For each={groups()}>{group => (
          <section class="ix-group" aria-label={`${monthLabel(group[0]).year} ${monthLabel(group[0]).month}`}>
            <h2 class="ix-month"><span class="ix-month-name">{monthLabel(group[0]).month}</span><span class="ix-year">{monthLabel(group[0]).year}</span></h2>
            <ul class="ix-list">
              <For each={group[1]}>{article => (
                <li class="ix-row">
                  <a href={`/articles/${article.slug}/`} class="ix-title">{article.title}</a>
                  <p class="ix-desc">{article.description}</p>
                  <p class="ix-meta">
                    <time datetime={article.publishedDate}>{article.publishedDate.slice(5)}</time>
                    <Show when={article.words}>{words => <span>{formatWords(words(), isZh())}</span>}</Show>
                    <Show when={article.hasAudio}><span class="ix-audio"><Icon name="SoundHigh" size="sm"/>{say('含音频', 'Audio')}</span></Show>
                    <Show when={article.categories[0]}><span>{article.categories[0]}</span></Show>
                  </p>
                </li>
              )}</For>
            </ul>
          </section>
        )}</For>
      </div>
    );
  };
  const CategoryPills = () => (
    <nav aria-label={say('分类', 'Categories')} {...stylex.attrs(s.pills)}>
      <a href="/articles/" {...stylex.attrs(s.pill, !category() && s.pillActive)} aria-current={!category() ? 'page' : undefined} onClick={event => { event.preventDefault(); setFilter(query(), ''); }}>
        {say('全部', 'All')}<span {...stylex.attrs(s.pillCount)}>{catalog.articles.length}</span>
      </a>
      <For each={categories}>{item => (
        <a href={`/articles/?category=${encodeURIComponent(item)}`} {...stylex.attrs(s.pill, category() === item && s.pillActive)} aria-current={category() === item ? 'page' : undefined} onClick={event => { event.preventDefault(); setFilter(query(), item); }}>
          {item}<span {...stylex.attrs(s.pillCount)}>{categoryCount(item)}</span>
        </a>
      )}</For>
    </nav>
  );
  const Filters = () => (
    <label class="ix-search">
      <Icon name="Search" size="md"/>
      <span class="sr-only">{say('筛选文章', 'Filter articles')}</span>
      <input class="ix-input" type="search" autocomplete="off" enterkeyhint="search" aria-keyshortcuts="/" placeholder={say('筛选标题、摘要、标签…', 'Filter titles, summaries, tags…')} value={query()} onInput={event => { if (!event.isComposing) setFilter(event.currentTarget.value); }} onCompositionEnd={event => setFilter(event.currentTarget.value)}/>
      <kbd aria-hidden="true">/</kbd>
    </label>
  );

  return <Show when={!isProduct} fallback={
    route.kind === 'page' && route.view === 'pausey'
      ? <PauseyPage isZh={isZh()} onToggleLanguage={changeLanguage}/>
      : <LeafrestPage isZh={isZh()} onToggleLanguage={changeLanguage}/>
  }>
    <a class="skip" href="#main">{t()['a11y.skip_to_content']}</a>
    <header {...stylex.attrs(s.header)}>
      <div {...stylex.attrs(s.shell, s.headerInner)} data-koi-block>
        <div {...stylex.attrs(s.brandCluster)}>
          <Show when={isHome} fallback={<a href="/" {...stylex.attrs(s.brand)} aria-label="LizLiz — Home">LizLiz</a>}>
            <h1 {...stylex.attrs(s.brandHeading)}><a href="/" {...stylex.attrs(s.brand)}>LizLiz</a></h1>
          </Show>
        </div>
        <div {...stylex.attrs(s.navGroup)}>
          <nav aria-label={t()['nav.primary']} {...stylex.attrs(s.nav)}>
            <a href="/articles/" {...stylex.attrs(s.navLink, active === 'articles' && s.navCurrent)} aria-current={active === 'articles' ? 'page' : undefined}>{t()['nav.writing']}</a>
            <a href="https://github.com/lizliz404/agent-skills" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.navLink)}>{t()['nav.skills']}</a>
            <a href="https://brainrush.run/" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.navLink)}>brainrush.run</a>
          </nav>
          <ThemeToggle theme={theme()} onToggle={toggleTheme} label={theme() === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} title={theme() === 'light' ? say('切换到夜间', 'Switch to Night') : say('切换到日光', 'Switch to Day')}/>
          <button type="button" {...stylex.attrs(s.button, s.quiet)} onClick={changeLanguage} aria-label={isZh() ? 'Switch to English' : '切换中文'}><Icon name="Translate" size="lg"/></button>
        </div>
      </div>
      <Show when={isHome}>
        <div {...stylex.attrs(s.shell, s.connectRow)} data-koi-block>
          <a href="https://x.com/lizliz404" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.connectLink)}><Icon name="X" size="md"/><span>X</span></a>
          <a href="https://okjk.co/znTaA1" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.connectLink)}><img src="/assets/icons/social/jike-icon.jpg" alt="" width="16" height="16" {...stylex.attrs(s.socialIcon)}/><span>{say('即刻', 'Jike')}</span></a>
          <a href="/rss.xml" {...stylex.attrs(s.connectLink)}><Icon name="RssFeed" size="md"/><span>RSS</span></a>
        </div>
      </Show>
    </header>
    <main id="main" tabindex="-1" {...stylex.attrs(s.shell, s.main)}>
      <Show when={isHome}>
        <div class="paper-grain" aria-hidden="true"/>
        <Koi/>
        <section id="projects" aria-labelledby="projects-heading" {...stylex.attrs(s.streamSection)} data-koi-river>
          <div {...stylex.attrs(s.sectionHeader)}>
            <h2 id="projects-heading" {...stylex.attrs(s.sectionTitle)}>{t()['section.projects']}</h2>
          </div>
          <ProjectsMarquee projects={catalog.projects} label={t()['section.projects']}/>
        </section>
        <section id="writing" aria-labelledby="writing-heading" {...stylex.attrs(s.homeSection)} data-koi-block>
          <div {...stylex.attrs(s.sectionHeader)}>
            <h2 id="writing-heading" {...stylex.attrs(s.sectionTitle)}>{t()['section.writing']}</h2>
            <ScribbleLink href="/articles/" color="sky" note={say(`${catalog.articles.length} 篇`, `${catalog.articles.length} posts`)}>
              <span {...stylex.attrs(s.sectionMore)}>{say('全部文章', 'All writing')}</span>
            </ScribbleLink>
          </div>
          <ArticleRows articles={homeArticles}/>
        </section>
        <section id="activity" aria-labelledby="activity-heading" {...stylex.attrs(s.homeSection)} data-koi-block>
          <div {...stylex.attrs(s.sectionHeader)}>
            <h2 id="activity-heading" {...stylex.attrs(s.sectionTitle)}>{t()['section.activity']}</h2>
            <ScribbleLink href="https://github.com/lizliz404" color="jade" note="@lizliz404" external>
              <span {...stylex.attrs(s.sectionMore)}><Icon name="Github" size="sm"/><span>GitHub</span></span>
            </ScribbleLink>
          </div>
          <HeatmapSnake isZh={isZh()}/>
        </section>
      </Show>

      <Show when={route.kind === 'page' && route.view === 'articles'}>
        <PageHeading title={t()['section.writing']} description={say(`共 ${catalog.articles.length} 篇，最近一篇写于 ${latest}。`, `${catalog.articles.length} articles. The latest is from ${latest}.`)}/>
        <Filters/><CategoryPills/>
        <p aria-live="polite" class="ix-total">{filtered().length === catalog.articles.length ? '' : say(`${filtered().length} / ${catalog.articles.length} 篇`, `${filtered().length} of ${catalog.articles.length} articles`)}</p>
        <Show when={filtered().length} fallback={<div {...stylex.attrs(s.empty)}><h2 {...stylex.attrs(s.heading)}>{say('没有匹配的文章', 'No matching articles')}</h2><p {...stylex.attrs(s.description)}>{say('试着换个词，或清除筛选。', 'Try another word or clear your filters.')}</p><button type="button" class="ix-clear" {...stylex.attrs(s.button)} onClick={() => setFilter('', '')}>{say('清除筛选', 'Clear filters')}</button></div>}>
          <ArticleGroups articles={filtered()}/>
        </Show>
      </Show>

      <Show when={props.article}>{article => (
        <article data-reader {...stylex.attrs(s.reader)}>
          <ReadingProgress/>
          <a href="/articles/" class="reader-back"><Icon name="ArrowLeft" size="sm"/><span>{say('文章', 'Articles')}</span></a>
          <h1 {...stylex.attrs(s.readerTitle)}>{article().title}</h1>
          <div {...stylex.attrs(s.readerMeta)}>
            <time datetime={article().publishedDate}>{article().publishedDate}</time>
            <Show when={article().words}>{words => <span>{formatWords(words(), isZh())}</span>}</Show>
            <Show when={article().hasAudio}><span class="ix-audio"><Icon name="SoundHigh" size="sm"/>{say('含音频', 'Audio')}</span></Show>
            <Show when={article().updatedDate !== article().publishedDate}><span>{say('更新', 'Updated')} {article().updatedDate}</span></Show>
          </div>
          <p {...stylex.attrs(s.readerLede)}>{article().description}</p>
          <Show when={article().tags.length}>
            <ul class="reader-tags" aria-label={say('标签', 'Tags')}>
              <For each={article().tags.slice(0, 6)}>{tag => <li><a href={`/articles/?q=${encodeURIComponent(tag)}`}>{tag}</a></li>}</For>
            </ul>
          </Show>
          {(() => {
            const headings = article().headings.filter(h => h.depth <= 3);
            return <Show when={headings.length > 2}><ArticleToc headings={headings} isZh={isZh()}/></Show>;
          })()}
          <div class="prose" innerHTML={article().html}/>
          <footer class="reader-end">
            {(() => {
              const related = relatedArticles(catalog.articles, article(), 3);
              return <section {...stylex.attrs(s.related)} aria-labelledby="related-heading">
                <h2 id="related-heading" {...stylex.attrs(s.relatedLabel)}>{t()['articles.related']}</h2>
                <div class="related-scroller">
                  <div {...stylex.attrs(s.relatedStrip)}>
                    <For each={related}>{item => (
                      <a href={`/articles/${item.slug}/`} {...stylex.attrs(s.relatedItem, s.relatedCard)}>
                        <span {...stylex.attrs(s.relatedTitle)}>{item.title}</span>
                        <span {...stylex.attrs(s.relatedDesc)}>{item.description}</span>
                      </a>
                    )}</For>
                  </div>
                </div>
              </section>;
            })()}
            <a class="reader-top" href="#main" aria-label={say('回到顶部', 'Back to top')} title={say('回到顶部', 'Back to top')}><Icon name="ArrowUp" size="md"/></a>
          </footer>
        </article>
      )}</Show>

      <Show when={(route.kind === 'article' && !props.article) || (route.kind === 'page' && route.view === 'missing')}>
        <PageHeading title={t()['not_found.title']} description={t()['not_found.body']}/>
        <div class="nf-links">
          <a href="/" {...stylex.attrs(s.button)}>{t()['not_found.home']}</a>
          <a href="/articles/" {...stylex.attrs(s.button)}>{t()['section.writing']}</a>
        </div>
      </Show>
    </main>
    <HorizonFooter isZh={isZh()} theme={theme()}/>
  </Show>;
}
