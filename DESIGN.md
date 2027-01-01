---
name: OtterDive
description: Local-first desktop text, log, Markdown, and code workbench — calm opaque editing canvas framed by platform-native macOS 27 Liquid Glass and Windows 11 Fluent 2 chrome.
colors:
  primary: "#3238D8"
  primary-dark: "#858BFF"
  canvas-bg: "#E8EEF6"
  surface: "#FFFFFF"
  surface-recessed: "#F5F8FC"
  surface-hover: "#EAF0F8"
  editor-bg: "#FFFFFF"
  border-default: "#D2DCE9"
  border-soft: "#E4EBF4"
  text-primary: "#111827"
  text-secondary: "#334155"
  text-muted: "#64748B"
  dark-canvas-bg: "#121722"
  dark-surface: "#1D2431"
  dark-surface-recessed: "#202838"
  dark-surface-hover: "#273145"
  dark-editor-bg: "#151B26"
  dark-border-default: "#333E52"
  dark-border-soft: "#263044"
  dark-text-primary: "#EDF2FB"
  dark-text-secondary: "#C8D1DF"
  dark-text-muted: "#93A0B4"
  semantic-success: "#16A34A"
  semantic-warning: "#F59E0B"
  semantic-danger: "#D92D20"
  semantic-success-dark: "#4ADE80"
  semantic-warning-dark: "#FBBF24"
  semantic-danger-dark: "#F87171"
typography:
  headline:
    fontFamily: '"Inter", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif'
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0em"
  title:
    fontFamily: '"Inter", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif'
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0em"
  body:
    fontFamily: '"Inter", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  control:
    fontFamily: '"Inter", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif'
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  label:
    fontFamily: '"Inter", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif'
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.02em"
  code:
    fontFamily: '"Cascadia Code", "Cascadia Mono", Consolas, "Microsoft YaHei UI", monospace'
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  popover: "16px"
  macos-pane: "18px"
  pill: "999px"
spacing:
  xxs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "36px"
components:
  tool-button:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.sm}"
    width: "28px"
    height: "28px"
    padding: "0"
  tool-button-active:
    backgroundColor: "{colors.surface-hover}"
    textColor: "{colors.primary}"
    rounded: "{rounded.sm}"
  tab-item:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.sm}"
    height: "26px"
    padding: "0 5px 0 8px"
  tab-item-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.sm}"
  primary-action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    height: "34px"
    padding: "0 12px"
  input-field:
    backgroundColor: "{colors.surface-recessed}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.sm}"
    height: "30px"
    padding: "0 9px"
  popover-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.popover}"
    padding: "6px"
  settings-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "14px"
  status-pill:
    backgroundColor: "{colors.surface-hover}"
    textColor: "{colors.primary}"
    rounded: "{rounded.pill}"
    height: "22px"
    padding: "0 8px"
---

# Design System: OtterDive

## Overview

**Creative North Star: "The Precision Diving Instrument"**

OtterDive is a local-first desktop workbench for diving into dense text, logs, Markdown documents, and code—then surfacing only what matters. Built in Operate and Read modes, its visual authority comes from restraint, speed, and native belonging rather than marketing flourish. The editing canvas always holds center stage: opaque, quiet, edge-to-edge, and uncluttered, while chrome, search docks, and overlays stay compact and summonable on demand.

**Design intent.** Preserve the compact workbench, opaque document surfaces, visible editing state and fast keyboard paths. macOS 27 Liquid Glass and Windows 11 Fluent 2 are visual references. The front matter, type scale, shapes and motion budgets describe design targets. The [editor guidance](design-system/otterdive/pages/editor.md) supersedes the generic [Master](design-system/otterdive/MASTER.md) for this product. Its older palette and single floating search window differ from the current implementation.

