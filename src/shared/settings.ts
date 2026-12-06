import { DEFAULT_API_URL, DEFAULT_LANGUAGE, isLanguageCode, type LanguageCode } from './config';
import { isRecord } from './guards';

export interface Shortcuts {
  activate: string;
  deactivate: string;
  testConnection: string;
  toggle: string;
}

export type ShortcutAction = keyof Shortcuts;

export interface Settings {
  apiUrl: string;
  apiKey: string;
  targetLanguage: LanguageCode;
  isPluginActive: boolean;
  shortcuts: Shortcuts;
}

export const DEFAULT_SHORTCUTS: Readonly<Shortcuts> = {
  activate: 'A',
  deactivate: 'K',
  testConnection: 'T',
  toggle: 'G',
};

export const SHORTCUT_ACTIONS: readonly ShortcutAction[] = [
  'activate',
  'deactivate',
  'testConnection',
  'toggle',
];

const SETTINGS_KEYS: readonly (keyof Settings)[] = [
  'apiUrl',
  'apiKey',
  'targetLanguage',
  'isPluginActive',
  'shortcuts',
];

const SHORTCUT_KEY_PATTERN = /^[A-Z0-9]$/;

export function normalizeShortcutKey(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const key = value.trim().charAt(0).toUpperCase();
  return SHORTCUT_KEY_PATTERN.test(key) ? key : fallback;
}

function normalizeShortcuts(raw: unknown): Shortcuts {
  const source = isRecord(raw) ? raw : {};
  return {
    activate: normalizeShortcutKey(source.activate, DEFAULT_SHORTCUTS.activate),
    deactivate: normalizeShortcutKey(source.deactivate, DEFAULT_SHORTCUTS.deactivate),
    testConnection: normalizeShortcutKey(source.testConnection, DEFAULT_SHORTCUTS.testConnection),
    toggle: normalizeShortcutKey(source.toggle, DEFAULT_SHORTCUTS.toggle),
  };
}

export function normalizeSettings(raw: Record<string, unknown>): Settings {
  const apiUrl = typeof raw.apiUrl === 'string' ? raw.apiUrl.trim() : '';
  return {
    apiUrl: apiUrl === '' ? DEFAULT_API_URL : apiUrl,
    apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : '',
    targetLanguage: isLanguageCode(raw.targetLanguage) ? raw.targetLanguage : DEFAULT_LANGUAGE,
    isPluginActive: raw.isPluginActive === true,
    shortcuts: normalizeShortcuts(raw.shortcuts),
  };
}

export async function loadSettings(): Promise<Settings> {
  return normalizeSettings(await chrome.storage.local.get([...SETTINGS_KEYS]));
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await chrome.storage.local.set(patch);
}

export function onSettingsChanged(listener: (settings: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !SETTINGS_KEYS.some((key) => key in changes)) return;
    void loadSettings().then(listener);
  });
}
