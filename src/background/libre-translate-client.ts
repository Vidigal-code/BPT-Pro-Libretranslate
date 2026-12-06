import { REQUEST_TIMEOUT_MS } from '../shared/config';
import { isRecord } from '../shared/guards';

export interface TranslationParams {
  apiUrl: string;
  apiKey: string;
  text: string;
  source: string;
  target: string;
}

export class TranslationApiError extends Error {
  override readonly name = 'TranslationApiError';
}

async function readJsonObject(response: Response): Promise<Record<string, unknown>> {
  // A non-JSON body (e.g. an HTML error page) is reported through the HTTP status instead.
  const payload: unknown = await response.json().catch(() => null);
  return isRecord(payload) ? payload : {};
}

export async function translate(params: TranslationParams): Promise<string> {
  const body = new URLSearchParams({
    q: params.text,
    source: params.source,
    target: params.target,
    format: 'text',
  });
  if (params.apiKey !== '') body.set('api_key', params.apiKey);

  const response = await fetch(params.apiUrl, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = await readJsonObject(response);
  if (typeof data.error === 'string') throw new TranslationApiError(data.error);
  if (!response.ok) throw new TranslationApiError(`HTTP error ${String(response.status)}`);
  if (typeof data.translatedText !== 'string') {
    throw new TranslationApiError('The translation API returned an unexpected response.');
  }
  return data.translatedText;
}