**Implementation map.** Start with [index.html](crates/otterdive-app/frontend/index.html) for structure and accessible names. Look up the same ID in [main.ts](crates/otterdive-app/frontend/src/main.ts) for commands and state, then check [styles.css](crates/otterdive-app/frontend/src/styles.css) including platform and accessibility overrides. Source filenames below are relative to [frontend/src](crates/otterdive-app/frontend/src) unless linked separately. Use [workflows](#workflows) for behavior and [regression checks](#regression-checks) for acceptance.

## Colors

OtterDive uses a cool, slate-tinted neutral hierarchy anchored by a single high-clarity indigo accent, reserving chromatic color for syntax, search hits, and unmistakable status signals.

**Current theme path.** Light is the design reference. First paint in `index.html` and `readInitialThemePreference` default to `system`. Respect explicit light/dark choices when the OS changes. [themePresets.ts](crates/otterdive-app/frontend/src/themePresets.ts) defines three light and five dark presets. `applyThemePalette` writes six base variables on the body. `applyResolvedTheme` also updates Monaco, Muya and the active preview. Check each surface after changing a palette.

### Primary
- **Deep Dive Indigo** (`#3238D8`, light) / **Electric Periwinkle** (`#858BFF`, dark): The sole brand accent (`--primary`). Used for active tab/mode indicators, focused input rings, checked search flags, active outline markers, primary CTA buttons, and dirty-file dots. Derived tint surfaces (`--primary-2` at 9% light / 12% dark, `--primary-3` at 16% light / 22% dark) are always computed via `color-mix()` against `--surface` so custom user themes inherit cohesive tints automatically.

### Neutral (Light — Default "晨光")
- **Mist Backdrop** (`#E8EEF6`, `--bg`): Window canvas and settings stage backdrop.
- **Pure Sheet** (`#FFFFFF`, `--surface` / `--editor`): Primary editing canvas, active tabs, and elevated settings surfaces.
- **Cool Veil** (`#F5F8FC`, `--surface-2` / `--input-surface`): Recessed toolbars, tab strip, statusbar, and text input fills.
- **Ice Tint** (`#EAF0F8`, `--surface-3`): Subtle hover fills for triggers, status actions, and inactive controls.
- **Slate Hairline** (`#D2DCE9`, `--line`) & **Soft Divider** (`#E4EBF4`, `--line-soft`): Crisp 1px structural borders separating chrome panes without heavy boxes.
- **Ink Charcoal** (`#111827`, `--text`), **Slate Graphite** (`#334155`, `--text-2`), **Muted Steel** (`#64748B`, `--text-3`). Check the 4.5:1 normal-text target against the actual background. Tinted chrome overrides muted text. Contrast across all custom palettes and translucent layers remains unverified.

### Neutral (Dark — "夜航")
- **Abyss Backdrop** (`#121722`, `--bg`) & **Deep Editor** (`#151B26`, `--editor`): Low-glare navy-slate canvas tuned for prolonged log and code reading.
- **Hull Surface** (`#1D2431`, `--surface`), **Deck Surface** (`#202838`, `--surface-2`), **Raised Hover** (`#273145`, `--surface-3`): Stepped tonal layering that separates panes cleanly without milky glow.
- **Night Borders** (`#333E52`, `--line`) & (`#263044`, `--line-soft`): Low-contrast structural dividers paired with hairline top highlights (`rgba(255, 255, 255, 0.08)`) on elevated glass/Acrylic overlays.
- **Moonlight Ink** (`#EDF2FB`, `--text`), **Silver Copy** (`#C8D1DF`, `--text-2`), **Subtle Ash** (`#93A0B4`, `--text-3`).

### Semantic & Search Highlight Roles
- **Success Emerald** (`#16A34A` light / `#4ADE80` dark, `--green`): Saved confirmations, valid checks, and completion ticks.
- **Match Amber** (`#F59E0B` light / `#FBBF24` dark, `--amber`) tints `.search-highlight` at 30%. The active match uses a primary outline. Result snippets use `.match-mark` with `--primary-2`.
- **Signal Crimson** (`#D92D20` light / `#F87171` dark, `--danger`): Destructive actions, regex errors, unsaved-data warnings, and close hover states (Windows 11 close button uses native `#C42B1C`).

### Named Rules
- **The One Accent Rule.** Primary indigo (`--primary`) appears only on active selection, keyboard focus, primary actions, and current-hit markers—never as decorative panel fills.
- **The Live Theme Derivation Rule.** All hover tints, borders, and glass mixes must derive from `--bg`, `--surface`, `--input-surface`, `--editor`, `--text`, and `--primary` via `color-mix()` so all 8 theme presets and custom 6-color palettes stay harmonised.
- **The High-Contrast Override Rule.** Under `.high-contrast` or `forced-colors`, `--line` and `--line-soft` collapse to `currentColor`, `--text-2`/`--text-3` promote to `--text`, and `backdrop-filter` is disabled.

## Typography

**Runtime fonts.** `applyShellFontSettings` overrides the Inter-first CSS fallback. The system preset starts with Segoe UI Variable Text on the general path and `-apple-system` on native macOS. Preserve the CJK fallbacks in `resolveShellFontStack` and custom font handling. `resolveEditorFontStack` defaults to Cascadia and supports JetBrains Mono, Fira Code, Consolas and Source Code Pro.

**Runtime sizes.** Shell and editor start at 14px, search results at 11px and Analyse at 12px (see `DEFAULT_*_FONT_SIZE` and `DEFAULT_ANALYSE_SETTINGS`). The status bar uses 12px. Respect the user's overrides. The Markdown line height and paragraph gap come from `workbenchPreferences.ts` via `applyWorkbenchAppearance`.

**Character:** Compact, crisp, and engineered for mixed CJK + Latin technical prose. UI chrome stays tight and scannable while Markdown reading and Monaco editing maintain generous line rhythm (`1.6–1.7`).

### Hierarchy
- **Headline** (`600`, `18px`, `1.2`): Settings section headings and major panel headers.
- **Title** (`600`, `16px–17px`, `1.3`): Settings sidebar header and modal/dialog titles.
- **Body** (`400`, `14px`, `1.5`): Base UI copy, settings descriptions, and dialog prose (Markdown reading body uses configurable `1.7` line-height and `1em` paragraph spacing).
- **Control** (`500`, `12px`, `1.4`): Menu triggers, toolbar tooltips, tab titles, statusbar items, tree entries, and compact inputs.
- **Label / Meta** (`600`, `10px–11px`, `1.3`): Section kickers, keyboard shortcut hints, line/column readouts, match counts, and search previews.
- **Code / Log** (`400`, `13px`, `1.6`) is the compact reference style. Use the runtime sizes above for existing views.

### Named Rules
- **The Tabular Numerals Rule.** Every live-updating number—line/column counters, byte sizes, word counts, search hit ratios (`3 / 128`), and image scale percentages—must use `font-variant-numeric: tabular-nums` so digits never jitter horizontally during scrolling or stepping.
- **The Zero-Truncation-Surprise Rule.** File names, paths, and search previews always set `min-width: 0` with `text-overflow: ellipsis` inside flex/grid tracks and expose full paths via `title` tooltip.

## Layout

The CSS grid on `#app` follows the [Tauri window configuration](crates/otterdive-app/tauri.conf.json) and [macOS overlay](crates/otterdive-app/tauri.macos.conf.json). Both specify a minimum of 1024 × 640 and a default of 1440 × 900. Side panes can leave the editor much narrower.

### Shell Grid Architecture
- **Windows 11 / Linux (6 rows):**
  1. Custom titlebar (`40px`) with brand, menus, drag zone, update, theme and settings controls. Caption buttons use the base `44px` width on Linux and `46px` on Windows.
  2. Primary Toolbar (`42px`): Grouped icon-only quick actions (`28 × 28px`) separated by `1px × 20px` hairlines, contextual Markdown mode switcher, and right-sidebar toggle.
  3. Tab Bar (`34px`): Horizontal document tabs with adaptive left/right scroll & overflow popover.
  4. Main Workspace (`minmax(0, 1fr)`): Single-file mode renders full-bleed `#documentView` with no empty sidebar. Opening a workspace reveals the `44px` Activity Rail + resizable Explorer (`272px` default, `180–640px` range, `6px` drag handle). Right Search/Analyse sidebar (`420px`) opens only on demand.
  5. Bottom results dock (`0` collapsed, `280px` default, resizable). `syncBottomResults` exposes available Search, Markdown references and Analyse tabs. Replacement previews use the search pane. Pinned comparisons occupy a shared collapsible area.
  6. Status bar (`30px`). Save errors, busy feedback, language, encoding, line endings and document state sit on the left. The right side shows cursor and document statistics.
- **macOS 27 (5 rows):**
  - Native macOS menu bar replaces the in-window menu strip; custom `.titlebar` is hidden.
  - Row 1 becomes a unified `48px` translucent toolbar (`padding-left: 88px` to clear native traffic-light controls), preserving vertical space for the editor.
- **Page-Margin Document Outline:** Lives inside `#documentView` sharing the exact editor canvas background (`--editor`), with zero panel border or chrome box—pure typographic navigation that expands on hover or stays pinned.
- **Responsive Breakpoints:**
  - At an **editor container** width of 960px or less, `.current-find-bar` wraps inputs, options and actions. Older 1320/1120px viewport rules for `.find-query-row` and `.search-mode-field` do not describe the current dock markup.
  - At a **window** width of 1120px or less, the macOS Find dock uses the available width with 12px margins. Below the native minimum, the following CSS fallbacks can still be exercised in a browser.
  - `≤980px`: Full-bleed Markdown preview padding (`18px 22px 34px`).
  - `≤900px`: Tighten dialog padding (`14px`) and allow narrower side panes (`200px`).

## Elevation & Depth

Keep the document opaque. Use depth on navigation and overlays. [uiMotion.ts](crates/otterdive-app/frontend/src/uiMotion.ts) selects platform classes by user agent inside Tauri. Only browser previews accept `?platform=macos`, `windows` or `other`. Linux uses the general `other` path.

**Native boundary.** [app.rs](crates/otterdive-app/src/app.rs) registers `build_macos_menu` and requests `UnderWindowBackground` on macOS. `apply_native_window_effects` deliberately leaves Windows WebView2 opaque to avoid compositor stalls. Mica and Acrylic below refer to CSS fills and filters. Preserve the no-blur fallback and check the actual OS window separately.

### Platform Material System
- **macOS 27 — Calibrated Liquid Glass (`.platform-macos`):**
  - **Controls and navigation.** The toolbar uses a 26px blur. The Find dock uses a 22px blur, `--macos-glass-stroke` and `--glass-shadow` within its grid row.
  - **Dark glass.** The dark settings sidebar and content mix 82% `--surface` with transparency. Keep the edge and shadow subtle. High contrast and forced colors take priority over translucency.
  - **Content Layer Immunity:** Monaco editor, Muya WYSIWYG, Markdown preview, and Analyse results remain 100% opaque (`--editor` / `--surface`)—Liquid Glass never coats editable text.
- **Windows 11 — Fluent 2 Mica & Acrylic (`.platform-windows`):**
  - **Mica / MicaAlt Chrome:** Titlebar, tab strip, and settings backdrop adopt subtle low-frequency tinted neutral hierarchy (`--bg` / `--surface-2`) with clean `1px` structural hairlines and Fluent Control Elevation Borders (slightly darker bottom edge in light mode, brighter top edge in dark mode).
  - **Acrylic Transient Flyouts:** Context menus, popovers, command palette, and find history use frosted Acrylic (`blur(24px) saturate(1.25)` + `1px` crisp stroke + grounded ambient shadow).
- **Window Focus Signaling (`html.window-inactive`):**
  - On blur, soften chrome accents, icons and the active tab. See `html.window-inactive` for the 0.74 icon opacity, 6px WebKit scrollbar rule and separate Monaco slider styling. Keep document text readable.

### Shadow Vocabulary
- **Control lift and selection.** Reuse the local shadows on `.tab.active` and the inset accent on `.theme-preset-card.active`. These treatments are component rules. Only use variables defined in the stylesheet.
- **Dialog Elevation (`--shadow`):** `0 18px 52px rgba(15, 23, 42, 0.16)` (light) / `0 20px 58px rgba(0, 0, 0, 0.28)` (dark) — modal confirmations and workbench dialogs.
- **Glass Overlay (`--glass-shadow`):** `0 28px 68px rgba(15, 23, 42, 0.16), 0 8px 24px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.7)` (light) / `0 30px 70px rgba(0, 0, 0, 0.34), 0 8px 24px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.08)` (dark) — popovers, command palette, and floating menus.

### Named Rules
- **The Opaque Content Rule.** Never apply `backdrop-filter` or semi-transparent backgrounds over the Monaco editor, Muya canvas, Markdown reading body, or search result rows.
- **The Focus-Aware Chrome Rule.** Every accent indicator, glass specular tint, and active-tab border must soften gracefully under `html.window-inactive`.

## Shapes

Use concentric corners as a design guide (`R_inner = max(4px, R_outer - padding)`). Check the component's platform override before choosing a radius.

- **Cross-Platform / Windows 11 Fluent 2:** Crisp, geometric corners—`4px` for micro badges and statusbar buttons, `6px` for toolbar icons, tabs, and inputs, `8px` for cards, menus, and buttons, `10px–12px` for settings panes and dialogs. Rectangular or subtle `3px` scrollbars in editor/Analyse panes; `3px` rounded vertical accent pill (`height: 16px`) on active navigation items.
- **macOS 27 Liquid Glass:** Generous, tactile curvature—`11px` for inputs and icon wells, `12px` for sidebar navigation pills, `16px` for grouped settings cards and popovers, `18px` for primary settings panes, and `999px` full pills for titlebar buttons, segmented controls, switches, and overlay scrollbars (`11px` hit track, `3px` inset pill thumb appearing on hover).
- **Borders.** Use 1px structural dividers. Preserve focus rings and forced-color outlines. Reserve border space so hover does not move adjacent controls.

## Components

### Toolbar & Icon Buttons
- Reuse `.tool-button` (28 × 28px) and `.icon-slot[data-icon]`. `renderIconSlots` resolves names through `lucideIcons` and `iconSvg`. The base SVG is 18px with a 1.9 stroke, sized to 16px in the toolbar. Name the button and hide the decorative SVG from assistive technology.
- **States:** Transparent at rest; `--primary-2` fill + `--primary-3` hairline on hover/active; disabled at `0.46` opacity. On macOS 27, grouped toolbar segments sit inside translucent glass pill clusters; on Windows 11, hover uses subtle neutral control fill (`--surface-3`).
- **Tactile press.** Enabled toolbar buttons scale to 0.95 over 90ms. Reduced motion removes the transform.

### Document Tabs
- Compact horizontal pills (`26px` height, `max-width: min(30vw, 260px)`, `6px` radius) with file-type SVG icon, title, dirty-state dot (`6px` `--primary` circle), and `22 × 22px` close button.
- **Active state.** Use `--surface`, `--line` and a shallow shadow. Windows adds a 2px inset bottom edge in `--chrome-accent`. Dragging shows a 2px insertion bar. `.tabs` uses an 8px gap and `.tabs-list` uses 4px between tabs.
- **Unsaved changes.** `.tab.is-dirty` exchanges the dot for the close button on hover or focus within. Keep the textual state in `renderDocumentStatus` visible independently of the dot.

### Floating Find Dock & Inputs
- The current Find dock occupies a grid row at the top of the editor. The bar starts at 42px and wraps in [narrow editors](#shell-grid-architecture). Closing it releases the row.
- **Inputs.** `#currentFindInput` and `#currentReplaceInput` use `--surface` even when the custom `--input-surface` differs. Both are 30px high with a 6px radius and 1px border. Focus adds a primary border and 2px halo.
- **Search Option Toggles:** `30 × 30px` square icon/glyph toggles (`Aa`, `W`, `.*`, `\n`, selection, wrap, reverse, all-open) directly visible in Notepad++ tradition—never hidden inside submenus.
- **Feedback.** `renderCurrentFindCount` updates the 11px tabular count and rolls changed text on navigation. Navigating a non-empty query with zero hits can nudge the input.
- **Known gap.** `setCurrentFindError` sets `aria-invalid`, the input's `title` and the `.error` class. The later `#currentFindInput:focus` rule overrides the error border and halo. A visible explanation and screen-reader announcement while typing remain unverified.

### Popovers, Menus & Command Palette
- Glass/Acrylic floating surfaces (`16px` radius on macOS, `8–10px` on Windows 11) with `--glass-shadow` and `1px` specular rim.
- **Rows:** `30–34px` height, `7–10px` inner radius, `16–18px` leading icon slot, label, and muted right-aligned shortcut hint (`11–12px`).
- **Entrance / Exit:** Spatial scale + translate (`translateY(-4px) scale(0.98)` → resting in `160–180ms` decelerating curve; exit faster in `110–120ms` using `@starting-style` / `allow-discrete`).

### Switches & Segmented Controls
- Reuse `mountWorkbenchSettings` in [workbenchSettings.ts](crates/otterdive-app/frontend/src/workbenchSettings.ts) for preference rows. Keep the control linked to its label and description, with `role="switch"` and synchronized `aria-checked` on switches. The base switch is 52 × 30px. Platform sizes below apply under `forced-colors: none`.
- **macOS 27 Switch:** `38 × 18px` pill track with elongated `22 × 14px` specular thumb that stretches to `25px` on `:active` press and glides across in `220ms cubic-bezier(.2, .8, .2, 1)`.
- **Windows 11 Switch:** Fluent 2 pill (`40 × 20px`) with crisp circular thumb (`12px` rest → `14px` hover → `17px` wide press) and `1px` neutral border when unchecked.
- **Segmented controls.** Use `syncSlidingIndicator` for Markdown mode and settings. Keep selected state readable when forced colors hide the sliding indicator.

### Signature Components & Semantic Micro-Motion
- **Page-Margin Document Outline (`.document-outline`):** Borderless heading ticks (`32px × 2px`) that scale with a real physics-sampled CSS `linear()` damped spring (`--outline-spring`, `500ms`) on hover and active-section tracking.
- **Semantic Micro-Loaders (`.busy-pill`, `.analyse-run-button.running`, `.boot-splash`):** Prefer minimalist monochrome vector kinetics tailored to text operations over generic rotating rings—streaming text-scan bars for workspace search/Analyse, a brief `stroke-dashoffset` checkmark draw (`240ms`) on save/export completion, and a calm blinking cursor glyph during boot splash.
- **Motion Timing Budget:**
  - Immediate feedback (hover, press, focus): `100–150ms`
  - Routine state change (switch, popover, find dock, tab active): `160–240ms`
  - Spatial continuity (sliding pills, sidebar/dock reveal, theme crossfade): `240–320ms`
  - Authored spring accent (outline mark, nav indicator): `360–500ms` via CSS `linear()` spring
  - Aim for a shorter exit where supported. Overlay CSS currently specifies 110ms exits and 160–180ms entrances.

**Reduced motion.** Pair `prefersReducedMotion()` with the CSS media query. Skip tab movement, counter rolls, nudges and theme reveals while retaining text, focus and selection. Some busy indicators still pulse opacity over 1.4s. `runThemeViewTransition` also applies the theme directly when the WebView lacks transition support.

## Workflows

Use the entry points below in `main.ts`. For actions shared across the menu, palette and keyboard, check `registerAppCommands`, `commandIsAvailable`, [keybindings.ts](crates/otterdive-app/frontend/src/keybindings.ts) and the native macOS menu. Respect remapping and the focused editor.

### Edit and save

- Start with the active tab and document. Single-file mode hides the tree and rail. A collapsed workspace keeps the rail. Resize the Explorer with its separator or Left/Right keys. Check remaining space with both side panes open.
- Keep read-only, saving and unsaved states distinct. `renderBusyStatus` updates the polite `#statusBusy` region. Persistence failures use `#persistenceNotice` with `role="alert"` and a details button. A completion animation alone cannot confirm a write. Preserve the unsaved-close dialog and its cancel path.
- For paged files, retain `#pagedDocumentToolbar`, progress, cancel and read-only cues. `cursorLabel` reports source coordinates while line and character counts explicitly describe the loaded window. Never offer to save that window as the full document.

### Find and compare

- `openCurrentFind` routes the side editor to Monaco actions. In the main editor, `toggleFindOpen` focuses the query. With history closed, Enter and Shift+Enter navigate. Alt+Down opens history. Esc dismisses history before the dock. Preserve IME composition and return focus to the editor on close.
- `renderSearchScopeControls` disables selection-only search across open files and updates labels for bulk actions. `openWorkspaceFind` opens the right sidebar. Preserve progress, cancellation, partial results and skipped reasons. Show replacement previews before applying changes.
- `handleSearchResultKeydown` maps Enter and Space to result activation. `openSearchResult` follows the source location. Reuse `renderPinnedSearchResult` for Search and Analyse snapshots. Keep pinned content separate from the changing active result.

### Markdown and settings

- `setMarkdownEditMode` synchronizes Muya before changing between instant editing, source, split and reading. Preserve location and hide stale floating tools. [documentOutline.ts](crates/otterdive-app/frontend/src/documentOutline.ts) filters visible headings. Up/Down move focus, Enter from the filter opens the first visible heading.
- `openSettingsPage` makes the workspace inert and hidden to assistive technology, blurs cached Muya editors and focuses the close button. Keep the `body:has(#app.settings-open)` rule for floating tools attached outside the workspace. Esc dismisses an open font dropdown first. `closeSettingsPage` restores editor focus. `renderSettingsMenu` limits system integration to Windows in Tauri.
- Base `.settings-row` uses a 34px icon column, flexible label and trailing control with a 12px gap. At container widths up to 640px, wider controls can move below the label. At 480px the gap shrinks to 8px. Keep the caption, value and focus ring visible together.

## Regression checks

Choose the affected flows. These are acceptance steps. Browser fixtures simulate native IPC. Verify OS integration and assistive technology separately on each affected platform.

1. Compare 1440 × 900 and 1024 × 640, then resize the panes. Try long mixed CJK/Latin names and larger fonts. Check tab overflow, Find wrapping, keyboard access to separators and unobstructed caption buttons. On macOS check traffic-light alignment, drag space and native menus.
2. Switch system, light, dark and a custom palette. Check Monaco, Markdown and settings after changing OS appearance. Repeat with reduced motion, high contrast and forced colors where supported. Verify visible focus, accessible names and live announcements. `applyWorkbenchAppearance` passes the screen-reader preference to Monaco. Test Tab focus navigation on each OS. The settings hint says Ctrl/Cmd+M, while Monaco 0.57's `editor.action.toggleTabFocusMode` declares Control+Shift+M on macOS. The effective native shortcut needs verification.
3. On a disposable file, cancel a dirty close and verify the latest edit remains. Test zero hits, all-open scope, workspace cancellation and a pinned result after a new search. Verify source navigation beyond the visible page. Keep focus in Find while entering an invalid regex and check whether the error can be identified without hovering and with a screen reader. Try IME composition, history and successive Esc presses, then check editor focus.
4. With a Markdown selection and a floating menu open, enter settings, change a preference, then return. Verify focus, selection, undo and mode switching. Check outline filtering and split scrolling.

## Do's and Don'ts

### Do:
- **Do** keep the editor canvas opaque, full-bleed, and visible on first paint with no onboarding bloat or empty sidebars when no workspace is open.
- **Do** separate macOS 27 (`.platform-macos`: Liquid Glass floating controls, pill geometry, native menu bar, overlay scrollbars) and Windows 11 (`.platform-windows`: Fluent 2 Mica chrome, Acrylic flyouts, 4–8px crisp geometry, 3px active indicator bars, 46px caption controls).
- **Do** derive secondary, hover, border, and glass colors through `color-mix()` against the 6 base theme tokens so every preset and custom palette remains harmonious.
- **Do** use `font-variant-numeric: tabular-nums` on all counters, line numbers, file sizes, and match ratios.
- **Do** pair every micro-animation with a purposeful `prefers-reduced-motion: reduce` fallback (collapsing spatial motion while keeping opacity/state confirmation legible).
- **Do** keep high-frequency search flags (`Aa`, `W`, `.*`, `\n`, wrap, all-open) one click away in the Find dock.
- **Do** use Lucide inline SVG icons consistently (`14–18px`) with explicit `aria-label` and `title` tooltips.

### Don't:
- **Don't** apply Liquid Glass, Acrylic, or backdrop blur over the editing canvas, Markdown reading surface, or search result lists.
- **Don't** default OtterDive to Dark Mode or treat it as a dark-only neon developer dashboard; light mode ("晨光") is the primary reference surface.
- **Don't** add emojis as UI icons, decorative gradient text, ambient glowing borders, or continuous idle animations when nothing is processing.
- **Don't** animate layout-thrashing properties (`width`, `height`, `top`, `left`, `margin`) on hover or frequent interactions; animate `transform`, `opacity`, `clip-path`, and color/shadow only.
- **Don't** ship instant hard-cut pops for overlays without respecting exit speed, or slow theatrical entrances (>300ms) that make keyboard-driven shortcuts (`Ctrl/Cmd+F`, `Ctrl/Cmd+P`) feel sluggish.
- **Don't** strip dark-mode glass/Acrylic surfaces of subtle top-edge specular separation or allow contrast to drop below 4.5:1.
