# Grok Conversation Toolbox

**English**

A modular Manifest V3 extension for the Grok website:

- Export conversations as Markdown, HTML, JSON, plain text, or print/PDF.
- Create a server-side Grok conversation branch from a selected message.
- Runs as a standalone Manifest V3 Chrome extension.

## Requirements

- A Chromium-based browser that supports Manifest V3 extensions.
- An active Grok session at `https://grok.com/`.
- Node.js 22.13 or newer only when building from source.

## Install

1. Download the extension ZIP from GitHub Releases and extract it.
2. Open `chrome://extensions/`.
3. Enable **Developer mode**.
4. Select **Load unpacked** and choose the extracted directory containing
   `manifest.json`.
5. Disable older copies of the extension to prevent duplicate menu items.

To build it yourself:

```bash
npm install
npm run build:extension
```

Then load the `English/` directory.

## Use

### Export a conversation

Open the three-dot menu for a conversation in Grok's conversation history,
choose **Export conversation**, then choose:

| Format | Best for |
| --- | --- |
| Markdown | Notes and later editing |
| HTML | Preserving layout and clickable links |
| JSON | Structured backup and programmatic processing |
| TXT | Maximum text compatibility |
| Print / PDF | Saving through the browser print dialog |

Export is intentionally added only to conversation-history menus, not the
composer's attachment menu.

Images and file cards are represented by the visible text, preview, and link
available in the loaded page. The tool does not download attached binary files
or package them into the export. Signed or access-controlled links may stop
working later.

### Create a branch

Open a message's three-dot menu and choose **Create branch**. The new
conversation is stored by Grok, not simulated only in the browser.

For a branch starting at an intermediate message, Grok's current web flow
requires a short-lived public share link. The toolbox asks for consent, requests
no-indexing, clones the conversation, and immediately tries to revoke the link.
If cleanup fails, it shows an explicit warning.

## Permissions and privacy

The Chrome extension is limited to `https://grok.com/*` and requests no
additional Chrome permissions. Conversation exports are assembled locally in
the browser. The project has no analytics or external collection server.

Branch creation uses Grok's own same-origin web endpoints with the session that
is already signed in. See [PRIVACY.md](PRIVACY.md) for the complete data-flow
description.

## Architecture

| Module | Responsibility |
| --- | --- |
| `src/adapters/grok-web.js` | Grok DOM selectors, menus, and message discovery |
| `src/adapters/grok-api.js` | Grok endpoint paths and request shapes |
| `src/features/conversation-export.js` | Extraction and export formats |
| `src/features/conversation-branch.js` | Server-side branch workflow and cleanup |
| `src/shared/` | Naming, local storage, and toast UI |
| `English/` | Independently loadable English extension package |

When Grok changes its page structure, the usual repair point is
`grok-web.js`. When its endpoints change, the usual repair point is
`grok-api.js`.

## Development

```bash
npm install
npm test
npm run build:extension
```

Generated files:

- `English/dist/content.js`

## Documentation

- [Privacy](PRIVACY.md)
- [Troubleshooting](TROUBLESHOOTING.md)
- [Changelog](CHANGELOG.md)

The documentation is maintained in English and Simplified Chinese.

## License

Licensed under the [MIT License](LICENSE).
