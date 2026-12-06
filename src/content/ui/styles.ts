/** Styles for the in-page UI. They live inside a shadow root, isolated from the host page. */
export const CONTENT_STYLES = `
:host { all: initial; }
* { box-sizing: border-box; font-family: Arial, sans-serif; }
[hidden] { display: none !important; }

.bpt-draggable { cursor: move; user-select: none; touch-action: none; }

.bpt-close {
  width: 24px; height: 24px; padding: 0; border: none; border-radius: 50%;
  background: transparent; color: inherit; font-size: 20px; line-height: 1; cursor: pointer;
}
.bpt-close:hover, .bpt-close:focus-visible { background: rgba(255, 255, 255, 0.2); }

.bpt-banner {
  position: fixed; top: 0; left: 0; right: 0; z-index: 2147483647;
  display: flex; justify-content: center; align-items: center; gap: 10px;
  padding: 10px; color: #fff; font-size: 14px;
}
.bpt-banner--success { background: #1e7e34; }
.bpt-banner--error { background: #c62828; }
.bpt-banner__action {
  padding: 5px 10px; border: none; border-radius: 3px;
  background: #fff; color: #222; cursor: pointer;
}

.bpt-popup, .bpt-panel {
  position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
  z-index: 2147483646; color: #fff;
}
.bpt-popup {
  min-width: 250px; max-width: 40vw; padding: 20px; border-radius: 8px;
  background: rgba(0, 0, 0, 0.85); box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
}
.bpt-popup__header {
  display: flex; justify-content: space-between; align-items: center;
  gap: 10px; margin-bottom: 10px;
}
.bpt-popup__text { margin: 0; font-size: 16px; line-height: 1.5; word-break: break-word; }
.bpt-select {
  padding: 5px; border: 1px solid #ccc; border-radius: 5px; background: #f5f5f5; color: #333;
}

.bpt-panel {
  display: flex; flex-direction: column; gap: 15px;
  width: 500px; max-width: 95vw; max-height: 80vh; overflow-y: auto;
  padding: 25px; border-radius: 12px; background: #2d2d2d; font-size: 14px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
}
.bpt-panel > .bpt-close { position: absolute; top: 15px; right: 15px; }
.bpt-panel h2 { margin: 0; text-align: center; font-size: 22px; }
.bpt-panel h3 { margin: 0; font-size: 16px; font-weight: normal; }
.bpt-panel__list { display: flex; flex-direction: column; gap: 10px; }

.bpt-tabs { display: flex; border-bottom: 1px solid #444; }
.bpt-tab {
  padding: 10px 15px; border: none; border-bottom: 2px solid transparent;
  background: transparent; color: #ccc; font-size: 14px; cursor: pointer;
}
.bpt-tab[aria-selected="true"] { border-bottom-color: #4c9aff; color: #4c9aff; }

.bpt-form, .bpt-card {
  display: flex; flex-direction: column; gap: 10px;
  padding: 15px; border-radius: 8px; background: #3a3a3a;
}
.bpt-form { margin-bottom: 15px; }
.bpt-form__error { margin: 0; color: #ff8a80; }
.bpt-form__error:empty { display: none; }
.bpt-input {
  width: 100%; padding: 10px; border: 1px solid #555; border-radius: 4px;
  background: #444; color: #fff; font-size: 14px;
}
.bpt-card__actions { display: flex; gap: 10px; }
.bpt-break { word-break: break-all; }
.bpt-empty { margin: 0; padding: 20px; text-align: center; color: #aaa; }

.bpt-button {
  flex: 1; padding: 8px 12px; border: none; border-radius: 4px;
  color: #fff; font-size: 14px; font-weight: bold; cursor: pointer;
}
.bpt-button:hover { filter: brightness(85%); }
.bpt-button--primary { background: #2f6fd0; }
.bpt-button--success { background: #1e7e34; }
.bpt-button--danger { background: #c62828; }
.bpt-button--neutral { flex: none; align-self: flex-end; background: #6c757d; }

.bpt-result {
  display: flex; flex-direction: column; gap: 5px;
  padding: 10px; border-radius: 4px; background: #444;
}
.bpt-result--success { background: #1e462a; }
.bpt-result--error { background: #4e2828; }
.bpt-result small { color: #aaa; }
`;
