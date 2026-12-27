import { For } from 'solid-js';
import * as stylex from '@stylexjs/stylex';
import { CopyButton, ScribbleLink } from './Delights';

const GITHUB_URL = 'https://github.com/lizliz404/leafrest';
const BUILD_CMD = `git clone ${GITHUB_URL}.git
cd leafrest/mygo
CGO_ENABLED=0 go build -trimpath -tags mygo_noinspector \\
  -ldflags="-s -w -X github.com/egoist/mygo.production=1" \\
  -o leafrest .`;
const AGENT_CMD = 'CGO_ENABLED=0 go build -tags automation -o leafrest-auto .';

interface ThemeSwatch {
  id: string;
  name: string;
  zhName: string;
  tone: 'light' | 'dark';
  frame: string;
  paper: string;
  ink: string;
  muted: string;
  accent: string;
  codeBg: string;
}

const THEMES: readonly ThemeSwatch[] = [
  { id: 'birch', name: 'Birch', zhName: '桦纸', tone: 'light', frame: '#eeebe2', paper: '#f9f7f1', ink: '#2e2c27', muted: '#635e54', accent: '#47653f', codeBg: '#f1eee6' },
  { id: 'dawn', name: 'Dawn', zhName: '晨宣', tone: 'light', frame: '#efe7dc', paper: '#faf7f2', ink: '#2c2824', muted: '#665d53', accent: '#9e5c31', codeBg: '#f3ece2' },
  { id: 'porcelain', name: 'Porcelain', zhName: '青瓷', tone: 'light', frame: '#e8eef6', paper: '#f8f9fc', ink: '#1b2232', muted: '#556073', accent: '#3d5c8b', codeBg: '#edf1f7' },
  { id: 'onyx', name: 'Onyx', zhName: '砚墨', tone: 'dark', frame: '#0d0d11', paper: '#15151b', ink: '#ede8e0', muted: '#9e988f', accent: '#d4a853', codeBg: '#1c1c24' },
  { id: 'taiga', name: 'Taiga', zhName: '松夜', tone: 'dark', frame: '#0b100d', paper: '#111814', ink: '#e4ece5', muted: '#90a194', accent: '#6cb896', codeBg: '#17211c' },
];

