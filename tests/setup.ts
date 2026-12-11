import { vi } from 'vitest';
if (typeof window !== 'undefined') {
Object.defineProperty(window, 'matchMedia', { writable: true, value: vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) });
// jsdom lacks layout. Native dialog top-layer/focus/scroll behavior is reserved for real browser QA.
if (!window.ResizeObserver) window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

// No animation engine or layout scrolling in jsdom; exercise SDK presence cleanly.
if (!Element.prototype.getAnimations) Element.prototype.getAnimations = () => [];
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

}

// Canvas painting is browser-only; keep jsdom from logging an unsupported 2D context.
if (typeof HTMLCanvasElement !== 'undefined') HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
