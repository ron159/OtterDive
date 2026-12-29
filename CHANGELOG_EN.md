# Changelog

## 0.11.3 — 2026-12-30

- Keep open documents and batch undo in sync when the sidebar closes during a workspace replacement. Previews flag deletions, skipped files and ambiguous capture references.
- Detect external file replacements during saves and Analyse even when the new file has the same size and timestamps.
- Fix Windows saves that could fail with “Access is denied” while another process was reading the file.
- Align regex substitutions such as `$1_ms`, `$<name>`, `$&` and `$$` across the editor and workspace. Fix missed anchors and multiline matches in CRLF and CR files while retaining source coordinates and line endings.
- Reduce memory use for common large-file and directory searches. Highlight dense results near the viewport while retaining full current-file counts, navigation and replacement coverage.
- Ignore the selection-only option when searching all open files. Cancel a scan when collapsing search and release pending page reads and caches when closing a workspace.
- Keep replace controls reachable in narrow windows, align preview headers and shorten the backlinks menu item. Update long Markdown statistics after typing pauses and load diagram components on demand.
- Match updates and their signatures to the installed package format. DEB and RPM installations now receive their own packages, and MSI installations receive an MSI. Exclude Linux packaging tools from downloads.
- Sign and verify the entire macOS app bundle, including its resources. This version uses ad-hoc signing and lacks Apple Developer ID signing and notarization.

## 0.11.1 — 2026-12-14

### Fixes & Performance

- Fix slow document switching on Windows by removing the invisible native `Effect::Mica` call on the opaque frameless WebView2 window that caused DWM compositor stalls during repaints.
- Replace `.platform-windows` universal descendant scrollbar selectors (`.settings-page *`, `.popover *`) and complex `:not(:focus-within, ...)` rules with targeted scrollable-container selectors and low-specificity `:where()` elevation borders, and restore static `"Segoe UI"` ahead of `"Segoe UI Variable"` in the default UI font stack.
- Optimize the document-switching hot path: lazily render language, encoding, line-ending, recent-file, and settings menus only when open, and update active tab state in place instead of tearing down and recreating all tab DOM nodes on every tab switch.

## 0.11.0 — 2026-12-12

- **macOS 27 (Calibrated Liquid Glass) UI upgrade**: Elevate grouped toolbar actions into floating glass pill clusters with concentric radii, refine the current-file find dock into a floating glass bar, restore calibrated dark-mode smoked glass with top specular hairlines across settings, add window-inactive optical softening, and wire conservative native Tauri window effects.
- **Windows 11 (Fluent 2) UI upgrade**: Introduce explicit `.platform-windows` styling with Mica-inspired persistent chrome vs. Acrylic transient flyouts, 46px Fluent caption buttons (`#C42B1C` close hover and maximize/restore icon sync), Control Elevation Borders, WinUI 3 3px vertical accent indicators, 2px active-tab accent hairlines, Fluent 2 circular switches, and refined rounded scrollbars.
- **Semantic micro-motion & tactile polish**: Add the `uiMotion` helper module with monochrome streaming scan-bar loaders and drawn completion checkmarks for busy status and Analyse runs, tabular directional odometer search counts with zero-match input nudge and Escape dismissal, shared damped-spring sliding pills for Markdown mode and settings navigation, `@starting-style` overlay entrances, smooth boot-splash cursor fade-out, dirty-tab dot-to-close crossfade with FLIP reorder/close animations, save ring pulses, View Transitions theme switching, and jump-target line/heading flash highlights—all respecting `prefers-reduced-motion`.
- **Canonical design system**: Establish root `DESIGN.md` (with `.impeccable/design.json`) capturing OtterDive's light-first opaque-canvas architecture and dual-platform macOS 27 / Windows 11 rules.

## 0.10.0 — 2026-12-09

- Significantly accelerate large-file on-demand paging and seeking with single-handle parallel SIMD block scanning, a 16-entry LRU header cache, coarsened checkpoints, and zero-copy UTF-8 page decoding (over 20x faster cold tail seeks on 128 MiB files).
- Speed up full-file and workspace search with SIMD literal/ASCII matching, incremental line cursors, bounded-memory parallel streaming search (~38 MiB peak RSS even on 2 GiB files), cross-window DFA regex scanning for very long lines, parallel workspace search, and coalesced IPC batches.
- Accelerate Analyse execution and results UI with dual-tier regex matching, conservative lookbehind prefiltering, parallel rule runs, revision-verified incremental restyling, lazy DTO materialization, async commands, and zero-allocation UTF-8 column and O(1) prefix lookups.
- Virtualize large search results and workspace file trees with incremental streaming updates, decouple cursor and selection hot paths, optimize Markdown/log-viewer/formatter paths, and reuse persistent SQLite connections for sessions and snapshots.

## 0.9.0 — 2026-11-28

- Filter Markdown outlines and jump by keyboard. Reading mode supports section folding, heading bookmarks, local link and footnote previews, and persistent highlights and annotations with excerpt export.
- Markdown tabs remember their display modes independently. Check workspace links and image references, and browse backlinks by document or heading.
- Read UTF-8 Markdown files over 20 MiB one section at a time, with paged source and full-file search still available.

## 0.8.10 — 2026-11-25

- Apply security fixes to the Vite build tooling, TLS, and certificate verification.
- Update the app updater and document ZIP export. Apply fixes for bundled SQLite, Markdown parsing, and URL and cookie handling.
- Update Linux trash, filesystem, and async executor dependencies.

