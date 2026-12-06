import { isLanguageCode, MAX_TEXT_LENGTH, type LanguageCode } from './config';
import { errorMessage, isHttpUrl, isRecord } from './guards';

export type ErrorCode =
  'invalid_request' | 'rate_limited' | 'request_failed' | 'extension_unavailable';

export interface RequestError {
  code: ErrorCode;
  message: string;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: RequestError };

export interface TranslateRequest {
  type: 'translate';
  text: string;
  targetLanguage: LanguageCode;
}

export interface TestConnectionRequest {
  type: 'testConnection';
  apiUrl: string;
  apiKey: string;
}

export type ExtensionRequest = TranslateRequest | TestConnectionRequest;

export function success<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function failure(code: ErrorCode, message: string): Result<never> {
  return { ok: false, error: { code, message } };
}

function parseTranslateRequest(message: Record<string, unknown>): TranslateRequest | null {
  const { text, targetLanguage } = message;
  if (typeof text !== 'string' || text.trim() === '' || text.length > MAX_TEXT_LENGTH) return null;
  if (!isLanguageCode(targetLanguage)) return null;
  return { type: 'translate', text, targetLanguage };
}

function parseTestConnectionRequest(
  message: Record<string, unknown>,
): TestConnectionRequest | null {
  const { apiUrl, apiKey } = message;
  if (typeof apiUrl !== 'string' || !isHttpUrl(apiUrl) || typeof apiKey !== 'string') return null;
  return { type: 'testConnection', apiUrl, apiKey };
}

export function parseRequest(message: unknown): ExtensionRequest | null {
  if (!isRecord(message)) return null;
  if (message.type === 'translate') return parseTranslateRequest(message);
  if (message.type === 'testConnection') return parseTestConnectionRequest(message);
  return null;
}

/**
 * Sends a request to the service worker. A rejection here means the extension
 * context is gone (reloaded or updated), which callers must surface to the user.
 */
export async function sendRequest(request: ExtensionRequest): Promise<Result<string>> {
  try {
    return await chrome.runtime.sendMessage<ExtensionRequest, Result<string>>(request);
  } catch (error) {
    return failure('extension_unavailable', errorMessage(error));
  }
}
