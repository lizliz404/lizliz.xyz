import { createEffect, createSignal, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';

export type MarkerColor = 'coral' | 'sky' | 'jade' | 'amber' | 'violet';

const COLOR_MAP: Record<MarkerColor, string> = {
  coral: 'var(--accent)',
  sky: 'var(--accent-2)',
  jade: 'var(--green-3)',
  amber: '#c77f1d',
  violet: '#7c5cbf',
};

/**
 * Hand-drawn SVG marker underline with optional tilted sticky-note callout.
 * Re-draws the stroke on mouse enter (hover-capable pointers only).
 */
export function ScribbleLink(props: {
  href: string;
  children: JSX.Element;
  color?: MarkerColor;
  note?: string;
  external?: boolean;
}) {
  const [drawKey, setDrawKey] = createSignal(0);
  const strokeColor = () => COLOR_MAP[props.color ?? 'coral'];
  const retrigger = () => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches) {
      setDrawKey(k => k + 1);
    }
  };
  return (
    <span class="scribble-wrap" onPointerEnter={retrigger}>
      <a
        href={props.href}
        class="scribble-link"
        target={props.external ? '_blank' : undefined}
        rel={props.external ? 'noopener noreferrer' : undefined}
      >
        {props.children}
      </a>
      <svg viewBox="0 0 120 10" preserveAspectRatio="none" aria-hidden="true" class="scribble-svg">
        <path
          data-key={drawKey()}
          class={drawKey() === 0 ? 'scribble-path' : drawKey() % 2 === 1 ? 'scribble-path-a' : 'scribble-path-b'}
          d="M2,6 C22,2 40,9 58,5 C78,1 98,9 118,4"
          fill="none"
          stroke={strokeColor()}
          stroke-width="2.2"
          stroke-linecap="round"
        />
      </svg>
      <Show when={props.note}>
        <span class="sticky-note" style={{ '--note-color': strokeColor() }} aria-hidden="true">
          {props.note}
        </span>
      </Show>
    </span>
  );
}

/**
 * Tactile copy button: overlapping rects morph to a checkmark with aria-live status.
 */
export function CopyButton(props: { value: string; label: string; copiedLabel: string; failedLabel?: string; text?: string }) {
  const [state, setState] = createSignal<'idle' | 'done' | 'failed'>('idle');
  let timer = 0;

  createEffect(() => true, () => () => window.clearTimeout(timer));

  const handleCopy = async () => {
    window.clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(props.value);
      setState('done');
    } catch {
      setState('failed');
    }
    timer = window.setTimeout(() => setState('idle'), 1600);
  };

  return (
    <span class="copy-control">
      <button
        type="button"
        class="copy-btn"
        data-state={state()}
        aria-label={props.label}
        title={state() === 'done' ? props.copiedLabel : props.label}
        onClick={handleCopy}
      >
        <span class="copy-glyph" aria-hidden="true">
          <svg class="copy-icon-rect" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <rect x="8" y="3" width="13" height="13" rx="2.5" />
            <rect x="3" y="8" width="13" height="13" rx="2.5" />
          </svg>
          <svg class="copy-icon-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
        <Show when={props.text}>
          <span>{state() === 'done' ? props.copiedLabel : props.text}</span>
        </Show>
      </button>
      <span class="sr-only" role="status">
        {state() === 'done' ? props.copiedLabel : state() === 'failed' ? (props.failedLabel ?? 'Copy failed') : ''}
      </span>
    </span>
  );
}

/**
 * Sun / Moon theme toggle with smooth rotate+scale morph.
 */
export function ThemeToggle(props: { theme: 'light' | 'dark'; onToggle: () => void; label: string; title: string }) {
  return (
    <button type="button" class="theme-toggle" onClick={props.onToggle} aria-label={props.label} title={props.title}>
      <span class="theme-icon-wrap" aria-hidden="true">
        <svg class="theme-icon-sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>
        <svg class="theme-icon-moon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></svg>
      </span>
    </button>
  );
}

/**
 * Whisper-light rotating greeting cue (pauses when hidden or reduced-motion).
 */
export function GreetingCue(props: { words: readonly string[] }) {
  const [index, setIndex] = createSignal(0);
  createEffect(() => props.words, words => {
    if (words.length < 2) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0;
    const setup = () => {
      window.clearInterval(timer);
      if (mq.matches) { setIndex(0); return; }
      timer = window.setInterval(() => {
        if (!document.hidden) setIndex(i => (i + 1) % words.length);
      }, 3200);
    };
    setup();
    mq.addEventListener('change', setup);
    return () => { window.clearInterval(timer); mq.removeEventListener('change', setup); };
  });
  return (
    <span class="greeting-cue" aria-hidden="true">
      <span class="greeting-word" data-key={index()}>{props.words[index() % props.words.length]}</span>
    </span>
  );
}
