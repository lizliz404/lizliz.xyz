import { createEffect, createSignal, onCleanup } from 'solid-js';
import { CopyButton } from './Delights';
import './products.css';

const PAUSEY_REPO = 'https://github.com/lizliz404/omarchy-pausey';
const PAUSEY_CMD = `omarchy plugin add ${PAUSEY_REPO} --enable`;
const PREVIEW_SECONDS = 5;
const RING_RADIUS = 56;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type PreviewState = 'idle' | 'active' | 'deferred' | 'done';

export interface PauseyPageProps {
  isZh: boolean;
  onToggleLanguage: () => void;
}

export function PauseyPage(props: PauseyPageProps) {
  const say = (zh: string, en: string) => props.isZh ? zh : en;
  const [previewState, setPreviewState] = createSignal<PreviewState>('idle');
  const [remaining, setRemaining] = createSignal(PREVIEW_SECONDS);
  const [progress, setProgress] = createSignal(1);
  const [micActive, setMicActive] = createSignal(false);

  let rafId = 0;
  let startedAt = 0;
  let doneTimer = 0;

  const stopTimers = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (doneTimer) {
      window.clearTimeout(doneTimer);
      doneTimer = 0;
    }
  };

  onCleanup(stopTimers);

  createEffect(() => true, () => {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    metaTheme?.setAttribute('content', '#0B0E11');
  });

  const tick = (now: number) => {
    const elapsed = Math.max(0, (now - startedAt) / 1000);
    const left = Math.max(0, PREVIEW_SECONDS - elapsed);
    setProgress(left / PREVIEW_SECONDS);
    setRemaining(Math.ceil(left));

    if (left <= 0) {
      rafId = 0;
      setRemaining(0);
      setProgress(0);
      setPreviewState('done');
      doneTimer = window.setTimeout(() => {
        setPreviewState('idle');
        setRemaining(PREVIEW_SECONDS);
        setProgress(1);
      }, 1800);
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const startPreview = () => {
    stopTimers();
    if (previewState() === 'active') {
      setPreviewState('idle');
      setRemaining(PREVIEW_SECONDS);
      setProgress(1);
      return;
    }
    if (micActive()) {
      setPreviewState('deferred');
      setRemaining(PREVIEW_SECONDS);
      setProgress(1);
      doneTimer = window.setTimeout(() => {
        if (previewState() === 'deferred') setPreviewState('idle');
      }, 2400);
      return;
    }
    setRemaining(PREVIEW_SECONDS);
    setProgress(1);
    setPreviewState('active');
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      let count = PREVIEW_SECONDS;
      const step = () => {
        count -= 1;
        setRemaining(Math.max(0, count));
        setProgress(Math.max(0, count / PREVIEW_SECONDS));
        if (count <= 0) {
          setPreviewState('done');
          doneTimer = window.setTimeout(() => {
            setPreviewState('idle');
            setRemaining(PREVIEW_SECONDS);
            setProgress(1);
          }, 1800);
          return;
        }
        doneTimer = window.setTimeout(step, 1000);
      };
      doneTimer = window.setTimeout(step, 1000);
      return;
    }
    startedAt = window.performance.now();
    rafId = window.requestAnimationFrame(tick);
  };

  const toggleMic = () => {
    const next = !micActive();
    setMicActive(next);
    if (next && previewState() === 'active') {
      stopTimers();
      setPreviewState('deferred');
      setRemaining(PREVIEW_SECONDS);
      setProgress(1);
    } else if (!next && previewState() === 'deferred') {
      stopTimers();
      setPreviewState('idle');
    }
  };

  const phaseLabel = () => {
    const state = previewState();
    if (state === 'deferred') return say('麦克风使用中 · 已顺延提醒', 'Mic in use · reminder deferred');
    if (state === 'done') return say('休息完成 · 可以继续', 'Break complete · ready to resume');
    if (state === 'active') {
      const s = remaining();
      if (s >= 4) return say('吸气…', 'Breathe in…');
      if (s === 3) return say('停顿…', 'Hold…');
      return say('呼气…', 'Breathe out…');
    }
    return say('下次提醒 · 桌面活跃计时', 'Next break · active desktop time');
  };

  const timerText = () => {
    const state = previewState();
    if (state === 'active') return `0${remaining()}`;
    if (state === 'done') return '00';
    if (state === 'deferred') return say('已延后', 'HOLD');
    return '25:00';
  };

  const statusLabel = () => {
    const state = previewState();
    if (state === 'active') return say('休息中', 'BREAK');
    if (state === 'deferred') return say('已推迟', 'DEFERRED');
    if (state === 'done') return say('已完成', 'DONE');
    return say('待机', 'STANDBY');
  };

  const dashOffset = () => RING_CIRCUMFERENCE * (1 - progress());

  return (
    <div class="product-shell product-shell--pausey" data-product-shell="pausey">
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

      <main id="main" tabindex="-1" class="prod-main pz-main">
        <section class="pz-hero" aria-labelledby="pausey-title">
          <div class="pz-copy">
            <div class="pz-status-pill">
              <span class="pz-status-dot" aria-hidden="true"/>
              <span>Beta · Open Source · Omarchy</span>
            </div>

            <div class="pz-brand-row">
              <img src="/assets/icons/pausey.svg" alt="" width="40" height="40" class="pz-icon"/>
              <h1 id="pausey-title" class="pz-title">Pausey</h1>
            </div>

            <p class="pz-headline">
              {say('开会时，休息提醒可以等等。', 'Break reminders that wait for your call.')}
            </p>
            <p class="pz-sub">
              {say(
                '在 Omarchy 上记录桌面活跃时间，到点呈现低扰全屏呼吸提醒；检测到麦克风开启时自动推迟。',
                'Tracks active desktop time on Omarchy with calm full-screen breaks — automatically deferred when your mic is live.'
              )}
            </p>

            <div id="install" class="pz-install-card">
              <div class="pz-install-head">
                <span class="pz-install-prompt" aria-hidden="true">$</span>
                <span class="pz-install-label">{say('一行安装命令', 'Install on Omarchy')}</span>
                <CopyButton
                  value={PAUSEY_CMD}
                  label={say('复制安装命令', 'Copy install command')}
                  copiedLabel={say('已复制', 'Copied')}
                  text={say('复制', 'Copy')}
                />
              </div>
              <pre class="pz-cmd"><code>{PAUSEY_CMD}</code></pre>
            </div>

            <div class="pz-secondary-row">
              <a
                href={PAUSEY_REPO}
                target="_blank"
                rel="noopener noreferrer"
                class="pz-source-link"
              >
                {say('GitHub 源码与说明', 'View source on GitHub')}
                <span aria-hidden="true">↗</span>
              </a>
              <span class="pz-honest-note">
                {say('beta 插件，还没有上架插件市场', 'Beta plugin · not in the plugin marketplace yet')}
              </span>
            </div>
          </div>

          <div
            class="pz-preview"
            data-state={previewState()}
            aria-label={say('Pausey 呼吸倒计时预览', 'Pausey break countdown preview')}
          >
            <div class="pz-preview-top">
              <span class="pz-preview-state">
                <span class="pz-state-dot" aria-hidden="true"/>
                <span>{statusLabel()}</span>
              </span>
              <span class="pz-preview-meta">omarchy · wayland</span>
            </div>

            <div class="pz-ring-stage">
              <svg class="pz-ring-svg" viewBox="0 0 140 140" width="172" height="172" aria-hidden="true">
                <circle class="pz-ring-halo" cx="70" cy="70" r="64"/>
                <circle class="pz-ring-track" cx="70" cy="70" r={RING_RADIUS}/>
                <circle
                  class="pz-ring-arc"
                  cx="70"
                  cy="70"
                  r={RING_RADIUS}
                  stroke-dasharray={String(RING_CIRCUMFERENCE)}
                  stroke-dashoffset={dashOffset()}
                />
                <circle class="pz-ring-core" cx="70" cy="70" r="34"/>
              </svg>
              <div class="pz-ring-readout" aria-live="polite">
                <span class="pz-timer">{timerText()}</span>
                <span class="pz-phase">{phaseLabel()}</span>
              </div>
            </div>

            <div class="pz-tide" aria-hidden="true">
              <div class="pz-tide-fill" style={{ transform: `scaleX(${progress()})` }}/>
            </div>

            <div class="pz-preview-controls">
              <button
                type="button"
                class="pz-btn-preview"
                onClick={startPreview}
                aria-pressed={previewState() === 'active' ? 'true' : 'false'}
              >
                {previewState() === 'active'
                  ? say('停止预览', 'Stop preview')
                  : say('预览 5 秒休息', 'Preview 5s break')}
              </button>
              <button
                type="button"
                class="pz-btn-mic"
                onClick={toggleMic}
                aria-pressed={micActive() ? 'true' : 'false'}
              >
                <span class="pz-mic-dot" aria-hidden="true"/>
                <span>{micActive() ? say('麦克风：使用中', 'Mic: live') : say('模拟麦克风', 'Simulate mic')}</span>
              </button>
            </div>
          </div>
        </section>

        <section class="pz-caps" aria-label={say('核心能力', 'Capabilities')}>
          <div class="pz-cap">
            <span class="pz-cap-num">01</span>
            <h2 class="pz-cap-title">{say('桌面活跃计时', 'Active-time tracking')}</h2>
            <p class="pz-cap-body">
              {say(
                '只累计实际操作桌面的时间。离开键盘后自动暂停，回来不会立刻弹提醒。',
                'Counts actual desktop activity and pauses while you are away from the keyboard.'
              )}
            </p>
          </div>
          <div class="pz-cap">
            <span class="pz-cap-num">02</span>
            <h2 class="pz-cap-title">{say('麦克风自动避让', 'Mic-aware deferral')}</h2>
            <p class="pz-cap-body">
              {say(
                '检测到麦克风开启时顺延全屏休息，开会、录屏、语音时安静退到幕后。',
                'Defers full-screen breaks automatically while your microphone is active in a call or recording.'
              )}
            </p>
          </div>
          <div class="pz-cap">
            <span class="pz-cap-num">03</span>
            <h2 class="pz-cap-title">{say('全屏呼吸提示', 'Calm full-screen cues')}</h2>
            <p class="pz-cap-body">
              {say(
                '到点只展示简洁的呼吸节奏与倒计时，可随时跳过或延后，没有噪音弹窗。',
                'A single quiet breathing ring and timer when it is time to rest, easy to skip or snooze.'
              )}
            </p>
          </div>
        </section>
      </main>

      <footer class="prod-footer pz-footer">
        <div class="prod-footer-inner">
          <span>Pausey · Omarchy · Beta</span>
          <div class="prod-footer-links">
            <a href={PAUSEY_REPO} target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href="/">{say('返回 lizliz.xyz', 'lizliz.xyz')}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
