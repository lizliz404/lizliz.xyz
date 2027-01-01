import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { render } from '@solidjs/web';
import { Icon, type IconName } from '../src/Icon';

const names = ['Github', 'Gamepad', 'Pause', 'Play', 'Restart', 'Undo', 'X', 'RssFeed', 'Translate'] satisfies IconName[];
const sources = { Github: 'github.svg', Gamepad: 'gamepad.svg', Pause: 'pause.svg', Play: 'play.svg', Restart: 'restart.svg', Undo: 'undo.svg', X: 'x.svg', RssFeed: 'rss-feed.svg', Translate: 'translate.svg' } as const;
describe('restored typography and Iconoir identity', () => {
  it('renders canonical regular artwork, currentColor and 1.5 stroke without a React adapter', async () => {
    for (const name of names) {
      const root = document.createElement('div');
      const dispose = render(() => <Icon name={name}/>, root);
      try {
        const svg = root.querySelector('svg');
        const source = new DOMParser().parseFromString(await readFile(`node_modules/iconoir/icons/regular/${sources[name]}`, 'utf8'), 'image/svg+xml').documentElement;
        expect(svg?.isEqualNode(source), name).toBe(true);
        expect(svg?.getAttribute('stroke-width')).toBe('1.5');
        expect(svg?.matches('[color=currentColor],[stroke=currentColor]') || Boolean(svg?.querySelector('[stroke=currentColor]'))).toBe(true);
        expect(root.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
        expect(root.querySelector('[tabindex],a,button')).toBeNull();
      } finally { dispose(); }
    }
    const app = await readFile('src/App.tsx', 'utf8');
    expect(app).not.toMatch(/<svg\b|[↗↓◐◑×−]|<span aria-hidden="true">\+<\/span>/);
    expect(app).not.toMatch(/lucide|heroicons|iconoir-react/);
  });
  it('uses Lora + Poppins with explicit CJK sans fallback and bold headings', async () => {
    const css = await readFile('src/global.css', 'utf8');
    const styles = await readFile('src/styles.ts', 'utf8');
    expect(css).toContain('--font-body:Lora,MainBodyFallback,var(--cjk-sans)');
    expect(css).toContain('--font-ui:Poppins,MainUiFallback,var(--cjk-sans)');
    expect(css).toContain('--font-display:Lora,MainBodyFallback,var(--cjk-sans)');
    expect(css).toContain('"Noto Sans CJK SC"');
    expect(css).not.toMatch(/Inter|Geist Serif/);
    expect(styles).toContain("readerTitle: { fontFamily: 'var(--font-reader-title)'");
    expect(styles).toMatch(/readerTitle:[^\n]*fontWeight: 600/);
    expect(styles).toMatch(/pageTitle:[^\n]*fontWeight: 600/);
  });
  it('ships self-hosted Lora, Poppins and Caveat Latin woff2 files', async () => {
    const css = await readFile('assets/fonts/fonts.css', 'utf8');
    const files = [...css.matchAll(/url\(['"]?\/fonts\/([^'")]+)['"]?\)/g)].map(match => match[1]);
    expect(files).toHaveLength(6);
    for (const file of files) expect((await readFile(`assets/fonts/${file}`)).subarray(0, 4).toString()).toBe('wOF2');
    expect(css).not.toContain('Instrument Serif');
    expect(css).not.toContain('Fraunces');
    expect(css).toContain("font-family: 'Lora'");
    expect(css).toContain("font-family: 'Poppins'");
    expect(css).toContain("font-family: 'Caveat'");
    expect(css).not.toMatch(/fonts\.gstatic\.com|Inter|Geist/);
    expect(await readFile('assets/iconoir/LICENSE', 'utf8')).toContain('MIT License');
  });
});
