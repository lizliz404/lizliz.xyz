import { createEffect, createSignal, onCleanup } from 'solid-js';
import { CopyButton } from './Delights';
import './products.css';

const PAUSEY_REPO = 'https://github.com/lizliz404/omarchy-pausey';
const PAUSEY_MARKETPLACE = 'https://omarchyplugins.com/plugin.html?id=io.github.lizliz404.pausey';
const PAUSEY_CMD = `omarchy plugin add ${PAUSEY_REPO} --enable`;
const PAUSEY_IPC_CMD = 'omarchy-shell io.github.lizliz404.pausey summary';
const PREVIEW_SECONDS = 5;
const RING_RADIUS = 54;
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
    metaTheme?.setAttribute('content', '#EFECE6');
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
    if (state === 'deferred') return say('麦克风占线中，已顺延提醒', 'Mic active — waiting quietly');
    if (state === 'done') return say('这一轮休息完成', 'Break complete');
    if (state === 'active') {
      const s = remaining();
      if (s >= 4) return say('慢慢吸气', 'Breathe in');
      if (s === 3) return say('停一下', 'Hold');
      return say('缓缓呼气', 'Breathe out');
    }
    return say('按桌面活跃时长计时', 'Active desktop time');
  };

  const timerText = () => {
    const state = previewState();
    if (state === 'active') return `0${remaining()}`;
    if (state === 'done') return '00';
    if (state === 'deferred') return say('已延后', 'Paused');
    return '25:00';
  };

  const statusLabel = () => {
    const state = previewState();
    if (state === 'active') return say('休息中', 'Resting');
    if (state === 'deferred') return say('已顺延', 'Deferred');
    if (state === 'done') return say('已完成', 'Done');
    return say('待机中', 'Standby');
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
            <div class="pz-brand-row">
              <img src="/assets/icons/pausey-mark.webp" alt="" width="56" height="56" class="pz-icon"/>
              <div>
                <h1 id="pausey-title" class="pz-title">Pausey</h1>
                <p class="pz-origin">{say('已上架 Omarchy 插件市场', 'Live on the Omarchy Plugin Marketplace')}</p>
              </div>
            </div>

            <p class="pz-headline">
              {say('开会时，休息提醒会等你讲完。', 'Break reminders that wait for your call.')}
            </p>
            <p class="pz-sub">
              {say(
                '在 Omarchy 上记录实际桌面活跃时长，到点铺开安静的全屏休息幕布；检测到麦克风开启时自动顺延，不打断发言和录屏。',
                'Tracks active desktop time on Omarchy and settles a calm full-screen curtain when a break is due. When your microphone is live, it holds back until you finish.'
              )}
            </p>

            <div class="pz-actions">
              <a
                href={PAUSEY_MARKETPLACE}
                target="_blank"
                rel="noopener noreferrer"
                class="pz-btn-primary"
              >
                {say('前往插件市场', 'Open in Marketplace')}
              </a>
              <a
                href={PAUSEY_REPO}
                target="_blank"
                rel="noopener noreferrer"
                class="pz-source-link"
              >
                {say('GitHub 源码', 'GitHub')}
              </a>
            </div>

            <div id="install" class="pz-install-card">
              <div class="pz-install-head">
                <span class="pz-install-label">{say('命令行安装', 'Install from terminal')}</span>
                <CopyButton
                  value={PAUSEY_CMD}
                  label={say('复制安装命令', 'Copy install command')}
                  copiedLabel={say('已复制', 'Copied')}
                  text={say('复制', 'Copy')}
                />
              </div>
              <pre class="pz-cmd"><code>{PAUSEY_CMD}</code></pre>
            </div>
          </div>

          <figure
            class="pz-preview"
            data-state={previewState()}
            aria-label={say('Pausey 休息幕布交互预览', 'Interactive Pausey break curtain preview')}
          >
            <div class="pz-window-bar">
              <span class="pz-window-state">
                <span class="pz-state-dot" aria-hidden="true"/>
                <span>{statusLabel()}</span>
              </span>
              <span class="pz-window-label">Wayland · Omarchy</span>
            </div>

            <div class="pz-stage">
              <div class="pz-sun-stage">
                <svg class="pz-ring-svg" viewBox="0 0 140 140" width="168" height="168" aria-hidden="true">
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
                  <circle class="pz-ring-core" cx="70" cy="70" r="35"/>
                </svg>
                <div class="pz-ring-readout" aria-live="polite">
                  <span class="pz-timer">{timerText()}</span>
                  <span class="pz-phase">{phaseLabel()}</span>
                </div>
              </div>
              <div class="pz-wave-horizon" aria-hidden="true"/>
            </div>

            <div class="pz-tide" aria-hidden="true">
              <div class="pz-tide-fill" style={{ transform: `scaleX(${progress()})` }}/>
            </div>

            <figcaption class="pz-preview-controls">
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
                <span>{micActive() ? say('麦克风：开启', 'Mic: live') : say('模拟麦克风', 'Simulate mic')}</span>
              </button>
            </figcaption>
          </figure>
        </section>

        <section class="pz-caps" aria-label={say('设计细节', 'How it behaves')}>
          <div class="pz-cap">
            <h2 class="pz-cap-title">{say('只算真正活跃的时间', 'Active time only')}</h2>
            <p class="pz-cap-body">
              {say(
                '单条时间线覆盖所有屏幕，聚焦应用计入本地统计；离开键盘自动暂停，回来不会突然弹一脸提醒。',
                'One timeline across displays records focused apps locally. Stepping away pauses the clock automatically.'
              )}
            </p>
          </div>
          <div class="pz-cap">
            <h2 class="pz-cap-title">{say('说话时不打断你', 'Steps aside for calls')}</h2>
            <p class="pz-cap-body">
              {say(
                '开会、语音输入或录屏期间检测到麦克风活动，休息会安静排队并在结束后恢复，支持随时长按退出。',
                'Detects live microphone capture during calls, dictation, or recording, postponing the overlay with a clear status note.'
              )}
            </p>
          </div>
          <div class="pz-cap">
            <h2 class="pz-cap-title">{say('可直接被脚本与 Agent 操控', 'Scriptable via Shell IPC')}</h2>
            <p class="pz-cap-body">
              {say(
                '无需额外二进制，内置 describe / summary / doctor / rest / set 等 7 条 Quickshell IPC 指令，也支持自定义形象包。',
                'Seven built-in Quickshell IPC commands plus custom guardian packs via guardian.json.'
              )}
            </p>
            <code class="pz-inline-cmd">{PAUSEY_IPC_CMD}</code>
          </div>
        </section>
      </main>

      <footer class="prod-footer pz-footer">
        <div class="prod-footer-inner">
          <span>Pausey</span>
          <div class="prod-footer-links">
            <a href={PAUSEY_MARKETPLACE} target="_blank" rel="noopener noreferrer">{say('插件市场', 'Marketplace')}</a>
            <a href={PAUSEY_REPO} target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href="/">{say('返回 lizliz.xyz', 'lizliz.xyz')}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
