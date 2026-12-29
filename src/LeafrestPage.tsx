import { createEffect, createSignal, For } from 'solid-js';
import { CopyButton } from './Delights';
import './products.css';

const GITHUB_URL = 'https://github.com/lizliz404/leafrest';
const BUILD_CMD = `git clone ${GITHUB_URL}.git
cd leafrest/mygo
CGO_ENABLED=0 go build -trimpath -tags mygo_noinspector \\
  -ldflags="-s -w -X github.com/egoist/mygo.production=1" \\
  -o leafrest .`;

interface ThemeSpec {
  id: 'birch' | 'dawn' | 'porcelain' | 'onyx' | 'taiga';
  name: string;
  tone: 'light' | 'dark';
  swatch: string;
  edge: string;
  screenshot: 'paper' | 'paper-dark';
  capturedIn: string;
}

const THEMES: readonly ThemeSpec[] = [
  { id: 'birch', name: 'Birch', tone: 'light', swatch: '#F7F7F5', edge: '#D5D4CE', screenshot: 'paper', capturedIn: 'Birch' },
  { id: 'dawn', name: 'Dawn', tone: 'light', swatch: '#F4EDE3', edge: '#D4C7B5', screenshot: 'paper', capturedIn: 'Birch' },
  { id: 'porcelain', name: 'Porcelain', tone: 'light', swatch: '#EFF3F6', edge: '#C5CFD8', screenshot: 'paper', capturedIn: 'Birch' },
  { id: 'onyx', name: 'Onyx', tone: 'dark', swatch: '#161615', edge: '#343431', screenshot: 'paper-dark', capturedIn: 'Onyx' },
  { id: 'taiga', name: 'Taiga', tone: 'dark', swatch: '#131A15', edge: '#2B3A2F', screenshot: 'paper-dark', capturedIn: 'Onyx' },
];

type ViewMode = 'editor' | 'selection' | 'outline';

const SCREENSHOTS = [
  ['paper', '桦纸主题下的 Markdown 文档', 'A Markdown document in Birch'],
  ['paper-dark', '砚墨主题下的同一篇文档', 'The same document in Onyx'],
  ['selection', '选中文字后出现的格式工具', 'Formatting tools on text selection'],
  ['outline', '从右侧展开的文档大纲', 'Document outline on the right'],
] as const;

export interface LeafrestPageProps {
  isZh: boolean;
  onToggleLanguage: () => void;
}

