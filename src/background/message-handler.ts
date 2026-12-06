import { CONNECTION_TEST, SOURCE_LANGUAGE_AUTO } from '../shared/config';
import { errorMessage } from '../shared/guards';
import {
  failure,
  parseRequest,
  success,
  type ExtensionRequest,
  type Result,
} from '../shared/messages';
import { loadSettings } from '../shared/settings';
import { translate } from './libre-translate-client';
import { acquireRequestSlot } from './rate-limiter';

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 'The translation API took too long to respond.';
  }
  if (error instanceof TypeError) return 'Could not reach the translation API.';
  return errorMessage(error);
}

async function execute(request: ExtensionRequest): Promise<string> {
  if (request.type === 'testConnection') {
    return translate({ apiUrl: request.apiUrl, apiKey: request.apiKey, ...CONNECTION_TEST });
  }
  const { apiUrl, apiKey } = await loadSettings();
  return translate({
    apiUrl,
    apiKey,
    text: request.text,
    source: SOURCE_LANGUAGE_AUTO,
    target: request.targetLanguage,
  });
}

export async function handleRequest(message: unknown): Promise<Result<string>> {
  const request = parseRequest(message);
  if (request === null) return failure('invalid_request', 'Invalid request.');

  const slot = await acquireRequestSlot();
  if (!slot.allowed) {
    const seconds = String(slot.retryAfterSeconds);
    return failure(
      'rate_limited',
      `Rate limit exceeded. Please wait ${seconds} seconds and try again.`,
    );
  }

  try {
    return success(await execute(request));
  } catch (error) {
    console.error('[BPT] Request failed:', request.type, error);
    return failure('request_failed', describeError(error));
  }
}
