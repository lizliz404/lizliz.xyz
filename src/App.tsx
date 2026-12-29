import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import * as stylex from '@stylexjs/stylex';
import catalogData from './generated/client-catalog.json';
import en from './i18n/en';
import zh from './i18n/zh';
import { filterArticles, parseRoute, type Article, type ArticleMeta, type ClientCatalog, type Language } from './model-core';
import { s } from './styles';
import { Icon } from './Icon';
import { Koi } from './Koi';
import { ProjectsMarquee } from './ProjectsMarquee';
import { HeatmapSnake } from './HeatmapSnake';
import { HorizonFooter } from './HorizonFooter';
import { CopyButton, GreetingCue, ScribbleLink, ThemeToggle } from './Delights';
import { LeafrestPage } from './LeafrestPage';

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

function ArticleToc(props: { headings: { id: string; text: string; depth: number }[]; isZh: boolean }) {
  const [open, setOpen] = createSignal(true);
  createEffect(() => true, () => {
    if (window.matchMedia('(max-width: 700px)').matches) setOpen(false);
  });
  return (
    <nav aria-label={props.isZh ? '文章目录' : 'On this page'} {...stylex.attrs(s.toc)}>
      <details class="toc-details" open={open()} onToggle={event => setOpen(event.currentTarget.open)}>
        <summary>
          <span {...stylex.attrs(s.tocHeading)}>{props.isZh ? '本文目录' : 'On this page'}</span>
          <span class="toc-count">{props.headings.length}</span>
        </summary>
        <ul {...stylex.attrs(s.tocList)}>
          <For each={props.headings}>{heading => (
            <li {...stylex.attrs(heading.depth > 2 && s.tocIndent)}><a href={`#${heading.id}`}>{heading.text}</a></li>
          )}</For>
        </ul>
      </details>
    </nav>
  );
}

const shortDate = (iso: string) => iso.replace(/^\d{2}(\d{2}-\d{2}-\d{2})$/, '$1');

