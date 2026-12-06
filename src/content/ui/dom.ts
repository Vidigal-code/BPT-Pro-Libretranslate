interface ElementProps {
  className?: string;
  text?: string;
  attrs?: Record<string, string>;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: ElementProps = {},
  children: readonly Node[] = [],
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props.className !== undefined) element.className = props.className;
  if (props.text !== undefined) element.textContent = props.text;
  for (const [name, value] of Object.entries(props.attrs ?? {})) {
    element.setAttribute(name, value);
  }
  element.append(...children);
  return element;
}

export function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const element = el('button', { className, text, attrs: { type: 'button' } });
  element.addEventListener('click', onClick);
  return element;
}

export function closeButton(target: Element): HTMLButtonElement {
  const element = button('×', 'bpt-close', () => {
    target.remove();
  });
  element.setAttribute('aria-label', 'Close');
  return element;
}

/** Removes the element after the given time and returns a function that restarts the countdown. */
export function removeAfter(element: Element, ttlMs: number): () => void {
  const schedule = (): ReturnType<typeof setTimeout> =>
    setTimeout(() => {
      element.remove();
    }, ttlMs);
  let timer = schedule();
  return () => {
    clearTimeout(timer);
    timer = schedule();
  };
}
