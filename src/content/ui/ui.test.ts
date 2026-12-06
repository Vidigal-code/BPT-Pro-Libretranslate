import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BANNER_TTL_MS, TRANSLATION_POPUP_TTL_MS } from '../../shared/config';
import { showBanner } from './banner';
import { clamp, makeDraggable } from './draggable';
import { showTranslationPopup } from './translation-popup';

function pointer(type: string, clientX: number, clientY: number): MouseEvent {
  return new MouseEvent(type, { clientX, clientY, bubbles: true, cancelable: true });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('showBanner', () => {
  it('announces errors as alerts and successes as status updates', () => {
    expect(showBanner(document.body, 'Failed', 'error').getAttribute('role')).toBe('alert');
    expect(showBanner(document.body, 'Saved', 'success').getAttribute('role')).toBe('status');
  });

  it('replaces the previous banner and disappears after its time is up', () => {
    showBanner(document.body, 'First', 'success');
    showBanner(document.body, 'Second', 'success');

    expect(document.querySelectorAll('.bpt-banner')).toHaveLength(1);
    expect(document.body.textContent).toContain('Second');

    vi.advanceTimersByTime(BANNER_TTL_MS);
    expect(document.querySelector('.bpt-banner')).toBeNull();
  });

  it('closes on demand and runs its optional action', () => {
    const onClick = vi.fn();
    const banner = showBanner(document.body, 'Reload needed', 'error', { label: 'Refresh', onClick });

    banner.querySelector<HTMLButtonElement>('.bpt-banner__action')?.click();
    expect(onClick).toHaveBeenCalledOnce();

    banner.querySelector<HTMLButtonElement>('.bpt-close')?.click();
    expect(document.querySelector('.bpt-banner')).toBeNull();
  });

  it('renders the message as text, never as markup', () => {
    const banner = showBanner(document.body, '<img src=x onerror=alert(1)>', 'error');
    expect(banner.querySelector('img')).toBeNull();
  });
});

describe('showTranslationPopup', () => {
  const open = (onLanguageChange = vi.fn<() => Promise<string>>()) =>
    showTranslationPopup(document.body, {
      translatedText: '<b>Olá</b>',
      language: 'pt',
      onLanguageChange,
    });

  it('shows the translation as plain text with the current language selected', () => {
    const popup = open();

    expect(popup.querySelector('.bpt-popup__text')?.textContent).toBe('<b>Olá</b>');
    expect(popup.querySelector('b')).toBeNull();
    expect(popup.querySelector('select')?.value).toBe('pt');
  });

  it('keeps a single popup open and removes it after its time is up', () => {
    open();
    open();
    expect(document.querySelectorAll('.bpt-popup')).toHaveLength(1);

    vi.advanceTimersByTime(TRANSLATION_POPUP_TTL_MS);
    expect(document.querySelector('.bpt-popup')).toBeNull();
  });

  it('retranslates when another language is chosen and restarts the countdown', async () => {
    const onLanguageChange = vi.fn<() => Promise<string>>().mockResolvedValue('Hola');
    const popup = open(onLanguageChange);
    const select = popup.querySelector('select');
    if (!select) throw new Error('Language selector not rendered.');

    vi.advanceTimersByTime(TRANSLATION_POPUP_TTL_MS - 1);
    select.value = 'es';
    select.dispatchEvent(new Event('change'));
    await vi.advanceTimersByTimeAsync(0);

    expect(onLanguageChange).toHaveBeenCalledWith('es');
    expect(popup.querySelector('.bpt-popup__text')?.textContent).toBe('Hola');

    vi.advanceTimersByTime(TRANSLATION_POPUP_TTL_MS - 1);
    expect(document.querySelector('.bpt-popup')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(document.querySelector('.bpt-popup')).toBeNull();
  });

  it('closes when the close button is pressed', () => {
    open().querySelector<HTMLButtonElement>('.bpt-close')?.click();
    expect(document.querySelector('.bpt-popup')).toBeNull();
  });
});

describe('makeDraggable', () => {
  const createBox = (): HTMLElement => {
    const box = document.createElement('div');
    box.append(document.createElement('button'));
    document.body.append(box);
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 200, 100));
    makeDraggable(box);
    return box;
  };

  it('clamps a value to a range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(50, 0, 10)).toBe(10);
  });

  it('follows the pointer and stops when it is released', () => {
    const box = createBox();

    box.dispatchEvent(pointer('pointerdown', 150, 150));
    window.dispatchEvent(pointer('pointermove', 250, 300));
    expect(box.style.left).toBe('200px');
    expect(box.style.top).toBe('250px');

    window.dispatchEvent(pointer('pointerup', 250, 300));
    window.dispatchEvent(pointer('pointermove', 400, 400));
    expect(box.style.left).toBe('200px');
  });

  it('keeps the element inside the viewport', () => {
    const box = createBox();

    box.dispatchEvent(pointer('pointerdown', 150, 150));
    window.dispatchEvent(pointer('pointermove', -500, 99_999));

    expect(box.style.left).toBe('10px');
    expect(box.style.top).toBe(`${String(window.innerHeight - 100 - 10)}px`);
  });

  it('does not start dragging from interactive controls', () => {
    const box = createBox();

    box.querySelector('button')?.dispatchEvent(pointer('pointerdown', 150, 150));
    window.dispatchEvent(pointer('pointermove', 250, 300));

    expect(box.style.left).toBe('');
  });
});
