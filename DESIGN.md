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

The system balances two first-class desktop citizens without flattening either into generic cross-platform soup. On **macOS 27**, OtterDive adheres to the refined **Liquid Glass** paradigm: translucent, optically calibrated navigation and floating controls hovering above a calm, solid content layer, with native menu bar integration, pill-shaped interactive controls, overlay scrollbars, and damped spring kinematics. On **Windows 11**, OtterDive adheres to **Fluent 2**: calm Mica-inspired layered neutral backdrops for persistent chrome, frosted Acrylic reserved strictly for transient flyouts and command surfaces, crisp 4–8px geometry, Control Elevation Borders, and WinUI-style 3px vertical accent indicators.

Where OtterDive earns memorable personality is through **tactile, semantic micro-motion**—brief, monochrome, instrument-grade vector kinetics (rolling match counters, streaming scan-line loaders that draw into a completion checkmark, sliding mode pills, and damped page-margin outline springs) that clarify state and reward mastery without ever delaying a keystroke.

**Key Characteristics:**
- **Light-First Clarity, Calibrated Dark Parity:** Crisp daylight surfaces (`#FFFFFF` / `#F5F8FC` / `#E8EEF6`) are the default; deep slate-navy Dark Mode (`#121722` / `#1D2431` / `#151B26`) and 8 curated workbench presets preserve exact contrast and legibility.
- **Content Deference:** Zero decorative cards, hero banners, or permanent empty sidebars; single-file launch opens straight into chrome + tabs + full-bleed editor + statusbar.
- **Dual-Platform Native Fidelity:** Explicit `.platform-macos` (macOS 27 Liquid Glass) and `.platform-windows` (Windows 11 Fluent 2) material, geometry, focus-dimming, and caption conventions.
- **Semantic Micro-Motion:** Every animation explains spatial continuity, live progress, or confirmed completion, with full `prefers-reduced-motion` degradation.

## Colors

OtterDive uses a cool, slate-tinted neutral hierarchy anchored by a single high-clarity indigo accent, reserving chromatic color for syntax, search hits, and unmistakable status signals.

### Primary
- **Deep Dive Indigo** (`#3238D8`, light) / **Electric Periwinkle** (`#858BFF`, dark): The sole brand accent (`--primary`). Used for active tab/mode indicators, focused input rings, checked search flags, active outline markers, primary CTA buttons, and dirty-file dots. Derived tint surfaces (`--primary-2` at 9% light / 12% dark, `--primary-3` at 16% light / 22% dark) are always computed via `color-mix()` against `--surface` so custom user themes inherit cohesive tints automatically.

### Neutral (Light — Default "晨光")
- **Mist Backdrop** (`#E8EEF6`, `--bg`): Window canvas and settings stage backdrop.
- **Pure Sheet** (`#FFFFFF`, `--surface` / `--editor`): Primary editing canvas, active tabs, and elevated settings surfaces.
- **Cool Veil** (`#F5F8FC`, `--surface-2` / `--input-surface`): Recessed toolbars, tab strip, statusbar, and text input fills.
- **Ice Tint** (`#EAF0F8`, `--surface-3`): Subtle hover fills for triggers, status actions, and inactive controls.
- **Slate Hairline** (`#D2DCE9`, `--line`) & **Soft Divider** (`#E4EBF4`, `--line-soft`): Crisp 1px structural borders separating chrome panes without heavy boxes.
- **Ink Charcoal** (`#111827`, `--text`), **Slate Graphite** (`#334155`, `--text-2`), **Muted Steel** (`#64748B`, `--text-3`): Three-step typographic ink hierarchy meeting WCAG AA (≥4.5:1) across all opaque and translucent surfaces.

### Neutral (Dark — "夜航")
- **Abyss Backdrop** (`#121722`, `--bg`) & **Deep Editor** (`#151B26`, `--editor`): Low-glare navy-slate canvas tuned for prolonged log and code reading.
- **Hull Surface** (`#1D2431`, `--surface`), **Deck Surface** (`#202838`, `--surface-2`), **Raised Hover** (`#273145`, `--surface-3`): Stepped tonal layering that separates panes cleanly without milky glow.
- **Night Borders** (`#333E52`, `--line`) & (`#263044`, `--line-soft`): Low-contrast structural dividers paired with hairline top highlights (`rgba(255, 255, 255, 0.08)`) on elevated glass/Acrylic overlays.
- **Moonlight Ink** (`#EDF2FB`, `--text`), **Silver Copy** (`#C8D1DF`, `--text-2`), **Subtle Ash** (`#93A0B4`, `--text-3`).

