import { BANNER_TTL_MS } from '../../shared/config';
import { button, closeButton, el, removeAfter } from './dom';

export type BannerKind = 'success' | 'error';

export interface BannerAction {
  label: string;
  onClick: () => void;
}

const BANNER_CLASS = 'bpt-banner';

export function showBanner(
  container: ParentNode,
  message: string,
  kind: BannerKind,
  action?: BannerAction,
): HTMLElement {
  container.querySelector(`.${BANNER_CLASS}`)?.remove();

  const banner = el('div', {
    className: `${BANNER_CLASS} ${BANNER_CLASS}--${kind}`,
    attrs: { role: kind === 'error' ? 'alert' : 'status' },
  });
  banner.append(el('span', { text: message }));
  if (action) banner.append(button(action.label, 'bpt-banner__action', action.onClick));
  banner.append(closeButton(banner));

  container.append(banner);
  removeAfter(banner, BANNER_TTL_MS);
  return banner;
}
