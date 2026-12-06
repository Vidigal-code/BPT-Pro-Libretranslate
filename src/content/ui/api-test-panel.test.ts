import { afterEach, describe, expect, it } from 'vitest';
import { TEST_HISTORY_LIMIT } from '../../shared/config';
import { flushPromises, installFakeChrome } from '../../test/fake-chrome';
import { loadApiTestState, maskApiKey } from '../api-test-store';
import { toggleApiTestPanel } from './api-test-panel';

const API = { url: 'https://translate.example/translate', key: 'abcd1234efgh5678' };

function buttonByText(text: string): HTMLButtonElement {
  const match = [...document.querySelectorAll('button')].find((b) => b.textContent === text);
  if (!match) throw new Error(`Button "${text}" not found.`);
  return match;
}

function addApi(url: string, key: string): void {
  const [urlInput, keyInput] = document.querySelectorAll<HTMLInputElement>('.bpt-input');
  if (!urlInput || !keyInput) throw new Error('Form inputs not rendered.');
  urlInput.value = url;
  keyInput.value = key;
  buttonByText('Add API').click();
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('maskApiKey', () => {
  it('shows only the edges of long keys', () => {
    expect(maskApiKey('abcd1234efgh5678')).toBe('abcd••••••••5678');
    expect(maskApiKey(`abcd${'x'.repeat(40)}wxyz`)).toBe('abcd••••••••••wxyz');
  });

  it('hides short keys completely', () => {
    expect(maskApiKey('secret')).toBe('••••••');
    expect(maskApiKey('')).toBe('');
  });
});

describe('loadApiTestState', () => {
  it('discards malformed stored entries', async () => {
    installFakeChrome({
      apiTestList: [API, { url: 1 }, null],
      apiTestHistory: 'corrupted',
    });

    await expect(loadApiTestState()).resolves.toEqual({ apis: [API], history: [] });
  });
});

describe('API test panel', () => {
  it('opens with empty states and closes when toggled again', async () => {
    installFakeChrome();

    await toggleApiTestPanel(document.body);
    expect(document.body.textContent).toContain('No APIs added yet');
    expect(document.body.textContent).toContain('No test history yet.');

    await toggleApiTestPanel(document.body);
    expect(document.querySelector('.bpt-panel')).toBeNull();
  });

  it('adds an API, stores it and masks its key', async () => {
    const fake = installFakeChrome();
    await toggleApiTestPanel(document.body);

    addApi(` ${API.url} `, API.key);

    expect(fake.local.apiTestList).toEqual([API]);
    expect(document.body.textContent).toContain(API.url);
    expect(document.body.textContent).toContain('abcd••••••••5678');
    expect(document.body.textContent).not.toContain(API.key);
  });

  it('refuses an invalid URL', async () => {
    const fake = installFakeChrome();
    await toggleApiTestPanel(document.body);

    addApi('javascript:alert(1)', '');

    expect(document.querySelector('.bpt-form__error')?.textContent).toContain('valid http(s)');
    expect(fake.local.apiTestList).toBeUndefined();
  });

  it('removes an API', async () => {
    const fake = installFakeChrome({ apiTestList: [API] });
    await toggleApiTestPanel(document.body);

    buttonByText('Remove').click();

    expect(fake.local.apiTestList).toEqual([]);
    expect(document.body.textContent).toContain('No APIs added yet');
  });

  it('tests an API and records the successful result in the history', async () => {
    const fake = installFakeChrome({ apiTestList: [API] });
    fake.sendMessage.mockResolvedValue({ ok: true, data: 'Hola' });
    await toggleApiTestPanel(document.body);

    buttonByText('Test').click();
    await flushPromises();

    expect(fake.sendMessage).toHaveBeenCalledWith({
      type: 'testConnection',
      apiUrl: API.url,
      apiKey: API.key,
    });
    expect(document.querySelector('.bpt-card .bpt-result--success')?.textContent).toBe(
      `Success: ${API.url}`,
    );
    expect(fake.local.apiTestHistory).toMatchObject([{ url: API.url, success: true }]);
  });

  it('records failed tests and caps the stored history', async () => {
    const old = { url: API.url, message: 'old', success: true, timestamp: 1 };
    const fake = installFakeChrome({
      apiTestList: [API],
      apiTestHistory: Array.from({ length: TEST_HISTORY_LIMIT }, () => old),
    });
    fake.sendMessage.mockResolvedValue({
      ok: false,
      error: { code: 'request_failed', message: 'Invalid API key' },
    });
    await toggleApiTestPanel(document.body);

    buttonByText('Test').click();
    await flushPromises();

    const history = fake.local.apiTestHistory as unknown[];
    expect(history).toHaveLength(TEST_HISTORY_LIMIT);
    expect(history[0]).toMatchObject({ message: 'Error: Invalid API key', success: false });
  });

  it('switches tabs and clears the history', async () => {
    const record = { url: API.url, message: 'Success', success: true, timestamp: 1 };
    const fake = installFakeChrome({ apiTestHistory: [record] });
    await toggleApiTestPanel(document.body);
    const [apiSection, historySection] = document.querySelectorAll<HTMLElement>('[role="tabpanel"]');

    expect(historySection?.hidden).toBe(true);
    buttonByText('Test History').click();
    expect(historySection?.hidden).toBe(false);
    expect(apiSection?.hidden).toBe(true);
    expect(buttonByText('Test History').getAttribute('aria-selected')).toBe('true');

    buttonByText('Clear History').click();
    expect(fake.local.apiTestHistory).toEqual([]);
    expect(document.body.textContent).toContain('No test history yet.');
  });
});