### Semantic & Search Highlight Roles
- **Success Emerald** (`#16A34A` light / `#4ADE80` dark, `--green`): Saved confirmations, valid checks, and completion ticks.
- **Match Amber** (`#F59E0B` light / `#FBBF24` dark, `--amber`): Inline search match tint (`30%` opacity), read-only warnings, and Analyse bookmark glyphs.
- **Signal Crimson** (`#D92D20` light / `#F87171` dark, `--danger`): Destructive actions, regex errors, unsaved-data warnings, and close hover states (Windows 11 close button uses native `#C42B1C`).

### Named Rules
- **The One Accent Rule.** Primary indigo (`--primary`) appears only on active selection, keyboard focus, primary actions, and current-hit markers—never as decorative panel fills.
- **The Live Theme Derivation Rule.** All hover tints, borders, and glass mixes must derive from `--bg`, `--surface`, `--input-surface`, `--editor`, `--text`, and `--primary` via `color-mix()` so all 8 theme presets and custom 6-color palettes stay harmonised.
- **The High-Contrast Override Rule.** Under `.high-contrast` or `forced-colors`, `--line` and `--line-soft` collapse to `currentColor`, `--text-2`/`--text-3` promote to `--text`, and `backdrop-filter` is disabled.

## Typography

**UI Font (Windows / Cross-Platform):** `"Inter", "Segoe UI Variable", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif` (on macOS, system UI preset prefers `-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC"`).
**Editor / Mono Font:** `"Cascadia Code", "Cascadia Mono", Consolas, "Microsoft YaHei UI", monospace` (user-selectable presets include JetBrains Mono, Fira Code, Consolas, SF Mono).

**Character:** Compact, crisp, and engineered for mixed CJK + Latin technical prose. UI chrome stays tight and scannable while Markdown reading and Monaco editing maintain generous line rhythm (`1.6–1.7`).

### Hierarchy
- **Headline** (`600`, `18px`, `1.2`): Settings section headings and major panel headers.
- **Title** (`600`, `16px–17px`, `1.3`): Settings sidebar header and modal/dialog titles.
- **Body** (`400`, `14px`, `1.5`): Base UI copy, settings descriptions, and dialog prose (Markdown reading body uses configurable `1.7` line-height and `1em` paragraph spacing).
- **Control** (`500`, `12px`, `1.4`): Menu triggers, toolbar tooltips, tab titles, statusbar items, tree entries, and compact inputs.
- **Label / Meta** (`600`, `10px–11px`, `1.3`): Section kickers, keyboard shortcut hints, line/column readouts, match counts, and search previews.
- **Code / Log** (`400`, `13px` default configurable, `1.6`): Monaco editor, Analyse result viewer, and search preview snippets.

### Named Rules
- **The Tabular Numerals Rule.** Every live-updating number—line/column counters, byte sizes, word counts, search hit ratios (`3 / 128`), and image scale percentages—must use `font-variant-numeric: tabular-nums` so digits never jitter horizontally during scrolling or stepping.
- **The Zero-Truncation-Surprise Rule.** File names, paths, and search previews always set `min-width: 0` with `text-overflow: ellipsis` inside flex/grid tracks and expose full paths via `title` tooltip.

## Layout

OtterDive uses a deterministic CSS Grid workbench shell (`#app`) with zero dead space. Minimum window size is `1024 × 640px` (default `1440 × 900px`).

### Shell Grid Architecture
- **Windows 11 / Linux (6 rows):**
  1. Custom Titlebar (`40px`): App brand, horizontal menu bar (`文件`/`编辑`/`查找`/`视图`), drag zone, update anchor, theme/settings controls, and Windows 11 Fluent caption buttons (`46px` wide).
  2. Primary Toolbar (`42px`): Grouped icon-only quick actions (`28 × 28px`) separated by `1px × 20px` hairlines, contextual Markdown mode switcher, and right-sidebar toggle.
  3. Tab Bar (`34px`): Horizontal document tabs with adaptive left/right scroll & overflow popover.
  4. Main Workspace (`minmax(0, 1fr)`): Single-file mode renders full-bleed `#documentView` with no empty sidebar. Opening a workspace reveals the `44px` Activity Rail + resizable Explorer (`272px` default, `180–640px` range, `6px` drag handle). Right Search/Analyse sidebar (`420px`) opens only on demand.
  5. Bottom Results Dock (`0` collapsed, `280px` default resizable when active): Shared tabbed dock for Search Results, Replace Preview, Pinned Comparisons, and Analyse output.
  6. Status Bar (`30px`): Interactive Language / Encoding / Line-Ending selectors on the left; live busy pill, cursor coordinates, selection/document stats on the right.
- **macOS 27 (5 rows):**
  - Native macOS menu bar replaces the in-window menu strip; custom `.titlebar` is hidden.
  - Row 1 becomes a unified `48px` translucent toolbar (`padding-left: 88px` to clear native traffic-light controls), preserving vertical space for the editor.
