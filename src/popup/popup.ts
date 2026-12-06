import { isLanguageCode, LANGUAGES } from '../shared/config';
import { isHttpUrl } from '../shared/guards';
import { sendRequest } from '../shared/messages';
import {
  DEFAULT_SHORTCUTS,
  loadSettings,
  normalizeShortcutKey,
  onSettingsChanged,
  saveSettings,
  SHORTCUT_ACTIONS,
  type Settings,
  type ShortcutAction,
  type Shortcuts,
} from '../shared/settings';
import { matchShortcut } from '../shared/shortcuts';

type StatusKind = 'success' | 'error' | 'info';

const INVALID_URL_MESSAGE = 'Please enter a valid http(s) API URL.';

const SHORTCUT_INPUT_IDS: Readonly<Record<ShortcutAction, string>> = {
  activate: 'shortcutActivate',
  deactivate: 'shortcutDeactivate',
  testConnection: 'shortcutTestConnection',
  toggle: 'shortcutToggle',
};

interface PopupView {
  form: HTMLFormElement;
  language: HTMLSelectElement;
  apiUrl: HTMLInputElement;
  apiKey: HTMLInputElement;
  shortcuts: Record<ShortcutAction, HTMLInputElement>;
  testButton: HTMLButtonElement;
  toggleButton: HTMLButtonElement;
  pluginStatus: HTMLElement;
  status: HTMLElement;
}

function requireElement<T extends HTMLElement>(doc: Document, id: string, type: new () => T): T {
  const element = doc.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Popup element #${id} is missing.`);
  return element;
}

function queryView(doc: Document): PopupView {
  const shortcutInput = (action: ShortcutAction): HTMLInputElement =>
    requireElement(doc, SHORTCUT_INPUT_IDS[action], HTMLInputElement);
  return {
    form: requireElement(doc, 'settingsForm', HTMLFormElement),
    language: requireElement(doc, 'languageSelect', HTMLSelectElement),
    apiUrl: requireElement(doc, 'apiUrl', HTMLInputElement),
    apiKey: requireElement(doc, 'apiKey', HTMLInputElement),
    shortcuts: {
      activate: shortcutInput('activate'),
      deactivate: shortcutInput('deactivate'),
      testConnection: shortcutInput('testConnection'),
      toggle: shortcutInput('toggle'),
    },
    testButton: requireElement(doc, 'testConnectionButton', HTMLButtonElement),
    toggleButton: requireElement(doc, 'togglePluginButton', HTMLButtonElement),
    pluginStatus: requireElement(doc, 'pluginStatus', HTMLElement),
    status: requireElement(doc, 'statusMessage', HTMLElement),
  };
}

function fillLanguages(doc: Document, select: HTMLSelectElement): void {
  for (const [code, name] of Object.entries(LANGUAGES)) {
    const option = doc.createElement('option');
    option.value = code;
    option.textContent = name;
    select.append(option);
  }
}

function readShortcuts(view: PopupView): Shortcuts {
  const read = (action: ShortcutAction): string =>
    normalizeShortcutKey(view.shortcuts[action].value, DEFAULT_SHORTCUTS[action]);
  return {
    activate: read('activate'),
    deactivate: read('deactivate'),
    testConnection: read('testConnection'),
    toggle: read('toggle'),
  };
}

function renderPluginStatus(view: PopupView, isPluginActive: boolean): void {
  view.pluginStatus.textContent = isPluginActive ? 'Active' : 'Inactive';
  view.toggleButton.setAttribute('aria-pressed', String(isPluginActive));
}

function renderSettings(view: PopupView, settings: Settings): void {
  view.language.value = settings.targetLanguage;
  view.apiUrl.value = settings.apiUrl;
  view.apiKey.value = settings.apiKey;
  for (const action of SHORTCUT_ACTIONS) {
    view.shortcuts[action].value = settings.shortcuts[action];
  }
  renderPluginStatus(view, settings.isPluginActive);
}

function showStatus(view: PopupView, message: string, kind: StatusKind): void {
  view.status.textContent = message;
  view.status.dataset.kind = kind;
}

/** Binds the settings popup document to the stored settings. */
export async function initPopup(doc: Document): Promise<void> {
  const view = queryView(doc);
  fillLanguages(doc, view.language);

  let settings = await loadSettings();
  renderSettings(view, settings);

  const save = async (): Promise<void> => {
    const apiUrl = view.apiUrl.value.trim();
    if (!isHttpUrl(apiUrl)) {
      showStatus(view, INVALID_URL_MESSAGE, 'error');
      return;
    }
    const language = view.language.value;
    settings = {
      ...settings,
      apiUrl,
      apiKey: view.apiKey.value.trim(),
      targetLanguage: isLanguageCode(language) ? language : settings.targetLanguage,
      shortcuts: readShortcuts(view),
    };
    await saveSettings(settings);
    showStatus(view, 'Settings saved successfully.', 'success');
  };

  const testConnection = async (): Promise<void> => {
    const apiUrl = view.apiUrl.value.trim();
    if (!isHttpUrl(apiUrl)) {
      showStatus(view, INVALID_URL_MESSAGE, 'error');
      return;
    }
    showStatus(view, 'Testing connection…', 'info');
    const apiKey = view.apiKey.value.trim();
    const result = await sendRequest({ type: 'testConnection', apiUrl, apiKey });
    if (result.ok) showStatus(view, 'Connection successful!', 'success');
    else showStatus(view, `Connection failed: ${result.error.message}`, 'error');
  };

  const setPluginActive = async (isPluginActive: boolean): Promise<void> => {
    settings = { ...settings, isPluginActive };
    renderPluginStatus(view, isPluginActive);
    await saveSettings({ isPluginActive });
  };

  const shortcutHandlers: Record<ShortcutAction, () => Promise<void>> = {
    activate: () => setPluginActive(true),
    deactivate: () => setPluginActive(false),
    toggle: () => setPluginActive(!settings.isPluginActive),
    testConnection,
  };

  onSettingsChanged((next) => {
    settings = next;
    renderPluginStatus(view, next.isPluginActive);
  });

  view.form.addEventListener('submit', (event) => {
    event.preventDefault();
    void save();
  });
  view.testButton.addEventListener('click', () => {
    void testConnection();
  });
  view.toggleButton.addEventListener('click', () => {
    void setPluginActive(!settings.isPluginActive);
  });
  doc.addEventListener('keydown', (event) => {
    const action = matchShortcut(event, readShortcuts(view));
    if (action === null) return;
    event.preventDefault();
    void shortcutHandlers[action]();
  });
}
