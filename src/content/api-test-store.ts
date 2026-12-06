import { isRecord } from '../shared/guards';

export interface ApiEntry {
  url: string;
  key: string;
}

export interface TestRecord {
  url: string;
  message: string;
  success: boolean;
  timestamp: number;
}

export interface ApiTestState {
  apis: ApiEntry[];
  history: TestRecord[];
}

const STORAGE_KEYS = { apis: 'apiTestList', history: 'apiTestHistory' } as const;

const VISIBLE_KEY_EDGE = 4;
const MAX_MASK_LENGTH = 10;

function isApiEntry(value: unknown): value is ApiEntry {
  return isRecord(value) && typeof value.url === 'string' && typeof value.key === 'string';
}

function isTestRecord(value: unknown): value is TestRecord {
  return (
    isRecord(value) &&
    typeof value.url === 'string' &&
    typeof value.message === 'string' &&
    typeof value.success === 'boolean' &&
    typeof value.timestamp === 'number'
  );
}

function listOf<T>(value: unknown, guard: (item: unknown) => item is T): T[] {
  return Array.isArray(value) ? value.filter(guard) : [];
}

export async function loadApiTestState(): Promise<ApiTestState> {
  const stored = await chrome.storage.local.get(Object.values(STORAGE_KEYS));
  return {
    apis: listOf(stored[STORAGE_KEYS.apis], isApiEntry),
    history: listOf(stored[STORAGE_KEYS.history], isTestRecord),
  };
}

export async function saveApiTestState(state: ApiTestState): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.apis]: state.apis,
    [STORAGE_KEYS.history]: state.history,
  });
}

/** Hides the middle of a key; keys too short to mask safely are hidden entirely. */
export function maskApiKey(key: string): string {
  const hiddenLength = key.length - VISIBLE_KEY_EDGE * 2;
  if (hiddenLength <= 0) return '•'.repeat(key.length);
  const mask = '•'.repeat(Math.min(hiddenLength, MAX_MASK_LENGTH));
  return `${key.slice(0, VISIBLE_KEY_EDGE)}${mask}${key.slice(-VISIBLE_KEY_EDGE)}`;
}
