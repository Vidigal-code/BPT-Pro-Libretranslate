import { SHORTCUT_ACTIONS, type ShortcutAction, type Shortcuts } from './settings';

const PHYSICAL_KEY_PATTERN = /^(?:Key|Digit)(.)$/;

/** Prefers the physical key so Alt combinations that produce symbols still match. */
function pressedKey(event: KeyboardEvent): string {
  return PHYSICAL_KEY_PATTERN.exec(event.code)?.[1] ?? event.key.toUpperCase();
}

export function matchShortcut(event: KeyboardEvent, shortcuts: Shortcuts): ShortcutAction | null {
  if (!event.altKey) return null;
  const key = pressedKey(event);
  return SHORTCUT_ACTIONS.find((action) => shortcuts[action] === key) ?? null;
}