## 0.8.9 — 2026-11-18

- Preserve the original path and macOS Finder tags during replacement saves. Protect open Save As destinations and restore draft encoding and line endings.
- Fix CRLF multiline search and bookmark navigation in paged files. Bound directory search results and report replacement outcomes per file.
- Fix Markdown outline navigation, footnote links, and image paths containing parentheses. Speed up image migration and dense Analyse highlights.
- Open files in the platform file manager on macOS and Linux. Avoid redundant encoding and snapshot reads.

## 0.8.7 — 2026-10-23

### Fixed

- Reopened tabs retain disk revisions, source encodings, and pending metadata so external-change conflict protection remains active. Failed paged-file reopens remain retryable.
- Auto-save is rescheduled for edits made during a slow save. First saves and Save As retain document bookmarks.
- Saving through a symbolic link updates its target while preserving the link. Existing directories and devices are rejected before any replacement is attempted.
- Search and replacement locations now agree with editor CR/CRLF/LF lines and UTF-16 columns. Filename globs respect ordering and anchors, including compound suffixes and single-character wildcards. Explicitly selected hidden root directories remain searchable.
- Fixed relative links and images in Markdown files at the filesystem root, and named capture replacement involving emoji, Unicode properties, and Chinese whole-word matches.
- SQL formatting preserves comments, multiline strings, and quoted identifiers instead of compacting their contents or swallowing projection fields into a comment.

## 0.8.6 — 2026-10-22

### Fixes

- Make pinned comparisons a compact floating strip below the filters, spanning the top of the results list. It stays visible while scrolling search results without increasing the height of the results or editor area. Collapse, reopen, remove individual items or clear all pins.
- Align pinned rows with the search results' line-number column, text start and font. Horizontal scrolling is synchronized in both directions between pins and search results, preserving alignment at either end, when changing font size and when extracting secondary results. Long pins retained from previous searches share the scroll range with shorter results; pins remain independently browsable after clearing the search.
- Fix Analyse actions such as Pin and Copy being pushed outside the clickable area in WebKit when the results area is short.

## 0.8.5 — 2026-10-22

### Improvements

- Add **Edit → Optimize Chinese/English spacing** for selections or complete Markdown and plain-text documents. Insert spaces between Han characters and English letters or digits while preserving line breaks, indentation and existing whitespace. Protect Markdown code, link destinations, reference identifiers, metadata, HTML and math. The changes can be undone.
- Move pinned comparisons into a floating panel at the top of the result content, with collapse and reopen controls. Multiple pins, source information and independent snapshots remain available without increasing the results area's height or occupying an extra layout row.

### Fixes

- Remove gradient glows, blurred panel backgrounds and outer card glows from dark settings pages while retaining selection borders and colors. Applies to dark system appearance and all dark color presets.
- Fix Markdown instant editing highlighting matches while the find bar still reports zero results. Safely skip result groups without detail rows so counts and previous/next navigation update correctly.
- Unify whole-word boundaries in instant editing and source search. Fix missed Chinese matches, false positives for English adjacent to Chinese, incorrect boundaries around regex alternatives, and false positives next to Unicode supplementary-plane letters and digits.

## 0.8.4 — 2026-10-21

### Improvements

- Pin multiple independent search results by clicking rows or selecting several rows. Appending no longer replaces an existing pin. Duplicate results are deduplicated; remove one item or clear all.
- Analyse supports multiple lines and multiple selections. A multiline analysis item retains its complete actual payload, Pattern/style data and provenance. Search and Analyse share the comparison area; scrolling, new searches, pane switches and source-tab closure preserve pins. Pins are not restored after restart.
- Normal Open automatically handles 32/33 MiB and larger text. Above 20 MiB, background reads fetch approximately 256 KiB and continuous scrolling loads neighboring chunks while retaining at most three chunks. Whole-file position navigation, global source-line navigation, cancellation and closing in-flight reads are supported without manually switching readers.
- Retain ZIP/binary rejection, safe Chinese/emoji/UTF-16/GBK and CRLF chunk boundaries, and bounded long-line browsing. Full-file search and Analyse still read the entire source, with global result positions and disk-version checks before and after reading.

### Current limits and validation boundaries

- Files above 20 MiB remain read-only, consistent with the previous protection. Full editing, Save As, exporting the current window as a complete document, cross-page selection search and full-model comparison are unavailable.
- Background full-file search/Analyse for on-demand documents has a 512 MiB memory safety limit; exceeding it produces an explicit error, never a partial-file search. Search returns at most 100,000 results per on-demand file with an explicit stop notice. Long-line previews are about 4 KiB, matched-text previews about 2 KiB, and complete source locations remain available. Analyse explicitly rejects a single item above 256 KiB; ordinary multiline items remain complete. Full-file operations still require memory proportional to the source and results.
- Local validation: 186 Rust tests passed with one existing ignored test; 265 frontend tests passed, along with type checking, production build and macOS ARM64 compilation. Actual 32/33 MiB opening, continuous scrolling, tail search/Analyse, mixed pins, cancellation/closure, ZIP rejection and compact layout were exercised. Native WKWebView end-to-end behavior and final batch-selection gestures were not fully tested.
- **The known macOS bundle signing/notarization defect is not fixed in this release; Gatekeeper approval is not claimed.** Tauri updater signatures are distinct from Apple Developer ID signing and notarization. This release does not change system security settings.
