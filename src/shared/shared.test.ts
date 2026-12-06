import { describe, expect, it } from 'vitest';
import { flushPromises, installFakeChrome } from '../test/fake-chrome';
import { DEFAULT_API_URL, isLanguageCode, MAX_TEXT_LENGTH } from './config';
import { errorMessage, isHttpUrl, isRecord } from './guards';
import { parseRequest, sendRequest } from './messages';
import {
  DEFAULT_SHORTCUTS,
  loadSettings,
  normalizeSettings,
  normalizeShortcutKey,
  onSettingsChanged,
  saveSettings,
  type Settings,
} from './settings';
import { matchShortcut } from './shortcuts';

describe('guards', () => {
  it('accepts only plain objects as records', () => {
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord([1])).toBe(false);
    expect(isRecord('text')).toBe(false);
  });

  it('accepts only http and https URLs', () => {
    expect(isHttpUrl('https://translate.example/translate')).toBe(true);
    expect(isHttpUrl('http://localhost:5000/translate')).toBe(true);
    expect(isHttpUrl('ftp://example.com')).toBe(false);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('not a url')).toBe(false);
    expect(isHttpUrl('')).toBe(false);
  });

  it('describes errors and non-error values', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('plain')).toBe('plain');
  });

  it('recognises supported language codes', () => {
    expect(isLanguageCode('pt')).toBe(true);
    expect(isLanguageCode('xx')).toBe(false);
    expect(isLanguageCode('toString')).toBe(false);
    expect(isLanguageCode(42)).toBe(false);
  });
});

describe('settings', () => {
  it('falls back to defaults when nothing is stored', () => {
    expect(normalizeSettings({})).toEqual({
      apiUrl: DEFAULT_API_URL,
      apiKey: '',
      targetLanguage: 'en',
      isPluginActive: false,
      shortcuts: DEFAULT_SHORTCUTS,
    });
  });

  it('keeps valid stored values and repairs invalid ones', () => {
    const settings = normalizeSettings({
      apiUrl: '  https://my.api/translate  ',
      apiKey: 'secret',
      targetLanguage: 'klingon',
      isPluginActive: true,
      shortcuts: { activate: 'x', deactivate: '??', toggle: 7 },
    });

    expect(settings).toEqual({
      apiUrl: 'https://my.api/translate',
      apiKey: 'secret',
      targetLanguage: 'en',
      isPluginActive: true,
      shortcuts: { activate: 'X', deactivate: 'K', testConnection: 'T', toggle: 'G' },
    });
  });

  it('normalises a shortcut key to a single upper-case letter or digit', () => {
    expect(normalizeShortcutKey('b', 'A')).toBe('B');
    expect(normalizeShortcutKey('5', 'A')).toBe('5');
    expect(normalizeShortcutKey('', 'A')).toBe('A');
    expect(normalizeShortcutKey('-', 'A')).toBe('A');
    expect(normalizeShortcutKey(undefined, 'A')).toBe('A');
  });

  it('saves a partial update and loads it back', async () => {
    installFakeChrome({ apiKey: 'old' });

    await saveSettings({ targetLanguage: 'fr', isPluginActive: true });

    const settings = await loadSettings();
    expect(settings.targetLanguage).toBe('fr');
    expect(settings.isPluginActive).toBe(true);
    expect(settings.apiKey).toBe('old');
  });

  it('notifies listeners only when a setting changes in local storage', async () => {
    installFakeChrome();
    const received: Settings[] = [];
    onSettingsChanged((settings) => received.push(settings));

    await chrome.storage.session.set({ isPluginActive: true });
    await chrome.storage.local.set({ unrelated: 1 });
    await flushPromises();
    expect(received).toHaveLength(0);

    await chrome.storage.local.set({ isPluginActive: true });
    await flushPromises();
    expect(received).toHaveLength(1);
    expect(received[0]?.isPluginActive).toBe(true);
  });
});

describe('matchShortcut', () => {
  const keydown = (init: KeyboardEventInit): KeyboardEvent => new KeyboardEvent('keydown', init);

  it('ignores keys pressed without Alt', () => {
    expect(matchShortcut(keydown({ key: 'a', code: 'KeyA' }), DEFAULT_SHORTCUTS)).toBeNull();
  });

  it('matches by physical key even when Alt produces a symbol', () => {
    const event = keydown({ altKey: true, key: 'å', code: 'KeyA' });
    expect(matchShortcut(event, DEFAULT_SHORTCUTS)).toBe('activate');
  });

  it('matches digits and falls back to the typed key', () => {
    const shortcuts = { ...DEFAULT_SHORTCUTS, toggle: '1' };
    expect(matchShortcut(keydown({ altKey: true, key: '!', code: 'Digit1' }), shortcuts)).toBe(
      'toggle',
    );
    expect(matchShortcut(keydown({ altKey: true, key: 't' }), shortcuts)).toBe('testConnection');
  });

  it('returns null for an unassigned key', () => {
    expect(matchShortcut(keydown({ altKey: true, key: 'z', code: 'KeyZ' }), DEFAULT_SHORTCUTS)).toBeNull();
  });
});

describe('parseRequest', () => {
  it('accepts a valid translate request', () => {
    expect(parseRequest({ type: 'translate', text: 'Hi', targetLanguage: 'es', extra: 1 })).toEqual({
      type: 'translate',
      text: 'Hi',
      targetLanguage: 'es',
    });
  });

  it.each([
    ['a non-object message', 'translate'],
    ['an unknown type', { type: 'delete' }],
    ['blank text', { type: 'translate', text: '   ', targetLanguage: 'es' }],
    ['text over the limit', { type: 'translate', text: 'a'.repeat(MAX_TEXT_LENGTH + 1), targetLanguage: 'es' }],
    ['an unsupported language', { type: 'translate', text: 'Hi', targetLanguage: 'xx' }],
    ['a non-http test URL', { type: 'testConnection', apiUrl: 'file:///etc/passwd', apiKey: '' }],
    ['a missing API key field', { type: 'testConnection', apiUrl: 'https://a.b/translate' }],
  ])('rejects %s', (_case, message) => {
    expect(parseRequest(message)).toBeNull();
  });

  it('accepts a connection test with an empty key', () => {
    const request = { type: 'testConnection', apiUrl: 'https://a.b/translate', apiKey: '' };
    expect(parseRequest(request)).toEqual(request);
  });
});

describe('sendRequest', () => {
  const request = { type: 'translate', text: 'Hi', targetLanguage: 'es' } as const;

  it('returns the service worker response', async () => {
    const fake = installFakeChrome();
    fake.sendMessage.mockResolvedValue({ ok: true, data: 'Hola' });

    await expect(sendRequest(request)).resolves.toEqual({ ok: true, data: 'Hola' });
    expect(fake.sendMessage).toHaveBeenCalledWith(request);
  });

  it('reports an unavailable extension instead of throwing', async () => {
    const fake = installFakeChrome();
    fake.sendMessage.mockRejectedValue(new Error('Extension context invalidated.'));

    await expect(sendRequest(request)).resolves.toEqual({
      ok: false,
      error: { code: 'extension_unavailable', message: 'Extension context invalidated.' },
    });
  });
});
