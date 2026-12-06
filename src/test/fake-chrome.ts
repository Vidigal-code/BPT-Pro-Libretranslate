import { vi, type Mock } from 'vitest';

type StorageData = Record<string, unknown>;
type ChangeListener = (changes: Record<string, { newValue: unknown }>, area: string) => void;

export interface FakeChrome {
  local: StorageData;
  session: StorageData;
  sendMessage: Mock<(message: unknown) => Promise<unknown>>;
}

function pick(data: StorageData, keys: string | string[]): StorageData {
  const names = Array.isArray(keys) ? keys : [keys];
  return Object.fromEntries(names.filter((name) => name in data).map((name) => [name, data[name]]));
}

/** Installs an in-memory stand-in for the extension APIs used by the code under test. */
export function installFakeChrome(initialLocal: StorageData = {}): FakeChrome {
  const listeners: ChangeListener[] = [];
  const fake: FakeChrome = {
    local: structuredClone(initialLocal),
    session: {},
    sendMessage: vi.fn<(message: unknown) => Promise<unknown>>(),
  };

  const area = (name: 'local' | 'session') => ({
    get: (keys: string | string[]) => Promise.resolve(pick(fake[name], keys)),
    set: (items: StorageData) => {
      Object.assign(fake[name], structuredClone(items));
      const changes = Object.fromEntries(
        Object.entries(items).map(([key, newValue]) => [key, { newValue }]),
      );
      listeners.forEach((listener) => {
        listener(changes, name);
      });
      return Promise.resolve();
    },
  });

  vi.stubGlobal('chrome', {
    storage: {
      local: area('local'),
      session: area('session'),
      onChanged: { addListener: (listener: ChangeListener) => listeners.push(listener) },
    },
    runtime: { sendMessage: fake.sendMessage },
  });

  return fake;
}

/** Lets pending promise callbacks run. */
export async function flushPromises(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}
