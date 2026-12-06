<p align="center">
  <img src="example/logo.png" alt="BPT-Pro-Libretranslate logo" width="128">
</p>

# BPT-Pro-Libretranslate

**BPT-Pro-Libretranslate** is an open-source browser extension (Chrome / Edge, Manifest V3) that translates the text
you select on any web page using the [LibreTranslate](https://libretranslate.com/) API.

> The previous plain-JavaScript version is preserved in the
> [`legacy-javascript`](https://github.com/Vidigal-code/BPT-Pro-Libretranslate/tree/legacy-javascript) branch.

## Example

![GIF Example](https://github.com/Vidigal-code/BPT-Pro-Libretranslate/blob/main/example/example-1.gif?raw=true)

## Features

- **Instant translation**: select text on a page and the translation appears in a draggable popup.
- **Language switcher**: change the target language directly in the popup to retranslate the same text.
- **Configurable API**: use the default public instance or point the extension to your own LibreTranslate server.
  The API key is optional.
- **API Test Manager**: keep a list of API endpoints, test them and review the test history.
- **Keyboard shortcuts**: customisable `Alt` shortcuts to activate, deactivate, toggle and test.
- **Rate limiting**: at most 8 requests per minute, to respect public instances.

## Installation

### 1. Build the extension

Requirements: [Node.js](https://nodejs.org/) 22.13 or newer.

```bash
git clone https://github.com/Vidigal-code/BPT-Pro-Libretranslate.git
cd BPT-Pro-Libretranslate
npm install
npm run build
```

The ready-to-load extension is generated in the `dist/` folder.

### 2. Load it in Chrome or Edge

![Tutorial 1](https://github.com/Vidigal-code/BPT-Pro-Libretranslate/blob/main/example/tutorial-3.png?raw=true)

- Open the extensions page (`chrome://extensions` for Chrome or `edge://extensions` for Edge).
- Enable **Developer Mode** (toggle in the top-right corner).

![Tutorial 2](https://github.com/Vidigal-code/BPT-Pro-Libretranslate/blob/main/example/tutorial-0.png?raw=true)

- Click **Load Unpacked** and select the generated **`dist`** folder.

![Tutorial 3](https://github.com/Vidigal-code/BPT-Pro-Libretranslate/blob/main/example/tutorial-1.png?raw=true)

### 3. Configure

- Click the extension icon in the browser toolbar.
- Choose the target language.
- Optionally change the API URL (default: `https://translate.fedilab.app/translate`) and enter an API key if your
  instance requires one.
- Click **Plugin Status** to activate the extension.

![Settings](https://github.com/Vidigal-code/BPT-Pro-Libretranslate/blob/main/example/example-2.png?raw=true)

## Usage

1. **Activate** the plugin (popup button or `Alt + A`).
2. **Select text** on any web page; the translation appears in a popup.
3. **Change the language** in the popup selector to retranslate.
4. **Close** the popup with the `×` button (it also closes automatically after 15 seconds).

### Keyboard shortcuts

| Shortcut  | Action                         |
|-----------|--------------------------------|
| `Alt + A` | Activate the plugin            |
| `Alt + K` | Deactivate the plugin          |
| `Alt + G` | Toggle the plugin status       |
| `Alt + T` | Open / close API Test Manager  |

All keys can be changed in the settings popup.

## Development

| Command                 | Description                                         |
|-------------------------|-----------------------------------------------------|
| `npm run build`         | Bundles the extension into `dist/`                  |
| `npm run typecheck`     | Type-checks the project with TypeScript             |
| `npm run lint`          | Lints the source with ESLint + typescript-eslint    |
| `npm test`              | Runs the test suite with Vitest                     |
| `npm run test:coverage` | Runs the tests and writes the coverage report       |
| `npm run check`         | Type-check, lint, tests with coverage and build     |
| `npm run sonar`         | Sends the analysis to SonarQube                     |

### Project structure

```
public/                 Static extension files (manifest, popup page, icons)
scripts/build.mjs       esbuild bundling script
src/
  shared/               Configuration, settings storage, message contracts, shortcuts
  background/           Service worker: request validation, rate limiting, LibreTranslate client
  content/              Content script: selection handling and in-page UI (Shadow DOM)
  popup/                Settings popup
  test/                 Test helpers
```

How the pieces talk to each other:

- The **content script** and the **popup** never call the translation API directly. They send typed requests to the
  **service worker**, which validates them, applies the rate limit and calls the API.
- The API key stays in extension storage and is read only by the service worker when translating.
- The in-page UI is rendered inside a closed Shadow DOM, so page styles and extension styles do not affect each other,
  and translated text is always inserted as plain text.

### SonarQube

`npm run sonar` reads `sonar-project.properties`. Provide the server and credentials through environment variables:

```bash
export SONAR_HOST_URL=http://localhost:9000
export SONAR_TOKEN=<your token>
npm run test:coverage && npm run sonar
```

## Technologies Used

- **TypeScript** (strict mode)
- **Chrome Extension APIs** (Manifest V3)
- **esbuild** for bundling
- **Vitest** + **jsdom** for tests
- **ESLint** + **typescript-eslint** for static analysis

# License

This project is licensed under the **MIT License**.

See the [LICENSE](https://github.com/Vidigal-code/BPT-Pro-Libretranslate/blob/main/License.mit) file for more details.

# License - API

LibreTranslate is licensed under its own terms.

See the [LICENSE](https://github.com/LibreTranslate/LibreTranslate/blob/main/LICENSE) file for more details.

---

## Credits

- **Creator**: Kauan Vidigal
- **Translation API**: [LibreTranslate](https://libretranslate.com/)
- **Contributions**: Contributions are welcome! Feel free to fork the repository, open an issue, or submit a pull
  request for improvements or new features.

## Links

- [LibreTranslate API Documentation](https://libretranslate.com/docs)
- [LibreTranslate API GitHub](https://github.com/LibreTranslate/LibreTranslate)
