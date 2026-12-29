import { createSignal, For } from 'solid-js';
import { CopyButton } from './Delights';
import './products.css';

const GITHUB_URL = 'https://github.com/lizliz404/leafrest';
const BUILD_CMD = `git clone ${GITHUB_URL}.git
cd leafrest/mygo
CGO_ENABLED=0 go build -trimpath -tags mygo_noinspector \\
  -ldflags="-s -w -X github.com/egoist/mygo.production=1" \\
  -o leafrest .`;

const views = [
  ['paper', '日间', 'Day', '桦纸主题下的 Markdown 文档', 'A Markdown document in Birch'],
  ['paper-dark', '夜间', 'Night', '砚墨主题下的同一篇文档', 'The same document in Onyx'],
  ['selection', '选字', 'Select', '选中文字后出现的格式工具', 'Formatting tools on text selection'],
  ['outline', '大纲', 'Outline', '从右侧展开的文档大纲', 'Document outline on the right'],
] as const;

export function LeafrestPage(props: { isZh: boolean }) {
  const say = (zh: string, en: string) => props.isZh ? zh : en;
  const [selected, select] = createSignal(0);
  return <>
    <section class="product-hero">
      <div>
        <h1><img src="/assets/icons/leafrest.svg" alt="" width="48" height="48"/>Leafrest</h1>
        <p class="product-pitch">{say('栖页，打开文件夹就能写的 Markdown 编辑器。', 'Open a folder and start writing Markdown.')}</p>
        <p>{say('直接编辑 Obsidian 仓库或 Git 里的 .md 文件。保存前，栖页会检查别的工具有没有改过同一份文件。', 'Edit the .md files you keep in Obsidian or Git. Before saving, Leafrest checks whether another tool changed the file.')}</p>
        <div class="product-actions">
          <a href={'/images/leafrest/' + views[selected()][0] + '.png'} target="_blank" rel="noopener noreferrer">{say('放大查看', 'View full size')}</a>
          <a href="#install">{say('试用条件', 'Availability')}</a>
        </div>
        <small>Linux · GTK4 / Vulkan · {say('内部测试', 'Private alpha')}</small>
      </div>
      <div class="paper-preview">
        <For each={views}>{([file, , , zh, en], i) => (
          <a hidden={selected() !== i()} href={'/images/leafrest/' + file + '.png'} target="_blank" rel="noopener noreferrer">
            <img width="1120" height="780" loading={i() === 0 ? 'eager' : 'lazy'} src={'/images/leafrest/' + file + '.png'} alt={say(zh, en)}/>
          </a>
        )}</For>
        <div role="group" aria-label={say('切换截图', 'Choose screenshot')}>
          <For each={views}>{([, zh, en], i) => <button type="button" aria-pressed={selected() === i() ? 'true' : 'false'} onClick={() => select(i())}>{say(zh, en)}</button>}</For>
        </div>
      </div>
    </section>
    <section class="product-notes">
      <div><h2>{say('写长文时', 'For long drafts')}</h2><p>{say('鼠标移到右边看大纲，移到左边换文件。选中文字，格式工具才出现。', 'Move right for the outline, left for files. Select text to bring up formatting tools.')}</p></div>
      <div><h2>{say('看 Git 差异时', 'For clean diffs')}</h2><p>{say('没动过的地方保留原来的换行符、双链和文档头。改一句话，提交时就只看那一句。', 'Untouched line endings, wikilinks and frontmatter stay intact, so you can review just the lines you edited.')}</p></div>
      <div><h2>{say('从早写到晚', 'For changing light')}</h2><p>{say('三款浅色主题 Birch、Dawn、Porcelain，两款深色主题 Onyx、Taiga。', 'Choose Birch, Dawn or Porcelain for light paper, Onyx or Taiga for dark.')}</p></div>
    </section>
    <section id="install" class="product-install">
      <h2>{say('栖页目前处于内测阶段', 'Private alpha for Linux')}</h2>
      <p>{say('源码仓库目前仅对获授权的用户开放。', 'Source access is currently restricted.')}</p>
      <details><summary>{say('已有仓库权限？查看构建步骤', 'Have access? View build instructions')}</summary>
      <a href={GITHUB_URL}>GitHub</a>
      <p>{say('需要 Go 1.27.5+、GTK4 和图形会话。当前为 Alpha 版，请先用文件夹副本试写。', 'Requires Go 1.27.5+, GTK4 and a graphical session. This is an alpha build. Start with a copy of your folder.')}</p>
      <pre><code>{BUILD_CMD}{'\n./leafrest'}</code></pre>
      <CopyButton value={BUILD_CMD + '\n./leafrest'} label={say('复制构建命令', 'Copy build command')} copiedLabel={say('已复制', 'Copied')} text={say('复制命令', 'Copy command')}/>
      <details><summary>{say('自动化构建', 'Automation build')}</summary><pre><code>CGO_ENABLED=0 go build -tags automation -o leafrest-auto .</code></pre></details>
      </details>
    </section>
  </>;
}