export function LeafrestPage(props: LeafrestPageProps) {
  const say = (zh: string, en: string) => props.isZh ? zh : en;
  const [themeIndex, setThemeIndex] = createSignal(0);
  const [viewMode, setViewMode] = createSignal<ViewMode>('editor');

  const activeTheme = () => THEMES[themeIndex()] ?? THEMES[0];
  const activeFile = () => {
    const mode = viewMode();
    if (mode === 'selection') return 'selection';
    if (mode === 'outline') return 'outline';
    return activeTheme().screenshot;
  };
  const windowLabel = () => {
    const mode = viewMode();
    if (mode === 'selection' || mode === 'outline') return 'article.md';
    return 'essay.md';
  };
  const captureNote = () => {
    const mode = viewMode();
    const theme = activeTheme();
    if (mode === 'selection') return say('实机截图 · 选字格式条', 'Real screenshot · selection toolbar');
    if (mode === 'outline') return say('实机截图 · 右侧滑出大纲', 'Real screenshot · slide-out outline');
    if (theme.name === theme.capturedIn) {
      return say(`实机截图 · ${theme.name} 主题`, `Real screenshot · ${theme.name} theme`);
    }
    return say(
      `预览 ${theme.name} 色盘 · 截图采自 ${theme.capturedIn}`,
      `Previewing ${theme.name} palette · screenshot captured in ${theme.capturedIn}`
    );
  };

  createEffect(() => activeTheme().id, id => {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    const colors: Record<ThemeSpec['id'], string> = {
      birch: '#F7F7F5',
      dawn: '#F5EFE7',
      porcelain: '#F2F5F8',
      onyx: '#161615',
      taiga: '#131A15',
    };
    metaTheme?.setAttribute('content', colors[id]);
  });

  const viewTabs: readonly { id: ViewMode; zh: string; en: string }[] = [
    { id: 'editor', zh: '编辑', en: 'Editor' },
    { id: 'selection', zh: '选字', en: 'Selection' },
    { id: 'outline', zh: '大纲', en: 'Outline' },
  ];

  return (
    <div
      class="product-shell product-shell--leafrest"
      data-product-shell="leafrest"
      data-lr-theme={activeTheme().id}
      data-lr-tone={activeTheme().tone}
    >
      <a class="skip" href="#main">{say('跳到正文', 'Skip to content')}</a>
      <header class="prod-topbar">
        <div class="prod-topbar-inner">
          <a href="/" class="prod-back" aria-label={say('返回 lizliz.xyz', 'Back to lizliz.xyz')}>
            <span aria-hidden="true">←</span> lizliz.xyz
          </a>
          <button
            type="button"
            class="prod-lang"
            onClick={props.onToggleLanguage}
            aria-label={props.isZh ? 'Switch to English' : '切换中文'}
          >
            <span class={props.isZh ? 'prod-lang-active' : undefined}>中</span>
            <span class="prod-lang-sep" aria-hidden="true">/</span>
            <span class={!props.isZh ? 'prod-lang-active' : undefined}>EN</span>
          </button>
        </div>
      </header>

      <main id="main" tabindex="-1" class="prod-main lr-main">
        <section class="lr-hero" aria-labelledby="leafrest-title">
          <div class="lr-badge">
            <span class="lr-badge-dot" aria-hidden="true"/>
            <span>{say('Private Linux Alpha · 内部测试', 'Private Linux Alpha')}</span>
          </div>

          <div class="lr-brand-row">
            <img src="/assets/icons/leafrest.svg" alt="" width="40" height="40" class="lr-icon"/>
            <h1 id="leafrest-title" class="lr-title">Leafrest</h1>
          </div>

          <p class="lr-headline">
            {say('打开文件夹，就能写 Markdown。', 'Open a folder and start writing Markdown.')}
          </p>
          <p class="lr-sub">
            {say(
              'Go + MyGo 原生 Markdown 编辑器，直接编辑 Obsidian 或 Git 文件夹中的 .md 文件。',
              'Go + MyGo native Markdown editor for Obsidian & Git folders.'
            )}
          </p>

          <div class="lr-actions">
            <a href="#availability" class="lr-btn-primary">
              {say('查看内测条件', 'View availability')}
            </a>
            <a
              href={`/images/leafrest/${activeFile()}.png`}
              target="_blank"
              rel="noopener noreferrer"
              class="lr-link-secondary"
            >
              {say('放大查看截图', 'Full-size screenshot')}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>

        <section class="lr-stage" aria-label={say('应用界面与主题预览', 'App window and theme preview')}>
          <div class="lr-theme-strip">
            <div class="lr-theme-group" role="group" aria-label={say('切换五款主题预览', 'Switch between five themes')}>
              <For each={THEMES}>{(theme, i) => (
                <button
                  type="button"
                  class="lr-theme-btn"
                  aria-pressed={themeIndex() === i() ? 'true' : 'false'}
                  onClick={() => {
                    setThemeIndex(i());
                    if (viewMode() !== 'editor') setViewMode('editor');
                  }}
                >
                  <span
                    class="lr-swatch"
                    style={{ background: theme.swatch, 'border-color': theme.edge }}
                    aria-hidden="true"
                  />
                  <span>{theme.name}</span>
                </button>
              )}</For>
            </div>
            <p class="lr-capture-note">{captureNote()}</p>
          </div>

          <div class="lr-window">
            <div class="lr-window-bar">
              <div class="lr-window-dots" aria-hidden="true">
                <span/><span/><span/>
              </div>
              <div class="lr-view-tabs" role="tablist" aria-label={say('切换视图', 'Choose view')}>
                <For each={viewTabs}>{tab => (
                  <button
                    type="button"
                    role="tab"
                    class="lr-view-tab"
                    aria-selected={viewMode() === tab.id ? 'true' : 'false'}
                    onClick={() => setViewMode(tab.id)}
                  >
                    {say(tab.zh, tab.en)}
                  </button>
                )}</For>
              </div>
              <span class="lr-window-meta">{windowLabel()} · GTK4 / Vulkan</span>
            </div>

            <div class="lr-window-body">
              <For each={SCREENSHOTS}>{([file, zh, en], i) => (
                <a
                  hidden={activeFile() !== file}
                  href={`/images/leafrest/${file}.png`}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="lr-shot-link"
                >
                  <img
                    width="1120"
                    height="780"
                    loading={i() === 0 ? 'eager' : 'lazy'}
                    src={`/images/leafrest/${file}.png`}
                    alt={say(zh, en)}
                    class="lr-shot"
                  />
                </a>
              )}</For>
            </div>
          </div>
        </section>

        <section class="lr-specs" aria-label={say('特性摘要', 'Specifications')}>
          <div class="lr-spec">
            <h2 class="lr-spec-title">{say('Native Go binary', 'Native Go binary')}</h2>
            <p class="lr-spec-body">
              {say(
                'Go + MyGo 原生编译，基于 GTK4 / Vulkan 渲染。三款浅色主题 Birch、Dawn、Porcelain 与两款深色主题 Onyx、Taiga。',
                'Compiled with Go + MyGo on GTK4 / Vulkan. Three light papers — Birch, Dawn, Porcelain — and two dark — Onyx, Taiga.'
              )}
            </p>
          </div>
          <div class="lr-spec">
            <h2 class="lr-spec-title">{say('Zero Electron bloat', 'Zero Electron bloat')}</h2>
            <p class="lr-spec-body">
              {say(
                '不嵌入浏览器运行时。移到右侧展开大纲，移到左侧切换文件，选中文字格式条才浮出。',
                'No embedded browser runtime. Move right for the outline, left for files, and select text for formatting tools.'
              )}
            </p>
          </div>
          <div class="lr-spec">
            <h2 class="lr-spec-title">{say('Clean Git diffs', 'Clean Git diffs')}</h2>
            <p class="lr-spec-body">
              {say(
                '保存前检查外部改动，保留未编辑区域的换行符、双链与文档头，提交时只看改动的那几行。',
                'Checks external edits before saving and preserves untouched line endings, wikilinks, and frontmatter.'
              )}
            </p>
          </div>
        </section>

        <section id="availability" class="lr-install" aria-labelledby="leafrest-availability">
          <h2 id="leafrest-availability" class="lr-install-title">
            {say('栖页目前处于 Linux 内测阶段', 'Private alpha for Linux')}
          </h2>
          <p class="lr-install-body">
            {say(
              '源码仓库目前仅对获授权的测试用户开放，暂未提供公开安装包。',
              'Source access is currently restricted to authorized testers. No public installer is published yet.'
            )}
          </p>
          <details class="lr-gate">
            <summary>{say('已有仓库权限？查看构建步骤', 'Have access? View build instructions')}</summary>
            <div class="lr-gate-body">
              <p>
                {say(
                  '需具备私有仓库访问权限，以及 Go 1.27.5+、GTK4 和图形会话。当前为 Alpha 版，请先用文件夹副本试写。',
                  'Requires authorized repository access, Go 1.27.5+, GTK4, and a graphical session. Alpha build — start with a copy of your folder.'
                )}
              </p>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" class="lr-gate-link">
                GitHub ({say('私有仓库', 'private repository')}) <span aria-hidden="true">↗</span>
              </a>
              <pre class="lr-cmd"><code>{BUILD_CMD}{'\n./leafrest'}</code></pre>
              <CopyButton
                value={BUILD_CMD + '\n./leafrest'}
                label={say('复制构建命令', 'Copy build command')}
                copiedLabel={say('已复制', 'Copied')}
                text={say('复制命令', 'Copy command')}
              />
              <details class="lr-gate-sub">
                <summary>{say('自动化构建', 'Automation build')}</summary>
                <pre class="lr-cmd"><code>CGO_ENABLED=0 go build -tags automation -o leafrest-auto .</code></pre>
              </details>
            </div>
          </details>
        </section>
      </main>

      <footer class="prod-footer lr-footer">
        <div class="prod-footer-inner">
          <span>Leafrest · {say('栖页', 'Private Linux Alpha')}</span>
          <a href="/">{say('返回 lizliz.xyz', 'lizliz.xyz')}</a>
        </div>
      </footer>
    </div>
  );
}
