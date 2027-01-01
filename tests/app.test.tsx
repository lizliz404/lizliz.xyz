import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@solidjs/web';
import { flush } from 'solid-js';
import { App } from '../src/App';
import { articleSchema } from '../src/model';
import { readFile } from 'node:fs/promises';

let dispose: (() => void) | undefined;
const settle = async () => { flush(); await new Promise(resolve => setTimeout(resolve, 25)); flush(); };
const mount = async (path: string) => {
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App path={path}/>, root); await settle(); return root;
};
beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/'); });
afterEach(() => { dispose?.(); document.body.replaceChildren(); vi.restoreAllMocks(); });
function clickNamed(root: ParentNode, name: string) {
  const element = Array.from(root.querySelectorAll('button')).find(button => button.getAttribute('aria-label')?.includes(name) || button.textContent?.includes(name));
  expect(element, `button ${name}`).toBeDefined(); element?.click();
}

describe('real Solid 2 DOM flows (jsdom, not a browser)', () => {
  it('renders a focused home page with top nav/connect/games, full-page koi toggle, single unique project row, short writing dates, and no site search', async () => {
    const root = await mount('/');
    expect(root.querySelector('h1')?.textContent).toBe('LizLiz');
    expect(root.textContent?.match(/LizLiz/g)).toHaveLength(1);
    expect(root.querySelectorAll('.projects-marquee-lane')).toHaveLength(1);
    expect(root.querySelectorAll('.projects-marquee-tile')).toHaveLength(6);
    expect(root.querySelectorAll('.projects-marquee-tile[aria-hidden]')).toHaveLength(0);
    const pond = root.querySelector<HTMLElement>('[data-koi-pond]');
    expect(pond).not.toBeNull();
    expect(pond?.getAttribute('data-koi-visible')).toBe('1');
    expect(root.querySelector('canvas')).not.toBeNull();
    window.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 120, clientY: 120 })); await settle();
    expect(pond?.getAttribute('data-koi-visible')).toBe('0');
    window.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 120, clientY: 120 })); await settle();
    expect(pond?.getAttribute('data-koi-visible')).toBe('1');
    expect(root.querySelector('#writing')).not.toBeNull();
    expect(root.querySelectorAll('#writing ul > li')).toHaveLength(4);
    const firstDate = root.querySelector('#writing ul > li time');
    expect(firstDate?.textContent).toMatch(/^\d{2}-\d{2}-\d{2}$/);
    expect(firstDate?.getAttribute('datetime')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(root.querySelectorAll('.projects-marquee-tile[href="/pausey/"]')).toHaveLength(1);
    expect(root.querySelectorAll('.projects-marquee-tile[href="/leafrest/"]')).toHaveLength(1);
    expect(root.querySelectorAll('.projects-marquee-tile[href="/vitrine/"]')).toHaveLength(1);
    expect(root.querySelector('#activity svg')).not.toBeNull();
    expect(root.querySelector('#activity [data-snake-play]')).not.toBeNull();
    expect(root.querySelector('footer canvas')).not.toBeNull();
    expect(root.querySelector('header nav a[href="https://github.com/lizliz404/agent-skills"]')).not.toBeNull();
    expect(root.querySelector('header nav a[href="https://brainrush.run/"]')?.textContent).toBe('brainrush.run');
    expect(root.querySelectorAll('a[href="https://github.com/lizliz404"]')).toHaveLength(1);
    expect(root.querySelector('#activity a[href="https://github.com/lizliz404"] svg')).not.toBeNull();
    expect(root.querySelector('.greeting-cue')).toBeNull();
    expect(root.querySelector('.heatmap-count')?.textContent).not.toMatch(/更新于|Updated/);
    expect(root.querySelector('header a[href="https://x.com/lizliz404"] svg')).not.toBeNull();
    expect(root.querySelector('header a[href="/rss.xml"] svg')).not.toBeNull();
    expect(root.querySelector('header a[href="https://okjk.co/znTaA1"] img[src="/assets/icons/social/jike-icon.jpg"]')).not.toBeNull();
    expect(root.querySelector('header button[aria-label="Switch to English"] svg')).not.toBeNull();
    expect(root.querySelector('main a[href="https://brainrush.run/"]')).toBeNull();
    expect(root.querySelector('button[aria-label*="搜索全站"]')).toBeNull();
    expect(root.querySelector('[role=dialog]')).toBeNull();
    expect(root.querySelector('header input')).toBeNull();
    expect(root.textContent).not.toContain('写作，也做点小工具');
    expect(root.textContent).not.toContain('写东西，做点小工具');
    expect(root.textContent).not.toContain('在杭州');
    expect(root.textContent).not.toContain('HoloPinch');
    expect(root.textContent).not.toMatch(/已经上线|想通一件|Solid 2|StyleX|UI SDK/);
  });
  it('keeps snake controls icon-only and labels each action', async () => {
    const root = await mount('/');
    const pause = root.querySelector<HTMLButtonElement>('[data-snake-pause]')!;
    const play = root.querySelector<HTMLButtonElement>('[data-snake-play]')!;
    expect(pause.getAttribute('aria-label')).toBe('继续'); // snake is off by default
    expect(play.getAttribute('aria-label')).toBe('玩一局');
    pause.click(); await settle();
    expect(pause.getAttribute('aria-label')).toBe('暂停');
    play.click(); await settle();
    expect(play.getAttribute('aria-label')).toBe('重开');
    expect(pause.getAttribute('aria-label')).toBe('回到自动');
    for (const button of [play, pause]) {
      expect(button.textContent?.trim()).toBe('');
      expect(button.querySelector('svg')).not.toBeNull();
    }
    pause.click(); await settle();
    expect(play.getAttribute('aria-label')).toBe('玩一局');
  });
  it('filters real article metadata with flat category pills and updates shareable URL', async () => {
    const root = await mount('/articles/');
    const input = root.querySelector<HTMLInputElement>('main input[type=search]'); expect(input).not.toBeNull();
    if (!input) return; input.value = 'Prompt 是一句话'; input.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(new URLSearchParams(window.location.search).get('q')).toBe('Prompt 是一句话');
    expect(root.querySelectorAll('main ul > li').length).toBe(1);
    expect(root.textContent).toContain('Prompt 是一句话，Loop 是一个制度');
    input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    const pill = Array.from(root.querySelectorAll<HTMLAnchorElement>('main nav a')).find(a => a.textContent?.includes('技术'));
    expect(pill).toBeDefined(); pill?.click(); await settle();
    expect(new URLSearchParams(window.location.search).get('category')).toBe('技术');
    expect(pill?.getAttribute('aria-current')).toBe('page');
    expect(root.querySelectorAll('main ul > li').length).toBeGreaterThan(1);
    input.value = 'certainly-not-present-xyz'; input.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(root.textContent).toContain('没有匹配的文章');
  });
  it('does not filter intermediate Chinese IME composition, and accepts legacy category links', async () => {
    window.history.replaceState(null, '', '/articles/?c=tech');
    const root = await mount('/articles/');
    const active = root.querySelector('main nav a[aria-current=page]'); expect(active?.textContent).toContain('技术');
    const input = root.querySelector<HTMLInputElement>('main input[type=search]'); if (!input) throw new Error('Missing filter');
    input.value = '还在输入'; input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true })); await settle();
    expect(new URLSearchParams(window.location.search).get('q')).toBeNull();
    input.value = 'Loop'; input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })); await settle();
    expect(new URLSearchParams(window.location.search).get('q')).toBe('Loop');
    expect(new URLSearchParams(window.location.search).has('c')).toBe(false);
  });
  it('switches language and light/dark theme with persisted preferences', async () => {
    const root = await mount('/');
    clickNamed(root, 'Switch to English'); await settle(); expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('liz-frontier-language')).toBe('en');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    clickNamed(root, 'Switch to dark theme'); await settle();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('liz-theme')).toBe('dark');
    const stage = root.querySelector('.horizon-stage');
    expect(root.querySelector('.horizon-brand button')).toBeNull();
    expect(stage?.getAttribute('data-scene')).toBe('city');
    clickNamed(root, 'Switch to light theme'); await settle();
    expect(stage?.getAttribute('data-scene')).toBe('coast');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
  it('returns missing-page state for removed /skills/ and /templates/ routes', async () => {
    const skillsRoot = await mount('/skills/');
    expect(skillsRoot.textContent).toContain('这页找不到。');
    dispose?.(); document.body.replaceChildren();
    const templatesRoot = await mount('/templates/');
    expect(templatesRoot.textContent).toContain('这页找不到。');
  });
  it('renders the standalone /pausey product page with no personal site chrome, interactive break preview, and marketplace listing', async () => {
    const root = await mount('/pausey/');
    expect(root.querySelector('[data-product-shell="pausey"]')).not.toBeNull();
    expect(root.querySelector('.horizon-footer')).toBeNull();
    expect(root.querySelector('[data-koi-pond]')).toBeNull();
    expect(root.querySelector('a[href="/articles/"]')).toBeNull();
    expect(root.querySelector('h1')?.textContent).toBe('Pausey');
    expect(root.querySelector('a[href="/"]')).not.toBeNull();
    expect(root.querySelector('a[href="https://github.com/lizliz404/omarchy-pausey"]')).not.toBeNull();
    expect(root.querySelector('a[href="https://omarchyplugins.com/plugin.html?id=io.github.lizliz404.pausey"]')).not.toBeNull();
    expect(root.textContent).toContain('omarchy plugin add');
    expect(root.textContent).toContain('已上架 Omarchy 插件市场');
    expect(root.textContent).not.toContain('还没有上架插件市场');
    clickNamed(root, '预览 5 秒休息'); await settle();
    expect(root.querySelector('.pz-preview')?.getAttribute('data-state')).toBe('active');
    clickNamed(root, '模拟麦克风'); await settle();
    expect(root.querySelector('.pz-preview')?.getAttribute('data-state')).toBe('deferred');
  });
  it('renders the standalone /leafrest product page with no personal site chrome, 5-theme switcher, screenshots, and gated alpha build', async () => {
    const root = await mount('/leafrest/');
    expect(root.querySelector('[data-product-shell="leafrest"]')).not.toBeNull();
    expect(root.querySelector('.horizon-footer')).toBeNull();
    expect(root.querySelector('[data-koi-pond]')).toBeNull();
    expect(root.querySelector('a[href="/articles/"]')).toBeNull();
    expect(root.querySelector('h1')?.textContent).toBe('Leafrest');
    expect(root.querySelector('a[href="https://github.com/lizliz404/leafrest"]')).not.toBeNull();
    expect(root.querySelector('img[src="/assets/icons/leafrest.svg"]')).not.toBeNull();
    for (const file of ['paper.png', 'paper-dark.png', 'selection.png', 'outline.png']) {
      expect(root.querySelector(`img[src="/images/leafrest/${file}"]`)).not.toBeNull();
    }
    for (const theme of ['Birch', 'Dawn', 'Porcelain', 'Onyx', 'Taiga']) {
      expect(root.textContent).toContain(theme);
    }
    clickNamed(root, 'Onyx'); await settle();
    expect(root.querySelector('[data-product-shell="leafrest"]')?.getAttribute('data-lr-theme')).toBe('onyx');
    expect(root.querySelector('[data-product-shell="leafrest"]')?.getAttribute('data-lr-tone')).toBe('dark');
    expect(root.textContent).toContain('git clone https://github.com/lizliz404/leafrest.git');
    expect(root.textContent).toContain('GTK4 / Vulkan');
    expect(root.querySelector('a[href="/"]')).not.toBeNull();
  });
  it('renders full article with a real TOC, footnotes, and no prev/next block; related cards keep, heading is just 相关', async () => {
    const article = articleSchema.parse(JSON.parse(await readFile('.site-public/content/grok-bot.json', 'utf8')));
    const root = document.createElement('div'); document.body.append(root); dispose = render(() => <App path="/articles/grok-bot/" article={article}/>, root); await settle();
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')?.textContent).toBe(article.title);
    expect(root.querySelector('.prose')?.textContent?.length).toBeGreaterThan(1000);
    expect(root.querySelectorAll('nav[aria-label="文章目录"] a').length).toBeGreaterThan(2);
    expect(root.querySelector('nav[aria-label="文章导航"]')).toBeNull();
    expect(root.textContent).not.toMatch(/更早|相关文章/);
    const related = root.querySelector('#related-heading')!.parentElement!;
    expect(related.querySelector('h2')?.textContent).toBe('相关');
    expect(related.querySelectorAll('a').length).toBe(3);
  });
  it('renders footnotes as numbered links with a notes list, never raw [^n]', async () => {
    const article = articleSchema.parse(JSON.parse(await readFile('.site-public/content/fitbit-air-google-health.json', 'utf8')));
    const root = document.createElement('div'); document.body.append(root); dispose = render(() => <App path="/articles/fitbit-air-google-health/" article={article}/>, root); await settle();
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('.prose')?.textContent).not.toMatch(/\[\^\d+\]/);
    expect(root.querySelectorAll('.prose sup.fn a').length).toBeGreaterThan(10);
    expect(root.querySelectorAll('.prose .footnotes li').length).toBeGreaterThan(10);
    expect(root.querySelectorAll('#related-heading + .related-scroller a').length).toBe(3);
  });
  it('renders audio articles with native players and no article-end clutter', async () => {
    const article = articleSchema.parse(JSON.parse(await readFile('.site-public/content/courage.json', 'utf8')));
    const root = document.createElement('div'); document.body.append(root); dispose = render(() => <App path="/articles/courage/" article={article}/>, root); await settle();
    expect(root.querySelector('.prose audio[controls]')?.getAttribute('src')).toBe('/audio/articles/courage/courage.mp3');
    expect(root.querySelector('.prose .audio-card')).not.toBeNull();
  });
  it('groups the writing index by month, keeps the 其他 bucket, and focuses the filter with /', async () => {
    const root = await mount('/articles/');
    expect(root.querySelectorAll('main section.ix-group').length).toBeGreaterThan(3);
    const pill = Array.from(root.querySelectorAll<HTMLAnchorElement>('main nav a')).find(a => a.textContent?.includes('其他'));
    expect(pill).toBeDefined(); pill?.click(); await settle();
    expect(new URLSearchParams(window.location.search).get('category')).toBe('其他');
    expect(root.querySelectorAll('main ul > li').length).toBeGreaterThan(10);
    const input = root.querySelector<HTMLInputElement>('main input[type=search]');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true })); await settle();
    expect(document.activeElement).toBe(input);
  });
  it('renders an honest missing-page state', async () => {
    const root = await mount('/missing-route'); expect(root.textContent).toContain('这页找不到。');
  });
});
