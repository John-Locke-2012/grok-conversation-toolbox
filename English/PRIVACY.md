# Privacy

**English**

Effective date: 2026-07-30

This notice applies to the Manifest V3 Chrome extension of Grok Conversation
Toolbox.

## Summary

The toolbox has no analytics, advertising, telemetry, or developer-operated
collection server. Conversation exports are created locally in your browser.
The branch feature communicates only with Grok's own same-origin web endpoints
using the Grok session already active in the browser.

## Data handled during export

The export feature reads the currently loaded conversation DOM, including
visible message text, rendered formatting, links, and image URLs. It also reads
the conversation title and URL. This information is transformed in memory and
written to a file chosen by your browser, or to a temporary print window.

The project does not upload exported content to its developer. Attached binary
files are not downloaded or bundled; only representations available on the
loaded page may appear in the export.

## Data handled during branch creation

Creating a server-side branch sends requests to Grok endpoints for the current
conversation. Depending on the selected message, the flow can read conversation
metadata, clone a conversation, rename it, and manage a share link.

For an intermediate-message branch, Grok currently requires a public share link.
The toolbox:

1. asks for consent before the first such operation;
2. requests that the share not be indexed;
3. creates and clones the share;
4. immediately attempts to revoke the temporary link, with retries; and
5. warns clearly if revocation cannot be confirmed.

A temporary link can be accessible to anyone who obtains it while it exists.
Existing public shares created by the user are not revoked by this flow.

## Local data stored

The toolbox stores only operational preferences and branch metadata:

- the most recently selected export format;
- whether temporary-share consent was accepted; and
- branch relationship metadata such as parent/child conversation IDs, the
  selected response ID, timestamps, generated title, method, and cleanup or
  rename warnings.

The extension stores this information in Grok-origin `localStorage`. It remains
in the current browser profile until the related site data is cleared.

## Permissions

The extension matches only `https://grok.com/*`. It does not request Chrome
permissions for browsing history, downloads, clipboard, tabs, identity, or
background execution. File saving uses an ordinary in-page download or browser
print dialog.

## Data not collected by this project

The project does not collect or send the developer:

- conversation contents or exported files;
- Grok credentials, cookies, or account details;
- browsing history outside Grok;
- payment or personal contact information;
- usage statistics, crash telemetry, or persistent tracking identifiers.

Grok itself processes requests made through its website; xAI's own terms and
privacy practices continue to apply. Files saved to your device are under your
control and may contain sensitive conversation content.

## Reporting a privacy issue

When opening a GitHub issue, do not paste private conversation text, signed file
URLs, cookies, conversation IDs, or account details. A sanitized screenshot and
the extension version are usually sufficient.
