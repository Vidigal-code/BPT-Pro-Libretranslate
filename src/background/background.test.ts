import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { RATE_LIMIT, REQUEST_TIMEOUT_MS } from '../shared/config';
import { installFakeChrome, type FakeChrome } from '../test/fake-chrome';
import { translate, TranslationApiError } from './libre-translate-client';
import { handleRequest } from './message-handler';
import { acquireRequestSlot, evaluateRateLimit } from './rate-limiter';

const API_URL = 'https://translate.example/translate';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function stubFetch(): Mock<typeof fetch> {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function sentForm(fetchMock: Mock<typeof fetch>): Record<string, string> {
  const body = fetchMock.mock.calls[0]?.[1]?.body;
  if (!(body instanceof URLSearchParams)) throw new Error('Expected a form body.');
  return Object.fromEntries(body);
}

describe('evaluateRateLimit', () => {
  const options = { maxRequests: 2, windowMs: 60_000 };

  it('allows requests under the limit and records them', () => {
    expect(evaluateRateLimit([1_000], 2_000, options)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      timestamps: [1_000, 2_000],
    });
  });

  it('blocks at the limit and reports when the oldest request expires', () => {
    expect(evaluateRateLimit([1_000, 2_000], 31_000, options)).toEqual({
      allowed: false,
      retryAfterSeconds: 30,
      timestamps: [1_000, 2_000],
    });
  });

  it('forgets requests that left the window', () => {
    const decision = evaluateRateLimit([1_000, 2_000], 61_500, options);
    expect(decision.allowed).toBe(true);
    expect(decision.timestamps).toEqual([2_000, 61_500]);
  });
});

describe('acquireRequestSlot', () => {
  it('persists slots across calls and blocks once the limit is reached', async () => {
    const fake = installFakeChrome();
    fake.session.requestTimestamps = ['corrupted', 500];

    for (let call = 1; call < RATE_LIMIT.maxRequests; call += 1) {
      const decision = await acquireRequestSlot(1_000 + call);
      expect(decision.allowed).toBe(true);
    }

    const blocked = await acquireRequestSlot(2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(59);
    expect(fake.session.requestTimestamps).toHaveLength(RATE_LIMIT.maxRequests);
  });
});

describe('translate', () => {
  const params = { apiUrl: API_URL, apiKey: 'secret', text: 'Hello', source: 'auto', target: 'pt' };

  it('posts the form to the API and returns the translation', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValue(jsonResponse({ translatedText: 'Olá' }));
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    await expect(translate(params)).resolves.toBe('Olá');

    expect(fetchMock.mock.calls[0]?.[0]).toBe(API_URL);
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
    expect(sentForm(fetchMock)).toEqual({
      q: 'Hello',
      source: 'auto',
      target: 'pt',
      format: 'text',
      api_key: 'secret',
    });
    expect(timeout).toHaveBeenCalledWith(REQUEST_TIMEOUT_MS);
  });

  it('omits the API key when none is configured', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValue(jsonResponse({ translatedText: 'Olá' }));

    await translate({ ...params, apiKey: '' });

    expect(sentForm(fetchMock)).not.toHaveProperty('api_key');
  });

  it('surfaces the error message returned by the API', async () => {
    stubFetch().mockResolvedValue(jsonResponse({ error: 'Invalid API key' }, 403));

    await expect(translate(params)).rejects.toThrow(new TranslationApiError('Invalid API key'));
  });

  it('reports the HTTP status when the error body is not JSON', async () => {
    stubFetch().mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));

    await expect(translate(params)).rejects.toThrow('HTTP error 502');
  });

  it('rejects a successful response without a translation', async () => {
    stubFetch().mockResolvedValue(jsonResponse(['unexpected']));

    await expect(translate(params)).rejects.toThrow('unexpected response');
  });
});

describe('handleRequest', () => {
  let fake: FakeChrome;
  let fetchMock: Mock<typeof fetch>;

  beforeEach(() => {
    fake = installFakeChrome({ apiUrl: API_URL, apiKey: 'stored-key' });
    fetchMock = stubFetch();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('translates using the stored API settings', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ translatedText: 'Hola' }));

    const result = await handleRequest({ type: 'translate', text: 'Hello', targetLanguage: 'es' });

    expect(result).toEqual({ ok: true, data: 'Hola' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(API_URL);
    expect(sentForm(fetchMock)).toMatchObject({ q: 'Hello', target: 'es', api_key: 'stored-key' });
  });

  it('tests a connection against the URL and key given in the request', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ translatedText: 'Hola' }));

    const result = await handleRequest({
      type: 'testConnection',
      apiUrl: 'https://other.example/translate',
      apiKey: 'other-key',
    });

    expect(result.ok).toBe(true);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://other.example/translate');
    expect(sentForm(fetchMock)).toMatchObject({ source: 'en', target: 'es', api_key: 'other-key' });
  });

  it('rejects malformed messages without calling the API or using a slot', async () => {
    const result = await handleRequest({ type: 'translate', text: '', targetLanguage: 'es' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'invalid_request', message: 'Invalid request.' },
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(fake.session.requestTimestamps).toBeUndefined();
  });

  it('refuses requests over the rate limit', async () => {
    fake.session.requestTimestamps = Array.from({ length: RATE_LIMIT.maxRequests }, () => Date.now());

    const result = await handleRequest({ type: 'translate', text: 'Hello', targetLanguage: 'es' });

    expect(result).toMatchObject({ ok: false, error: { code: 'rate_limited' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['an API error', new TranslationApiError('Invalid API key'), 'Invalid API key'],
    ['a network failure', new TypeError('Failed to fetch'), 'Could not reach the translation API.'],
    [
      'a timeout',
      new DOMException('signal timed out', 'TimeoutError'),
      'The translation API took too long to respond.',
    ],
  ])('turns %s into a failed result', async (_case, error, message) => {
    fetchMock.mockRejectedValue(error);

    const result = await handleRequest({ type: 'translate', text: 'Hello', targetLanguage: 'es' });

    expect(result).toEqual({ ok: false, error: { code: 'request_failed', message } });
  });
});
