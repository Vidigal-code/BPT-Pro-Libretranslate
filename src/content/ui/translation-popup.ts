import {
  isLanguageCode,
  LANGUAGES,
  TRANSLATION_POPUP_TTL_MS,
  type LanguageCode,
} from '../../shared/config';
import { closeButton, el, removeAfter } from './dom';
import { makeDraggable } from './draggable';

export interface TranslationPopupOptions {
  translatedText: string;
  language: LanguageCode;
  /** Resolves to the text that should replace the current translation. */
  onLanguageChange: (language: LanguageCode) => Promise<string>;
}

const POPUP_CLASS = 'bpt-popup';

function languageSelect(selected: LanguageCode): HTMLSelectElement {
  const options = Object.entries(LANGUAGES).map(([code, name]) =>
    el('option', { text: name, attrs: { value: code } }),
  );
  const select = el(
    'select',
    { className: 'bpt-select', attrs: { 'aria-label': 'Target language' } },
    options,
  );
  select.value = selected;
  return select;
}

export function showTranslationPopup(
  container: ParentNode,
  options: TranslationPopupOptions,
): HTMLElement {
  container.querySelector(`.${POPUP_CLASS}`)?.remove();

  const popup = el('div', {
    className: POPUP_CLASS,
    attrs: { role: 'dialog', 'aria-label': 'Translation' },
  });
  const text = el('p', { className: 'bpt-popup__text', text: options.translatedText });
  const select = languageSelect(options.language);
  const header = el('div', { className: 'bpt-popup__header' }, [select, closeButton(popup)]);
  popup.append(header, text);

  container.append(popup);
  makeDraggable(popup);
  const restartCountdown = removeAfter(popup, TRANSLATION_POPUP_TTL_MS);

  select.addEventListener('change', () => {
    if (!isLanguageCode(select.value)) return;
    void options.onLanguageChange(select.value).then((nextText) => {
      text.textContent = nextText;
      restartCountdown();
    });
  });

  return popup;
}