- **Page-Margin Document Outline:** Lives inside `#documentView` sharing the exact editor canvas background (`--editor`), with zero panel border or chrome box—pure typographic navigation that expands on hover or stays pinned.
- **Responsive Breakpoints:**
  - `≤1320px`: Compact find query inputs (`260px` / `180px`) and hide inline search-mode radio strip.
  - `≤1120px`: Hide secondary find toggles into right sidebar.
  - `≤980px`: Full-bleed Markdown preview padding (`18px 22px 34px`).
  - `≤900px`: Tighten dialog padding (`14px`) and allow narrower side panes (`200px`).

## Elevation & Depth

OtterDive follows a strict **Two-Tier Material Split**: the primary document canvas is always **opaque and grounded**, while floating navigation, popovers, command palettes, and transient overlays carry platform-native optical depth.

### Platform Material System
- **macOS 27 — Calibrated Liquid Glass (`.platform-macos`):**
  - **Floating Controls & Navigation Only:** Unified toolbar, floating Find dock, popovers, context menus, command palette, and Settings panes use translucent glass (`backdrop-filter: blur(22px–32px) saturate(1.36–1.6)`) with a crisp hairline specular rim (`inset 0 1px 0 var(--glass-row-glint)`) and optical border (`--macos-glass-stroke`).
  - **Calibrated Dark Glass:** Dark Mode must never fall back to completely flat opaque rectangles with missing separation; instead use smoked translucent glass (`rgba(29, 36, 49, 0.78–0.86)`) with subtle top specular hairline (`rgba(255, 255, 255, 0.08)`) and restrained ambient shadow so legibility stays crisp.
  - **Content Layer Immunity:** Monaco editor, Muya WYSIWYG, Markdown preview, and Analyse results remain 100% opaque (`--editor` / `--surface`)—Liquid Glass never coats editable text.
- **Windows 11 — Fluent 2 Mica & Acrylic (`.platform-windows`):**
  - **Mica / MicaAlt Chrome:** Titlebar, tab strip, and settings backdrop adopt subtle low-frequency tinted neutral hierarchy (`--bg` / `--surface-2`) with clean `1px` structural hairlines and Fluent Control Elevation Borders (slightly darker bottom edge in light mode, brighter top edge in dark mode).
  - **Acrylic Transient Flyouts:** Context menus, popovers, command palette, and find history use frosted Acrylic (`blur(24px) saturate(1.25)` + `1px` crisp stroke + grounded ambient shadow).
- **Window Focus Signaling (`html.window-inactive`):**
  - When the window loses OS focus, both platforms subtly desaturate chrome accents, soften toolbar/tab icon contrast (`opacity: 0.72`), thin scrollbars (`6px` / `4px`), and relax glass/Mica tinting so active vs background windows are unmistakable at a glance.

### Shadow Vocabulary
- **Control Lift (`--shadow-control`):** `0 1px 2px rgba(15, 23, 42, 0.07)` — active tabs and active segmented pills.
- **Card / Surface (`--shadow-surface`):** `0 10px 26px rgba(15, 23, 42, 0.06)` — settings groups and theme cards (light mode).
- **Dialog Elevation (`--shadow`):** `0 18px 52px rgba(15, 23, 42, 0.16)` (light) / `0 20px 58px rgba(0, 0, 0, 0.28)` (dark) — modal confirmations and workbench dialogs.
- **Glass Overlay (`--glass-shadow`):** `0 28px 68px rgba(15, 23, 42, 0.16), 0 8px 24px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.7)` (light) / `0 30px 70px rgba(0, 0, 0, 0.34), 0 8px 24px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.08)` (dark) — popovers, command palette, and floating menus.

### Named Rules
- **The Opaque Content Rule.** Never apply `backdrop-filter` or semi-transparent backgrounds over the Monaco editor, Muya canvas, Markdown reading body, or search result rows.
- **The Focus-Aware Chrome Rule.** Every accent indicator, glass specular tint, and active-tab border must soften gracefully under `html.window-inactive`.

## Shapes

OtterDive enforces **concentric corner geometry** (`R_inner = max(4px, R_outer - padding)`) with deliberate platform-native curvature:

- **Cross-Platform / Windows 11 Fluent 2:** Crisp, geometric corners—`4px` for micro badges and statusbar buttons, `6px` for toolbar icons, tabs, and inputs, `8px` for cards, menus, and buttons, `10px–12px` for settings panes and dialogs. Rectangular or subtle `3px` scrollbars in editor/Analyse panes; `3px` rounded vertical accent pill (`height: 16px`) on active navigation items.
- **macOS 27 Liquid Glass:** Generous, tactile curvature—`11px` for inputs and icon wells, `12px` for sidebar navigation pills, `16px` for grouped settings cards and popovers, `18px` for primary settings panes, and `999px` full pills for titlebar buttons, segmented controls, switches, and overlay scrollbars (`11px` hit track, `3px` inset pill thumb appearing on hover).
- **Borders:** Always `1px solid` (never thick 2px outlines except high-contrast focus rings). Interactive hover states reveal subtle borders rather than shifting layout dimensions.