export interface AppProps { path: string; article?: Article }
const catalog = catalogData as ClientCatalog;
const PAUSEY_CMD = 'omarchy plugin add https://github.com/lizliz404/omarchy-pausey --enable';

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
  const categories = [...new Set(catalog.articles.flatMap(article => article.categories))].sort();
  const categoryCount = (name: string) => catalog.articles.filter(article => article.categories.includes(name)).length;
  const homeArticles = catalog.articles.slice(0, 4);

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
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  });
  createEffect(() => language(), value => { document.documentElement.lang = value; });
  createEffect(() => theme(), value => {
    if (value === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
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
            <time {...stylex.attrs(s.dateMobile)} datetime={article.publishedDate}>{shortDate(article.publishedDate)} · {article.minutes} {say('分钟', 'min')}</time>
          </div>
        </li>
      )}</For>
    </ul>
  );
  const PageHeading = (p: { title: string; description?: string }) => (
    <header><h1 {...stylex.attrs(s.pageTitle)}>{p.title}</h1><Show when={p.description}><p {...stylex.attrs(s.lede)}>{p.description}</p></Show></header>
  );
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
    <div {...stylex.attrs(s.filterBar)}>
      <label {...stylex.attrs(s.inputWrap)}>
        <span class="sr-only">{say('筛选文章', 'Filter articles')}</span>
        <input {...stylex.attrs(s.input)} type="search" placeholder={say('筛选标题、摘要、标签…', 'Filter titles, summaries, tags…')} value={query()} onInput={event => { if (!event.isComposing) setFilter(event.currentTarget.value); }} onCompositionEnd={event => setFilter(event.currentTarget.value)}/>
      </label>
    </div>
  );

  return <>
    <a class="skip" href="#main">{t()['a11y.skip_to_content']}</a>
    <header {...stylex.attrs(s.header)}>
      <div {...stylex.attrs(s.shell, s.headerInner)} data-koi-block>
        <div {...stylex.attrs(s.brandCluster)}>
          <Show when={isHome} fallback={<a href="/" {...stylex.attrs(s.brand)} aria-label="LizLiz — Home">LizLiz</a>}>
            <h1 {...stylex.attrs(s.brandHeading)}><a href="/" {...stylex.attrs(s.brand)}>LizLiz</a></h1>
          </Show>
          <Show when={isHome}><GreetingCue words={isZh() ? ['你好', 'Hello'] : ['Hello', '你好']}/></Show>
        </div>
        <div {...stylex.attrs(s.navGroup)}>
          <Show when={!isProduct}><nav aria-label={t()['nav.primary']} {...stylex.attrs(s.nav)}>
            <a href="/articles/" {...stylex.attrs(s.navLink, active === 'articles' && s.navCurrent)} aria-current={active === 'articles' ? 'page' : undefined}>{t()['nav.writing']}</a>
            <a href="https://github.com/lizliz404/agent-skills" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.navLink)}>{t()['nav.skills']}</a>
            <a href="https://brainrush.run/" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.navLink)}>brainrush.run</a>
          </nav></Show>
          <ThemeToggle theme={theme()} onToggle={toggleTheme} label={theme() === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} title={theme() === 'light' ? say('切换到夜间', 'Switch to Night') : say('切换到日光', 'Switch to Day')}/>
          <button type="button" {...stylex.attrs(s.button, s.quiet)} onClick={changeLanguage} aria-label={isZh() ? 'Switch to English' : '切换中文'}><Icon name="Translate" size="lg"/></button>
        </div>
      </div>
      <Show when={isHome}>
        <div {...stylex.attrs(s.shell, s.connectRow)} data-koi-block>
          <a href="https://github.com/lizliz404" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.connectLink)}><Icon name="Github" size="md"/><span>GitHub</span></a>
          <a href="https://x.com/lizliz404" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.connectLink)}><Icon name="X" size="md"/><span>X</span></a>
          <a href="https://okjk.co/znTaA1" target="_blank" rel="noopener noreferrer" {...stylex.attrs(s.connectLink)}><img src="/assets/icons/social/jike-icon.jpg" alt="" width="16" height="16" {...stylex.attrs(s.socialIcon)}/><span>{say('即刻', 'Jike')}</span></a>
          <a href="/rss.xml" {...stylex.attrs(s.connectLink)}><Icon name="RssFeed" size="md"/><span>RSS</span></a>
        </div>
      </Show>
    </header>
    <main data-product={isProduct ? route.view : undefined} id="main" tabindex="-1" {...stylex.attrs(s.shell, s.main)}>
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
              <span {...stylex.attrs(s.sectionMore)}>GitHub</span>
            </ScribbleLink>
          </div>
          <HeatmapSnake isZh={isZh()}/>
        </section>
      </Show>

      <Show when={route.kind === 'page' && route.view === 'articles'}>
        <PageHeading title={t()['section.writing']}/>
        <Filters/><CategoryPills/>
        <p aria-live="polite" {...stylex.attrs(s.small)}>{filtered().length} {say('篇文章', 'articles')}</p>
        <Show when={filtered().length} fallback={<div {...stylex.attrs(s.empty)}><h2 {...stylex.attrs(s.heading)}>{say('没有匹配的文章', 'No matching articles')}</h2><p {...stylex.attrs(s.description)}>{say('试着换个词，或清除筛选。', 'Try another word or clear your filters.')}</p></div>}>
          <ArticleRows articles={filtered()}/>
        </Show>
      </Show>

      <Show when={route.kind === 'page' && route.view === 'pausey'}>
        <section class="product-hero">
          <div>
            <h1><img src="/assets/icons/pausey.svg" alt="" width="48" height="48"/>Pausey</h1>
            <p class="product-pitch">{say('开会时，休息提醒可以等等。', 'Break reminders that wait for your meeting to end.')}</p>
            <p>{t()['pausey.lede']}</p>
            <div class="product-actions"><a href="#install">{say('安装插件', 'Install plugin')}</a><a href="https://github.com/lizliz404/omarchy-pausey">GitHub</a></div>
            <small>Omarchy · Beta · {say('暂未上架插件市场', 'not in the plugin marketplace yet')}</small>
          </div>
          <img src="/og/pausey.png" width="1200" height="630" alt="Pausey · Omarchy beta"/>
        </section>
        <section id="install" class="product-install">
          <h2>{t()['pausey.install']}</h2>
          <p>{t()['pausey.status']}</p>
          <pre><code>{PAUSEY_CMD}</code></pre>
          <CopyButton value={PAUSEY_CMD} label={say('复制安装命令', 'Copy install command')} copiedLabel={say('已复制命令', 'Command copied')} text={say('复制命令', 'Copy command')}/>
        </section>
      </Show>

      <Show when={route.kind === 'page' && route.view === 'leafrest'}>
        <LeafrestPage isZh={isZh()}/>
      </Show>

      <Show when={props.article}>{article => (
        <article {...stylex.attrs(s.reader)}>
          <ReadingProgress/>
          <a href="/articles/" {...stylex.attrs(s.small)}>{t()['articles.back']}</a>
          <h1 {...stylex.attrs(s.readerTitle)}>{article().title}</h1>
          <div {...stylex.attrs(s.readerMeta)}>
            <time datetime={article().publishedDate}>{article().publishedDate}</time>
            <span>{article().minutes} {t()['articles.min_read']}</span>
            <Show when={article().updatedDate !== article().publishedDate}><span>{say('更新', 'Updated')} {article().updatedDate}</span></Show>
          </div>
          <p {...stylex.attrs(s.readerLede)}>{article().description}</p>
          {(() => {
            const headings = article().headings.filter(h => h.depth <= 3);
            return <Show when={headings.length > 2}><ArticleToc headings={headings} isZh={isZh()}/></Show>;
          })()}
          <div class="prose" innerHTML={article().html}/>
          <nav aria-label={say('文章导航', 'Article navigation')} {...stylex.attrs(s.articleNav)}>
            {(() => {
              const index = catalog.articles.findIndex(other => other.slug === article().slug);
              const newer = index > 0 ? catalog.articles[index - 1] : undefined;
              const older = catalog.articles[index + 1];
              return <>
                {older ? <a href={`/articles/${older.slug}/`} {...stylex.attrs(s.articleNavCard)}><span {...stylex.attrs(s.articleNavLabel)}>{t()['articles.nav_older']}</span><span {...stylex.attrs(s.articleNavTitle)}>← {older.title}</span></a> : <div/>}
                {newer ? <a href={`/articles/${newer.slug}/`} {...stylex.attrs(s.articleNavCard, s.articleNavRight)}><span {...stylex.attrs(s.articleNavLabel)}>{t()['articles.nav_newer']}</span><span {...stylex.attrs(s.articleNavTitle)}>{newer.title} →</span></a> : <div/>}
              </>;
            })()}
          </nav>
          <section {...stylex.attrs(s.related)}>
            <h2 {...stylex.attrs(s.relatedLabel)}>{t()['articles.related']}</h2>
            <div class="related-scroller">
              <div {...stylex.attrs(s.relatedStrip)}>
                <For each={catalog.articles.filter(other => other.slug !== article().slug).sort((a, b) => b.tags.filter(tag => article().tags.includes(tag)).length - a.tags.filter(tag => article().tags.includes(tag)).length).slice(0, 6)}>{related => (
                  <a href={`/articles/${related.slug}/`} {...stylex.attrs(s.relatedItem, s.relatedCard)}>
                    <span {...stylex.attrs(s.relatedTitle)}>{related.title}</span>
                    <span {...stylex.attrs(s.relatedDesc)}>{related.description}</span>
                  </a>
                )}</For>
              </div>
            </div>
          </section>
        </article>
      )}</Show>

      <Show when={(route.kind === 'article' && !props.article) || (route.kind === 'page' && route.view === 'missing')}>
        <PageHeading title={t()['not_found.title']} description={t()['not_found.body']}/>
        <a href="/" {...stylex.attrs(s.button)}>{t()['not_found.home']}</a>
      </Show>
    </main>
    <HorizonFooter isZh={isZh()} theme={theme()}/>
  </>;
}