const ls = stylex.create({
  root: { maxWidth: 712, marginInline: 'auto' },
  hero: { display: 'flex', flexDirection: 'column', gap: 18 },
  titleRow: { display: 'flex', alignItems: 'center', gap: 16 },
  icon: { width: 56, height: 56, borderRadius: 14, display: 'block', flexShrink: 0 },
  titleGroup: { display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' },
  title: { fontFamily: 'var(--font-ui)', fontSize: { default: 34, '@media (max-width: 600px)': 28 }, fontWeight: 600, lineHeight: 1.2, letterSpacing: '-0.02em', margin: 0, color: 'var(--ink)' },
  zhTitle: { fontFamily: 'var(--font-body)', fontSize: { default: 20, '@media (max-width: 600px)': 18 }, fontWeight: 400, color: 'var(--secondary)', lineHeight: 1.2 },
  lede: { fontSize: { default: 19, '@media (max-width: 600px)': 17 }, color: 'var(--ink)', lineHeight: 1.65, margin: 0, maxWidth: 620 },
  sublede: { fontSize: 15, color: 'var(--secondary)', lineHeight: 1.75, margin: 0, maxWidth: 620 },
  actions: { display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', marginTop: 4 },
  primaryLink: { display: 'inline-flex', alignItems: 'center', gap: 8, paddingBlock: 9, paddingInline: 16, borderRadius: 9, backgroundColor: { default: 'var(--ink)', ':hover': 'var(--accent)' }, color: 'var(--paper)', fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 500, textDecoration: 'none', transitionProperty: 'background-color', transitionDuration: '160ms' },
  secondaryLink: { fontFamily: 'var(--font-ui)', fontSize: 13, color: { default: 'var(--secondary)', ':hover': 'var(--ink)' }, textDecoration: 'underline', textDecorationColor: 'var(--border)', textUnderlineOffset: 5 },
  section: { marginTop: { default: 56, '@media (max-width: 600px)': 44 } },
  sectionTitle: { fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 600, letterSpacing: '0.01em', color: 'var(--ink)', marginTop: 0, marginBottom: 16 },
  sectionNote: { fontSize: 14, color: 'var(--secondary)', lineHeight: 1.7, marginTop: -8, marginBottom: 18 },
  gallery: { display: 'grid', gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', '@media (max-width: 600px)': 'minmax(0, 1fr)' }, gap: 16 },
  figure: { margin: 0, display: 'flex', flexDirection: 'column', gap: 8 },
  plateLink: { display: 'block', borderWidth: 1, borderStyle: 'solid', borderColor: { default: 'var(--border)', ':hover': 'var(--accent)' }, borderRadius: 12, overflow: 'hidden', backgroundColor: 'var(--surface)', transitionProperty: 'border-color, transform', transitionDuration: '180ms' },
  plateImg: { display: 'block', width: '100%', height: 'auto' },
  caption: { fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--secondary)', lineHeight: 1.5 },
  principles: { listStyle: 'none', margin: 0, padding: 0, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--border)' },
  principleRow: { display: 'grid', gridTemplateColumns: { default: '190px minmax(0, 1fr)', '@media (max-width: 600px)': 'minmax(0, 1fr)' }, columnGap: 24, rowGap: 6, paddingBlock: 18, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--border)', alignItems: 'baseline' },
  principleTerm: { fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.45 },
  principleBody: { fontSize: 14.5, color: 'var(--secondary)', lineHeight: 1.72, margin: 0 },
  swatchGrid: { display: 'grid', gridTemplateColumns: { default: 'repeat(5, minmax(0, 1fr))', '@media (max-width: 600px)': 'repeat(2, minmax(0, 1fr))' }, gap: 10 },
  swatchCard: { display: 'flex', flexDirection: 'column', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--border)', borderRadius: 10, overflow: 'hidden', backgroundColor: 'var(--surface)' },
  swatchFrame: { padding: 8, height: 68, display: 'flex' },
  swatchPaper: { flexGrow: 1, borderRadius: 5, padding: 8, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' },
  swatchHeading: { display: 'block', width: '58%', height: 5, borderRadius: 2 },
  swatchLine: { display: 'block', width: '84%', height: 3, borderRadius: 2, opacity: 0.72 },
  swatchBottom: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  swatchCode: { display: 'block', width: '54%', height: 7, borderRadius: 2 },
  swatchDot: { display: 'block', width: 8, height: 8, borderRadius: 999, flexShrink: 0 },
  swatchMeta: { paddingBlock: 8, paddingInline: 10, display: 'flex', flexDirection: 'column', gap: 1 },
  swatchName: { fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.3 },
  swatchSub: { fontFamily: 'var(--font-ui)', fontSize: 11, color: 'var(--secondary)', lineHeight: 1.3 },
  codeCard: { borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--border)', borderRadius: 10, backgroundColor: 'var(--surface)', paddingBlock: 16, paddingInline: 18, marginTop: 12 },
  codePre: { margin: 0, overflowX: 'auto', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: 12.5, lineHeight: 1.65, color: 'var(--ink)' },
  codeBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--border)' },
  codeLabel: { fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--secondary)' },
  statusBox: { marginTop: 22, paddingBlock: 14, paddingInline: 18, borderLeftWidth: 3, borderLeftStyle: 'solid', borderLeftColor: 'var(--accent-2)', backgroundColor: 'var(--hover)', borderTopRightRadius: 8, borderBottomRightRadius: 8, fontSize: 13.5, lineHeight: 1.7, color: 'var(--ink)' },
  statusLead: { fontFamily: 'var(--font-ui)', fontWeight: 600, marginRight: 6 },
  footerLinks: { marginTop: 32, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, paddingTop: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--border)' },
  backLink: { fontFamily: 'var(--font-ui)', fontSize: 13, color: { default: 'var(--secondary)', ':hover': 'var(--ink)' }, textDecoration: 'none' },
});

export function LeafrestPage(props: { isZh: boolean }) {
  const say = (zh: string, en: string) => props.isZh ? zh : en;

  const principles = () => [
    {
      term: say('一张纸，浮层玻璃', 'One quiet paper'),
      body: say(
        '不透明圆角纸卡安静居中，零工具栏、零常驻侧栏。左边缘悬停滑出目录，右边缘悬停展开大纲，选中文字浮出 Liquid Glass 格式胶囊（B / I / S / </> / Link）。',
        'A single opaque paper card sits over a calm outer frame. No ribbons or permanent sidebars — the left folder drawer, right heading outline, and Liquid Glass selection capsule (B / I / S / </> / Link) appear only when summoned.'
      ),
    },
    {
      term: say('所见即写，不改未触字节', 'Untouched bytes stay intact'),
      body: say(
        '行内 Markdown 语法在光标离开时隐藏，触碰或输入法组合时原样显露。Frontmatter、[[双链]]、CRLF、BOM、NBSP（U+00A0）与 U+2028 逐字节保留。',
        'Inline Markdown markers conceal away from the caret and reveal on touch or IME composition. Frontmatter, [[wikilinks]], CRLF, BOM, NBSP (U+00A0), and U+2028 stay byte-identical.'
      ),
    },
    {
      term: say('冲突安全的自动保存', 'Conflict-safe auto-save'),
      body: say(
        '每次写入前重读磁盘并校验 SHA-256。外部改写会暂停自动保存而非覆盖；已删除文件保持未保存状态；恢复草稿独立存放在仓库之外。未命名草稿绝不擅自落盘。',
        'Every write re-reads disk and checks SHA-256. External edits pause auto-save instead of clobbering; deleted files stay unsaved without resurrecting; recovery drafts live privately outside your vault; untitled drafts never write to disk.'
      ),
    },
    {
      term: say('原生 Agent-First 自动化', 'Agent-first CLI & automation'),
      body: say(
        '与 Obsidian、Git 及终端 Agent 共用同一个普通文件夹。使用 -tags automation 构建即可开启 mygo/plugins/automation Unix socket，所有写入强制校验 expected_revision 与工作区边界。',
        'Shares plain folders with Obsidian, Git, and terminal agents. Build with -tags automation to enable the mygo/plugins/automation Unix socket with expected_revision stale-write guards and workspace confinement.'
      ),
    },
  ];

  const plates = () => [
    {
      src: '/images/leafrest/paper.png',
      alt: say('Leafrest Birch 浅色纸面主题截图', 'Leafrest Birch light editorial paper theme screenshot'),
      caption: say('Birch · 桦纸 — 浅色纸面、行内样式与等宽代码块', 'Birch — light paper, live inline styling, quiet code blocks'),
    },
    {
      src: '/images/leafrest/paper-dark.png',
      alt: say('Leafrest Onyx 深色纸面主题截图', 'Leafrest Onyx dark editorial paper theme screenshot'),
      caption: say('Onyx · 砚墨 — 暖炭黑纸面与低眩光古金强调色', 'Onyx — warm charcoal paper with antique gold accent'),
    },
    {
      src: '/images/leafrest/selection.png',
      alt: say('Leafrest Liquid Glass 选中文字格式胶囊截图', 'Leafrest Liquid Glass selection format bubble screenshot'),
      caption: say('Liquid Glass 格式胶囊 — 选区上方即点即改', 'Selection bubble — floating Liquid Glass formatting above text'),
    },
    {
      src: '/images/leafrest/outline.png',
      alt: say('Leafrest 右侧边缘悬停大纲卡片截图', 'Leafrest right-edge hover Liquid Glass outline card screenshot'),
      caption: say('右边缘悬停大纲 — 不挤占一像素正文宽度', 'Hover outline — quiet edge ticks expand without reflowing prose'),
    },
  ];

  return (
    <div {...stylex.attrs(ls.root)}>
      <section {...stylex.attrs(ls.hero)}>
        <div {...stylex.attrs(ls.titleRow)}>
          <img src="/assets/icons/leafrest.svg" alt="Leafrest icon" width="56" height="56" {...stylex.attrs(ls.icon)} />
          <div {...stylex.attrs(ls.titleGroup)}>
            <h1 {...stylex.attrs(ls.title)}>Leafrest</h1>
            <span {...stylex.attrs(ls.zhTitle)}>栖页</span>
          </div>
        </div>
        <p {...stylex.attrs(ls.lede)}>
          {say(
            '一款安静的原生 Markdown 编辑器——更强的 Omawrite，而不是缩小的 ArcMD。',
            'A calm, native Markdown editor — a stronger Omawrite, not a smaller ArcMD.'
          )}
        </p>
        <p {...stylex.attrs(ls.sublede)}>
          {say(
            '基于 Go 与 MyGo（GTK4 / Vulkan）构建，单二进制零 CGO。一张克制的纸面、随叫随到的浮层玻璃目录与大纲，以及专为与 Obsidian、Git、终端 Agent 共存而设计的字节级写入安全。',
            'Built with Go and MyGo (GTK4 / Vulkan) as a zero-CGO native binary. One quiet opaque paper card, floating Liquid Glass sidebar and outline only when summoned, and byte-preserving saves built for folders you share with Obsidian, Git, and terminal agents.'
          )}
        </p>
        <div {...stylex.attrs(ls.actions)}>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" {...stylex.attrs(ls.primaryLink)}>
            {say('查看 GitHub 源码', 'View on GitHub')} ↗
          </a>
          <a href="#install" {...stylex.attrs(ls.secondaryLink)}>
            {say('从源码构建', 'Build from source')}
          </a>
        </div>
      </section>

      <section {...stylex.attrs(ls.section)} aria-labelledby="leafrest-preview">
        <h2 id="leafrest-preview" {...stylex.attrs(ls.sectionTitle)}>{say('纸面与浮层玻璃', 'Paper & floating chrome')}</h2>
        <p {...stylex.attrs(ls.sectionNote)}>
          {say('点击任意截图查看 1120×780 原图。', 'Click any screenshot to inspect the full 1120×780 capture.')}
        </p>
        <div {...stylex.attrs(ls.gallery)}>
          <For each={plates()}>{plate => (
            <figure {...stylex.attrs(ls.figure)}>
              <a href={plate.src} target="_blank" rel="noopener noreferrer" {...stylex.attrs(ls.plateLink)}>
                <img src={plate.src} alt={plate.alt} width="1120" height="780" loading="lazy" decoding="async" {...stylex.attrs(ls.plateImg)} />
              </a>
              <figcaption {...stylex.attrs(ls.caption)}>{plate.caption}</figcaption>
            </figure>
          )}</For>
        </div>
      </section>

      <section {...stylex.attrs(ls.section)} aria-labelledby="leafrest-themes">
        <h2 id="leafrest-themes" {...stylex.attrs(ls.sectionTitle)}>{say('五款 Tern 灵感主题', 'Five Tern-inspired themes')}</h2>
        <p {...stylex.attrs(ls.sectionNote)}>
          {say('三款日光纸面与两款夜间深色，Ctrl+P 随时切换。', 'Three daylight papers and two night surfaces, switchable from Ctrl+P.')}
        </p>
        <div {...stylex.attrs(ls.swatchGrid)}>
          <For each={THEMES}>{item => (
            <div {...stylex.attrs(ls.swatchCard)}>
              <div {...stylex.attrs(ls.swatchFrame)} style={{ 'background-color': item.frame }}>
                <div {...stylex.attrs(ls.swatchPaper)} style={{ 'background-color': item.paper }}>
                  <span {...stylex.attrs(ls.swatchHeading)} style={{ 'background-color': item.ink }} />
                  <span {...stylex.attrs(ls.swatchLine)} style={{ 'background-color': item.muted }} />
                  <div {...stylex.attrs(ls.swatchBottom)}>
                    <span {...stylex.attrs(ls.swatchCode)} style={{ 'background-color': item.codeBg }} />
                    <span {...stylex.attrs(ls.swatchDot)} style={{ 'background-color': item.accent }} />
                  </div>
                </div>
              </div>
              <div {...stylex.attrs(ls.swatchMeta)}>
                <span {...stylex.attrs(ls.swatchName)}>{item.name}</span>
                <span {...stylex.attrs(ls.swatchSub)}>{item.zhName} · {say(item.tone === 'light' ? '浅' : '深', item.tone)}</span>
              </div>
            </div>
          )}</For>
        </div>
      </section>

      <section {...stylex.attrs(ls.section)} aria-labelledby="leafrest-principles">
        <h2 id="leafrest-principles" {...stylex.attrs(ls.sectionTitle)}>{say('设计取舍', 'What sets it apart')}</h2>
        <ul {...stylex.attrs(ls.principles)}>
          <For each={principles()}>{row => (
            <li {...stylex.attrs(ls.principleRow)}>
              <span {...stylex.attrs(ls.principleTerm)}>{row.term}</span>
              <p {...stylex.attrs(ls.principleBody)}>{row.body}</p>
            </li>
          )}</For>
        </ul>
      </section>

      <section id="install" {...stylex.attrs(ls.section)} aria-labelledby="leafrest-install">
        <h2 id="leafrest-install" {...stylex.attrs(ls.sectionTitle)}>{say('从源码构建', 'Build from source')}</h2>
        <p {...stylex.attrs(ls.sectionNote)}>
          {say('需要 Go 1.27+（Linux 需 GTK4 与图形会话）。', 'Requires Go 1.27+ (Linux needs GTK4 and a graphical session).')}
        </p>

        <div {...stylex.attrs(ls.codeCard)}>
          <pre {...stylex.attrs(ls.codePre)}><code>{BUILD_CMD}</code></pre>
          <div {...stylex.attrs(ls.codeBar)}>
            <span {...stylex.attrs(ls.codeLabel)}>{say('Release 构建（零 CGO）', 'Release build (zero CGO)')}</span>
            <CopyButton
              value={BUILD_CMD}
              label={say('复制构建命令', 'Copy build command')}
              copiedLabel={say('已复制', 'Copied')}
              text={say('复制命令', 'Copy')}
            />
          </div>
        </div>

        <div {...stylex.attrs(ls.codeCard)}>
          <pre {...stylex.attrs(ls.codePre)}><code>{AGENT_CMD}</code></pre>
          <div {...stylex.attrs(ls.codeBar)}>
            <span {...stylex.attrs(ls.codeLabel)}>{say('可选：开启 Agent-First automation socket', 'Optional: enable Agent-First automation socket')}</span>
            <CopyButton
              value={AGENT_CMD}
              label={say('复制自动化构建命令', 'Copy automation build command')}
              copiedLabel={say('已复制', 'Copied')}
              text={say('复制命令', 'Copy')}
            />
          </div>
        </div>

        <div {...stylex.attrs(ls.statusBox)} role="note">
          <span {...stylex.attrs(ls.statusLead)}>{say('早期 Alpha：', 'Early Alpha:')}</span>
          {say(
            '目前已在 Linux（GTK4 / Vulkan）通过 69 项 race-checked 测试（go test -race）。macOS、Windows 以及真机 Fcitx / 断电恢复验证仍在进行中——请先在重要知识库的副本上试用。',
            'Tested on Linux (GTK4 / Vulkan) with 69 race-checked tests (go test -race). macOS, Windows, and real-device Fcitx / power-loss verification are next — test on copies of important vaults first.'
          )}
        </div>
      </section>

      <div {...stylex.attrs(ls.footerLinks)}>
        <a href="/" {...stylex.attrs(ls.backLink)}>{say('← 返回首页', '← Back to lizliz.xyz')}</a>
        <ScribbleLink href={GITHUB_URL} color="jade" note="GitHub" external>
          {say('github.com/lizliz404/leafrest', 'github.com/lizliz404/leafrest')}
        </ScribbleLink>
      </div>
    </div>
  );
}
