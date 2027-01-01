/** Progressive enhancement: adds subtle pale-gray left/right midpoint arrows outside every `.gallery`. */
export function enhanceGalleries(root: ParentNode): () => void {
  const cleanups: Array<() => void> = [];
  for (const gallery of Array.from(root.querySelectorAll<HTMLElement>('.gallery'))) {
    if (gallery.parentElement?.classList.contains('gallery-frame')) continue;
    const frame = document.createElement('div');
    frame.className = 'gallery-frame';
    gallery.parentNode?.insertBefore(frame, gallery);
    frame.appendChild(gallery);

    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'gallery-btn gallery-prev';
    prev.setAttribute('aria-label', '上一张');

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'gallery-btn gallery-next';
    next.setAttribute('aria-label', '下一张');

    frame.append(prev, next);

    const sync = () => {
      const max = Math.max(0, gallery.scrollWidth - gallery.clientWidth);
      prev.dataset.edge = gallery.scrollLeft <= 4 ? 'true' : 'false';
      next.dataset.edge = gallery.scrollLeft >= max - 4 ? 'true' : 'false';
    };
    const step = (dir: -1 | 1) => {
      const first = gallery.firstElementChild as HTMLElement | null;
      const dist = (first ? first.getBoundingClientRect().width + 14 : gallery.clientWidth * 0.86) * dir;
      gallery.scrollBy({ left: dist, behavior: 'smooth' });
    };
    const onPrev = () => step(-1);
    const onNext = () => step(1);
    prev.addEventListener('click', onPrev);
    next.addEventListener('click', onNext);
    gallery.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    sync();

    cleanups.push(() => {
      prev.removeEventListener('click', onPrev);
      next.removeEventListener('click', onNext);
      gallery.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      frame.parentNode?.insertBefore(gallery, frame);
      frame.remove();
    });
  }
  return () => { for (const fn of cleanups) fn(); };
}
