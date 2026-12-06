import { startContentController } from './controller';
import { CONTENT_STYLES } from './ui/styles';

function createUiRoot(): ShadowRoot {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CONTENT_STYLES);
  root.adoptedStyleSheets = [sheet];
  document.documentElement.append(host);
  return root;
}

void startContentController(createUiRoot());
