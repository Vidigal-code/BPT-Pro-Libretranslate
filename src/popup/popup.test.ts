import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import popupHtml from '../../public/popup.html?raw';
import { DEFAULT_API_URL, LANGUAGES } from '../shared/config';
import { flushPromises, installFakeChrome, type FakeChrome } from '../test/fake-chrome';
import { initPopup } from './popup';

let doc: Document;

/** Every control the tests touch exposes the subset of the input API used here. */
function field(id: string): HTMLInputElement {
  const element = doc.getElementById(id);
  if (!element) throw new Error(`#${id} not found.`);
  return element as HTMLInputElement;
}

async function open(stored: Record<string, unknown> = {}): Promise<FakeChrome> {
  const fake = installFakeChrome(stored);
  await initPopup(doc);
  return fake;
}

async function click(id: string): Promise<void> {
  field(id).click();
  await flushPromises();
}

async function pressAlt(code: string): Promise<void> {
  doc.dispatchEvent(new KeyboardEvent('keydown', { altKey: true, code, cancelable: true }));
  await flushPromises();
}

const status = (): string => field('statusMessage').textContent;

beforeEach(() => {
  // A fresh document per test keeps listeners from leaking between tests.
  doc = new DOMParser().parseFromString(popupHtml, 'text/html');
});

afterEach(() => {
  doc.body.replaceChildren();
});

describe('settings popup', () => {
  it('shows the defaults on first use', async () => {
    await open();

    expect(doc.querySelectorAll('#languageSelect option')).toHaveLength(
      Object.keys(LANGUAGES).length,
    );
    expect(field('languageSelect').value).toBe('en');
    expect(field('apiUrl').value).toBe(DEFAULT_API_URL);
    expect(field('shortcutActivate').value).toBe('A');
    expect(field('pluginStatus').textContent).toBe('Inactive');
  });

  it('shows the stored settings', async () => {
    await open({
      apiUrl: 'https://my.api/translate',
      apiKey: 'secret',
      targetLanguage: 'ja',
      isPluginActive: true,
      shortcuts: { toggle: 'Z' },
    });

    expect(field('apiUrl').value).toBe('https://my.api/translate');
    expect(field('apiKey').value).toBe('secret');
    expect(field('languageSelect').value).toBe('ja');
    expect(field('shortcutToggle').value).toBe('Z');
    expect(field('pluginStatus').textContent).toBe('Active');
    expect(field('togglePluginButton').getAttribute('aria-pressed')).toBe('true');
  });

  it('saves the form, normalising shortcut keys', async () => {
    const fake = await open();
    field('apiUrl').value = ' https://my.api/translate ';
    field('apiKey').value = 'secret';
    field('languageSelect').value = 'de';
    field('shortcutActivate').value = 'q';
    field('shortcutToggle').value = '';

    await click('saveButton');

    expect(fake.local).toMatchObject({
      apiUrl: 'https://my.api/translate',
      apiKey: 'secret',
      targetLanguage: 'de',
      shortcuts: { activate: 'Q', deactivate: 'K', testConnection: 'T', toggle: 'G' },
    });
    expect(status()).toBe('Settings saved successfully.');
    expect(field('statusMessage').dataset.kind).toBe('success');
  });

  it('does not save an invalid API URL', async () => {
    const fake = await open();
    field('apiUrl').value = 'not-a-url';

    await click('saveButton');

    expect(fake.local).toEqual({});
    expect(status()).toContain('valid http(s) API URL');
    expect(field('statusMessage').dataset.kind).toBe('error');
  });

  it('toggles the plugin from the status button', async () => {
    const fake = await open();

    await click('togglePluginButton');
    expect(fake.local.isPluginActive).toBe(true);
    expect(field('pluginStatus').textContent).toBe('Active');

    await click('togglePluginButton');
    expect(fake.local.isPluginActive).toBe(false);
    expect(field('pluginStatus').textContent).toBe('Inactive');
  });

  it('reflects a status change made elsewhere', async () => {
    await open();

    await chrome.storage.local.set({ isPluginActive: true });
    await flushPromises();

    expect(field('pluginStatus').textContent).toBe('Active');
  });

  it('tests the connection with the values typed in the form', async () => {
    const fake = await open();
    fake.sendMessage.mockResolvedValue({ ok: true, data: 'Hola' });
    field('apiUrl').value = 'https://my.api/translate';
    field('apiKey').value = 'typed-key';

    await click('testConnectionButton');

    expect(fake.sendMessage).toHaveBeenCalledWith({
      type: 'testConnection',
      apiUrl: 'https://my.api/translate',
      apiKey: 'typed-key',
    });
    expect(status()).toBe('Connection successful!');
  });

  it('reports a failed connection test', async () => {
    const fake = await open();
    fake.sendMessage.mockResolvedValue({
      ok: false,
      error: { code: 'request_failed', message: 'Invalid API key' },
    });

    await click('testConnectionButton');

    expect(status()).toBe('Connection failed: Invalid API key');
  });

  it('does not test an invalid API URL', async () => {
    const fake = await open();
    field('apiUrl').value = '';

    await click('testConnectionButton');

    expect(fake.sendMessage).not.toHaveBeenCalled();
    expect(status()).toContain('valid http(s) API URL');
  });

  it('responds to the keyboard shortcuts shown in the form', async () => {
    const fake = await open();
    fake.sendMessage.mockResolvedValue({ ok: true, data: 'Hola' });

    await pressAlt('KeyA');
    expect(fake.local.isPluginActive).toBe(true);

    await pressAlt('KeyK');
    expect(fake.local.isPluginActive).toBe(false);

    await pressAlt('KeyG');
    expect(fake.local.isPluginActive).toBe(true);

    await pressAlt('KeyT');
    expect(status()).toBe('Connection successful!');

    await pressAlt('KeyZ');
    expect(fake.sendMessage).toHaveBeenCalledOnce();
  });

  it('fails loudly when the popup markup is incomplete', async () => {
    installFakeChrome();
    field('apiUrl').remove();

    await expect(initPopup(doc)).rejects.toThrow('#apiUrl');
  });
});
