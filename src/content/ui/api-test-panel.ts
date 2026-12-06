import { DEFAULT_API_URL, TEST_HISTORY_LIMIT } from '../../shared/config';
import { isHttpUrl } from '../../shared/guards';
import { sendRequest } from '../../shared/messages';
import {
  loadApiTestState,
  maskApiKey,
  saveApiTestState,
  type ApiEntry,
  type ApiTestState,
  type TestRecord,
} from '../api-test-store';
import { button, closeButton, el } from './dom';
import { makeDraggable } from './draggable';

const PANEL_CLASS = 'bpt-panel';
const PANEL_TITLE = 'API Test Manager LibreTranslate';

interface PanelContext {
  state: ApiTestState;
  apiList: HTMLElement;
  historyList: HTMLElement;
}

function persist(context: PanelContext): void {
  void saveApiTestState(context.state);
}

function emptyMessage(text: string): HTMLElement {
  return el('p', { className: 'bpt-empty', text });
}

function field(label: string, value: string): HTMLElement {
  return el('div', {}, [
    el('strong', { text: `${label}: ` }),
    el('span', { className: 'bpt-break', text: value }),
  ]);
}

async function runTest(context: PanelContext, api: ApiEntry, result: HTMLElement): Promise<void> {
  result.hidden = false;
  result.className = 'bpt-result';
  result.textContent = 'Testing connection…';

  const response = await sendRequest({ type: 'testConnection', apiUrl: api.url, apiKey: api.key });
  const message = response.ok ? `Success: ${api.url}` : `Error: ${response.error.message}`;
  result.textContent = message;
  result.classList.add(response.ok ? 'bpt-result--success' : 'bpt-result--error');

  const record: TestRecord = {
    url: api.url,
    message,
    success: response.ok,
    timestamp: Date.now(),
  };
  context.state.history = [record, ...context.state.history].slice(0, TEST_HISTORY_LIMIT);
  await saveApiTestState(context.state);
  renderHistory(context);
}

function apiCard(context: PanelContext, api: ApiEntry, index: number): HTMLElement {
  const result = el('div', { className: 'bpt-result', attrs: { role: 'status' } });
  result.hidden = true;

  const test = button('Test', 'bpt-button bpt-button--success', () => {
    void runTest(context, api, result);
  });
  const remove = button('Remove', 'bpt-button bpt-button--danger', () => {
    context.state.apis.splice(index, 1);
    persist(context);
    renderApis(context);
  });

  return el('div', { className: 'bpt-card' }, [
    field('URL', api.url),
    field('Key', maskApiKey(api.key)),
    el('div', { className: 'bpt-card__actions' }, [test, remove]),
    result,
  ]);
}

function renderApis(context: PanelContext): void {
  const { apis } = context.state;
  const nodes =
    apis.length === 0
      ? [emptyMessage('No APIs added yet. Add one above to get started.')]
      : apis.map((api, index) => apiCard(context, api, index));
  context.apiList.replaceChildren(...nodes);
}

function historyEntry(record: TestRecord): HTMLElement {
  const modifier = record.success ? 'bpt-result--success' : 'bpt-result--error';
  return el('div', { className: `bpt-result ${modifier}` }, [
    el('strong', { className: 'bpt-break', text: record.url }),
    el('div', { text: record.message }),
    el('small', { text: new Date(record.timestamp).toLocaleString() }),
  ]);
}

function renderHistory(context: PanelContext): void {
  const { history } = context.state;
  if (history.length === 0) {
    context.historyList.replaceChildren(emptyMessage('No test history yet.'));
    return;
  }
  const clear = button('Clear History', 'bpt-button bpt-button--neutral', () => {
    context.state.history = [];
    persist(context);
    renderHistory(context);
  });
  context.historyList.replaceChildren(clear, ...history.map(historyEntry));
}

function labeledInput(label: string, type: string, placeholder: string): HTMLInputElement {
  return el('input', {
    className: 'bpt-input',
    attrs: { type, placeholder, 'aria-label': label, autocomplete: 'off' },
  });
}

function addApiForm(context: PanelContext): HTMLElement {
  const url = labeledInput('API URL', 'url', DEFAULT_API_URL);
  const key = labeledInput('API Key', 'password', 'API key (optional)');
  const error = el('p', { className: 'bpt-form__error', attrs: { role: 'alert' } });
  const submit = el('button', {
    className: 'bpt-button bpt-button--primary',
    text: 'Add API',
    attrs: { type: 'submit' },
  });
  const form = el('form', { className: 'bpt-form', attrs: { novalidate: '' } }, [
    el('h3', { text: 'Add New API' }),
    url,
    key,
    error,
    submit,
  ]);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const apiUrl = url.value.trim();
    if (!isHttpUrl(apiUrl)) {
      error.textContent = 'Enter a valid http(s) API URL.';
      return;
    }
    error.textContent = '';
    context.state.apis.push({ url: apiUrl, key: key.value.trim() });
    persist(context);
    form.reset();
    renderApis(context);
  });

  return form;
}

function tabs(sections: readonly { label: string; content: HTMLElement }[]): HTMLElement {
  const tabButtons = sections.map(({ label }) =>
    el('button', { className: 'bpt-tab', text: label, attrs: { type: 'button', role: 'tab' } }),
  );
  const select = (selected: number): void => {
    sections.forEach(({ content }, index) => {
      content.hidden = index !== selected;
      tabButtons[index]?.setAttribute('aria-selected', String(index === selected));
    });
  };
  tabButtons.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      select(index);
    });
  });
  select(0);
  return el('div', { className: 'bpt-tabs', attrs: { role: 'tablist' } }, tabButtons);
}

function createPanel(state: ApiTestState): HTMLElement {
  const context: PanelContext = {
    state,
    apiList: el('div', { className: 'bpt-panel__list' }),
    historyList: el('div', { className: 'bpt-panel__list' }),
  };
  const apiSection = el('section', { attrs: { role: 'tabpanel' } }, [
    addApiForm(context),
    context.apiList,
  ]);
  const historySection = el('section', { attrs: { role: 'tabpanel' } }, [context.historyList]);

  const panel = el('div', {
    className: PANEL_CLASS,
    attrs: { role: 'dialog', 'aria-label': PANEL_TITLE },
  });
  panel.append(
    closeButton(panel),
    el('h2', { text: PANEL_TITLE }),
    tabs([
      { label: 'API List', content: apiSection },
      { label: 'Test History', content: historySection },
    ]),
    apiSection,
    historySection,
  );

  renderApis(context);
  renderHistory(context);
  makeDraggable(panel);
  return panel;
}

/** Opens the API test panel, or closes it when it is already open. */
export async function toggleApiTestPanel(container: ParentNode): Promise<void> {
  const existing = container.querySelector(`.${PANEL_CLASS}`);
  if (existing) {
    existing.remove();
    return;
  }
  container.append(createPanel(await loadApiTestState()));
}
