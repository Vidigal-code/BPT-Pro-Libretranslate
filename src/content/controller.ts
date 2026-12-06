import { MAX_TEXT_LENGTH, type LanguageCode } from '../shared/config';
import { sendRequest, type RequestError } from '../shared/messages';
import {
  loadSettings,
  onSettingsChanged,
  saveSettings,
  type ShortcutAction,
} from '../shared/settings';
import { matchShortcut } from '../shared/shortcuts';
import { toggleApiTestPanel } from './ui/api-test-panel';
import { showBanner } from './ui/banner';
import { showTranslationPopup } from './ui/translation-popup';

const RELOAD_MESSAGE =
  'The extension has been updated or reloaded. Please refresh the page to continue using it.';
const TEXT_TOO_LONG_MESSAGE = `The selected text is too long. Select up to ${String(MAX_TEXT_LENGTH)} characters.`;

/** Wires page events (text selection and keyboard shortcuts) to the in-page UI. */
export async function startContentController(ui: ParentNode): Promise<void> {
  let settings = await loadSettings();
  let isSelectionTranslated = false;

  onSettingsChanged((next) => {
    settings = next;
  });

  const reportError = (error: RequestError): void => {
    if (error.code === 'extension_unavailable') {
      showBanner(ui, RELOAD_MESSAGE, 'error', {
        label: 'Refresh',
        onClick: () => {
          window.location.reload();
        },
      });
      return;
    }
    showBanner(ui, `Error: ${error.message}`, 'error');
  };

  const retranslate = async (text: string, language: LanguageCode): Promise<string> => {
    settings = { ...settings, targetLanguage: language };
    await saveSettings({ targetLanguage: language });
    const result = await sendRequest({ type: 'translate', text, targetLanguage: language });
    return result.ok ? result.data : `Translation error: ${result.error.message}`;
  };

  const translateSelection = async (): Promise<void> => {
    if (!settings.isPluginActive || isSelectionTranslated) return;
    const text = window.getSelection()?.toString().trim() ?? '';
    if (text === '') return;
    if (text.length > MAX_TEXT_LENGTH) {
      showBanner(ui, TEXT_TOO_LONG_MESSAGE, 'error');
      return;
    }

    isSelectionTranslated = true;
    const language = settings.targetLanguage;
    const result = await sendRequest({ type: 'translate', text, targetLanguage: language });
    if (!result.ok) {
      reportError(result.error);
      return;
    }
    showTranslationPopup(ui, {
      translatedText: result.data,
      language,
      onLanguageChange: (next) => retranslate(text, next),
    });
  };

  const setPluginActive = async (isPluginActive: boolean): Promise<void> => {
    settings = { ...settings, isPluginActive };
    await saveSettings({ isPluginActive });
    showBanner(ui, `Plugin ${isPluginActive ? 'Activated' : 'Deactivated'}`, 'success');
  };

  const shortcutHandlers: Record<ShortcutAction, () => Promise<void>> = {
    activate: () => setPluginActive(true),
    deactivate: () => setPluginActive(false),
    toggle: () => setPluginActive(!settings.isPluginActive),
    testConnection: () => toggleApiTestPanel(ui),
  };

  document.addEventListener('selectionchange', () => {
    isSelectionTranslated = false;
  });
  document.addEventListener('mouseup', () => {
    void translateSelection();
  });
  document.addEventListener('keydown', (event) => {
    const action = matchShortcut(event, settings.shortcuts);
    if (action === null) return;
    event.preventDefault();
    void shortcutHandlers[action]();
  });
}
