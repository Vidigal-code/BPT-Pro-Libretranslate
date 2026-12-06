import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_TEXT_LENGTH } from '../shared/config';
import { flushPromises, installFakeChrome, type FakeChrome } from '../test/fake-chrome';
import { startContentController } from './controller';

let ui: HTMLElement;
let listeners: AbortController;

/** Starts the controller with every document listener tied to this test's lifetime. */
async function start(stored: Record<string, unknown> = { isPluginActive: true }): Promise<FakeChrome> {
  const fake = installFakeChrome(stored);
  const addEventListener = document.addEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject) => {
      addEventListener(type, listener, { signal: listeners.signal });
    },
  );
  await startContentController(ui);
  return fake;
}

function select(text: string): void {
  vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => text } as Selection);
}

async function releaseMouse(): Promise<void> {
  document.dispatchEvent(new MouseEvent('mouseup'));
  await flushPromises();
}

async function pressAlt(code: string): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', { altKey: true, code, cancelable: true });
  document.dispatchEvent(event);
  await flushPromises();
  return event;
}

beforeEach(() => {
  listeners = new AbortController();
  ui = document.createElement('div');
  document.body.append(ui);
});

afterEach(() => {
  listeners.abort();
  document.body.replaceChildren();
});

describe('translating the selection', () => {
  it('translates the selected text into the configured language', async () => {
    const fake = await start({ isPluginActive: true, targetLanguage: 'pt' });
    fake.sendMessage.mockResolvedValue({ ok: true, data: 'Olá mundo' });
    select('  Hello world  ');

    await releaseMouse();

    expect(fake.sendMessage).toHaveBeenCalledWith({
      type: 'translate',
      text: 'Hello world',
      targetLanguage: 'pt',
    });
    expect(ui.querySelector('.bpt-popup__text')?.textContent).toBe('Olá mundo');
  });

  it('does nothing while the plugin is inactive or nothing is selected', async () => {
    const fake = await start({ isPluginActive: false });
    select('Hello');
    await releaseMouse();

    await chrome.storage.local.set({ isPluginActive: true });
    await flushPromises();
    select('   ');
    await releaseMouse();

    expect(fake.sendMessage).not.toHaveBeenCalled();
  });

  it('translates a selection once until the selection changes', async () => {
    const fake = await start();
    fake.sendMessage.mockResolvedValue({ ok: true, data: 'Hola' });
    select('Hello');

    await releaseMouse();
    await releaseMouse();
    expect(fake.sendMessage).toHaveBeenCalledOnce();

    document.dispatchEvent(new Event('selectionchange'));
    await releaseMouse();
    expect(fake.sendMessage).toHaveBeenCalledTimes(2);
  });

  it('refuses selections longer than the limit', async () => {
    const fake = await start();
    select('a'.repeat(MAX_TEXT_LENGTH + 1));

    await releaseMouse();

    expect(fake.sendMessage).not.toHaveBeenCalled();
    expect(ui.querySelector('.bpt-banner--error')?.textContent).toContain('too long');
  });

  it('shows the error returned by the service worker', async () => {
    const fake = await start();
    fake.sendMessage.mockResolvedValue({
      ok: false,
      error: { code: 'rate_limited', message: 'Rate limit exceeded.' },
    });
    select('Hello');

    await releaseMouse();

    expect(ui.querySelector('.bpt-banner--error')?.textContent).toContain('Rate limit exceeded.');
    expect(ui.querySelector('.bpt-popup')).toBeNull();
  });

  it('asks for a page refresh when the extension was reloaded', async () => {
    const fake = await start();
    fake.sendMessage.mockRejectedValue(new Error('Extension context invalidated.'));
    select('Hello');

    await releaseMouse();

    const banner = ui.querySelector('.bpt-banner--error');
    expect(banner?.textContent).toContain('refresh the page');
    expect(banner?.querySelector('.bpt-banner__action')?.textContent).toBe('Refresh');
  });
});

describe('changing the language in the popup', () => {
  const chooseLanguage = async (language: string): Promise<void> => {
    const selector = ui.querySelector('select');
    if (!selector) throw new Error('Language selector not rendered.');
    selector.value = language;
    selector.dispatchEvent(new Event('change'));
    await flushPromises();
  };

  it('retranslates the original text and remembers the language', async () => {
    const fake = await start();
    fake.sendMessage.mockResolvedValueOnce({ ok: true, data: 'Hello' });
    fake.sendMessage.mockResolvedValueOnce({ ok: true, data: 'Bonjour' });
    select('Olá');
    await releaseMouse();

    await chooseLanguage('fr');

    expect(fake.sendMessage).toHaveBeenLastCalledWith({
      type: 'translate',
      text: 'Olá',
      targetLanguage: 'fr',
    });
    expect(ui.querySelector('.bpt-popup__text')?.textContent).toBe('Bonjour');
    expect(fake.local.targetLanguage).toBe('fr');
  });

  it('shows the failure inside the popup', async () => {
    const fake = await start();
    fake.sendMessage.mockResolvedValueOnce({ ok: true, data: 'Hello' });
    fake.sendMessage.mockResolvedValueOnce({
      ok: false,
      error: { code: 'request_failed', message: 'Invalid API key' },
    });
    select('Olá');
    await releaseMouse();

    await chooseLanguage('de');

    expect(ui.querySelector('.bpt-popup__text')?.textContent).toBe(
      'Translation error: Invalid API key',
    );
  });
});

describe('keyboard shortcuts', () => {
  it('activates, deactivates and toggles the plugin', async () => {
    const fake = await start({ isPluginActive: false });

    const event = await pressAlt('KeyA');
    expect(event.defaultPrevented).toBe(true);
    expect(fake.local.isPluginActive).toBe(true);
    expect(ui.querySelector('.bpt-banner--success')?.textContent).toContain('Plugin Activated');

    await pressAlt('KeyK');
    expect(fake.local.isPluginActive).toBe(false);
    expect(ui.querySelector('.bpt-banner--success')?.textContent).toContain('Plugin Deactivated');

    await pressAlt('KeyG');
    expect(fake.local.isPluginActive).toBe(true);
  });

  it('opens the API test panel', async () => {
    await start();

    await pressAlt('KeyT');

    expect(ui.querySelector('.bpt-panel')).not.toBeNull();
  });

  it('leaves unrelated keys alone and follows customised shortcuts', async () => {
    const fake = await start({ isPluginActive: false, shortcuts: { activate: 'Q' } });

    const ignored = await pressAlt('KeyA');
    expect(ignored.defaultPrevented).toBe(false);
    expect(fake.local.isPluginActive).toBe(false);

    await pressAlt('KeyQ');
    expect(fake.local.isPluginActive).toBe(true);
  });
});
