# Changelog

**English**

All notable changes to Grok Conversation Toolbox are recorded here. Dates use
`YYYY-MM-DD`.

## Unreleased

### Changed

- Removed the alternate script distribution and retained only the Manifest V3
  extension.
- Moved extension source modules to `src/`.
- Split the release into complete, independently loadable `English/` and `中文/` extension folders.
- Added a language-specific Manifest and interface bundle to each extension folder.

### Licensing

- Adopted the MIT License.

## 2.0.0 — 2026-07-30

### Added

- Added a standalone Manifest V3 Chrome extension.
- Added five export choices: Markdown, HTML, JSON, TXT, and print/PDF.
- Added real server-side branching from an individual Grok message.
- Added branch title allocation and local parent/child relationship metadata.
- Added temporary-share consent, no-index request, cleanup retries, and a clear
  warning when revocation cannot be confirmed.

### Changed

- Consolidated the former Grok tools into one extension.
- Split Grok DOM selectors, API requests, export logic, branch logic, storage,
  naming, and UI into separate modules.
- Limited the export item to conversation-history menus.
- Refined submenu dimensions, hover feedback, placement, and close timing to fit
  the Grok interface more closely.

### Fixed

- Improved message discovery for the current Grok conversation structure.
- Prevented the format submenu from disappearing before a format can be chosen.
- Prevented duplicate toolbox installation within the same page.

