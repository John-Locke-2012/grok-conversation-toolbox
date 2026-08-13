# Troubleshooting

**English**

## The menu item appears twice

Two copies or versions of the extension are probably enabled together. Keep only
one installation of Grok Conversation Toolbox enabled, then reload Grok.

## Export does not appear

Export is intentionally inserted only in the three-dot menu of a conversation
inside the conversation-history sidebar. It must not appear in the composer
attachment/file menu.

If it is missing from the history menu:

1. confirm the current page is on `https://grok.com/`;
2. reload the page after installing or updating the tool;
3. confirm the extension is enabled;
4. disable duplicate/older versions; and
5. open a history item's menu again.

A Grok redesign may have changed the menu DOM. Report the toolbox version,
browser version, and a sanitized screenshot.

## The format submenu closes or stays open incorrectly

Reload Grok to clear an older injected copy. Make sure only one toolbox version
is enabled. If the issue remains, record whether the pointer was over the main
menu, the **Export conversation** row, or the format submenu when the behavior
occurred; these are distinct hover regions.

## “No exportable conversation messages were found”

Open the target conversation and wait until at least one complete message is
visible. If an answer is still streaming, let it finish. For a history item that
opens a new tab, allow pop-ups from `grok.com` so the automatic export tab can
open.

If fully loaded conversations consistently fail, Grok probably changed its
message structure. Do not include private conversation text in the issue report.

## A historical conversation does not export

Exporting a conversation other than the current page opens it temporarily in a
new tab. Allow pop-ups for `grok.com`. Markdown, HTML, JSON, and TXT tabs normally
close after saving; the print/PDF tab remains open so the print dialog can be
used.

## PDF did not download directly

The PDF option opens the browser print dialog. Choose **Save as PDF** there. If a
pop-up blocker prevents the print window, the toolbox downloads a print-ready
HTML file instead.

## Images or attached files are missing

The exporter does not download or package attachment binaries. It preserves only
what the loaded DOM exposes: visible labels, links, and image previews. A link
may require the same Grok account or may expire. Download important attachments
separately before relying on the export as an archive.

## Create branch does not appear

The branch item belongs to an individual message's three-dot action menu, not a
conversation-history menu. Wait until the message and its action bar are fully
loaded, then reopen its menu.

## Branch creation failed

Confirm that:

- the Grok session is still signed in;
- the selected conversation is accessible to the current account;
- no answer is still streaming;
- the network is online; and
- Grok is not returning a temporary service error.

Reload and retry once. Repeated failures after a Grok web update usually require
changes in `src/adapters/grok-api.js` or `grok-web.js`.

## Warning: the temporary share link may not have been revoked

Treat this warning as real. Open Grok's sharing controls and revoke the affected
conversation share manually. Do not post its URL or conversation ID in a public
issue. The branch may have succeeded even though cleanup did not.

## Reset locally stored toolbox data

Clear site data for `grok.com` to remove the toolbox's localStorage values. This
also clears other Grok site data and may sign you out, so use it only when
necessary.

## Safe bug reports

Include the toolbox version, browser version, exact menu
location, reproducible steps, and a screenshot with account details and content
obscured. Never include cookies, access tokens, signed attachment URLs, private
conversation text, or conversation IDs.
