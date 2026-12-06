const INTERACTIVE_SELECTOR = 'button, input, select, a, label';
const VIEWPORT_MARGIN_PX = 10;
const DRAGGABLE_CLASS = 'bpt-draggable';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/** Lets the user drag the element around while keeping it inside the viewport. */
export function makeDraggable(element: HTMLElement): void {
  element.classList.add(DRAGGABLE_CLASS);

  element.addEventListener('pointerdown', (start) => {
    if (start.target instanceof Element && start.target.closest(INTERACTIVE_SELECTOR)) return;
    start.preventDefault();

    const rect = element.getBoundingClientRect();
    const offsetX = start.clientX - rect.left;
    const offsetY = start.clientY - rect.top;
    const maxLeft = window.innerWidth - rect.width - VIEWPORT_MARGIN_PX;
    const maxTop = window.innerHeight - rect.height - VIEWPORT_MARGIN_PX;
    const drag = new AbortController();
    const stop = (): void => {
      drag.abort();
    };

    window.addEventListener(
      'pointermove',
      (move) => {
        const left = clamp(move.clientX - offsetX, VIEWPORT_MARGIN_PX, maxLeft);
        const top = clamp(move.clientY - offsetY, VIEWPORT_MARGIN_PX, maxTop);
        element.style.transform = 'none';
        element.style.left = `${String(left)}px`;
        element.style.top = `${String(top)}px`;
      },
      { signal: drag.signal },
    );
    window.addEventListener('pointerup', stop, { signal: drag.signal });
    window.addEventListener('pointercancel', stop, { signal: drag.signal });
  });
}