## Components

### Toolbar & Icon Buttons
- Compact, zero-noise quick-action triggers (`28 × 28px` with `16 × 16px` Lucide stroke icons, `stroke-width: 1.75–1.8`).
- **States:** Transparent at rest; `--primary-2` fill + `--primary-3` hairline on hover/active; disabled at `0.46` opacity. On macOS 27, grouped toolbar segments sit inside translucent glass pill clusters; on Windows 11, hover uses subtle neutral control fill (`--surface-3`).
- **Tactile Press:** Active press applies subtle `scale(0.96)` (90ms) without shifting sibling layout.

### Document Tabs
- Compact horizontal pills (`26px` height, `max-width: min(30vw, 260px)`, `6px` radius) with file-type SVG icon, title, dirty-state dot (`6px` `--primary` circle), and `22 × 22px` close button.
- **Active State:** Elevated `--surface` fill with `--line` border and subtle lift shadow (Windows 11 adds a `2px` bottom/top `--primary` accent indicator). Dragging shows a `2px` `--primary` insertion bar with smooth neighbor transition.
- **Micro-Detail:** Dirty dot crossfades cleanly with the close `×` on hover (or pulses gently out when saved).

### Floating Find Dock & Inputs
- Compact single-row search bar (`42px` height) tucked cleanly at the top of the editor—never permanently occupying screen real estate when closed.
- **Inputs:** `30px` height (`34–36px` in dialogs/command palette), `6px` radius (`11px` on macOS settings), `1px solid var(--line)`, focusing with `--primary` border + `2–3px` `color-mix()` focus halo.
- **Search Option Toggles:** `30 × 30px` square icon/glyph toggles (`Aa`, `W`, `.*`, `\n`, selection, wrap, reverse, all-open) directly visible in Notepad++ tradition—never hidden inside submenus.
- **Micro-Detail:** Match counter (`#currentFindCount`) uses `tabular-nums` with vertical digit micro-roll on navigation; pressing Enter on `0 个结果` triggers a gentle `±3px` 2-cycle horizontal damped nudge.

### Popovers, Menus & Command Palette
- Glass/Acrylic floating surfaces (`16px` radius on macOS, `8–10px` on Windows 11) with `--glass-shadow` and `1px` specular rim.
- **Rows:** `30–34px` height, `7–10px` inner radius, `16–18px` leading icon slot, label, and muted right-aligned shortcut hint (`11–12px`).
- **Entrance / Exit:** Spatial scale + translate (`translateY(-4px) scale(0.98)` → resting in `160–180ms` decelerating curve; exit faster in `110–120ms` using `@starting-style` / `allow-discrete`).

### Switches & Segmented Controls
- **macOS 27 Switch:** `38 × 18px` pill track with elongated `22 × 14px` specular thumb that stretches to `25px` on `:active` press and glides across in `220ms cubic-bezier(.2, .8, .2, 1)`.
- **Windows 11 Switch:** Fluent 2 pill (`40 × 20px`) with crisp circular thumb (`12px` rest → `14px` hover → `17px` wide press) and `1px` neutral border when unchecked.
- **Segmented Controls (Markdown Mode & Settings):** Use a shared sliding active pill (`--outline-spring` or damped `240ms cubic-bezier(0.22, 1, 0.36, 1)`) rather than hard color snapping.

### Signature Components & Semantic Micro-Motion
- **Page-Margin Document Outline (`.document-outline`):** Borderless heading ticks (`32px × 2px`) that scale with a real physics-sampled CSS `linear()` damped spring (`--outline-spring`, `500ms`) on hover and active-section tracking.
- **Semantic Micro-Loaders (`.busy-pill`, `.analyse-run-button.running`, `.boot-splash`):** Prefer minimalist monochrome vector kinetics tailored to text operations over generic rotating rings—streaming text-scan bars for workspace search/Analyse, a brief `stroke-dashoffset` checkmark draw (`240ms`) on save/export completion, and a calm blinking cursor glyph during boot splash.
- **Motion Timing Budget:**
  - Immediate feedback (hover, press, focus): `100–150ms`
  - Routine state change (switch, popover, find dock, tab active): `160–240ms`
  - Spatial continuity (sliding pills, sidebar/dock reveal, theme crossfade): `240–320ms`
  - Authored spring accent (outline mark, nav indicator): `360–500ms` via CSS `linear()` spring
  - Exit transitions are always ~30% faster than entrances.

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
