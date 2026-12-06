export const DEFAULT_API_URL = 'https://translate.fedilab.app/translate';

export const RATE_LIMIT = { maxRequests: 8, windowMs: 60_000 } as const;
export const REQUEST_TIMEOUT_MS = 15_000;
export const MAX_TEXT_LENGTH = 5_000;

export const TRANSLATION_POPUP_TTL_MS = 15_000;
export const BANNER_TTL_MS = 5_000;
export const TEST_HISTORY_LIMIT = 50;

export const SOURCE_LANGUAGE_AUTO = 'auto';
export const CONNECTION_TEST = { text: 'Hello', source: 'en', target: 'es' } as const;

export const LANGUAGES = {
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  ru: 'Russian',
  ja: 'Japanese',
  zh: 'Chinese',
  ar: 'Arabic',
} as const;

export type LanguageCode = keyof typeof LANGUAGES;

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value);
}
