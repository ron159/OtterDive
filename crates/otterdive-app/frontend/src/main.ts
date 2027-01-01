import { bindMarkdownSectionView } from "./markdownSectionView";
import {
  applyPlatformClasses, bootCursorGlyphSvg, captureTabRects, observeSlidingIndicator, playTabFlip,
  prefersReducedMotion, resolveUiPlatform, runThemeViewTransition, semanticCheckmarkSvg,
  semanticScanBarsSvg, syncSlidingIndicator, triggerNoMatchNudge, triggerTransientClass, updateOdometerText,
} from "./uiMotion";
import { createTextBuffer } from "monaco-editor/editor/common/model/textModel";
import { Searcher, SearchParams, TextModelSearch } from "monaco-editor/editor/common/model/textModelSearch";
import { mountVirtualRows } from "./virtualRows";
import { utf8Size } from "./utf8Offsets";
import { PagedDocumentController, pageLocalPosition, type PageTarget } from "./pagedDocument";
import { regexReplacementAt } from "./searchReplacement";
import { firstMatchAtLine, singleLineMatches } from "./searchMatches";
import { textSpacingEdits } from "./textSpacing";
import { ReadingAnnotationPanel } from "./readingAnnotationPanel";
import { revealReadingMatch } from "./readingSearch";
import { captureReadingScroll, installReadingSections, readingSearchScope, restoreReadingScroll, revealReadingSections } from "./readingSections";
import { moveReadingBookmarks, normalizeReadingBookmarks, type ReadingBookmarks } from "./readingBookmarks";
import "./readingBookmarks.css";
import { MarkdownReferencePanel } from "./markdownReferencePanel";
import { comparablePath, readLinkTarget, registerMarkdownLinkCompletions, checkMarkdownLinks } from "./markdownLinkTools";
import { bindMarkdownLinkPopover, markdownPopoverCharacterLimit } from "./markdownLinkPopover";
import type { FileChunk } from "./logViewerState";
import { normalizeWorkbenchPreferences, markdownExtensionPreferences, type WorkbenchPreferences } from "./workbenchPreferences";
import { mountWorkbenchSettings, syncWorkbenchSettings } from "./workbenchSettings";
import { bindMarkdownDiagramActions } from "./markdownDiagramActions";
import { isMarkdownFilePath, resolveMarkdownResource, relativeMarkdownResource, splitMarkdownLink } from "./markdownPaths";
import { applyImageMigrations, markdownImageReferences, type ImageMigration } from "./markdownImages";
import { writingSummary } from "./writingStats";
import { THEME_PRESETS, resolveThemePalette, matchingThemePreset, normalizeThemeColor, normalizeThemeOverrides, customEditorThemeColors, type ThemeMode, type ThemeColorKey, type ThemePalette, type ThemeOverrides } from "./themePresets";
import { mapScrollPosition } from "./scrollSync";
import { findMarkdownAnchor, sourceSelectionToMarkdownCursor, markdownCursorToSourceSelection, captureMarkdownScrollAnchor, restoreMarkdownScrollAnchor, MarkdownHistory, normalizeMarkdownLocations, type MarkdownScrollAnchor, type MarkdownDocumentLocation, type MarkdownHistoryEntry } from "./markdownNavigation";
import { documentOutlineLayout, filterOutlineRows, handleOutlineNavigationKey, restoreOutlinePreferences, outlineHeadingSelector, outlineHeadingOffset, retainedOutlineNavigation } from "./documentOutline";
import { exportResultRows, type ResultRow, type AnalysisStep } from "./resultAnalysis";
import { appendPinnedResults, removePinnedResult, type PinnedResult, type PinnedResultInput } from "./pinnedSearchResult";
import { Channel, convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  ArrowUpFromLine,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Binary,
  Bold,
  Braces,
  CaseLower,
  CaseUpper,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleX,
  ClipboardCopy,
  ClipboardPaste,
  Columns2,
  Command,
  Code2,
  Copy,
  Download,
  Edit3,
  Eraser,
  ExternalLink,
  File,
  FileCode2,
  FilePlus2,
  FileSearch,
  FileText,
  Files,
  FolderOpen,
  FolderPlus,
  FolderTree,
  FolderX,
  Highlighter,
  History,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Image,
  Info,
  Italic,
  Link2,
  List,
  ListChecks,
  ListFilter,
  ListPlus,
  ListOrdered,
  ListRestart,
  ListTree,
  LoaderCircle,
  Map,
  Maximize2,
  MessageSquare,
  Minus,
  Moon,
  MonitorCog,
  MousePointerClick,
  NotebookPen,
  PanelLeftClose,
  PanelRightClose,
  PanelRightOpen,
  Pilcrow,
  Pin,
  Printer,
  Redo2,
  RefreshCw,
  Replace,
  ReplaceAll,
  Repeat2,
  Quote,
  Save,
  SaveAll,
  SavePlus,
  Search,
  Scissors,
  SeparatorHorizontal,
  Settings,
  ShieldCheck,
  Sigma,
  SquareDashedMousePointer,
  Star,
  Sun,
  Table2,
  Type,
  Undo2,
  Trash2,
  WrapText,
  X,
  ZoomIn,
  ZoomOut,
  createElement as createLucideElement,
  type IconNode,
} from "lucide";
import type {
  MarkdownEditorBridge,
  MarkdownEditorSessionState,
  MarkdownSearchMatch,
  MarkdownSearchOptions,
} from "./markdownEditor";
import {
  KEYMAP_PROFILE_LABELS,
  ariaKeyShortcut,
  bindingLabel,
  bindingStartsWith,
  commandBindings,
  isInputMethodComposing,
  isKeymapProfile,
  keyboardEventStroke,
  normalizeBinding,
  resolveKeymapProfile,
  type KeybindingOverrides,
  type KeymapProfile,
} from "./keybindings";
import {
  PINNED_LANGUAGES,
  languageFromFilePath as resolveLanguageFromFilePath,
  languageWithOverride,
  suggestLanguageFromContent,
  type LanguageEntry,
} from "./languageSupport";
import {
  DPRINT_LANGUAGES,
  formatterFilePath,
  preserveTrailingNewline,
  supportsDprintLanguage,
} from "./formatterSupport";
import {
  createAnalysePanel,
  type AnalysePanelController,
  type AnalysePanelSettings,
} from "./analysePanel";
import { mapWithConcurrency, type BatchResult } from "./openBatch";
import { finishOpenPerformance, startOpenPerformance } from "./openPerformance";
import {
  addSearchResultHistory,
  toggleSearchResultHistory,
  type SearchResultHistoryEntry,
} from "./searchResultHistory";
import {
  createMarkdownHtmlExport,
  createMarkdownPdfExport,
  markdownPdfFileName,
  printMarkdownDocument,
} from "./markdownPrint";
import * as monaco from "monaco-editor/editor";
import editorWorker from "monaco-editor/editor/editor.worker?worker";
import jsonWorker from "monaco-editor/languages/features/json/json.worker?worker";
import cssWorker from "monaco-editor/languages/features/css/css.worker?worker";
import htmlWorker from "monaco-editor/languages/features/html/html.worker?worker";
import tsWorker from "monaco-editor/languages/features/typescript/ts.worker?worker";
import "monaco-editor/languages/definitions/register.all";
import {
  conf as markdownConfiguration,
  language as markdownTokens,
} from "monaco-editor/languages/definitions/markdown/markdown";
// Language workers load these contributions too; register their services before creating an editor.
import "monaco-editor/features/register.all";
import "monaco-editor/languages/features/css/register";
import "monaco-editor/languages/features/html/register";
import "monaco-editor/languages/features/json/register";
import "monaco-editor/languages/features/typescript/register";
import "./styles.css";

type EncodingLabel =
  | "ANSI"
  | "GBK" | "Big5" | "Shift-JIS" | "Windows-1252"
  | "UTF-8"
  | "UTF-8-BOM"
  | "UTF-16 Big Endian"
  | "UTF-16 Little Endian";

interface DocumentDto {
  decodeHadErrors?: boolean;
  diskRevision?: string | null;
  title: string;
  path?: string | null;
  text: string;
  encoding: EncodingLabel;
  lineEnding: string;
  fileSize: number;
  readOnly: boolean;
  readOnlyReason?: string | null;
  language: string;
  largeFile: boolean;
  paged?: boolean;
}

interface TreeItemDto {
  path: string;
  name: string;
  depth: number;
  isDir: boolean;
}

interface WorkspaceDto {
  root: string;
  name: string;
  items: TreeItemDto[];
}

interface WorkspaceMutationDto {
  workspace: WorkspaceDto;
  path?: string | null;
}

interface StartupArgsDto {
  files: string[];
  directories: string[];
}

interface ShellIntegrationStatusDto {
  supported: boolean;
  enabled: boolean;
  label: string;
  detail: string;
}

interface TextMatchDto {
  start: number;
  end: number;
  line: number;
  column: number;
  lineText: string;
  matchedText: string;
  previewStartColumn?: number;
  endPosition?: [number, number];
}

interface FileHitDto {
  path: string;
  fileName: string;
  encoding: string;
  matches: TextMatchDto[];
}

interface SearchReportDto {
  hits: FileHitDto[];
  skipped: string[];
  total: number;
  cancelled?: boolean;
  truncated?: boolean;
  error?: string;
  filesScanned?: number;
  elapsedMs?: number;
}

interface SearchEvent {
  report: SearchReportDto;
  done: boolean;
  cancelled: boolean;
  truncated: boolean;
  error?: string;
}

interface ReplacePreviewDto {
  previewId: string;
  hasAmbiguousGroup?: boolean;
  items: FileReplacePreviewDto[];
  skipped: string[];
  total: number;
}

interface FileReplacePreviewDto {
  writeStatus?: string;
  fileId: number;
  path: string;
  fileName: string;
  encoding: string;
  count: number;
  matches: Array<TextMatchDto & { matchId: number; replacementText: string }>;
}

interface OpenDocument extends DocumentDto {
  markdownEditMode: MarkdownEditMode;
  collapsedMarkdownHeadings?: Set<string>;
  sourceEncoding?: EncodingLabel;
  languageDetectionChecked?: boolean;
  externalRevision?: string;
  saving?: boolean;
  pendingSavePath?: string;
  id: number;
  draftId?: string;
  creationIntent?: "default" | "explicit";
  skipSessionRestore?: boolean;
  origin: DocumentOrigin;
  model: monaco.editor.ITextModel | null;
  dirty: boolean;
  metadataDirty: boolean;
  savedText: string;
  savedAlternativeVersionId: number;
  languageOverride?: string;
  viewState?: monaco.editor.ICodeEditorViewState;
  encodingStatus: "编码已识别" | "重新解释" | "转换待保存";
}

interface ClosedDocumentSnapshot extends DocumentDto {
  markdownEditMode: MarkdownEditMode;
  sourceEncoding?: EncodingLabel;
  externalRevision?: string;
  draftId?: string;
  creationIntent?: "default" | "explicit";
  dirty: boolean;
  metadataDirty: boolean;
  encodingStatus: OpenDocument["encodingStatus"];
  savedText: string;
  languageOverride?: string;
  origin: DocumentOrigin;
  viewState?: monaco.editor.ICodeEditorViewState;
}

type CommandCategory = "文件" | "标签" | "编辑" | "选择" | "查找" | "Analyse" | "导航" | "视图" | "书签" | "Markdown";

const KEYBINDING_CATEGORY_ORDER: CommandCategory[] = ["文件", "标签", "编辑", "选择", "查找", "Analyse", "导航", "视图", "书签", "Markdown"];
const KEYBINDING_CATEGORY_ICONS: Record<CommandCategory, string> = {
  "文件": "FileText",
  "标签": "Files",
  "编辑": "Edit3",
  "选择": "MousePointerClick",
  "查找": "Search",
  "Analyse": "Search",
  "导航": "Map",
  "视图": "MonitorCog",
  "书签": "NotebookPen",
  "Markdown": "FileCode2",
};

interface AppCommand {
  id: string;
  title: string;
  category: CommandCategory;
  run: () => void | Promise<void>;
  enabled?: () => boolean;
  when?: () => boolean;
  allowInInput?: boolean;
  priority?: number;
}

interface FormatWorkerResponse {
  id: number;
  text?: string;
  error?: string;
}

interface DraftDocumentSnapshot {
  id: string;
  creationIntent?: "default" | "explicit";
  title: string;
  text: string;
  encoding: EncodingLabel;
  lineEnding: string;
  language: string;
  languageOverride?: string;
  savedText: string;
  dirty: boolean;
}

interface SessionSnapshot {
  workbenchPreferences?: WorkbenchPreferences;
  version: number;
  openFiles: string[];
  draftDocuments: DraftDocumentSnapshot[];
  documentOrigins: Record<string, DocumentOrigin>;
  documentLanguageOverrides?: Record<string, string>;
  documentViews: Record<string, monaco.editor.ICodeEditorViewState>;
  markdownLocations?: Record<string, MarkdownDocumentLocation>;
  documentMarkdownModes?: Record<string, MarkdownEditMode>;
  readingBookmarks?: ReadingBookmarks;
  recentFiles: string[];
  recentWorkspaces: string[];
  analyseRecentProfiles?: string[];
  analyseSettings?: Partial<AnalysePanelSettings>;
  workspaceRoot: string | null;
  workMode: WorkMode;
  showDirectory: boolean;
  collapsedDirs: string[];
  activePath: string | null;
  activeDraftId: string | null;
  darkMode: boolean;
  themePreference: ThemePreference;
  themeOverrides?: ThemeOverrides;
  contextMenuEnabled?: boolean;
  defaultAppCandidateEnabled?: boolean;
  rightSidebarOpen: boolean;
  rightTool: RightTool | "outline";
  outlineOpen?: boolean;
  outlinePosition?: "left" | "right";
  outlineDisplayMode?: "hover" | "always";
  rightSidebarWidth: number;
  bottomResultsHeight?: number;
  explorerWidth?: number;
  markdownPreviewWidth?: number;
  treeScrollTop: number;
  markdownEditMode: MarkdownEditMode;
  markdownContentWidth: MarkdownContentWidth;
  doubleClickDocumentType?: DoubleClickDocumentType;
  missingFileBehavior?: MissingFileBehavior;
  documentOrder?: string[];
  showMarkdownPreview?: boolean;
  markdownPreviewPreferenceSet?: boolean;
  searchHistory: string[];
  replaceHistory: string[];
  searchFavorites: string[];
  findView: FindView;
  searchMode: SearchMode;
  wordWrap: boolean;
  minimap: boolean;
  smoothCaretAnimation: boolean;
  renderWhitespace: RenderWhitespaceMode;
  autoSaveDelaySeconds: number;
  fontSize: number;
  shellFontMode: FontMode;
  shellFontPreset: ShellFontPreset;
  shellFontCustom: string;
  shellFontSize: number;
  editorFontMode: FontMode;
  editorFontPreset: EditorFontPreset;
  editorFontCustom: string;
  keymapProfile: KeymapProfile;
  keybindingOverrides: KeybindingOverrides;
  bookmarks: Record<string, number[]>;
  matchCase: boolean;
  wholeWord: boolean;
  reverseSearch: boolean;
  wrapSearch: boolean;
  searchSelection: boolean;
  searchAllOpenFiles?: boolean;
  recursive: boolean;
  includeHidden: boolean;
  fileGlob: string;
  skipDirs: string;
}

declare global {
  interface Window {
    MonacoEnvironment: monaco.Environment;
  }
}

window.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === "json") return new jsonWorker();
    if (label === "css" || label === "scss" || label === "less") return new cssWorker();
    if (label === "html" || label === "handlebars" || label === "razor") return new htmlWorker();
    if (label === "typescript" || label === "javascript") return new tsWorker();
    return new editorWorker();
  },
};

type MonacoLanguage = ReturnType<typeof monaco.languages.getLanguages>[number];

let cachedLanguageOptions: LanguageEntry[] | null = null;

function languageOptions(): LanguageEntry[] {
  if (cachedLanguageOptions) return cachedLanguageOptions;
  const pinnedIds = new Set(PINNED_LANGUAGES.map(([id]) => id));
  const discovered = monaco.languages
    .getLanguages()
    .filter((language) => !pinnedIds.has(language.id))
    .map((language) => [language.id, languageLabelFromRegistry(language), languageHintFromRegistry(language)] as const)
    .sort((a, b) => a[1].localeCompare(b[1], "en"));
  cachedLanguageOptions = [...PINNED_LANGUAGES, ...discovered];
  return cachedLanguageOptions;
}

function languageLabelFromRegistry(language: MonacoLanguage) {
  return language.aliases?.[0] ?? humanizeLanguageId(language.id);
}

function languageHintFromRegistry(language: MonacoLanguage) {
  const extensions = language.extensions?.map((extension) => extension.replace(/^\./, "")).filter(Boolean) ?? [];
  if (extensions.length > 0) return extensions.slice(0, 4).join(", ");
  return language.id;
}

function humanizeLanguageId(id: string) {
  return id
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

const encodings: EncodingLabel[] = [
  "GBK", "Big5", "Shift-JIS", "Windows-1252",
  "UTF-8",
  "UTF-8-BOM",
  "UTF-16 Big Endian",
  "UTF-16 Little Endian",
];

type SearchMode = "literal" | "extended" | "regex";
type WorkMode = "single" | "workspace";
type MarkdownEditMode = MarkdownDocumentLocation["mode"];
type MarkdownContentWidth = "typora" | "compact" | "wide" | "full";
type DoubleClickDocumentType = "txt" | "md";
type MissingFileBehavior = "keep" | "close";
type DocumentOrigin = "standalone" | "workspace";
type FindView = "find" | "replace" | "workspace-find" | "workspace-replace";
type RightTool = "search" | "analyse";
type BottomResultTool = "search" | "analyse" | "references";
type SearchScope = "current" | "open" | "workspace";
type FindDirection = "up" | "down" | "none";
type WorkspaceSearchStatus = "idle" | "searching" | "previewing" | "applying" | "error";
type WorkspaceSearchAction = "search" | "preview" | "apply";
type RenderWhitespaceMode = "none" | "selection" | "all";
type ThemePreference = "system" | ThemeMode;
type SettingsSection = "markdown" | "appearance" | "editor" | "keybindings" | "workspace" | "system" | "search" | "about";
type AppUpdateStatus = "idle" | "checking" | "latest" | "available" | "installing" | "failed" | "unsupported";
type HorizontalResizeState = {
  pointerId: number;
  frameId: number;
  latestClientX: number;
  anchorX: number;
  maxWidth: number;
};
type VerticalResizeState = {
  pointerId: number;
  frameId: number;
  latestClientY: number;
  anchorY: number;
  maxHeight: number;
};
type FontMode = "preset" | "custom";
type ShellFontPreset = "system" | "segoe" | "yahei" | "dengxian" | "sourceHanSans" | "misans";
type EditorFontPreset = "cascadia" | "jetbrains" | "consolas" | "firaCode" | "sourceCodePro";
type TreeIconShape =
  | "archive"
  | "code"
  | "config"
  | "database"
  | "document"
  | "folder"
  | "image"
  | "key"
  | "log"
  | "markdown"
  | "package"
  | "script"
  | "style";

interface TreeIconDescriptor {
  accent: string;
  label?: string;
  shape: TreeIconShape;
  tone: string;
}

const defaultTreeFolderIcon: TreeIconDescriptor = {
  accent: "#f4b940",
  shape: "folder",
  tone: "#f8d56f",
};

const defaultTreeFileIcon: TreeIconDescriptor = {
  accent: "#94a3b8",
  shape: "document",
  tone: "#f8fafc",
};

const treeFolderIcons: Record<string, TreeIconDescriptor> = {
  ".config": treeFolder("#38bdf8", "#93c5fd"),
  ".github": treeFolder("#475569", "#cbd5e1"),
  ".git": treeFolder("#f05032", "#fca5a5"),
  ".idea": treeFolder("#a855f7", "#e9d5ff"),
  ".ssh": treeFolder("#64748b", "#cbd5e1"),
  ".vscode": treeFolder("#0ea5e9", "#bae6fd"),
  "api": treeFolder("#0f766e", "#99f6e4"),
  "assets": treeFolder("#ec4899", "#fbcfe8"),
  "backend": treeFolder("#0f766e", "#99f6e4"),
  "bin": treeFolder("#475569", "#cbd5e1"),
  "boot": treeFolder("#f59e0b", "#fde68a"),
  "build": treeFolder("#8b5cf6", "#ddd6fe"),
  "client": treeFolder("#2563eb", "#bfdbfe"),
  "config": treeFolder("#38bdf8", "#93c5fd"),
  "coverage": treeFolder("#16a34a", "#bbf7d0"),
  "dev": treeFolder("#64748b", "#cbd5e1"),
  "dist": treeFolder("#8b5cf6", "#ddd6fe"),
  "docs": treeFolder("#3b82f6", "#bfdbfe"),
  "etc": treeFolder("#64748b", "#cbd5e1"),
  "frontend": treeFolder("#2563eb", "#bfdbfe"),
  "home": treeFolder("#22c55e", "#bbf7d0"),
  "images": treeFolder("#ec4899", "#fbcfe8"),
  "lib": treeFolder("#7c3aed", "#ddd6fe"),
  "logs": treeFolder("#475569", "#cbd5e1"),
  "media": treeFolder("#ec4899", "#fbcfe8"),
  "mnt": treeFolder("#14b8a6", "#99f6e4"),
  "node_modules": treeFolder("#539e43", "#c7f0c2"),
  "opt": treeFolder("#f59e0b", "#fde68a"),
  "public": treeFolder("#14b8a6", "#99f6e4"),
  "root": treeFolder("#f97316", "#fed7aa"),
  "scripts": treeFolder("#0284c7", "#bae6fd"),
  "server": treeFolder("#0f766e", "#99f6e4"),
  "src": treeFolder("#2563eb", "#bfdbfe"),
  "target": treeFolder("#b45309", "#fed7aa"),
  "test": treeFolder("#16a34a", "#bbf7d0"),
  "tests": treeFolder("#16a34a", "#bbf7d0"),
  "tmp": treeFolder("#fbbf24", "#fde68a"),
  "var": treeFolder("#a855f7", "#e9d5ff"),
  "vendor": treeFolder("#7c3aed", "#ddd6fe"),
};

const treeFileNameIcons: Record<string, TreeIconDescriptor> = {
  ".env": { accent: "#16a34a", label: "ENV", shape: "config", tone: "#dcfce7" },
  ".dockerignore": { accent: "#2496ed", label: "D", shape: "config", tone: "#dbeafe" },
  ".editorconfig": { accent: "#475569", label: "EC", shape: "config", tone: "#e2e8f0" },
  ".eslintignore": { accent: "#4b32c3", label: "E", shape: "config", tone: "#ede9fe" },
  ".eslintrc": { accent: "#4b32c3", label: "E", shape: "config", tone: "#ede9fe" },
  ".eslintrc.json": { accent: "#4b32c3", label: "E", shape: "config", tone: "#ede9fe" },
  ".gitignore": { accent: "#f05032", label: "G", shape: "config", tone: "#fee2e2" },
  ".gitmodules": { accent: "#f05032", label: "G", shape: "config", tone: "#fee2e2" },
  ".npmrc": { accent: "#cb3837", label: "N", shape: "config", tone: "#fee2e2" },
  ".prettierignore": { accent: "#0f766e", label: "P", shape: "config", tone: "#ccfbf1" },
  ".prettierrc": { accent: "#0f766e", label: "P", shape: "config", tone: "#ccfbf1" },
  "cargo.lock": { accent: "#b45309", label: "RS", shape: "package", tone: "#fed7aa" },
  "cargo.toml": { accent: "#b45309", label: "RS", shape: "package", tone: "#fed7aa" },
  "changelog.md": { accent: "#2563eb", label: "LOG", shape: "markdown", tone: "#dbeafe" },
  "compose.yaml": { accent: "#2496ed", label: "D", shape: "config", tone: "#dbeafe" },
  "compose.yml": { accent: "#2496ed", label: "D", shape: "config", tone: "#dbeafe" },
  "docker-compose.yaml": { accent: "#2496ed", label: "D", shape: "config", tone: "#dbeafe" },
  "docker-compose.yml": { accent: "#2496ed", label: "D", shape: "config", tone: "#dbeafe" },
  "dockerfile": { accent: "#2496ed", label: "D", shape: "code", tone: "#dbeafe" },
  "go.mod": { accent: "#0891b2", label: "GO", shape: "package", tone: "#cffafe" },
  "go.sum": { accent: "#0891b2", label: "GO", shape: "package", tone: "#cffafe" },
  "license": { accent: "#64748b", label: "LIC", shape: "document", tone: "#f1f5f9" },
  "license.md": { accent: "#64748b", label: "LIC", shape: "document", tone: "#f1f5f9" },
  "makefile": { accent: "#475569", label: "MK", shape: "script", tone: "#e2e8f0" },
  "package-lock.json": { accent: "#cb3837", label: "N", shape: "package", tone: "#fee2e2" },
  "package.json": { accent: "#cb3837", label: "N", shape: "package", tone: "#fee2e2" },
  "pnpm-lock.yaml": { accent: "#f59e0b", label: "PN", shape: "package", tone: "#fef3c7" },
  "readme": { accent: "#2563eb", label: "R", shape: "markdown", tone: "#dbeafe" },
  "readme.md": { accent: "#2563eb", label: "R", shape: "markdown", tone: "#dbeafe" },
  "tsconfig.json": { accent: "#3178c6", label: "TS", shape: "config", tone: "#dbeafe" },
  "vite.config.js": { accent: "#7c3aed", label: "V", shape: "config", tone: "#ede9fe" },
  "vite.config.mjs": { accent: "#7c3aed", label: "V", shape: "config", tone: "#ede9fe" },
  "vite.config.ts": { accent: "#7c3aed", label: "V", shape: "config", tone: "#ede9fe" },
  "yarn.lock": { accent: "#2563eb", label: "Y", shape: "package", tone: "#dbeafe" },
};

const treeExtensionIcons: Record<string, TreeIconDescriptor> = {
  "7z": treeArchiveIcon(),
  "aac": { accent: "#db2777", label: "AUD", shape: "document", tone: "#fce7f3" },
  "adoc": { accent: "#2563eb", label: "AD", shape: "document", tone: "#dbeafe" },
  "ai": { accent: "#f97316", label: "AI", shape: "image", tone: "#ffedd5" },
  "asm": { accent: "#64748b", label: "ASM", shape: "code", tone: "#e2e8f0" },
  "astro": { accent: "#f97316", label: "A", shape: "code", tone: "#ffedd5" },
  "avi": { accent: "#7c3aed", label: "VID", shape: "document", tone: "#ede9fe" },
  "bash": { accent: "#0284c7", label: "SH", shape: "script", tone: "#e0f2fe" },
  "bat": { accent: "#475569", label: "BAT", shape: "script", tone: "#e2e8f0" },
  "bin": { accent: "#64748b", label: "BIN", shape: "document", tone: "#e2e8f0" },
  "bmp": treeImageIcon(),
  "bz2": treeArchiveIcon(),
  "c": { accent: "#2563eb", label: "C", shape: "code", tone: "#dbeafe" },
  "cer": { accent: "#0f766e", label: "CRT", shape: "key", tone: "#ccfbf1" },
  "cfg": treeConfigIcon("CFG"),
  "class": { accent: "#dc2626", label: "J", shape: "document", tone: "#fee2e2" },
  "clj": { accent: "#16a34a", label: "CLJ", shape: "code", tone: "#dcfce7" },
  "cljs": { accent: "#16a34a", label: "CLJ", shape: "code", tone: "#dcfce7" },
  "cmd": { accent: "#475569", label: "CMD", shape: "script", tone: "#e2e8f0" },
  "cpp": { accent: "#2563eb", label: "C++", shape: "code", tone: "#dbeafe" },
  "crt": { accent: "#0f766e", label: "CRT", shape: "key", tone: "#ccfbf1" },
  "cs": { accent: "#7c3aed", label: "C#", shape: "code", tone: "#ede9fe" },
  "conf": treeConfigIcon("C"),
  "css": { accent: "#2563eb", label: "CSS", shape: "style", tone: "#dbeafe" },
  "csv": { accent: "#16a34a", label: "CSV", shape: "document", tone: "#dcfce7" },
  "cts": { accent: "#3178c6", label: "TS", shape: "code", tone: "#dbeafe" },
  "cxx": { accent: "#2563eb", label: "C++", shape: "code", tone: "#dbeafe" },
  "dart": { accent: "#0284c7", label: "DT", shape: "code", tone: "#e0f2fe" },
  "db": { accent: "#0f766e", label: "DB", shape: "database", tone: "#ccfbf1" },
  "dll": { accent: "#64748b", label: "DLL", shape: "document", tone: "#e2e8f0" },
  "doc": { accent: "#2563eb", label: "DOC", shape: "document", tone: "#dbeafe" },
  "docx": { accent: "#2563eb", label: "DOC", shape: "document", tone: "#dbeafe" },
  "dylib": { accent: "#64748b", label: "LIB", shape: "document", tone: "#e2e8f0" },
  "eot": { accent: "#7c3aed", label: "FNT", shape: "document", tone: "#ede9fe" },
  "erl": { accent: "#a21caf", label: "ERL", shape: "code", tone: "#fae8ff" },
  "ex": { accent: "#7c3aed", label: "EX", shape: "code", tone: "#ede9fe" },
  "exe": { accent: "#64748b", label: "EXE", shape: "document", tone: "#e2e8f0" },
  "exs": { accent: "#7c3aed", label: "EX", shape: "code", tone: "#ede9fe" },
  "fish": { accent: "#0284c7", label: "SH", shape: "script", tone: "#e0f2fe" },
  "flac": { accent: "#db2777", label: "AUD", shape: "document", tone: "#fce7f3" },
  "fs": { accent: "#0891b2", label: "F#", shape: "code", tone: "#cffafe" },
  "fsx": { accent: "#0891b2", label: "F#", shape: "code", tone: "#cffafe" },
  "gif": treeImageIcon(),
  "go": { accent: "#0891b2", label: "GO", shape: "code", tone: "#cffafe" },
  "gql": { accent: "#db2777", label: "GQL", shape: "code", tone: "#fce7f3" },
  "graphql": { accent: "#db2777", label: "GQL", shape: "code", tone: "#fce7f3" },
  "groovy": { accent: "#2563eb", label: "GRV", shape: "code", tone: "#dbeafe" },
  "gz": treeArchiveIcon(),
  "h": { accent: "#7c3aed", label: "H", shape: "code", tone: "#ede9fe" },
  "hpp": { accent: "#7c3aed", label: "H++", shape: "code", tone: "#ede9fe" },
  "hs": { accent: "#7c3aed", label: "HS", shape: "code", tone: "#ede9fe" },
  "htm": { accent: "#ea580c", label: "H", shape: "code", tone: "#ffedd5" },
  "html": { accent: "#ea580c", label: "H", shape: "code", tone: "#ffedd5" },
  "ico": treeImageIcon(),
  "ini": treeConfigIcon("INI"),
  "java": { accent: "#dc2626", label: "J", shape: "code", tone: "#fee2e2" },
  "jpg": treeImageIcon(),
  "jpeg": treeImageIcon(),
  "js": { accent: "#ca8a04", label: "JS", shape: "code", tone: "#fef9c3" },
  "json5": { accent: "#d97706", label: "{}", shape: "config", tone: "#fff7ed" },
  "jsonc": { accent: "#d97706", label: "{}", shape: "config", tone: "#fff7ed" },
  "json": { accent: "#d97706", label: "{}", shape: "config", tone: "#fff7ed" },
  "jsx": { accent: "#0891b2", label: "JSX", shape: "code", tone: "#cffafe" },
  "kt": { accent: "#7c3aed", label: "KT", shape: "code", tone: "#ede9fe" },
  "kts": { accent: "#7c3aed", label: "KT", shape: "code", tone: "#ede9fe" },
  "key": { accent: "#64748b", label: "KEY", shape: "key", tone: "#e2e8f0" },
  "less": { accent: "#2563eb", label: "LESS", shape: "style", tone: "#dbeafe" },
  "lock": { accent: "#64748b", label: "LCK", shape: "package", tone: "#e2e8f0" },
  "log": { accent: "#475569", label: "LOG", shape: "log", tone: "#f1f5f9" },
  "lua": { accent: "#1d4ed8", label: "LUA", shape: "code", tone: "#dbeafe" },
  "m4a": { accent: "#db2777", label: "AUD", shape: "document", tone: "#fce7f3" },
  "md": { accent: "#2563eb", label: "MD", shape: "markdown", tone: "#dbeafe" },
  "mdx": { accent: "#2563eb", label: "MDX", shape: "markdown", tone: "#dbeafe" },
  "mjs": { accent: "#ca8a04", label: "JS", shape: "code", tone: "#fef9c3" },
  "mkv": { accent: "#7c3aed", label: "VID", shape: "document", tone: "#ede9fe" },
  "mov": { accent: "#7c3aed", label: "VID", shape: "document", tone: "#ede9fe" },
  "mp3": { accent: "#db2777", label: "AUD", shape: "document", tone: "#fce7f3" },
  "mp4": { accent: "#7c3aed", label: "VID", shape: "document", tone: "#ede9fe" },
  "mts": { accent: "#3178c6", label: "TS", shape: "code", tone: "#dbeafe" },
  "ogg": { accent: "#db2777", label: "AUD", shape: "document", tone: "#fce7f3" },
  "otf": { accent: "#7c3aed", label: "FNT", shape: "document", tone: "#ede9fe" },
  "p12": { accent: "#0f766e", label: "KEY", shape: "key", tone: "#ccfbf1" },
  "pem": { accent: "#0f766e", label: "KEY", shape: "key", tone: "#ccfbf1" },
  "pdf": { accent: "#dc2626", label: "PDF", shape: "document", tone: "#fee2e2" },
  "php": { accent: "#7c3aed", label: "PHP", shape: "code", tone: "#ede9fe" },
  "pl": { accent: "#2563eb", label: "PL", shape: "code", tone: "#dbeafe" },
  "png": treeImageIcon(),
  "ppt": { accent: "#ea580c", label: "PPT", shape: "document", tone: "#ffedd5" },
  "pptx": { accent: "#ea580c", label: "PPT", shape: "document", tone: "#ffedd5" },
  "properties": treeConfigIcon("PROP"),
  "proto": { accent: "#0f766e", label: "PB", shape: "code", tone: "#ccfbf1" },
  "ps1": { accent: "#2563eb", label: "PS", shape: "script", tone: "#dbeafe" },
  "psd": treeImageIcon(),
  "psm1": { accent: "#2563eb", label: "PS", shape: "script", tone: "#dbeafe" },
  "py": { accent: "#2563eb", label: "PY", shape: "code", tone: "#dbeafe" },
  "pyi": { accent: "#2563eb", label: "PY", shape: "code", tone: "#dbeafe" },
  "pyw": { accent: "#2563eb", label: "PY", shape: "code", tone: "#dbeafe" },
  "r": { accent: "#2563eb", label: "R", shape: "code", tone: "#dbeafe" },
  "rar": treeArchiveIcon(),
  "rb": { accent: "#dc2626", label: "RB", shape: "code", tone: "#fee2e2" },
  "rst": { accent: "#2563eb", label: "RST", shape: "document", tone: "#dbeafe" },
  "rs": { accent: "#b45309", label: "RS", shape: "code", tone: "#fed7aa" },
  "sass": { accent: "#db2777", label: "SASS", shape: "style", tone: "#fce7f3" },
  "scala": { accent: "#dc2626", label: "SC", shape: "code", tone: "#fee2e2" },
  "scss": { accent: "#db2777", label: "SCSS", shape: "style", tone: "#fce7f3" },
  "sh": { accent: "#0284c7", label: "SH", shape: "script", tone: "#e0f2fe" },
  "so": { accent: "#64748b", label: "LIB", shape: "document", tone: "#e2e8f0" },
  "sol": { accent: "#475569", label: "SOL", shape: "code", tone: "#e2e8f0" },
  "sqlite": { accent: "#0f766e", label: "DB", shape: "database", tone: "#ccfbf1" },
  "sqlite3": { accent: "#0f766e", label: "DB", shape: "database", tone: "#ccfbf1" },
  "sql": { accent: "#0f766e", label: "SQL", shape: "database", tone: "#ccfbf1" },
  "svelte": { accent: "#ea580c", label: "S", shape: "code", tone: "#ffedd5" },
  "svg": treeImageIcon(),
  "swift": { accent: "#f97316", label: "SW", shape: "code", tone: "#ffedd5" },
  "tar": treeArchiveIcon(),
  "tex": { accent: "#0f766e", label: "TEX", shape: "document", tone: "#ccfbf1" },
  "tif": treeImageIcon(),
  "tiff": treeImageIcon(),
  "toml": treeConfigIcon("T"),
  "ts": { accent: "#3178c6", label: "TS", shape: "code", tone: "#dbeafe" },
  "tsx": { accent: "#0891b2", label: "R", shape: "code", tone: "#cffafe" },
  "tsv": { accent: "#16a34a", label: "TSV", shape: "document", tone: "#dcfce7" },
  "ttf": { accent: "#7c3aed", label: "FNT", shape: "document", tone: "#ede9fe" },
  "txt": { accent: "#64748b", label: "TXT", shape: "document", tone: "#f8fafc" },
  "vue": { accent: "#16a34a", label: "VUE", shape: "code", tone: "#dcfce7" },
  "wasm": { accent: "#7c3aed", label: "WASM", shape: "document", tone: "#ede9fe" },
  "wav": { accent: "#db2777", label: "AUD", shape: "document", tone: "#fce7f3" },
  "webm": { accent: "#7c3aed", label: "VID", shape: "document", tone: "#ede9fe" },
  "webp": treeImageIcon(),
  "woff": { accent: "#7c3aed", label: "FNT", shape: "document", tone: "#ede9fe" },
  "woff2": { accent: "#7c3aed", label: "FNT", shape: "document", tone: "#ede9fe" },
  "xls": { accent: "#16a34a", label: "XLS", shape: "document", tone: "#dcfce7" },
  "xlsx": { accent: "#16a34a", label: "XLS", shape: "document", tone: "#dcfce7" },
  "xml": { accent: "#ea580c", label: "XML", shape: "config", tone: "#ffedd5" },
  "xz": treeArchiveIcon(),
  "yaml": treeConfigIcon("Y"),
  "yml": treeConfigIcon("Y"),
  "zsh": { accent: "#0284c7", label: "SH", shape: "script", tone: "#e0f2fe" },
  "zip": treeArchiveIcon(),
};

const SESSION_KEY = "otterdive.session.v1";
const THEME_PREFERENCE_KEY = "otterdive.theme.preference";
const SYSTEM_THEME_QUERY = window.matchMedia("(prefers-color-scheme: dark)");
const DEFAULT_SKIP_DIRS = ".git;target;target-codex-run;node_modules;dist;build";
const DRAFT_ID_PREFIX = "draft";
const DEFAULT_AUTO_SAVE_DELAY_SECONDS = 5;
const MIN_AUTO_SAVE_DELAY_SECONDS = 1;
const MAX_AUTO_SAVE_DELAY_SECONDS = 3600;
const DEFAULT_SHELL_FONT_PRESET: ShellFontPreset = "system";
const DEFAULT_EDITOR_FONT_PRESET: EditorFontPreset = "cascadia";
const DEFAULT_SHELL_FONT_SIZE = 14;
const DEFAULT_EDITOR_FONT_SIZE = 14;
const DEFAULT_SEARCH_RESULT_FONT_SIZE = 11;
const DEFAULT_EXPLORER_WIDTH = 272;
const MIN_EXPLORER_WIDTH = 180;
const MAX_EXPLORER_WIDTH = 640;
const MIN_WORKSPACE_EDITOR_WIDTH = 320;
const EXPLORER_RESIZE_WIDTH = 6;
const DEFAULT_BOTTOM_RESULTS_HEIGHT = 280;
const MIN_BOTTOM_RESULTS_HEIGHT = 160;

const THEME_COLOR_CONTROLS: Record<ThemeColorKey, string> = {
  background: "settingsThemeBackground",
  surface: "settingsThemeSurface",
  input: "settingsThemeInput",
  editor: "settingsThemeEditor",
  text: "settingsThemeText",
  accent: "settingsThemeAccent",
};

const SHELL_FONT_STACKS: Record<ShellFontPreset, string> = {
  system: '"Segoe UI Variable Text", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", Arial, sans-serif',
  segoe: '"Segoe UI Variable Text", "Segoe UI Variable Display", "Segoe UI", Arial, sans-serif',
  yahei: '"Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", sans-serif',
  dengxian: '"DengXian", "Microsoft YaHei UI", "Segoe UI", sans-serif',
  sourceHanSans: '"Source Han Sans SC", "Noto Sans CJK SC", "Microsoft YaHei UI", sans-serif',
  misans: '"MiSans", "Microsoft YaHei UI", "Segoe UI", sans-serif',
};
const MACOS_SYSTEM_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", sans-serif';

const EDITOR_FONT_STACKS: Record<EditorFontPreset, string> = {
  cascadia: '"Cascadia Code", "Cascadia Mono", Consolas, "Microsoft YaHei UI", monospace',
  jetbrains: '"JetBrains Mono", "Cascadia Code", Consolas, "Microsoft YaHei UI", monospace',
  consolas: 'Consolas, "Cascadia Code", "Microsoft YaHei UI", monospace',
  firaCode: '"Fira Code", "Cascadia Code", Consolas, "Microsoft YaHei UI", monospace',
  sourceCodePro: '"Source Code Pro", "Cascadia Code", Consolas, "Microsoft YaHei UI", monospace',
};

const FONT_MODE_LABELS: Record<FontMode, string> = {
  preset: "预设字体",
  custom: "手动输入",
};

const SHELL_FONT_LABELS: Record<ShellFontPreset, string> = {
  system: "系统默认",
  segoe: "Segoe UI Variable",
  yahei: "微软雅黑",
  dengxian: "等线",
  sourceHanSans: "思源黑体",
  misans: "MiSans",
};

const EDITOR_FONT_LABELS: Record<EditorFontPreset, string> = {
  cascadia: "Cascadia",
  jetbrains: "JetBrains",
  consolas: "Consolas",
  firaCode: "Fira Code",
  sourceCodePro: "Source Code Pro",
};

const DEFAULT_ANALYSE_SETTINGS: AnalysePanelSettings = {
  autoUpdate: false,
  searchAllOpenFiles: false,
  showLineNumbers: true,
  wordWrap: false,
  fontSize: 12,
  scrollSync: false,
  boundResultPath: null,
  enterAction: "update",
  workingPatterns: [],
};

const initialThemePreference = readInitialThemePreference();

const state = {
  workbench: normalizeWorkbenchPreferences(null),
  documents: [] as OpenDocument[],
  activeId: 0,
  workspace: null as WorkspaceDto | null,
  mode: "single" as WorkMode,
  collapsedDirs: new Set<string>(),
  recentFiles: [] as string[],
  recentWorkspaces: [] as string[],
  analyseRecentProfiles: [] as string[],
  analyseSettings: { ...DEFAULT_ANALYSE_SETTINGS },
  searchHistory: [] as string[],
  replaceHistory: [] as string[],
  searchFavorites: [] as string[],
  showDirectory: false,
  defaultMarkdownEditMode: "wysiwyg" as Exclude<MarkdownEditMode, "reading">,
  markdownContentWidth: "typora" as MarkdownContentWidth,
  doubleClickDocumentType: "txt" as DoubleClickDocumentType,
  missingFileBehavior: "keep" as MissingFileBehavior,
  themePreference: initialThemePreference,
  darkMode: resolveThemeDark(initialThemePreference),
  themeOverrides: { light: {}, dark: {} } as ThemeOverrides,
  panel: "results" as "results" | "preview" | "logs",
  logs: [] as string[],
  results: null as SearchReportDto | null,
  searchResultHistory: [] as SearchResultHistoryEntry<SearchReportDto, SearchScope>[],
  pinnedResults: [] as readonly PinnedResult[],
  replacePreview: null as ReplacePreviewDto | null,
  replacePreviewApplied: false,
  undoingWorkspaceReplace: false,
  activeResultIndex: -1,
  searchScope: null as SearchScope | null,
  searchQuery: "",
  searchSignature: "",
  searchRevision: 0,
  workspaceSearchStatus: "idle" as WorkspaceSearchStatus,
  workspaceSearchAction: "search" as WorkspaceSearchAction,
  workspaceSearchError: "",
  workspaceSearchRequestId: 0,
  workspaceReplaceVisibleResults: 400,
  findView: "find" as FindView,
  wordWrap: false,
  minimap: false,
  smoothCaretAnimation: false,
  renderWhitespace: "selection" as RenderWhitespaceMode,
  autoSaveDelaySeconds: DEFAULT_AUTO_SAVE_DELAY_SECONDS,
  fontSize: DEFAULT_EDITOR_FONT_SIZE,
  shellFontMode: "preset" as FontMode,
  shellFontPreset: DEFAULT_SHELL_FONT_PRESET as ShellFontPreset,
  shellFontCustom: SHELL_FONT_STACKS[DEFAULT_SHELL_FONT_PRESET],
  shellFontSize: DEFAULT_SHELL_FONT_SIZE,
  editorFontMode: "preset" as FontMode,
  editorFontPreset: DEFAULT_EDITOR_FONT_PRESET as EditorFontPreset,
  editorFontCustom: EDITOR_FONT_STACKS[DEFAULT_EDITOR_FONT_PRESET],
  keymapProfile: "vscode" as KeymapProfile,
  keybindingOverrides: {} as KeybindingOverrides,
  bookmarks: {} as Record<string, number[]>,
  settingsSection: "appearance" as SettingsSection,
  shellIntegration: {
    supported: false,
    enabled: false,
    label: "以 OtterDive 打开",
    detail: "正在检测 Windows 右键菜单状态",
  } as ShellIntegrationStatusDto,
  contextMenuEnabled: true,
  shellIntegrationLoaded: false,
  shellIntegrationBusy: false,
  defaultAppCandidate: {
    supported: false,
    enabled: false,
    label: "Windows 默认应用候选",
    detail: "正在检测 Windows 默认应用候选状态",
  } as ShellIntegrationStatusDto,
  defaultAppCandidateEnabled: true,
  defaultAppCandidateLoaded: false,
  defaultAppCandidateBusy: false,
  rightTool: "search" as RightTool,
  outlineOpen: true,
  outlinePosition: "right" as "left" | "right",
  outlineDisplayMode: "hover" as "hover" | "always",
  rightSidebarWidth: 420,
  bottomResultsHeight: DEFAULT_BOTTOM_RESULTS_HEIGHT,
  explorerWidth: DEFAULT_EXPLORER_WIDTH,
  markdownPreviewWidth: 0,
  busyMessage: "",
  keybindingHint: "",
  restoring: false,
};

let nextId = 1;
let editor: monaco.editor.IStandaloneCodeEditor;
let sessionTimer = 0;
let languageDetectionTimer = 0;
let promptingDetectedLanguage = false;
let sessionWriteQueue: Promise<void> = Promise.resolve();
const autoSaveTimers = new globalThis.Map<number, number>();
const documentSizeTimers = new globalThis.Map<number, number>();
let unsavedResolver: ((value: UnsavedChoice) => void) | null = null;
let confirmResolver: ((value: boolean) => void) | null = null;
let textInputResolver: ((value: string | null) => void) | null = null;
let searchDecorations: {
  doc: OpenDocument;
  model: monaco.editor.ITextModel;
  report: SearchReportDto;
  total: number;
  version: number;
  dense: boolean;
  update: (activeIndex: number) => void;
  clear: () => void;
} | null = null;
let searchDecorationFrame = 0;
let activeSearchDecoration: monaco.editor.IEditorDecorationsCollection | null = null;
let jumpDecoration: monaco.editor.IEditorDecorationsCollection;
let jumpFlashTimer = 0;
let windowCloseConfirmed = false;
let windowCloseInProgress = false;
const closingDiscardedVersions = new globalThis.Map<number, string>();
let closingEditorsLocked = false;
let closingAppWasInert = false;
let commandActions: Array<() => void> = [];
let commandActiveIndex = 0;
let commandPaletteMode: "commands" | "files" = "commands";
const appCommands = new globalThis.Map<string, AppCommand>();
const closedDocuments: ClosedDocumentSnapshot[] = [];
let pendingKeybindingChord = "";
let pendingKeybindingChordTimer = 0;
let recordingKeybindingCommandId = "";
let recordingKeybindingStrokes: string[] = [];
let recordingKeybindingTimer = 0;
const collapsedKeybindingCategories = new Set<CommandCategory>(KEYBINDING_CATEGORY_ORDER.slice(1));
let bookmarkDecorations: monaco.editor.IEditorDecorationsCollection | null = null;
let analyseBookmarkDecorations: monaco.editor.IEditorDecorationsCollection | null = null;
let analysePanel: AnalysePanelController | null = null;
const analyseBookmarkLines = new globalThis.Map<number, number[]>();
let tabMenuDocumentId = 0;
let renderedTabsSignature = "";
let renderedTabsStructureSignature = "";
let renderedWorkspace: WorkspaceDto | null = null;
let renderedCollapsedDirsSignature = "";
let draggedTabDocumentId: number | null = null;
let tabScrollFrame = 0;
let tabScrollResizeObserver: ResizeObserver | null = null;
let sqlFormatterWorker: Worker | null = null;
let sqlFormatterRequestId = 0;
const pendingSqlFormats = new globalThis.Map<number, {
  resolve: (text: string) => void;
  reject: (error: Error) => void;
}>();
let codeFormatterWorker: Worker | null = null;
let codeFormatterRequestId = 0;
const pendingCodeFormats = new globalThis.Map<number, {
  resolve: (text: string) => void;
  reject: (error: Error) => void;
}>();
let treeMenuTarget: TreeContextTarget | null = null;
let busyDepth = 0;
let editorBusyDepth = 0;
let busyDoneTimer = 0;
let renderedBusyContent = "";
let openRequestTask: Promise<void> = Promise.resolve();
let fileDropTask: Promise<void> = Promise.resolve();
let openRequestsReady = false;
let appReady = false;
let appReadyPromise: Promise<void> | null = null;
let titlebarMaximizeToggleAt = 0;
let rightSidebarResizeState: HorizontalResizeState | null = null;
let bottomResultsResizeState: VerticalResizeState | null = null;
let explorerResizeState: HorizontalResizeState | null = null;
let markdownPreviewResizeState: HorizontalResizeState | null = null;
let outlineActiveFrame = 0;
let outlineNavigation: { index: number; scrollTop: number } | null = null;
let searchResultNavigationDepth = 0;
const pagedDocuments = new globalThis.Map<number, PagedDocumentController>();
let pagedScrollGuard = false;
let markdownSections: ReturnType<typeof bindMarkdownSectionView> | undefined;
let editorLayoutFrame = 0;
let editorLayoutSettleFrame = 0;
let editorLayoutForceRender = false;
let editorLayoutWidth = -1;
let editorLayoutHeight = -1;
let editorLayoutFrozen = false;
let markdownPreviewTimer = 0;
let markdownPreviewRenderVersion = 0;
let dismissMarkdownLinkPopover: (() => void) | undefined;
let markdownModelSyncTimer = 0;
let currentFindTimer = 0;
let currentFindHistoryActiveIndex = -1;
let pinnedResultsOpen = true;
let searchHistoryField: "find" | "replace" | null = null;
let searchHistoryActiveIndex = -1;
let searchResultRenderVersion = 0;
let editorWheelZoomAt = 0;
let searchResultWheelZoomAt = 0;
let searchResultFontSize = DEFAULT_SEARCH_RESULT_FONT_SIZE;
let activeBottomResultTool: BottomResultTool = "search";
let referencePanel: MarkdownReferencePanel;
let analyseResultsAvailable = false;
let markdownEditor: MarkdownEditorBridge | null = null;
let markdownModulePromise: Promise<typeof import("./markdownEditor")> | null = null;
let markdownEditorDocumentId = 0;
let markdownSyncingFromEditor = false;
let markdownImageObserver: MutationObserver | null = null;
let markdownImageRefreshFrame = 0;
let appVersion = "—";
let appUpdateStatus: AppUpdateStatus = "idle";
let appUpdateDetail = "尚未检查更新";
let pendingAppUpdate: Update | null = null;

type MarkdownEditorCacheEntry = {
  documentId: number;
  bridge: MarkdownEditorBridge;
  pane: HTMLElement;
  lastUsed: number;
};

// A Muya instance owns the complete document DOM plus decoded images, rendered
// diagrams, history and plugin state. Keeping several hidden instances made a
// handful of image-heavy Markdown tabs consume more than 1 GB in WebView2.
// Retain only the active rich editor; Monaco models remain cached per tab.
const MAX_MARKDOWN_EDITOR_CACHE = 1;
const markdownSessions = new globalThis.Map<number, MarkdownEditorSessionState>();
const markdownEditorCache = new globalThis.Map<number, MarkdownEditorCacheEntry>();
const markdownEditorPromises = new globalThis.Map<number, Promise<MarkdownEditorCacheEntry | null>>();
const recoveryTimers = new globalThis.Map<number, number>();
const recoveryIds = new globalThis.Map<string, number>();
const persistenceErrors = new globalThis.Map<string, string>();
let recoveryQueue: Promise<void> = Promise.resolve();
let restoringRecovery = false;
let sideEditor: ReturnType<typeof import("./workbenchPanels")["createSideEditor"]> | null = null;
let sideDocumentId = 0;
let sideEditorFocused = false;
let sideBookmarkDecorations: monaco.editor.IEditorDecorationsCollection | null = null;
let currentSearchSelection: monaco.editor.IEditorDecorationsCollection | null = null;
let currentSearchSelectionDocumentId = 0;
let sideScrollSync = false;
let markdownScrollSyncing = false;
const markdownNavigation = new MarkdownHistory();
const readingAnnotations = new ReadingAnnotationPanel(error => void showWorkbenchError(error));
let markdownLocations: Record<string, MarkdownDocumentLocation> = Object.create(null);
let readingBookmarks: ReadingBookmarks = Object.create(null);
let pendingMarkdownLocation: { id: number; location: MarkdownDocumentLocation } | null = null;
let markdownLocationRevision = 0;
let markdownNavigating = false;
let workspaceMoveInProgress = false;
const replaceSelections = new globalThis.Map<number, Set<number>>();
let lastReplaceBatchId: string | null = null;
let lastReplacePreview: ReplacePreviewDto | null = null;
const writingStatsCache = new globalThis.Map<number, { version: number; includeCode: boolean; value: ReturnType<typeof writingSummary> }>();
let pendingStats: { id: number; version: number; includeCode: boolean; timer: number } | undefined;

type UnsavedChoice = "save" | "discard" | "cancel";
type TreeContextTarget = {
  path: string;
  name: string;
  isDir: boolean;
  isRoot: boolean;
};
type ConfirmOptions = {
  title: string;
  subtitle: string;
  body: string;
  okLabel?: string;
  cancelLabel?: string | null;
  danger?: boolean;
};
type TextInputOptions = {
  title: string;
  subtitle: string;
  label: string;
  value?: string;
  inputMode?: "text" | "numeric";
  selectBaseName?: boolean;
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const isTauriRuntime = "__TAURI_INTERNALS__" in window;
const uiPlatform = resolveUiPlatform({
  isTauriRuntime,
  userAgent: window.navigator.userAgent,
  search: window.location.search,
});
// Windows shell integration must always check the host, independently of preview styling.
const isWindowsRuntime = isTauriRuntime && /Windows/i.test(window.navigator.userAgent);
const isMacOSRuntime = isTauriRuntime && uiPlatform === "macos";
applyPlatformClasses(document.documentElement, uiPlatform);
const updateWindowActivationState = () => {
  const inactive = !document.hasFocus() || document.visibilityState !== "visible";
  document.documentElement.classList.toggle("window-inactive", inactive);
};
window.addEventListener("focus", updateWindowActivationState);
window.addEventListener("blur", updateWindowActivationState);
document.addEventListener("visibilitychange", updateWindowActivationState);
updateWindowActivationState();
const appWindow = isTauriRuntime ? getCurrentWindow() : null;
const lucideIcons: Record<string, IconNode> = {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  ArrowUpFromLine,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Binary,
  Bold,
  Braces,
  CaseLower,
  CaseUpper,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleX,
  ClipboardCopy,
  ClipboardPaste,
  Columns2,
  Command,
  Code2,
  Copy,
  Download,
  Edit3,
  Eraser,
  ExternalLink,
  File,
  FileCode2,
  FilePlus2,
  FileSearch,
  FileText,
  Files,
  FolderOpen,
  FolderPlus,
  FolderTree,
  FolderX,
  Highlighter,
  History,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Image,
  Info,
  Italic,
  Link2,
  List,
  ListChecks,
  ListFilter,
  ListPlus,
  ListOrdered,
  ListRestart,
  ListTree,
  LoaderCircle,
  Map,
  Maximize2,
  MessageSquare,
  Minus,
  Moon,
  MonitorCog,
  MousePointerClick,
  NotebookPen,
  PanelLeftClose,
  PanelRightClose,
  PanelRightOpen,
  Pilcrow,
  Pin,
  Printer,
  Redo2,
  RefreshCw,
  Replace,
  ReplaceAll,
  Repeat2,
  Quote,
  Save,
  SaveAll,
  SavePlus,
  Search,
  Scissors,
  SeparatorHorizontal,
  Settings,
  ShieldCheck,
  Sigma,
  SquareDashedMousePointer,
  Star,
  Sun,
  Table2,
  Type,
  Undo2,
  Trash2,
  WrapText,
  X,
  ZoomIn,
  ZoomOut,
};
const setButtonLabel = (id: string, value: string, accessible = value) => {
  const button = $<HTMLButtonElement>(id);
  const label = button.querySelector<HTMLElement>("[data-label]");
  if (label) label.textContent = value;
  button.title = accessible;
  button.setAttribute("aria-label", accessible);
};

const svgCache = new globalThis.Map<string, string>();
function iconSvg(name: string) {
  const cached = svgCache.get(name);
  if (cached !== undefined) return cached;
  const iconNode = lucideIcons[name];
  if (!iconNode) return "";
  const svg = createLucideElement(iconNode, {
    class: "lucide-icon",
    "aria-hidden": "true",
    focusable: "false",
    width: "18",
    height: "18",
    "stroke-width": "1.9",
  });
  const markup = svg.outerHTML;
  svgCache.set(name, markup);
  return markup;
}

function treeFolder(accent: string, tone: string): TreeIconDescriptor {
  return { accent, shape: "folder", tone };
}

function treeArchiveIcon(): TreeIconDescriptor {
  return { accent: "#d97706", label: "ZIP", shape: "archive", tone: "#fef3c7" };
}

function treeConfigIcon(label: string): TreeIconDescriptor {
  return { accent: "#d97706", label, shape: "config", tone: "#fff7ed" };
}

function treeImageIcon(): TreeIconDescriptor {
  return { accent: "#16a34a", label: "IMG", shape: "image", tone: "#dcfce7" };
}

function treeIconDescriptor(item: TreeItemDto): TreeIconDescriptor {
  if (item.isDir) return treeFolderIcons[item.name.toLowerCase()] ?? defaultTreeFolderIcon;
  const normalizedName = item.name.toLowerCase();
  if (normalizedName.startsWith(".env.")) return treeFileNameIcons[".env"];
  if (normalizedName.startsWith("readme.")) return treeFileNameIcons["readme.md"];
  if (normalizedName.startsWith("license.")) return treeFileNameIcons["license"];
  if (normalizedName.startsWith("dockerfile.")) return treeFileNameIcons["dockerfile"];
  return treeFileNameIcons[normalizedName] ?? treeExtensionIcons[fileExtension(normalizedName)] ?? defaultTreeFileIcon;
}

function fileExtension(name: string) {
  const index = name.lastIndexOf(".");
  if (index <= 0 || index === name.length - 1) return "";
  return name.slice(index + 1);
}

function treeEntryIcon(item: TreeItemDto, expanded: boolean, extraClassName = "") {
  const icon = treeIconDescriptor(item);
  const style = `--tree-icon-accent:${icon.accent};--tree-icon-tone:${icon.tone};`;
  const extraClass = extraClassName ? ` ${extraClassName}` : "";
  if (icon.shape === "folder") {
    return `<span class="tree-file-icon-svg folder${expanded ? " is-open" : ""}${extraClass}" style="${style}" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path d="M2.75 7.8c0-1.1.9-2 2-2h5.15l1.72 1.9h7.63c1.1 0 2 .9 2 2v7.9c0 1.1-.9 2-2 2H4.75c-1.1 0-2-.9-2-2V7.8Z" fill="var(--tree-icon-tone)" />
        <path d="M2.75 9.7c0-1.1.9-2 2-2h14.5c1.1 0 2 .9 2 2v1.05H2.75V9.7Z" fill="var(--tree-icon-accent)" opacity="0.86" />
        <path d="M2.75 10.45h18.5l-1.45 7.45a2 2 0 0 1-1.96 1.62H4.28a2 2 0 0 1-1.97-2.35l.44-6.72Z" fill="var(--tree-icon-tone)" />
        <path d="M2.75 10.45h18.5l-1.45 7.45a2 2 0 0 1-1.96 1.62H4.28a2 2 0 0 1-1.97-2.35l.44-6.72Z" fill="var(--tree-icon-accent)" opacity="${expanded ? "0.42" : "0.22"}" />
      </svg>
    </span>`;
  }
  return `<span class="tree-file-icon-svg file ${icon.shape}${extraClass}" style="${style}" aria-hidden="true">
    <svg viewBox="0 0 24 24" focusable="false">
      <path d="M6 2.75h8.4L19 7.35V19.25a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4.75a2 2 0 0 1 2-2Z" fill="var(--tree-icon-tone)" stroke="var(--tree-icon-accent)" stroke-width="1.15" />
      <path d="M14.2 2.95v4.7h4.55" fill="none" stroke="var(--tree-icon-accent)" stroke-width="1.15" />
      ${treeFileIconMark(icon)}
    </svg>
    ${icon.label ? `<span class="tree-file-icon-label">${escapeHtml(icon.label)}</span>` : ""}
  </span>`;
}

function treeChevron(expanded: boolean) {
  const d = expanded ? "m6 9 6 6 6-6" : "m9 6 6 6-6 6";
  return `<span class="tree-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${d}" /></svg></span>`;
}

function treeFileIconMark(icon: TreeIconDescriptor) {
  if (icon.shape === "archive") {
    return `<path d="M9 6.5h2.4v2.1H9V6.5Zm2.4 2.1h2.4v2.1h-2.4V8.6ZM9 10.7h2.4v2.1H9v-2.1Zm2.4 2.1h2.4v2.1h-2.4v-2.1Z" fill="var(--tree-icon-accent)" /><path d="M9.4 16.3h4.2" stroke="var(--tree-icon-accent)" stroke-width="1.3" stroke-linecap="round" />`;
  }
  if (icon.shape === "key") {
    return `<circle cx="9" cy="13.5" r="2.1" fill="none" stroke="var(--tree-icon-accent)" stroke-width="1.4" /><path d="M11.1 13.5h5.1m-1.5 0v2m-2-2v1.35" stroke="var(--tree-icon-accent)" stroke-width="1.4" stroke-linecap="round" />`;
  }
  if (icon.shape === "image") {
    return `<circle cx="14.8" cy="9.1" r="1.25" fill="var(--tree-icon-accent)" /><path d="m7.3 16.5 3.1-3.55 2.15 2.2 1.45-1.55 2.8 2.9H7.3Z" fill="var(--tree-icon-accent)" />`;
  }
  if (icon.shape === "script" || icon.shape === "code") {
    return `<path d="m9.8 10.2-2.3 2.45 2.3 2.45m4.4-4.9 2.3 2.45-2.3 2.45" fill="none" stroke="var(--tree-icon-accent)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />`;
  }
  if (icon.shape === "database") {
    return `<ellipse cx="12" cy="9" rx="4.4" ry="1.8" fill="none" stroke="var(--tree-icon-accent)" stroke-width="1.25" /><path d="M7.6 9v5.5c0 1 2 1.8 4.4 1.8s4.4-.8 4.4-1.8V9" fill="none" stroke="var(--tree-icon-accent)" stroke-width="1.25" /><path d="M7.6 11.75c0 1 2 1.8 4.4 1.8s4.4-.8 4.4-1.8" fill="none" stroke="var(--tree-icon-accent)" stroke-width="1.25" />`;
  }
  return "";
}

function documentTabIcon(doc: OpenDocument) {
  const name = fileNameFromPath(doc.path || doc.title);
  return treeEntryIcon({ path: doc.path || doc.title, name, depth: 0, isDir: false }, false, "tab-file-icon");
}

function renderIconSlots(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-icon]").forEach((slot) => {
    const name = slot.dataset.icon;
    if (name) slot.innerHTML = iconSvg(name);
  });
}

function setIconSlot(slot: HTMLElement | null, name: string) {
  if (!slot) return;
  slot.dataset.icon = name;
  slot.innerHTML = iconSvg(name);
}

syncDocumentThemeState();
SYSTEM_THEME_QUERY.addEventListener("change", handleSystemThemeChange);
let analysedRows: ResultRow[] | null = null;
let analysisUndo: ResultRow[][] = [];
let cancelActiveAnalysis: (() => void) | null = null;
let idleAnalysisWorker: Worker | null = null;
let analysisVisibleRows = 400;
let workspaceSearchRunId: number | null = null;
let workspaceSearchCancelRequested = false;


let checkingExternalFiles = false;

function bootstrap() {
  const bootLabel = document.querySelector("#bootSplash .boot-card > div");
  if (bootLabel && !bootLabel.querySelector(".boot-cursor-svg")) bootLabel.insertAdjacentHTML("beforeend", bootCursorGlyphSvg());
  window.setInterval(() => void checkExternalFiles(), 2000);
  window.addEventListener("focus", () => void checkExternalFiles());
  bindOpenRequestListener();
  window.addEventListener("unhandledrejection", (event) => {
    log(`操作失败：${event.reason instanceof Error ? event.reason.message : String(event.reason)}`);
  });
  window.addEventListener("error", (event) => {
    log(`界面错误：${event.message}`);
  });
  mountWorkbenchSettings(() => state.workbench, updateWorkbenchPreferences);
  registerMdx();
  registerToml();
  registerCompletionProviders();
  referencePanel = new MarkdownReferencePanel({
    options: () => {
      if (!state.workspace) throw Error("请先打开工作区目录");
      syncMarkdownModelFromEditor(activeDocument());
      return { root: state.workspace.root, includeHidden: $<HTMLInputElement>("includeHiddenInput").checked,
        skipDirs: $<HTMLInputElement>("skipDirsInput").value || DEFAULT_SKIP_DIRS,
        readText: readMarkdownReferenceText,
        renderHtml: async source => (await loadMarkdownModule()).renderMarkdownPreviewHtml(source, markdownPreviewOptions()) };
    },
    currentPath: () => isMarkdownLikeDocument() ? activeDocument().path || null : null,
    openPanel: () => openBottomResults("references"),
    openSource: async row => {
      const open = state.documents.find(doc => doc.path && comparablePath(doc.path) === comparablePath(row.source));
      if (open) activateDocument(open.id);
      else await openPath(row.source);
      const doc = activeDocument();
      if (!doc.path || comparablePath(doc.path) !== comparablePath(row.source)) return;
      ++markdownLocationRevision;
      pendingMarkdownLocation = null;
      if (isMarkdownLikeDocument(doc) && doc.markdownEditMode !== "split") setMarkdownEditMode("source", false);
      await navigateSourceLine(doc, row.line, row.column);
    },
    showError: showWorkbenchError,
  });
  registerMarkdownLinkCompletions({
    getDocument: (model) => {
      const doc = state.documents.find((item) => item.model === model);
      return doc ? { path: doc.path, text: model.getValue() } : null;
    },
    getFiles: () => uniquePaths([
      ...state.documents.flatMap((doc) => doc.path ? [doc.path] : []),
      ...(state.workspace?.items.filter((item) => !item.isDir).map((item) => item.path) ?? []),
    ]),
    getWorkspaceRoot: () => state.workspace?.root,
    headingOptionsKey: () => JSON.stringify(markdownPreviewOptions().extensions),
    renderHtml: async (source) => (await loadMarkdownModule()).renderMarkdownPreviewHtml(source, markdownPreviewOptions()),
  });
  registerFormattingProviders();
  applyThemePalette();
  defineThemes();
  renderIconSlots();

  const initial = createDefaultUntitledDocument();
  state.documents.push(initial);
  state.activeId = initial.id;
  applyShellFontSettings();
  applyMarkdownContentWidth();

  editor = monaco.editor.create($("editor"), {
    model: ensureDocumentModel(initial),
    theme: state.darkMode ? "otterdive-dark" : "otterdive-light",
    automaticLayout: true,
    fontFamily: resolveEditorFontStack(),
    fontSize: state.fontSize,
    lineHeight: editorLineHeight(),
    tabSize: 2,
    insertSpaces: true,
    minimap: { enabled: state.minimap },
    scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
    smoothScrolling: true,
    cursorSmoothCaretAnimation: state.smoothCaretAnimation ? "on" : "off",
    cursorBlinking: "smooth",
    bracketPairColorization: { enabled: true },
    guides: {
      bracketPairs: false,
      indentation: true,
      highlightActiveIndentation: true,
    },
    matchBrackets: "always",
    stickyScroll: { enabled: false },
    folding: true,
    foldingHighlight: true,
    showFoldingControls: "mouseover",
    wordWrap: state.wordWrap ? "on" : "off",
    largeFileOptimizations: true,
    renderWhitespace: state.renderWhitespace,
    occurrencesHighlight: "singleFile",
    selectionHighlight: true,
    autoIndent: "full",
    autoClosingBrackets: "languageDefined",
    autoClosingQuotes: "languageDefined",
    autoSurround: "languageDefined",
    dragAndDrop: true,
    links: true,
    hover: { enabled: "on", delay: 300 },
    parameterHints: { enabled: true, cycle: true },
    suggest: { preview: true, showWords: true, selectionMode: "always" },
    tabCompletion: "on",
    wordBasedSuggestions: "currentDocument",
    quickSuggestions: { other: true, comments: false, strings: false },
    multiCursorModifier: "alt",
    multiCursorPaste: "spread",
    copyWithSyntaxHighlighting: true,
    unicodeHighlight: {
      ambiguousCharacters: true,
      invisibleCharacters: true,
      nonBasicASCII: false,
    },
  });

  bindResultAnalysis();
  activeSearchDecoration = editor.createDecorationsCollection();
  jumpDecoration = editor.createDecorationsCollection();
  bookmarkDecorations = editor.createDecorationsCollection();
  analyseBookmarkDecorations = editor.createDecorationsCollection();
  analysePanel = createAnalysePanel($("analyseToolPane"), $("analyseResultHost"), {
    getActiveDocumentId: () => state.activeId,
    getDocument: () => {
      const doc = activeDocument();
      return {
        id: doc.id,
        revision: documentVersion(doc),
        text: documentText(doc),
        title: doc.title,
        path: doc.path ?? null,
        fileSize: doc.fileSize,
        dirty: doc.dirty,
        largeFile: doc.largeFile,
        encoding: doc.encoding,
        diskRevision: doc.diskRevision,
      };
    },
    getDocuments: () => state.documents.map((doc) => ({
      id: doc.id,
      revision: documentVersion(doc),
      text: documentText(doc),
      title: doc.title,
      path: doc.path ?? null,
      fileSize: doc.fileSize,
      dirty: doc.dirty,
      largeFile: doc.largeFile,
      encoding: doc.encoding,
      diskRevision: doc.diskRevision,
    })),
    getDocumentRevisions: () => state.documents.map((doc) => ({
      id: doc.id,
      revision: documentVersion(doc),
    })),
    getSelectedText: selectedSourceTextForAnalyse,
    getSourceLine: () => (pagedDocuments.get(state.activeId)?.page?.startLine ?? 1)+(editor.getPosition()?.lineNumber ?? 1)-1,
    navigate: (documentId, line) => {
      if (!state.documents.some((doc) => doc.id === documentId)) return;
      activateDocument(documentId);
      void navigateSourceLine(activeDocument(), line, 1);
    },
    revealSource: (documentId, line) => {
      if (activeDocument().id !== documentId) return;
      const doc = activeDocument();
      if (doc.paged) {
        const controller = pagedController(doc);
        const current = controller.page;
        if (current && line>=current.startLine && line<=current.endLine) editor.revealLineInCenterIfOutsideViewport(line-current.startLine+1);
        else if (!controller.busy) void controller.load({ line, column: 1 }).then(page => {
          if (page && state.activeId===doc.id && state.documents.includes(doc)) editor.revealLineInCenterIfOutsideViewport(line-page.startLine+1);
        });
      } else editor.revealLineInCenterIfOutsideViewport(line);
    },
    setBookmarkLines: (documentId, lines) => {
      if (lines.length > 0) analyseBookmarkLines.set(documentId, [...new Set(lines)].sort((a, b) => a - b));
      else analyseBookmarkLines.delete(documentId);
      renderAnalyseBookmarkDecorations();
    },
    setResultVisible: (visible) => {
      analyseResultsAvailable = visible;
      if (visible) openBottomResults("analyse");
      else syncBottomResults();
    },
    pinResults: addPinnedResults,
    getRecentProfilePaths: () => state.analyseRecentProfiles,
    rememberProfilePath: (path) => {
      state.analyseRecentProfiles = [
        path,
        ...state.analyseRecentProfiles.filter((item) => normalizePathForCompare(item) !== normalizePathForCompare(path)),
      ].slice(0, 20);
      analysePanel?.syncRecentProfiles();
      scheduleSessionSave();
    },
    getDefaultDirectory: () => preferredDialogDirectory(),
    getSettings: () => state.analyseSettings,
    updateSettings: (settings) => {
      state.analyseSettings = settings;
      scheduleSessionSave();
    },
    log,
  });
  markdownSections = bindMarkdownSectionView({
    invoke,
    source: () => {
      const doc = activeDocument();
      return doc?.paged && doc.path && doc.diskRevision && hasMarkdownFormat(doc)
        ? { id: doc.id, path: doc.path, revision: doc.diskRevision, encoding: doc.encoding } : null;
    },
    visibleLine: () => (pagedController(activeDocument()).page?.startLine ?? 1)
      + (editor.getVisibleRanges()[0]?.startLineNumber ?? 1) - 1,
    render: async (source, current) => {
      const renderer = await loadMarkdownModule();
      return current() ? renderer.renderMarkdownPreviewHtml(source, markdownPreviewOptions()) : "";
    },
    resources: root => refreshMarkdownResources(root, activeDocument()),
    sourceLine: line => void navigateSourceLine(activeDocument(), line, 1),
    openLink: href => void openMarkdownLink(href),
    layout: requestEditorLayout,
  });
  updatePagedWheel = bindPagedDocumentControls();
  for (const event of ["pointerdown", "keydown", "wheel", "beforeinput"]) {
    $("editorArea").addEventListener(event, () => { pendingMarkdownLocation = null; }, { capture: true, passive: true });
  }
  editor.onDidScrollChange(() => {
    scheduleSearchHighlights();
    if (!pendingMarkdownLocation && isMarkdownLikeDocument()) scheduleScrollSessionSave();
    scheduleOutlineActiveHeading();
    syncMarkdownPreviewScroll();
    const line = editor.getVisibleRanges()[0]?.startLineNumber;
    if (line && !pagedScrollGuard) analysePanel?.syncSourceLine(line+(pagedDocuments.get(state.activeId)?.page?.startLine ?? 1)-1);
  });
  editor.onDidLayoutChange(scheduleSearchHighlights);
  const editorResizeObserver = new ResizeObserver(() => requestEditorLayout(!paneResizeActive()));
  editorResizeObserver.observe($("editor"));
  const pinnedResultsResizeObserver = new ResizeObserver(layoutPinnedSearchResult);
  pinnedResultsResizeObserver.observe($("findResultsBody"));
  pinnedResultsResizeObserver.observe($("analyseResultHost").querySelector(".analyse-result-editor")!);
  pinnedResultsResizeObserver.observe($("bottomResultsDock"));
  let frame = 0;
  pinnedObserver = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; layoutPinnedSearchResult(); });
  });
  registerAppCommands();
  bindKeybindings();

  bindActions();
  bindSlidingIndicators();
  bindWorkbenchActions();
  bindNativeMenuListener();
  bindTabScroller();
  bindFileDrop();
  bindWindowControls();
  bindWindowCloseGuard();
  bindExplorerResize();
  bindRightSidebarResize();
  bindBottomResultsResize();
  bindMarkdownPreviewResize();
  bindOutsideDismissal();
  setFindView("find", false);
  renderAll();
  void initializeAppUpdate();
  // First paint can run before grid tracks resolve; force layout so Monaco is not 0×0.
  requestEditorLayout();
  void restoreSession(initial)
    .then(async () => {
      await restoreRecoverySnapshots();
      applyWorkbenchAppearance();
      await syncSystemIntegrationPreferences();
      await openStartupArgs();
      openRequestsReady = true;
      await drainOpenRequests();
    })
    .finally(markAppReady);
  log("OtterDive Monaco UI ready");
}

function markAppReady() {
  if (appReadyPromise) return appReadyPromise;
  appReady = true;
  appReadyPromise = new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        requestEditorLayout();
        const finishBoot = () => {
          document.body.classList.remove("booting", "boot-exiting");
          $("bootSplash")?.remove();
        };
        if (document.body.classList.contains("booting") && !prefersReducedMotion()) {
          document.body.classList.add("boot-exiting");
          window.setTimeout(finishBoot, 180);
        } else finishBoot();
        requestAnimationFrame(syncMarkdownModeIndicator);
        resolve();
      });
    });
  });
  return appReadyPromise;
}

function waitForNextPaint() {
  return new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
}

function bindTabScroller() {
  const tabs = $("tabs");
  $("tabScrollLeftButton").addEventListener("click", () => scrollTabs("left"));
  $("tabScrollRightButton").addEventListener("click", () => scrollTabs("right"));
  $("tabOverflowButton").addEventListener("click", toggleTabOverflowMenu);
  tabs.addEventListener("scroll", scheduleTabScrollStateUpdate, { passive: true });
  tabScrollResizeObserver?.disconnect();
  tabScrollResizeObserver = new ResizeObserver(scheduleTabScrollStateUpdate);
  tabScrollResizeObserver.observe(tabs);
  tabScrollResizeObserver.observe($("tabsBar"));
}

function scrollTabs(direction: "left" | "right") {
  const tabs = $("tabs");
  const distance = Math.max(128, Math.floor(tabs.clientWidth * 0.58));
  tabs.scrollBy({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    left: direction === "left" ? -distance : distance,
  });
}

function scheduleTabScrollStateUpdate() {
  window.cancelAnimationFrame(tabScrollFrame);
  tabScrollFrame = window.requestAnimationFrame(updateTabScrollState);
}

function updateTabScrollState() {
  tabScrollFrame = 0;
  const bar = $("tabsBar");
  const tabs = $("tabs");
  const controls = $("tabScrollControls");
  const controlsVisible = !controls.classList.contains("hidden");
  const barGap = Number.parseFloat(window.getComputedStyle(bar).columnGap) || 0;
  const reclaimableWidth = controlsVisible ? controls.offsetWidth + barGap : 0;
  const hasOverflow = tabs.scrollWidth > tabs.clientWidth + reclaimableWidth + 1;
  controls.classList.toggle("hidden", !hasOverflow);
  if (!controlsVisible && hasOverflow) revealActiveTab();

  const maxScrollLeft = Math.max(0, tabs.scrollWidth - tabs.clientWidth);
  $<HTMLButtonElement>("tabScrollLeftButton").disabled = !hasOverflow || tabs.scrollLeft <= 1;
  $<HTMLButtonElement>("tabScrollRightButton").disabled =
    !hasOverflow || tabs.scrollLeft >= maxScrollLeft - 1;
  const invisibleTabs = hasOverflow ? invisibleTabDocuments() : [];
  $<HTMLButtonElement>("tabOverflowButton").disabled = invisibleTabs.length === 0;
  if (!hasOverflow || invisibleTabs.length === 0) {
    closeTabOverflowMenu();
  } else if (!$("tabOverflowMenu").classList.contains("hidden")) {
    renderTabOverflowList(invisibleTabs);
  }
}

function revealActiveTab() {
  window.requestAnimationFrame(() => {
    $("tabs").querySelector<HTMLElement>(".tab.active")?.scrollIntoView({
      behavior: "auto",
      block: "nearest",
      inline: "nearest",
    });
    scheduleTabScrollStateUpdate();
  });
}

function invisibleTabDocuments() {
  const tabs = $("tabs");
  const viewport = tabs.getBoundingClientRect();
  return state.documents.filter((doc) => {
    const tab = tabs.querySelector<HTMLElement>(`[data-document-id="${doc.id}"]`);
    if (!tab) return false;
    const rect = tab.getBoundingClientRect();
    return rect.left < viewport.left - 1 || rect.right > viewport.right + 1;
  });
}

function toggleTabOverflowMenu() {
  const menu = $("tabOverflowMenu");
  if (!menu.classList.contains("hidden")) {
    closeTabOverflowMenu();
    $("tabOverflowButton").focus();
    return;
  }
  openTabOverflowMenu();
}

function openTabOverflowMenu() {
  const docs = invisibleTabDocuments();
  if (docs.length === 0) return;
  closeMenus();
  renderTabOverflowList(docs);

  const appRect = $("app").getBoundingClientRect();
  const triggerRect = $("tabOverflowButton").getBoundingClientRect();
  const menu = $("tabOverflowMenu");
  menu.style.visibility = "hidden";
  menu.classList.remove("hidden");
  const width = menu.offsetWidth || 360;
  const left = Math.max(8, Math.min(triggerRect.right - appRect.left - width, appRect.width - width - 8));
  menu.style.left = `${left}px`;
  menu.style.top = `${triggerRect.bottom - appRect.top + 4}px`;
  menu.style.visibility = "visible";
  $("tabOverflowButton").setAttribute("aria-expanded", "true");
  menu.querySelector<HTMLButtonElement>(".tab-overflow-open")?.focus();
}

function closeTabOverflowMenu() {
  $("tabOverflowMenu").classList.add("hidden");
  $("tabOverflowButton").setAttribute("aria-expanded", "false");
}

function renderTabOverflowList(docs = invisibleTabDocuments()) {
  const list = $("tabOverflowList");
  list.innerHTML = "";
  for (const doc of docs) {
    const item = document.createElement("div");
    const active = doc.id === state.activeId;
    item.className = `tab-overflow-item ${active ? "active" : ""}`;

    const open = document.createElement("button");
    open.type = "button";
    open.className = `tab-overflow-open menu-row ${active ? "active" : ""}`;
    open.setAttribute("role", "menuitem");
    open.title = doc.path || doc.title;
    const icon = document.createElement("span");
    icon.className = "tab-icon-wrap";
    icon.innerHTML = documentTabIcon(doc);
    const title = document.createElement("strong");
    title.className = "tab-title";
    title.textContent = doc.title;
    open.append(icon, title);
    if (doc.dirty) {
      const dirty = document.createElement("span");
      dirty.className = "tab-dirty-dot";
      dirty.title = "未保存";
      open.appendChild(dirty);
    }
    open.addEventListener("click", () => {
      closeTabOverflowMenu();
      activateDocument(doc.id);
    });

    const close = document.createElement("button");
    close.type = "button";
    close.className = "tab-overflow-close";
    close.title = `关闭 ${doc.title}`;
    close.setAttribute("aria-label", `关闭 ${doc.title}`);
    close.innerHTML = iconSvg("X");
    close.addEventListener("click", async () => {
      if (await closeDocument(doc.id)) scheduleTabScrollStateUpdate();
    });
    item.append(open, close);
    list.appendChild(item);
  }
}

function bindFileDrop() {
  if (!appWindow) return;
  void appWindow.onDragDropEvent(({ payload }) => {
    if (payload.type === "leave") {
      setFileDropActive(false);
      setAnalyseDropActive(false);
      return;
    }

    const insideEditor = isDropPositionInsideEditor(payload.position);
    const insideAnalyse = isDropPositionInsideElement(payload.position, "analyseToolPane");
    if (payload.type === "enter" || payload.type === "over") {
      setFileDropActive(insideEditor);
      setAnalyseDropActive(insideAnalyse);
      return;
    }

    setFileDropActive(false);
    setAnalyseDropActive(false);
    if (payload.paths.length === 0) return;
    if (insideAnalyse && analysePanel) {
      const profilePath = payload.paths.find((path) => path.toLowerCase().endsWith(".xml")) ?? payload.paths[0];
      fileDropTask = fileDropTask
        .then(() => analysePanel?.loadProfilePath(profilePath, "replace"))
        .catch((error) => log(`拖放加载 Analyse Profile 失败：${String(error)}`));
      return;
    }
    if (!insideEditor) return;
    fileDropTask = fileDropTask
      .then(() => openDroppedFiles(payload.paths))
      .catch((error) => log(`拖放打开失败：${String(error)}`));
  }).catch((error) => log(`初始化文件拖放失败：${String(error)}`));
}

function isDropPositionInsideEditor(position: { x: number; y: number }) {
  return isDropPositionInsideElement(position, "editorArea");
}

function isDropPositionInsideElement(position: { x: number; y: number }, id: string) {
  const element = $<HTMLElement>(id);
  if (element.classList.contains("hidden")) return false;
  const rect = element.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  const x = position.x / scale;
  const y = position.y / scale;
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function setFileDropActive(active: boolean) {
  $("editorArea").classList.toggle("file-drop-active", active);
}

function setAnalyseDropActive(active: boolean) {
  $("analyseToolPane").classList.toggle("analyse-drop-active", active);
}

async function openDroppedFiles(paths: string[]) {
  const doc = activeDocument();
  if (isMarkdownLikeDocument(doc) && !doc.readOnly && !isReadingDocument(doc)) {
    const images = paths.filter((path) => /\.(?:png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(path));
    for (const path of images) {
      try {
        if (!state.documents.includes(doc) || doc.id !== state.activeId) break;
        if (isMarkdownWysiwygActive(doc)) await (await ensureMarkdownEditor(doc))?.pasteImage(path);
        else {
          const source = await storeMarkdownImage(doc, path);
          if (doc.id === state.activeId) insertMarkdownText(`![${fileNameFromPath(path).replace(/[\[\]]/g, "")}](${source})\n`);
        }
      } catch (error) { log(`插入图片失败：${fileNameFromPath(path)}：${String(error)}`); }
    }
    paths = paths.filter((path) => !images.includes(path));
    if (!paths.length) return;
  }
  const result = await openPaths(paths, {
    activate: "last",
    origin: "standalone",
    remember: true,
  });
  result.failed.forEach(({ error, path }) => {
    log(`拖放打开失败：${fileNameFromPath(path)}：${String(error)}`);
  });
  if (result.documents.length > 0) focusActiveEditor();
  log(`拖放打开 ${result.documents.length} 个文件${result.failed.length > 0 ? `，${result.failed.length} 个失败` : ""}`);
}

function registerAppCommands() {
  appCommands.clear();
  const editorOnly = () => isEditorSurfaceFocused() && (isSideEditorActive() || !isMarkdownWysiwygActive());
  const markdownOnly = () => isEditorSurfaceFocused() && !isSideEditorActive() && isMarkdownLikeDocument();
  const commands: AppCommand[] = [
    command("file.new", "新建文件", "文件", newDocument, { allowInInput: true }),
    command("file.newMarkdown", "新建 Markdown", "文件", newMarkdownDocument, { allowInInput: true }),
    command("navigation.back", "返回上一个文档位置", "导航", navigateMarkdownBack, { enabled: () => markdownNavigation.canBack, allowInInput: true }),
    command("navigation.forward", "前往下一个文档位置", "导航", navigateMarkdownForward, { enabled: () => markdownNavigation.canForward, allowInInput: true }),
    command("file.open", "打开文件", "文件", () => openDocument(), { allowInInput: true }),
    command("file.openFolder", "打开工作区", "文件", () => chooseWorkspace(), { allowInInput: true }),
    command("file.openRecent", "最近打开", "文件", () => toggleMenu("recentMenu"), { allowInInput: true }),
    command("workspace.close", "关闭工作区", "文件", closeWorkspace, { enabled: () => Boolean(state.workspace) }),
    command("workspace.singleMode", "切换到单文件模式", "视图", () => setWorkMode("single")),
    command("workspace.folderMode", "切换到工作区模式", "视图", enterWorkspaceMode),
    command("file.save", "保存", "文件", () => saveActive(), { allowInInput: true }),
    command("file.saveAs", "另存为", "文件", () => saveAsActive(), { allowInInput: true }),
    command("file.saveAll", "保存全部", "文件", () => saveAll(), { allowInInput: true }),
    command("file.exportPdf", "导出带大纲 PDF", "文件", exportActiveMarkdownPdf, {
      allowInInput: true,
      when: () => isMarkdownLikeDocument(),
    }),
    command("file.print", "系统打印", "文件", printActiveMarkdown, {
      allowInInput: true,
      when: () => isMarkdownLikeDocument(),
    }),
    command("file.close", "关闭当前标签", "文件", async () => { await closeDocument(commandDocument().id); }, { allowInInput: true }),
    command("file.reopenClosed", "重新打开已关闭标签", "文件", reopenClosedDocument, {
      allowInInput: true,
      enabled: () => closedDocuments.length > 0,
    }),
    command("tabs.next", "切换到下一个标签", "标签", () => activateAdjacentDocument(1), { allowInInput: true }),
    command("tabs.previous", "切换到上一个标签", "标签", () => activateAdjacentDocument(-1), { allowInInput: true }),
    command("tabs.closeOthers", "关闭其他标签", "标签", () => closeOtherTabsFor(state.activeId)),
    command("tabs.closeLeft", "关闭左侧标签", "标签", () => closeTabsToLeftFor(state.activeId)),
    command("tabs.closeRight", "关闭右侧标签", "标签", () => closeTabsToRightFor(state.activeId)),
    command("tabs.closeSaved", "关闭已保存标签", "标签", closeSavedTabs),
    command("edit.undo", "撤销", "编辑", undoEditor, { when: () => isEditorSurfaceFocused() }),
    command("edit.redo", "重做", "编辑", redoEditor, { when: () => isEditorSurfaceFocused() }),
    command("edit.cut", "剪切", "编辑", () => runEditorAction("editor.action.clipboardCutAction"), { when: () => isEditorSurfaceFocused() }),
    command("edit.copy", "复制", "编辑", () => runEditorAction("editor.action.clipboardCopyAction"), { when: () => isEditorSurfaceFocused() }),
    command("edit.paste", "粘贴", "编辑", () => runEditorAction("editor.action.clipboardPasteAction"), { when: () => isEditorSurfaceFocused() }),
    command("edit.pastePlain", "粘贴为纯文本", "编辑", pastePlainText, { when: () => isEditorSurfaceFocused() }),
    command("edit.selectAll", "全选", "选择", selectAllEditor, { when: () => isEditorSurfaceFocused() }),
    command("edit.uppercase", "转为大写", "编辑", transformToUppercase, { when: editorOnly }),
    command("edit.lowercase", "转为小写", "编辑", transformToLowercase, { when: editorOnly }),
    editorCommand("editor.duplicateLineDown", "向下复制行", "editor.action.copyLinesDownAction", editorOnly),
    editorCommand("editor.insertLineAfter", "在下方插入行", "editor.action.insertLineAfter", editorOnly),
    editorCommand("editor.insertLineBefore", "在上方插入行", "editor.action.insertLineBefore", editorOnly),
    editorCommand("editor.indentLines", "增加行缩进", "editor.action.indentLines", editorOnly),
    editorCommand("editor.outdentLines", "减少行缩进", "editor.action.outdentLines", editorOnly),
    editorCommand("editor.deleteLine", "删除当前行", "editor.action.deleteLines", editorOnly),
    editorCommand("editor.moveLineUp", "向上移动行", "editor.action.moveLinesUpAction", editorOnly),
    editorCommand("editor.moveLineDown", "向下移动行", "editor.action.moveLinesDownAction", editorOnly),
    editorCommand("editor.toggleLineComment", "切换行注释", "editor.action.commentLine", editorOnly),
    editorCommand("editor.toggleBlockComment", "切换块注释", "editor.action.blockComment", editorOnly),
    command("editor.formatDocument", "格式化文档", "编辑", formatActiveDocument, {
      when: editorOnly,
    }),
    command("edit.optimizeSpacing", "优化中英文间距", "编辑", optimizeActiveTextSpacing, {
      enabled: () => canOptimizeTextSpacing(),
    }),
    editorCommand("editor.selectNextOccurrence", "选中下一个同词", "editor.action.addSelectionToNextFindMatch", editorOnly),
    editorCommand("editor.selectAllOccurrences", "选中所有同词", "editor.action.selectHighlights", editorOnly),
    editorCommand("editor.addCursorAbove", "在上方添加光标", "editor.action.insertCursorAbove", editorOnly),
    editorCommand("editor.addCursorBelow", "在下方添加光标", "editor.action.insertCursorBelow", editorOnly),
    editorCommand("editor.triggerSuggest", "触发建议", "editor.action.triggerSuggest", editorOnly),
    editorCommand("editor.triggerParameterHints", "触发参数提示", "editor.action.triggerParameterHints", editorOnly),
    editorCommand("editor.quickOutline", "转到文件中的符号", "editor.action.quickOutline", editorOnly),
    editorCommand("editor.goToBracket", "跳转到匹配括号", "editor.action.jumpToBracket", editorOnly),
    editorCommand("editor.renameSymbol", "重命名符号", "editor.action.rename", editorOnly),
    editorCommand("editor.fold", "折叠当前区域", "editor.fold", editorOnly),
    editorCommand("editor.unfold", "展开当前区域", "editor.unfold", editorOnly),
    editorCommand("editor.foldAll", "全部折叠", "editor.foldAll", editorOnly),
    editorCommand("editor.unfoldAll", "全部展开", "editor.unfoldAll", editorOnly),
    editorCommand("editor.trimTrailingWhitespace", "删除行尾空白", "editor.action.trimTrailingWhitespace", editorOnly),
    editorCommand("editor.sortLinesAscending", "按升序排列行", "editor.action.sortLinesAscending", editorOnly),
    editorCommand("editor.sortLinesDescending", "按降序排列行", "editor.action.sortLinesDescending", editorOnly),
    command("search.find", "查找", "查找", () => openCurrentFind("find"), { allowInInput: true, when: () => isEditorSurfaceFocused() }),
    command("search.replace", "替换", "查找", () => openCurrentFind("replace"), { allowInInput: true, when: () => isEditorSurfaceFocused() }),
    command("search.next", "查找下一个", "查找", () => findNextResult(), { allowInInput: true, when: () => isEditorSurfaceFocused() }),
    command("search.previous", "查找上一个", "查找", () => findPreviousResult(), { allowInInput: true, when: () => isEditorSurfaceFocused() }),
    command("search.workspaceFind", "在文件中查找", "查找", () => openWorkspaceFind("workspace-find"), { allowInInput: true, enabled: () => Boolean(state.workspace) }),
    command("search.workspaceReplace", "在文件中替换", "查找", () => openWorkspaceFind("workspace-replace"), { allowInInput: true, enabled: () => Boolean(state.workspace) }),
    command("search.findAllCurrent", "查找当前文件全部结果", "查找", () => findCurrent(true), { allowInInput: true, when: () => isEditorSurfaceFocused() }),
    command("search.clearResults", "清除查找结果", "查找", clearSearchResults),
    command("analyse.togglePanel", "切换 Analyse 面板", "Analyse", toggleAnalysePanel, { allowInInput: true, priority: 20 }),
    command("analyse.addSelectionAsPattern", "将选区添加为 Analyse Pattern", "Analyse", addSelectionAsAnalysePattern, {
      when: () => Boolean(selectedSourceTextForAnalyse()),
      priority: 20,
    }),
    command("analyse.run", "运行 Analyse", "Analyse", () => analysePanel?.run(), { allowInInput: true }),
    command("analyse.cancel", "取消 Analyse", "Analyse", () => analysePanel?.cancel(), { allowInInput: true }),
    command("analyse.clear", "清空 Analyse Pattern", "Analyse", () => analysePanel?.clearPatterns(), { allowInInput: true }),
    command("analyse.openProfile", "加载 Analyse Profile", "Analyse", () => analysePanel?.loadProfile(), { allowInInput: true }),
    command("analyse.saveProfile", "保存 Analyse Profile", "Analyse", () => analysePanel?.saveProfile(), { allowInInput: true }),
    command("analyse.options", "聚焦 Analyse 配置", "Analyse", () => {
      openAnalysePanel();
      analysePanel?.focusOptions();
    }, { allowInInput: true }),
    command("analyse.focusResult", "聚焦 Analyse 结果", "Analyse", () => {
      openAnalysePanel();
      analysePanel?.focusResult();
    }, { allowInInput: true }),
    command("navigation.goToLine", "跳转到行", "导航", goToLine, { when: () => isEditorSurfaceFocused() }),
    command("navigation.quickOpen", "快速打开文件", "导航", openQuickOpen, { allowInInput: true }),
    command("navigation.commandPalette", "命令面板", "导航", () => openCommandPalette("commands"), { allowInInput: true }),
    command("navigation.focusExplorer", "聚焦文件资源管理器", "导航", focusExplorer, { enabled: () => Boolean(state.workspace) }),
    command("view.toggleExplorer", "切换文件资源管理器", "视图", toggleExplorer, { allowInInput: true }),
    command("view.openSettings", "打开设置", "视图", openSettingsPage, { allowInInput: true }),
    command("view.toggleRightSidebar", "切换右侧栏", "视图", toggleRightSidebar, { allowInInput: true }),
    command("view.toggleWordWrap", "切换自动换行", "视图", toggleWordWrap),
    command("view.toggleMinimap", "切换缩略图", "视图", toggleMinimap),
    command("view.toggleWhitespace", "切换空白符", "视图", cycleWhitespace),
    command("view.zoomIn", "增大编辑器字号", "视图", () => setFontSize(state.fontSize + 1), { allowInInput: true }),
    command("view.zoomOut", "减小编辑器字号", "视图", () => setFontSize(state.fontSize - 1), { allowInInput: true }),
    command("view.zoomReset", "重置编辑器字号", "视图", () => setFontSize(DEFAULT_EDITOR_FONT_SIZE), { allowInInput: true }),
    command("view.toggleTheme", "切换主题", "视图", toggleTheme, { allowInInput: true }),
    command("bookmark.toggle", "切换书签", "书签", toggleBookmark, { when: editorOnly }),
    command("bookmark.next", "下一个书签", "书签", () => navigateBookmark(1), { when: editorOnly }),
    command("bookmark.previous", "上一个书签", "书签", () => navigateBookmark(-1), { when: editorOnly }),
    command("markdown.readingBookmarks", "标题书签", "Markdown", openReadingBookmarks, { enabled: () => isReadingDocument() && !isSideEditorActive() }),
    command("markdown.outline", "Markdown 大纲", "Markdown", openMarkdownOutline, {
      when: () => !isSideEditorActive() && isMarkdownLikeDocument(), priority: 20,
    }),
    markdownCommand("markdown.bold", "粗体", "format:strong", markdownOnly),
    markdownCommand("markdown.italic", "斜体", "format:em", markdownOnly),
    markdownCommand("markdown.inlineCode", "行内代码", "format:inline_code", markdownOnly),
    markdownCommand("markdown.link", "插入链接", "format:link", markdownOnly),
    markdownCommand("markdown.heading1", "一级标题", "paragraph:heading 1", markdownOnly),
    markdownCommand("markdown.heading2", "二级标题", "paragraph:heading 2", markdownOnly),
    markdownCommand("markdown.heading3", "三级标题", "paragraph:heading 3", markdownOnly),
    markdownCommand("markdown.heading4", "四级标题", "paragraph:heading 4", markdownOnly),
    markdownCommand("markdown.heading5", "五级标题", "paragraph:heading 5", markdownOnly),
    markdownCommand("markdown.heading6", "六级标题", "paragraph:heading 6", markdownOnly),
    markdownCommand("markdown.paragraph", "正文", "paragraph:paragraph", markdownOnly),
    markdownCommand("markdown.insertImage", "插入图片", "insert:image", markdownOnly),
    markdownCommand("markdown.insertTable", "插入表格", "insert:table", markdownOnly),
    markdownCommand("markdown.codeBlock", "插入代码块", "paragraph:pre", markdownOnly),
    markdownCommand("markdown.mathBlock", "插入公式块", "paragraph:mathblock", markdownOnly),
    command("markdown.modeWysiwyg", "Markdown 即时编辑", "Markdown", () => setMarkdownEditMode("wysiwyg"), { when: markdownOnly }),
    command("markdown.modeSplit", "Markdown 分屏预览", "Markdown", () => setMarkdownEditMode("split"), { when: markdownOnly }),
    command("markdown.modeSource", "Markdown 源码", "Markdown", () => setMarkdownEditMode("source"), { when: markdownOnly }),
  ];
  commands.forEach((item) => appCommands.set(item.id, item));
}

function command(
  id: string,
  title: string,
  category: CommandCategory,
  run: () => void | Promise<void>,
  options: Omit<AppCommand, "id" | "title" | "category" | "run"> = {},
): AppCommand {
  return { id, title, category, run, ...options };
}

function editorCommand(id: string, title: string, actionId: string, when: () => boolean): AppCommand {
  return command(id, title, "编辑", () => runEditorAction(actionId), { when });
}

function markdownCommand(id: string, title: string, action: string, when: () => boolean): AppCommand {
  return command(id, title, "Markdown", () => runMarkdownShortcutAction(action), { when, priority: 20 });
}

function bindKeybindings() {
  document.addEventListener("keydown", handleGlobalFindKeybinding, true);
  document.addEventListener("focusin", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("#workbenchSidePane")) sideEditorFocused = true;
    else if (target?.closest("#editor, #markdownWysiwyg, #markdownPreview, #pagedSectionPreview, #currentFindDock, #findPopover")) sideEditorFocused = false;
    else return;
    renderChrome();
  });
  $("editor").addEventListener("keydown", handleEditorKeybinding, true);
  $("markdownWysiwyg").addEventListener("keydown", handleEditorKeybinding, true);
  $("markdownPreview").addEventListener("keydown", handleEditorKeybinding, true);
  $("pagedSectionPreview").addEventListener("keydown", handleEditorKeybinding, true);
}

const NATIVE_CLIPBOARD_SHORTCUTS = new globalThis.Map([
  ["Ctrl+C", "edit.copy"],
  ["Ctrl+X", "edit.cut"],
  ["Ctrl+V", "edit.paste"],
]);

function handleGlobalFindKeybinding(event: KeyboardEvent) {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest("dialog[open], #workbenchSidePane")) return;
  if (recordingKeybindingCommandId) return;
  if (event.defaultPrevented) return;
  const stroke = keyboardEventStroke(event);
  if (!stroke || !activeCommandBindings("search.find").includes(stroke)) return;
  event.preventDefault();
  event.stopPropagation();
  clearPendingKeybindingChord();
  closeMenus();
  openCurrentFind("find");
}

function handleEditorKeybinding(event: KeyboardEvent) {
  const stroke = keyboardEventStroke(event);
  if (!stroke) return;
  const chord = pendingKeybindingChord ? `${pendingKeybindingChord} ${stroke}` : stroke;
  const exact = matchingCommands(chord, false);
  const prefix = hasMatchingChordPrefix(chord, false);
  if (usesNativeClipboardShortcut(stroke, exact[0])) {
    clearPendingKeybindingChord();
    return;
  }
  if (exact.length > 0 && !prefix) {
    event.preventDefault();
    event.stopPropagation();
    clearPendingKeybindingChord();
    void executeAppCommand(exact[0]);
    return;
  }
  if (prefix) {
    event.preventDefault();
    event.stopPropagation();
    setPendingKeybindingChord(chord);
    return;
  }
  if (pendingKeybindingChord) {
    clearPendingKeybindingChord();
    const standalone = matchingCommands(stroke, false);
    if (usesNativeClipboardShortcut(stroke, standalone[0])) return;
    if (standalone.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      void executeAppCommand(standalone[0]);
    }
  }
}

function usesNativeClipboardShortcut(stroke: string, command: AppCommand | undefined) {
  return NATIVE_CLIPBOARD_SHORTCUTS.get(stroke) === command?.id;
}

function matchingCommands(binding: string, targetIsInput: boolean) {
  return [...appCommands.values()]
    .filter((item) => commandIsAvailable(item, targetIsInput))
    .filter((item) => activeCommandBindings(item.id).includes(binding))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}

function hasMatchingChordPrefix(binding: string, targetIsInput: boolean) {
  return [...appCommands.values()]
    .filter((item) => commandIsAvailable(item, targetIsInput))
    .some((item) => activeCommandBindings(item.id).some((candidate) => bindingStartsWith(candidate, binding)));
}

function commandIsAvailable(item: AppCommand, targetIsInput = false) {
  if (workspaceMoveInProgress) return false;
  if (targetIsInput && !item.allowInInput) return false;
  if (isReadingDocument(commandDocument()) && /^(?:edit\.(?:undo|redo|cut|paste|uppercase|lowercase)|editor\.format|markdown\.(?:insert|table|image))/.test(item.id)) return false;
  return (item.when?.() ?? true) && (item.enabled?.() ?? true);
}

async function executeAppCommand(item: AppCommand) {
  if (workspaceMoveInProgress) return;
  closeMenus();
  try { await item.run(); }
  catch (error) { await showWorkbenchError(error); }
}

function activeCommandBindings(commandId: string) {
  return commandBindings(commandId, state.keymapProfile, state.mode, state.keybindingOverrides);
}

function setPendingKeybindingChord(value: string) {
  pendingKeybindingChord = value;
  window.clearTimeout(pendingKeybindingChordTimer);
  pendingKeybindingChordTimer = window.setTimeout(clearPendingKeybindingChord, 1600);
  state.keybindingHint = `${value} 等待下一按键`;
  renderChrome();
}

function clearPendingKeybindingChord() {
  window.clearTimeout(pendingKeybindingChordTimer);
  pendingKeybindingChord = "";
  state.keybindingHint = "";
  if (editor) renderChrome();
}

function isEditorSurfaceFocused() {
  const active = document.activeElement;
  return active instanceof HTMLElement && Boolean(active.closest("#editor, #markdownWysiwyg, .workbench-side-editor-host"));
}

function isSideEditorActive() {
  return sideEditorFocused && Boolean(sideEditor && state.documents.some((doc) => doc.id === sideDocumentId));
}

function commandDocument() {
  return (isSideEditorActive() ? state.documents.find((doc) => doc.id === sideDocumentId) : null) ?? activeDocument();
}

function commandEditor() {
  return isSideEditorActive() ? sideEditor!.editor : editor;
}

function bindActions() {
  $("persistenceErrorButton").addEventListener("click", () => void showAlert({
    title: "保存或恢复副本未完成", subtitle: "请检查磁盘空间和文件权限，然后重试保存。",
    body: [...persistenceErrors.values()].join("\n\n"), okLabel: "返回编辑",
  }));
  bindMarkdownDiagramActions({ isNative: () => isTauriRuntime, documentTitle: () => activeDocument()?.title ?? "Markdown", defaultDirectory: () => preferredDialogDirectory(), notify: log });
  document.addEventListener("contextmenu", (event) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.closest(".monaco-editor, input, textarea") || target?.isContentEditable) return;
    event.preventDefault();
  });
  const outlineResizeObserver = new ResizeObserver(layoutDocumentOutline);
  outlineResizeObserver.observe($("documentView"));
  $("markdownWysiwyg").addEventListener("scroll", scheduleOutlineActiveHeading, true);
  $("markdownPreview").addEventListener("scroll", () => {
    if (isReadingDocument()) outlineNavigation = retainedOutlineNavigation(outlineNavigation, $("markdownPreview").scrollTop);
    scheduleOutlineActiveHeading();
  });
  const outlineFilter = $<HTMLInputElement>("outlineFilter");
  outlineFilter.addEventListener("input", applyOutlineFilter);
  $("documentOutline").addEventListener("keydown", (event) => {
    if (isInputMethodComposing(event) || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (outlineFilter.value && (event.target === outlineFilter || $("outlineList").contains(event.target as Node))) {
        outlineFilter.value = "";
        applyOutlineFilter();
        outlineFilter.focus();
      } else {
        ($("outlineOptions") as HTMLDetailsElement).open = false;
        if (isReadingDocument()) $("markdownPreview").focus({ preventScroll: true });
        else focusActiveEditor();
      }
      return;
    }
    handleOutlineNavigationKey(event, outlineFilter, $("outlineList"));
  });
  $("outlineDisplayMode").addEventListener("change", () => {
    state.outlineDisplayMode = $<HTMLSelectElement>("outlineDisplayMode").value === "always" ? "always" : "hover";
    renderDocumentOutline();
    scheduleSessionSave();
  });
  $("outlinePositionButton").addEventListener("click", () => {
    state.outlinePosition = state.outlinePosition === "left" ? "right" : "left";
    renderDocumentOutline();
    scheduleSessionSave();
  });
  bindAppMenus();
  bindMarkdownContextMenu();
  dismissMarkdownLinkPopover = bindMarkdownLinkPopover($("markdownPreview"), {
    macOS: isMacOSRuntime,
    context: () => {
      const doc = activeDocument();
      return isReadingDocument(doc) ? { id: doc.id, path: doc.path, workspaceRoot: state.workspace?.root } : null;
    },
    samePath: (a, b) => normalizePathForCompare(a) === normalizePathForCompare(b),
    read: readMarkdownPopoverSource,
    render: async text => (await loadMarkdownModule()).renderMarkdownPopoverDocument(text, markdownPreviewOptions()),
  });
  $("markdownPreview").addEventListener("click", handleMarkdownPreviewClick);
  $("tree").addEventListener("scroll", scheduleScrollSessionSave, { passive: true });
  $("tree").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(".tree-item");
    if (!button) return;
    const path = button.dataset.path ?? "";
    if (button.classList.contains("dir")) toggleDirectoryCollapse(path);
    else if (button.classList.contains("file")) void openPath(path);
  });
  $("tree").addEventListener("keydown", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(".tree-item");
    if (button) void handleTreeItemKeydown(button, event as KeyboardEvent).catch(showWorkbenchError);
  });
  $("newButton").addEventListener("click", newDocument);
  $("openButton").addEventListener("click", openDocument);
  $("workspaceButton").addEventListener("click", () => void enterWorkspaceMode());
  $("saveButton").addEventListener("click", saveActive);
  $("saveAsButton").addEventListener("click", saveAsActive);
  $("saveAllButton").addEventListener("click", saveAll);
  $("printButton").addEventListener("click", () => void exportActiveMarkdownPdf());
  $("undoButton").addEventListener("click", undoEditor);
  $("redoButton").addEventListener("click", redoEditor);
  $("uppercaseButton").addEventListener("click", transformToUppercase);
  $("lowercaseButton").addEventListener("click", transformToLowercase);
  $("formatDocumentButton").addEventListener("click", () => void formatActiveDocument());
  $("tabs").addEventListener("mousedown", (event) => {
    if (event.button === 0 && event.target === event.currentTarget) event.preventDefault();
  });
  $("tabs").addEventListener("dblclick", (event) => {
    if (event.button !== 0 || event.target !== event.currentTarget) return;
    event.preventDefault();
    window.getSelection()?.removeAllRanges();
    if (state.doubleClickDocumentType === "md") newMarkdownDocument();
    else newDocument();
  });
  $("findButton").addEventListener("click", () => {
    openCurrentFind("find");
  });
  $("replaceButton").addEventListener("click", () => {
    openCurrentFind("replace");
  });
  $("commandButton").addEventListener("click", () => openCommandPalette("commands"));
  $("goToLineButton").addEventListener("click", goToLine);
  $("wordWrapButton").addEventListener("click", toggleWordWrap);
  $("findRailButton").addEventListener("click", () => {
    void openWorkspaceFind("workspace-find");
  });
  $("rightSidebarToggleButton").addEventListener("click", toggleRightSidebar);
  document.querySelectorAll<HTMLButtonElement>("[data-bottom-result]").forEach((button) => {
    button.addEventListener("click", () => {
      openBottomResults(button.dataset.bottomResult as BottomResultTool);
    });
  });
  $("closeBottomResultsButton").addEventListener("click", closeBottomResults);
  $("editorArea").addEventListener("wheel", handleEditorWheelZoom, { passive: false });
  $("findResultsBody").addEventListener("wheel", handleSearchResultWheel, { passive: false });
  $("findResultsBody").addEventListener("keydown", handleSearchResultKeydown);
  $("findResultsBody").addEventListener("click", handleSearchResultPin, true);
  $("findResultsBody").addEventListener("scroll", syncPinnedSearchResultScroll, true);
  $("pinnedResultsList").addEventListener("scroll", syncPinnedSearchResultScroll);
  $("pinnedResultsList").addEventListener("wheel", handleSearchResultWheel, { passive: false });
  $("clearPinnedResultsButton").addEventListener("click", () => unpinSearchResult());
  $("togglePinnedResultsButton").addEventListener("click", () => setPinnedResultsOpen(!pinnedResultsOpen));
  $("collapsePinnedResultsButton").addEventListener("click", () => setPinnedResultsOpen(false));
  $("pinnedSearchComparison").addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    setPinnedResultsOpen(false);
  });
  $("pinnedResultsList").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-unpin-id]");
    if (button) unpinSearchResult(button.dataset.unpinId);
    const source = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-pin-source]");
    if (source?.dataset.pinSource) void openPinnedResult(source.dataset.pinSource);
  });
  $("pinSelectedSearchResultsButton").addEventListener("mousedown", event => event.preventDefault());
  $("pinSelectedSearchResultsButton").addEventListener("click", pinSelectedSearchResults);
  document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !($("findResultsBody").contains(selection.anchorNode) || $("findResultsBody").contains(selection.focusNode))) {
      $<HTMLButtonElement>("pinSelectedSearchResultsButton").disabled = true;
      return;
    }
    $<HTMLButtonElement>("pinSelectedSearchResultsButton").disabled = !selectedSearchResultRows().length;
  });
  $("findCurrentButton").addEventListener("click", () => findSelectedDocuments(true));
  $("findNextButton").addEventListener("click", () => void findNextResult());
  $("findPreviousButton").addEventListener("click", () => void findPreviousResult());
  $("replaceCurrentButton").addEventListener("click", replaceCurrentFile);
  $("replaceAllCurrentButton").addEventListener("click", replaceAllSelectedDocuments);
  $("findWorkspaceButton").addEventListener("click", () => void searchWorkspace());
  $("previewWorkspaceReplaceButton").addEventListener("click", () => void previewWorkspaceReplace());
  $("closeCurrentFindButton").addEventListener("click", closeFind);
  $("currentFindDock").addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || isInputMethodComposing(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!$("currentFindHistoryMenu").classList.contains("hidden")) closeCurrentFindHistory();
    else closeFind();
  });
  $("currentFindHistoryButton").addEventListener("click", () => {
    toggleCurrentFindHistory();
    ($("currentFindInput") as HTMLInputElement).focus();
  });
  $("findHistoryButton").addEventListener("click", () => toggleSearchHistory("find"));
  $("replaceHistoryButton").addEventListener("click", () => toggleSearchHistory("replace"));
  $("currentFindPreviousButton").addEventListener("click", () => {
    syncCurrentFindControls();
    commitSearchHistory();
    void findPreviousResult();
  });
  $("currentFindNextButton").addEventListener("click", () => {
    syncCurrentFindControls();
    commitSearchHistory();
    void findNextResult();
  });
  $("currentFindAllButton").addEventListener("click", () => {
    syncCurrentFindControls();
    findSelectedDocuments(true);
  });
  $("currentReplaceButton").addEventListener("click", () => {
    syncCurrentFindControls();
    replaceCurrentFile();
  });
  $("currentReplaceAllButton").addEventListener("click", () => {
    syncCurrentFindControls();
    replaceAllSelectedDocuments();
  });
  $("currentFindInput").addEventListener("input", handleCurrentFindInput);
  $("currentFindInput").addEventListener("compositionstart", cancelScheduledCurrentFind);
  $("currentFindInput").addEventListener("compositionend", scheduleCurrentFind);
  $("currentReplaceInput").addEventListener("input", syncCurrentFindControls);
  ["currentMatchCaseInput", "currentWholeWordInput", "currentWrapInput", "currentReverseInput"].forEach((id) => {
    $(id).addEventListener("change", scheduleCurrentFind);
  });
  ["currentRegexInput", "currentExtendedInput"].forEach((id) => {
    $(id).addEventListener("change", () => {
      if ($<HTMLInputElement>(id).checked) {
        $<HTMLInputElement>(id === "currentRegexInput" ? "currentExtendedInput" : "currentRegexInput").checked = false;
      }
      scheduleCurrentFind();
    });
  });
  $("currentSelectionInput").addEventListener("change", () => {
    if ($<HTMLInputElement>("currentSelectionInput").checked) captureCurrentSearchSelection();
    scheduleCurrentFind();
  });
  $("searchSelectionInput").addEventListener("change", () => {
    if ($<HTMLInputElement>("searchSelectionInput").checked) captureCurrentSearchSelection();
  });
  $("currentAllOpenFilesInput").addEventListener("change", () => {
    syncCurrentFindControls();
    renderSearchScopeControls();
    scheduleCurrentFind();
  });
  $("allOpenFilesInput").addEventListener("change", () => {
    ($("currentAllOpenFilesInput") as HTMLInputElement).checked = searchAllOpenFilesEnabled();
    renderSearchScopeControls();
    if (!$("currentFindDock").classList.contains("hidden")) scheduleCurrentFind();
    scheduleSessionSave();
  });
  $("currentFindInput").addEventListener("keydown", (event) => {
    const keyboardEvent = event as KeyboardEvent;
    if (isInputMethodComposing(keyboardEvent)) return;
    if (keyboardEvent.altKey && keyboardEvent.key === "ArrowDown") {
      event.preventDefault();
      openCurrentFindHistory();
      moveCurrentFindHistorySelection(1);
      return;
    }
    if (!$("currentFindHistoryMenu").classList.contains("hidden")) {
      if (keyboardEvent.key === "ArrowDown" || keyboardEvent.key === "ArrowUp") {
        event.preventDefault();
        moveCurrentFindHistorySelection(keyboardEvent.key === "ArrowDown" ? 1 : -1);
        return;
      }
      if (keyboardEvent.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeCurrentFindHistory();
        return;
      }
      if (keyboardEvent.key === "Enter" && selectActiveCurrentFindHistory()) {
        event.preventDefault();
        return;
      }
    }
    if (keyboardEvent.key !== "Enter") return;
    event.preventDefault();
    syncCurrentFindControls();
    commitSearchHistory();
    if (keyboardEvent.shiftKey) void findPreviousResult();
    else void findNextResult();
  });
  $("rightSearchToolButton").addEventListener("click", () => {
    const workspace = state.mode === "workspace" && Boolean(state.workspace);
    if (!workspace && !hasCurrentSearchResults()) return;
    if (workspace && state.findView !== "workspace-find" && state.findView !== "workspace-replace") {
      setFindView("workspace-find");
    }
    setRightTool("search");
  });
  $("outlineButton").addEventListener("click", () => {
    state.outlineOpen = !state.outlineOpen;
    renderDocumentOutline();
    if (state.outlineOpen) outlineFilter.focus();
    scheduleSessionSave();
  });
  $("analyseButton").addEventListener("click", openAnalysePanel);
  $("languageButton").addEventListener("click", () => toggleMenu("languageMenu"));
  $("encodingButton").addEventListener("click", () => toggleMenu("encodingMenu"));
  $("lineEndingButton").addEventListener("click", () => toggleMenu("lineEndingMenu"));
  $("recentButton").addEventListener("click", () => toggleMenu("recentMenu"));
  $("settingsButton").addEventListener("click", openSettingsPage);
  $("settingsCloseButton").addEventListener("click", closeSettingsPage);
  document.querySelectorAll<HTMLAnchorElement>(".about-link").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!isTauriRuntime) return;
      event.preventDefault();
      void invoke("open_project_link", { url: link.href }).catch((error) => {
        void showWorkbenchError(`无法打开项目页面：${String(error)}`);
      });
    });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-settings-section]").forEach((button) => {
    button.addEventListener("click", () => selectSettingsSection(button.dataset.settingsSection as SettingsSection));
  });
  $("settingsThemeSystem").addEventListener("click", () => setThemePreference("system", $("settingsThemeSystem")));
  $("settingsThemeLight").addEventListener("click", () => setThemePreference("light", $("settingsThemeLight")));
  $("settingsThemeDark").addEventListener("click", () => setThemePreference("dark", $("settingsThemeDark")));
  $("settingsThemePresets").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-theme-preset]");
    if (button?.dataset.themePreset) setThemePreset(button.dataset.themePreset);
  });
  for (const [key, id] of Object.entries(THEME_COLOR_CONTROLS) as Array<[ThemeColorKey, string]>) {
    $<HTMLInputElement>(id).addEventListener("input", (event) => {
      setThemeColor(key, (event.currentTarget as HTMLInputElement).value);
    });
  }
  $("settingsThemeColorsReset").addEventListener("click", resetCurrentThemeColors);
  $("settingsShellFontMinus").addEventListener("click", () => setShellFontSize(state.shellFontSize - 1));
  $("settingsShellFontPlus").addEventListener("click", () => setShellFontSize(state.shellFontSize + 1));
  $("settingsFontMinus").addEventListener("click", () => setFontSize(state.fontSize - 1));
  $("settingsFontPlus").addEventListener("click", () => setFontSize(state.fontSize + 1));
  bindFontDropdown("settingsShellFontModeButton", "settingsShellFontModeMenu", (value) => setFontMode("shell", value));
  bindFontDropdown("settingsShellFontPresetButton", "settingsShellFontPresetMenu", (value) => setFontPreset("shell", value));
  bindFontDropdown("settingsEditorFontModeButton", "settingsEditorFontModeMenu", (value) => setFontMode("editor", value));
  bindFontDropdown("settingsEditorFontPresetButton", "settingsEditorFontPresetMenu", (value) => setFontPreset("editor", value));
  bindCustomFontInput("settingsShellFontCustom", "shell");
  bindCustomFontInput("settingsEditorFontCustom", "editor");
  $("settingsWordWrapControl").addEventListener("click", () => setWordWrap(!state.wordWrap));
  $<HTMLInputElement>("settingsAutoSaveDelayInput").addEventListener("change", (event) => {
    setAutoSaveDelaySeconds((event.currentTarget as HTMLInputElement).valueAsNumber);
  });
  $("settingsMinimapControl").addEventListener("click", () => setMinimap(!state.minimap));
  $("settingsCaretAnimationControl").addEventListener("click", () => setSmoothCaretAnimation(!state.smoothCaretAnimation));
  bindSegmentedSetting("settingsWhitespaceControl", (value) => setWhitespace(value as RenderWhitespaceMode));
  bindSegmentedSetting("settingsKeymapProfileControl", (value) => setKeymapProfile(value));
  bindSegmentedSetting("settingsMarkdownWidthControl", (value) => setMarkdownContentWidth(value));
  bindSegmentedSetting("settingsMarkdownControl", (value) => {
    if (!isMarkdownEditMode(value) || value === "reading") return;
    state.defaultMarkdownEditMode = value;
    renderSettingsMenu();
    scheduleSessionSave();
  });
  bindSegmentedSetting("settingsDoubleClickDocumentControl", setDoubleClickDocumentType);
  bindSegmentedSetting("settingsMissingFileControl", setMissingFileBehavior);
  bindSegmentedSetting("settingsModeControl", (value) => {
    if (value === "workspace") {
      void enterWorkspaceMode();
    } else {
      setWorkMode("single");
    }
    renderSettingsMenu();
  });
  $("settingsCommandButton").addEventListener("click", () => {
    closeSettingsPage();
    openCommandPalette();
  });
  $("settingsResetViewButton").addEventListener("click", resetEditorView);
  $("keybindingSearchInput").addEventListener("input", renderKeybindingSettings);
  $("toggleKeybindingGroupsButton").addEventListener("click", toggleAllKeybindingGroups);
  $("importKeybindingsButton").addEventListener("click", () => void importKeybindings());
  $("exportKeybindingsButton").addEventListener("click", () => void exportKeybindings());
  $("resetAllKeybindingsButton").addEventListener("click", () => void resetAllKeybindings());
  $("settingsShellIntegrationButton").addEventListener("click", () => void toggleShellIntegration());
  $("settingsDefaultAppButton").addEventListener("click", () => void toggleDefaultAppCandidate());
  $("settingsOpenFindButton").addEventListener("click", () => {
    closeSettingsPage();
    setFindView("find");
    toggleFindOpen();
  });
  $("tabSaveButton").addEventListener("click", () => void saveTabFromMenu(false));
  $("tabSaveAsButton").addEventListener("click", () => void saveTabFromMenu(true));
  $("tabRenameButton").addEventListener("click", () => void renameTabFromMenu());
  $("tabCopyPathButton").addEventListener("click", () => void copyTabPath());
  $("tabRevealButton").addEventListener("click", () => void revealTabPath());
  $("tabCloseButton").addEventListener("click", () => void closeTabFromMenu());
  $("tabCloseOthersButton").addEventListener("click", () => void closeOtherTabsFromMenu());
  $("tabCloseLeftButton").addEventListener("click", () => void closeTabsToLeftFromMenu());
  $("tabCloseRightButton").addEventListener("click", () => void closeTabsToRightFromMenu());
  $("tabCloseSavedButton").addEventListener("click", () => void closeSavedTabs());
  $("languageSearchInput").addEventListener("input", () =>
    renderLanguageList(($("languageSearchInput") as HTMLInputElement).value),
  );
  $("clearRecentButton").addEventListener("click", clearRecentFiles);
  $("unsavedSaveButton").addEventListener("click", () => resolveUnsavedDialog("save"));
  $("unsavedDiscardButton").addEventListener("click", () => resolveUnsavedDialog("discard"));
  $("unsavedCancelButton").addEventListener("click", () => resolveUnsavedDialog("cancel"));
  $("confirmOkButton").addEventListener("click", () => resolveConfirmDialog(true));
  $("confirmCancelButton").addEventListener("click", () => resolveConfirmDialog(false));
  $("inputOkButton").addEventListener("click", () => resolveTextInputDialog());
  $("inputCancelButton").addEventListener("click", () => resolveTextInputDialog(null));
  $("inputDialogInput").addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Enter") {
      event.preventDefault();
      resolveTextInputDialog();
    }
  });
  $("tree").addEventListener("contextmenu", openTreeMenu);
  $("treeOpenButton").addEventListener("click", () => void openTreeTarget());
  $("treeNewFileButton").addEventListener("click", () => void createTreeEntry(false));
  $("treeNewFolderButton").addEventListener("click", () => void createTreeEntry(true));
  $("treeRenameButton").addEventListener("click", () => void renameTreeEntry());
  $("markdownBackButton").addEventListener("click", () => void executeAppCommand(appCommands.get("navigation.back")!));
  $("markdownForwardButton").addEventListener("click", () => void executeAppCommand(appCommands.get("navigation.forward")!));
  $("treeMoveButton").addEventListener("click", () => void moveTreeEntry().catch(showWorkbenchError));
  $("treeDeleteButton").addEventListener("click", () => void deleteTreeEntry().catch(showWorkbenchError));
  $("treeCopyPathButton").addEventListener("click", () => void copyTreePath());
  $("treeRevealButton").addEventListener("click", () => void revealTreeEntry());
  $("treeRefreshButton").addEventListener("click", () => void refreshWorkspaceFromTreeMenu());
  $("directoryToggle").addEventListener("click", () => {
    if (!state.workspace) {
      void enterWorkspaceMode();
      return;
    }
    state.mode = "workspace";
    state.showDirectory = !state.showDirectory;
    renderWorkspace();
    renderChrome();
    scheduleSessionSave();
  });
  $("closeDirectoryButton").addEventListener("click", () => {
    state.showDirectory = false;
    renderWorkspace();
    renderChrome();
    scheduleSessionSave();
  });
  $("refreshDirectoryButton").addEventListener("click", () => void refreshWorkspace());
  $("themeButton").addEventListener("click", () => toggleTheme($("themeButton")));
  document.querySelectorAll<HTMLButtonElement>("[data-markdown-mode]").forEach((button) => {
    button.addEventListener("click", () => setMarkdownEditMode(button.dataset.markdownMode as MarkdownEditMode));
  });

  ["findInput", "replaceInput", "directoryInput", "fileGlobInput", "skipDirsInput", "searchModeInput"].forEach((id) => {
    $(id).addEventListener("change", () => { syncSearchControlsToCurrent(); scheduleSessionSave(); });
  });
  $("findInput").addEventListener("keydown", (event) => {
    const keyboardEvent = event as KeyboardEvent;
    if (isInputMethodComposing(keyboardEvent)) return;
    if (handleSearchHistoryKeydown(event as KeyboardEvent, "find")) return;
    if (keyboardEvent.key !== "Enter") return;
    event.preventDefault();
    if (state.findView === "workspace-find") {
      void searchWorkspace();
      return;
    }
    if (state.findView === "workspace-replace") {
      void previewWorkspaceReplace();
      return;
    }
    if (keyboardEvent.shiftKey) {
      void findPreviousResult();
    } else {
      void findNextResult();
    }
  });
  $("closeWorkspaceButton").addEventListener("click", () => void closeWorkspace());
  $("replaceInput").addEventListener("keydown", (event) => {
    const keyboardEvent = event as KeyboardEvent;
    if (isInputMethodComposing(keyboardEvent)) return;
    if (handleSearchHistoryKeydown(event as KeyboardEvent, "replace")) return;
    if (keyboardEvent.key !== "Enter" || state.findView !== "workspace-replace") return;
    event.preventDefault();
    void previewWorkspaceReplace();
  });
  [
    "matchCaseInput",
    "wholeWordInput",
    "reverseSearchInput",
    "wrapSearchInput",
    "searchSelectionInput",
    "recursiveInput",
    "includeHiddenInput",
  ].forEach((id) => {
    $(id).addEventListener("change", () => { syncSearchControlsToCurrent(); scheduleSessionSave(); });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-find-view]").forEach((button) => {
    button.addEventListener("click", () => {
      const view = (button.dataset.findView as FindView) || "find";
      if (view === "workspace-find" || view === "workspace-replace") {
        void openWorkspaceFind(view);
      } else {
        setFindView(view);
      }
    });
  });
  document.addEventListener("keydown", (event) => {
    if (handleContextMenuKeydown(event)) return;
    if (event.key === "F2" && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
      const focusedTreeItem = document.activeElement?.closest<HTMLButtonElement>(".tree-item");
      const activeIndex = treeRowIndices.get(activeDocument()?.path ?? "");
      if (!focusedTreeItem && state.mode === "workspace" && state.showDirectory && activeIndex !== undefined) treeWindow?.reveal(activeIndex);
      const activeTreeItem = $("tree").querySelector<HTMLButtonElement>(".tree-item.active");
      const target = focusedTreeItem ?? activeTreeItem;
      if (state.mode === "workspace" && state.showDirectory && target) {
        event.preventDefault();
        treeMenuTarget = treeContextTargetFromRow(target);
        void renameTreeEntry();
        return;
      }
    }
    if (event.key === "Escape") {
      if (!$("confirmDialog").classList.contains("hidden")) {
        resolveConfirmDialog(false);
        return;
      }
      if (!$("inputDialog").classList.contains("hidden")) {
        resolveTextInputDialog(null);
        return;
      }
      if (!$("unsavedDialog").classList.contains("hidden")) {
        resolveUnsavedDialog("cancel");
        return;
      }
      if (hasOpenFontDropdown()) {
        closeFontDropdowns();
        return;
      }
      if (!$<HTMLElement>("appUpdatePopover").classList.contains("hidden")) {
        closeAppUpdatePopover();
        return;
      }
      if (!$("settingsPage").classList.contains("hidden")) {
        closeSettingsPage();
        return;
      }
      if (!$("findPopover").classList.contains("hidden")) {
        closeFind();
        return;
      }
      closeMenus();
      $("commandPalette").classList.add("hidden");
    }
  });
  $("settingsCheckUpdateButton").addEventListener("click", () => void checkForAppUpdate(true));
  $("settingsInstallUpdateButton").addEventListener("click", () => void installAppUpdate());
  $("appUpdateButton").addEventListener("click", toggleAppUpdatePopover);
  $("appUpdateCloseButton").addEventListener("click", closeAppUpdatePopover);
  $("appUpdatePopoverInstallButton").addEventListener("click", () => void installAppUpdate());

  editor.onDidChangeCursorPosition(() => {
    scheduleCursorStatus();
    if (!pendingMarkdownLocation && isMarkdownLikeDocument()) scheduleScrollSessionSave();
  });
}

function bindAppMenus() {
  const menus = [
    ["fileMenuButton", "fileMenu"],
    ["editMenuButton", "editMenu"],
    ["searchMenuButton", "searchMenu"],
    ["viewMenuButton", "viewMenu"],
  ] as const;

  for (const [triggerId, menuId] of menus) {
    const trigger = $<HTMLButtonElement>(triggerId);
    trigger.addEventListener("click", () => toggleAppMenu(menuId, trigger));
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openAppMenu(menuId, trigger);
    });
    trigger.addEventListener("pointerenter", () => {
      if (!activeAppMenu()) return;
      openAppMenu(menuId, trigger);
    });
  }

  bindMenuAction("menuNewButton", newDocument);
  bindMenuAction("menuNewMarkdownButton", newMarkdownDocument);
  bindMenuAction("menuOpenButton", () => void openDocument());
  bindMenuAction("menuRecentButton", () => toggleMenu("recentMenu"));
  bindMenuAction("menuWorkspaceButton", () => void enterWorkspaceMode());
  bindMenuAction("menuCloseWorkspaceButton", () => void closeWorkspace());
  bindMenuAction("menuSaveButton", () => void saveActive());
  bindMenuAction("menuSaveAllButton", () => void saveAll());
  bindMenuAction("menuSaveAsButton", () => void saveAsActive());
  bindMenuAction("menuExportPdfButton", () => void exportActiveMarkdownPdf());
  bindMenuAction("menuPrintButton", () => void printActiveMarkdown());
  bindMenuAction("menuCloseButton", () => void closeDocument(commandDocument().id));
  bindMenuAction("menuUndoButton", undoEditor);
  bindMenuAction("menuRedoButton", redoEditor);
  bindMenuAction("menuUppercaseButton", transformToUppercase);
  bindMenuAction("menuLowercaseButton", transformToLowercase);
  bindMenuAction("menuFormatDocumentButton", () => void formatActiveDocument());
  bindMenuAction("menuOptimizeSpacingButton", () => void optimizeActiveTextSpacing().catch(showWorkbenchError));
  bindMenuAction("menuSelectAllButton", selectAllEditor);
  bindMenuAction("menuFindButton", () => {
    openCurrentFind("find");
  });
  bindMenuAction("menuReplaceButton", () => {
    openCurrentFind("replace");
  });
  bindMenuAction("menuFindWorkspaceButton", () => void openWorkspaceFind("workspace-find"));
  bindMenuAction("menuReplaceWorkspaceButton", () => void openWorkspaceFind("workspace-replace"));
  bindMenuAction("menuGoToLineButton", goToLine);
  bindMenuAction("menuCommandButton", openCommandPalette);
  bindMenuAction("menuWordWrapButton", toggleWordWrap);
  bindMenuAction("menuMarkdownWysiwygButton", () => setMarkdownEditMode("wysiwyg"));
  bindMenuAction("menuMarkdownSplitButton", () => setMarkdownEditMode("split"));
  bindMenuAction("menuMarkdownSourceButton", () => setMarkdownEditMode("source"));
  bindMenuAction("menuOutlineButton", openMarkdownOutline);
  bindMenuAction("menuThemeButton", toggleTheme);
}

function bindNativeMenuListener() {
  if (!isMacOSRuntime) return;
  void listen<string>("native-menu", (event) => {
    const actions: Record<string, () => void> = {
      "app.settings": openSettingsPage,
      "file.new": newDocument,
      "file.new_markdown": newMarkdownDocument,
      "file.open": () => void openDocument(),
      "file.open_recent": () => toggleMenu("recentMenu"),
      "file.open_workspace": () => void enterWorkspaceMode(),
      "file.close_workspace": () => void closeWorkspace(),
      "file.save": () => void saveActive(),
      "file.save_all": () => void saveAll(),
      "file.save_as": () => void saveAsActive(),
      "file.export_pdf": () => void exportActiveMarkdownPdf(),
      "file.print": () => void printActiveMarkdown(),
      "file.close": () => void closeDocument(commandDocument().id),
      "edit.uppercase": transformToUppercase,
      "edit.lowercase": transformToLowercase,
      "edit.format_document": () => void formatActiveDocument(),
      "search.find": () => {
        openCurrentFind("find");
      },
      "search.replace": () => {
        openCurrentFind("replace");
      },
      "search.find_workspace": () => void openWorkspaceFind("workspace-find"),
      "search.replace_workspace": () => void openWorkspaceFind("workspace-replace"),
      "search.go_to_line": goToLine,
      "search.command_palette": openCommandPalette,
      "view.word_wrap": toggleWordWrap,
      "view.markdown_wysiwyg": () => setMarkdownEditMode("wysiwyg"),
      "view.markdown_split": () => setMarkdownEditMode("split"),
      "view.markdown_source": () => setMarkdownEditMode("source"),
      "view.markdown_outline": openMarkdownOutline,
      "view.theme": toggleTheme,
      "help.check_updates": () => {
        openSettingsPage();
        selectSettingsSection("about");
        void checkForAppUpdate(true);
      },
    };
    if (actions[event.payload]) actions[event.payload]();
    else { const item = appCommands.get(event.payload); if (item) void executeAppCommand(item).catch(showWorkbenchError); }
  }).catch((error) => log(`监听 macOS 系统菜单失败：${String(error)}`));
}

function bindMenuAction(id: string, action: () => void) {
  $(id).addEventListener("click", () => {
    closeMenus();
    action();
  });
}

function bindMarkdownContextMenu() {
  $("editor").parentElement?.addEventListener("contextmenu", openMarkdownContextMenu);
  document.querySelectorAll<HTMLElement>(".markdown-context-menu").forEach((menu) => {
    menu.querySelectorAll<HTMLButtonElement>("[data-markdown-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const action = button.dataset.markdownAction;
        if (!action) return;
        void runMarkdownContextAction(action).catch((error) => {
          log(`Markdown 编辑操作失败：${error instanceof Error ? error.message : String(error)}`);
        });
      });
    });
    menu.querySelectorAll<HTMLElement>(".markdown-context-submenu-host").forEach((host) => {
      const trigger = host.querySelector<HTMLButtonElement>("[data-markdown-submenu]");
      if (!trigger) return;
      host.addEventListener("pointerenter", () => {
        if (!menu.classList.contains("hidden") && !trigger.disabled) {
          openMarkdownSubmenu(trigger, false);
        }
      });
      host.addEventListener("pointerleave", () => closeMarkdownSubmenus());
      trigger.addEventListener("click", (event) => {
        event.stopPropagation();
        const submenu = $(trigger.dataset.markdownSubmenu ?? "");
        if (submenu.classList.contains("hidden")) openMarkdownSubmenu(trigger, true);
        else closeMarkdownSubmenus();
      });
    });
  });
}

function openMarkdownContextMenu(event: Event) {
  const pointerEvent = event as MouseEvent;
  const target = pointerEvent.target instanceof Element ? pointerEvent.target : null;
  if (!markdownEditor || !isMarkdownWysiwygActive() || !target || !markdownEditor.root.contains(target)) return;
  if (target.closest("input, textarea, select, .mu-float")) return;
  pointerEvent.preventDefault();
  pointerEvent.stopPropagation();
  closeMenus();
  closeFontDropdowns();
  const isImageContext = markdownEditor.captureImageContext(target);
  const isTableContext = !isImageContext && markdownEditor.captureTableContext(target);
  markdownEditor.hideFloatTools();
  const menu = $(isImageContext
    ? "markdownImageContextMenu"
    : isTableContext
      ? "markdownTableContextMenu"
      : "markdownContextMenu");
  if (isImageContext) updateMarkdownImageContextMenuState();
  else if (isTableContext) updateMarkdownTableContextMenuState();
  else updateMarkdownContextMenuState();
  menu.classList.toggle("submenu-left", !isTableContext && pointerEvent.clientX + 258 + 242 + 16 > window.innerWidth);
  showContextMenu(menu, pointerEvent, isTableContext ? 248 : 258, isImageContext ? 410 : isTableContext ? 510 : 280);
}

function updateMarkdownContextMenuState() {
  const menu = $("markdownContextMenu");
  const hasSelection = Boolean(markdownEditor?.selectedText());
  const readOnly = editorBusyDepth > 0 || activeDocument().readOnly || isReadingDocument();
  menu.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
    const needsSelection = button.hasAttribute("data-needs-selection");
    const needsEdit = button.hasAttribute("data-needs-edit");
    button.disabled = (needsSelection && !hasSelection) || (needsEdit && readOnly);
  });
  $<HTMLButtonElement>("markdownCopyPasteMenuButton").disabled = !hasSelection && readOnly;
}

function updateMarkdownTableContextMenuState() {
  const menu = $("markdownTableContextMenu");
  const state = markdownEditor?.tableContextState();
  const readOnly = editorBusyDepth > 0 || activeDocument().readOnly || isReadingDocument();
  menu.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
    const action = button.dataset.markdownAction ?? "";
    const unavailable = !state
      || (action === "table:move-row-up" && state.row === 0)
      || (action === "table:move-row-down" && state.row === state.rows - 1)
      || (action === "table:move-column-left" && state.column === 0)
      || (action === "table:move-column-right" && state.column === state.columns - 1);
    button.disabled = unavailable || (readOnly && action !== "table:copy");
    if (action.startsWith("table:align-")) {
      const checked = state?.align === action.slice("table:align-".length);
      button.setAttribute("aria-checked", String(checked));
      const indicator = button.querySelector("small");
      if (indicator) indicator.textContent = checked ? "✓" : "";
    }
  });
}

function updateMarkdownImageContextMenuState() {
  const menu = $("markdownImageContextMenu");
  const state = markdownEditor?.imageContextState();
  const readOnly = editorBusyDepth > 0 || activeDocument().readOnly || isReadingDocument();
  menu.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
    const action = button.dataset.markdownAction ?? "";
    const needsEdit = button.hasAttribute("data-needs-edit");
    button.disabled = !state
      || (needsEdit && readOnly)
      || (action === "image:copy-address" && !state.src)
      || (action === "image:open" && !state.isRemote)
      || (["image:reveal", "image:copy-to", "image:move-to"].includes(action) && !state.isLocal);

    let checked = false;
    if (action.startsWith("image:align-")) {
      checked = state?.align === action.slice("image:align-".length);
    } else if (action.startsWith("image:syntax-")) {
      checked = state?.syntax === action.slice("image:syntax-".length);
    } else if (action.startsWith("image:scale-") && /^image:scale-\d+$/.test(action)) {
      const percent = Number.parseInt(action.slice("image:scale-".length), 10);
      const expected = state?.naturalWidth ? Math.round(state.naturalWidth * percent / 100) : 0;
      checked = Boolean(state?.width && expected && Math.abs(state.width - expected) <= 1);
    }
    if (button.getAttribute("role") === "menuitemradio") {
      button.setAttribute("aria-checked", String(checked));
      const indicator = button.querySelector("small");
      if (indicator) indicator.textContent = checked ? "✓" : "";
    }
  });
}

function openMarkdownSubmenu(trigger: HTMLButtonElement, focusFirst: boolean) {
  if (trigger.disabled) return;
  const submenuId = trigger.dataset.markdownSubmenu;
  if (!submenuId) return;
  closeMarkdownSubmenus(submenuId);
  const submenu = $(submenuId);
  submenu.classList.remove("hidden");
  trigger.setAttribute("aria-expanded", "true");
  submenu.style.top = "-6px";
  const hostRect = trigger.parentElement?.getBoundingClientRect();
  const submenuRect = submenu.getBoundingClientRect();
  if (hostRect && submenuRect.bottom > window.innerHeight - 8) {
    const top = Math.max(8 - hostRect.top, window.innerHeight - 8 - hostRect.top - submenuRect.height);
    submenu.style.top = `${top}px`;
  }
  if (focusFirst) contextMenuButtons(submenu)[0]?.focus();
}

function closeMarkdownSubmenus(exceptId = "") {
  document.querySelectorAll<HTMLElement>(".markdown-context-menu .markdown-context-submenu").forEach((submenu) => {
    if (submenu.id === exceptId) return;
    submenu.classList.add("hidden");
    submenu.style.top = "-6px";
  });
  document.querySelectorAll<HTMLButtonElement>(".markdown-context-menu [data-markdown-submenu]").forEach((trigger) => {
    trigger.setAttribute("aria-expanded", String(trigger.dataset.markdownSubmenu === exceptId));
  });
}

async function runMarkdownContextAction(action: string) {
  const bridge = markdownEditor;
  if (!bridge || !isMarkdownWysiwygActive()) return;
  if (action === "cut" || action === "copy" || action === "delete") {
    document.execCommand(action);
    closeMenus();
    bridge.focus();
    return;
  }
  closeMenus();
  if (action.startsWith("image:")) {
    const imageAction = action.slice("image:".length);
    const imageState = bridge.imageContextState();
    if (!imageState) return;
    if (imageAction === "open") {
      openMarkdownLink(imageState.src);
      return;
    }
    if (imageAction === "copy-address") {
      await navigator.clipboard.writeText(imageState.src);
      return;
    }
    if (imageAction === "reveal") {
      const path = absoluteMarkdownResourcePath(imageState.src.split(/[?#]/, 1)[0], activeDocument());
      if (path) await revealPathInExplorer(path);
      return;
    }
    if (imageAction === "copy-to" || imageAction === "move-to") {
      const doc = activeDocument();
      const source = absoluteMarkdownResourcePath(imageState.src.split(/[?#]/, 1)[0], doc);
      if (!source) return;
      const destination = await invoke<string | null>("pick_save_path", {
        request: {
          defaultDir: pathDirectory(source),
          fileName: fileNameFromPath(source),
        },
      });
      if (!destination) return;
      const transferredPath = await invoke<string>("transfer_image_file", {
        request: {
          source,
          destination,
          moveSource: imageAction === "move-to",
        },
      });
      if (imageAction === "move-to" && bridge === markdownEditor && activeDocument().id === doc.id) {
        const nextSource = doc.path
          ? relativeMarkdownPath(pathDirectory(doc.path), transferredPath)
          : transferredPath.replace(/\\/g, "/");
        bridge.replaceContextImage(nextSource);
      }
      return;
    }
    if (imageAction === "replace") {
      const src = await pickMarkdownImagePath();
      if (src && bridge === markdownEditor && isMarkdownWysiwygActive()) bridge.replaceContextImage(src);
      return;
    }
    await bridge.runImageContextAction(imageAction);
    return;
  }
  if (action.startsWith("table:")) {
    await bridge.runTableContextAction(action.slice("table:".length));
    return;
  }
  if (action === "paste" || action === "paste-plain") {
    await bridge.pasteAsPlainText();
    return;
  }
  if (action === "copy-markdown") {
    bridge.copyAsMarkdown();
    return;
  }
  if (action === "copy-html") {
    bridge.copyAsHtml();
    return;
  }
  if (action === "copy-rich") {
    bridge.copyAsRich();
    return;
  }
  if (action.startsWith("format:")) {
    bridge.format(action.slice("format:".length));
    return;
  }
  if (action.startsWith("paragraph:")) {
    bridge.updateParagraph(action.slice("paragraph:".length));
    return;
  }
  if (action === "insert:image") {
    const src = await pickMarkdownImagePath();
    if (src && bridge === markdownEditor && isMarkdownWysiwygActive()) bridge.insertImage(src);
    return;
  }
  if (action === "insert:table") {
    bridge.showTablePicker();
    return;
  }
  if (action === "insert:before" || action === "insert:after") {
    bridge.insertParagraph(action.endsWith("before") ? "before" : "after");
  }
}

function bindSegmentedSetting(id: string, handler: (value: string) => void) {
  $(id).querySelectorAll<HTMLButtonElement>("button[data-value]").forEach((button) => {
    button.addEventListener("click", () => handler(button.dataset.value ?? ""));
  });
}

function bindFontDropdown(triggerId: string, menuId: string, handler: (value: string) => void) {
  const trigger = $<HTMLButtonElement>(triggerId);
  const menu = $(menuId);
  trigger.addEventListener("click", () => {
    const open = menu.classList.contains("hidden");
    closeFontDropdowns();
    menu.classList.toggle("hidden", !open);
    trigger.setAttribute("aria-expanded", String(open));
  });
  menu.querySelectorAll<HTMLButtonElement>("button[data-value]").forEach((button) => {
    button.addEventListener("click", () => {
      handler(button.dataset.value ?? "");
      closeFontDropdowns();
    });
  });
}

function bindCustomFontInput(id: string, target: "shell" | "editor") {
  const input = $<HTMLInputElement>(id);
  input.addEventListener("focus", () => setCustomFont(target, input.value, false));
  input.addEventListener("input", () => setCustomFont(target, input.value, false));
  input.addEventListener("blur", () => setCustomFont(target, input.value, true));
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    input.blur();
  });
}

const markdownModeControl = $("markdownModeControl");
const activeMarkdownMode = () => markdownModeControl.querySelector<HTMLElement>(".markdown-mode-button.active");
const settingsIndicators = [...$("settingsPage").querySelectorAll<HTMLElement>(".settings-nav, .seg-control")].map(control => ({
  control,
  active: () => control.querySelector<HTMLElement>(control.matches(".settings-nav") ? ".settings-nav-item.active" : "button.active"),
}));

function bindSlidingIndicators() {
  for (const { control, active } of [{ control: markdownModeControl, active: activeMarkdownMode }, ...settingsIndicators]) {
    observeSlidingIndicator(control, active);
    // At boot, inherited visibility may finish transitioning after the last resize.
    control.addEventListener("transitionend", (event) => {
      if (event.propertyName === "visibility" && (event.target === control || event.target === active())) {
        requestAnimationFrame(() => syncSlidingIndicator(control, active()));
      }
    });
  }
}

function syncMarkdownModeIndicator() {
  syncSlidingIndicator(markdownModeControl, activeMarkdownMode());
}

function syncSettingsIndicators() {
  for (const { control, active } of settingsIndicators) syncSlidingIndicator(control, active());
}

function openSettingsPage() {
  closeMenus();
  $("commandPalette").classList.add("hidden");
  $("workspace").inert = true;
  $("workspace").setAttribute("aria-hidden", "true");
  markdownEditorCache.forEach((entry) => entry.bridge.blur());
  $("settingsPage").classList.remove("hidden");
  $("app").classList.add("settings-open");
  $("settingsButton").classList.add("active");
  renderSettingsMenu();
  $("settingsCloseButton").focus({ preventScroll: true });
  void refreshSystemIntegrationStatus();
}

function closeSettingsPage() {
  const wasOpen = !$("settingsPage").classList.contains("hidden");
  $("settingsPage").classList.add("hidden");
  $("app").classList.remove("settings-open");
  $("settingsButton").classList.remove("active");
  $("workspace").inert = false;
  $("workspace").removeAttribute("aria-hidden");
  if (wasOpen) focusActiveEditor();
}

function selectSettingsSection(section: SettingsSection) {
  if (!["appearance", "editor", "markdown", "keybindings", "workspace", "system", "search", "about"].includes(section)) return;
  if (section === "system" && !isWindowsRuntime) return;
  state.settingsSection = section;
  renderSettingsMenu();
  $("settingsPage").querySelector<HTMLElement>(".settings-content")?.scrollTo({ top: 0 });
  if (section === "keybindings") renderKeybindingSettings();
  if (section === "system") void refreshSystemIntegrationStatus();
}

async function initializeAppUpdate() {
  try {
    appVersion = await getVersion();
    appUpdateDetail = `当前版本 ${appVersion}`;
  } catch (error) {
    appUpdateStatus = "unsupported";
    appUpdateDetail = "当前环境无法读取应用版本";
    log(`读取应用版本失败：${error instanceof Error ? error.message : String(error)}`);
    renderAppUpdateStatus();
    return;
  }

  renderAppUpdateStatus();
  if (import.meta.env.DEV) {
    appUpdateStatus = "unsupported";
    appUpdateDetail = `当前版本 ${appVersion} · 开发模式不检查更新`;
    renderAppUpdateStatus();
    return;
  }

  window.setTimeout(() => void checkForAppUpdate(false), 1800);
}

async function checkForAppUpdate(manual: boolean) {
  if (appUpdateStatus === "checking" || appUpdateStatus === "installing") return;
  appUpdateStatus = "checking";
  appUpdateDetail = manual ? "正在连接 GitHub 检查更新" : `当前版本 ${appVersion} · 正在检查更新`;
  renderAppUpdateStatus();

  try {
    const update = await check({ timeout: 30_000 });
    if (!update) {
      pendingAppUpdate = null;
      appUpdateStatus = "latest";
      appUpdateDetail = `当前版本 ${appVersion} 已是最新版`;
      renderAppUpdateStatus();
      return;
    }

    pendingAppUpdate = update;
    appUpdateStatus = "available";
    appUpdateDetail = `发现新版本 ${update.version}，当前版本 ${update.currentVersion}`;
    renderAppUpdateStatus();

    if (manual && !isMacOSRuntime) openAppUpdatePopover();
  } catch (error) {
    appUpdateStatus = "failed";
    appUpdateDetail = manual ? "检查更新失败，请稍后重试" : `当前版本 ${appVersion} · 自动检查失败`;
    log(`检查更新失败：${error instanceof Error ? error.message : String(error)}`);
    renderAppUpdateStatus();
  }
}

async function installAppUpdate() {
  if (!pendingAppUpdate || appUpdateStatus === "installing") return;
  appUpdateStatus = "installing";
  appUpdateDetail = `正在准备下载 OtterDive ${pendingAppUpdate.version}`;
  renderAppUpdateStatus();

  let downloadedBytes = 0;
  let totalBytes = 0;
  try {
    await pendingAppUpdate.downloadAndInstall((event) => {
      if (event.event === "Started") {
        totalBytes = event.data.contentLength ?? 0;
        appUpdateDetail = `正在下载 OtterDive ${pendingAppUpdate?.version ?? "新版本"}`;
      } else if (event.event === "Progress") {
        downloadedBytes += event.data.chunkLength;
        appUpdateDetail = totalBytes > 0
          ? `正在下载 OtterDive ${pendingAppUpdate?.version ?? "新版本"} · ${Math.min(100, Math.round(downloadedBytes / totalBytes * 100))}%`
          : `正在下载 OtterDive ${pendingAppUpdate?.version ?? "新版本"}`;
      } else {
        appUpdateDetail = "安装完成，正在重新启动";
      }
      renderAppUpdateStatus();
    });
    await relaunch();
  } catch (error) {
    appUpdateStatus = "failed";
    appUpdateDetail = "下载安装失败，请稍后重试";
    log(`下载安装更新失败：${error instanceof Error ? error.message : String(error)}`);
    renderAppUpdateStatus();
  }
}

function renderAppUpdateStatus() {
  const statusLabels: Record<AppUpdateStatus, string> = {
    idle: "未检查",
    checking: "检查中",
    latest: "已是最新",
    available: "有新版本",
    installing: "安装中",
    failed: "检查失败",
    unsupported: "不可用",
  };
  const statusElement = $("settingsUpdateStatus");
  const checkButton = $<HTMLButtonElement>("settingsCheckUpdateButton");
  const installButton = $<HTMLButtonElement>("settingsInstallUpdateButton");
  const updateButton = $<HTMLButtonElement>("appUpdateButton");
  const popover = $("appUpdatePopover");
  const popoverInstallButton = $<HTMLButtonElement>("appUpdatePopoverInstallButton");
  $("settingsAppVersion").textContent = appVersion;
  $("settingsProductVersion").textContent = `v${appVersion}`;
  $("settingsUpdateDetail").textContent = appUpdateDetail;
  statusElement.textContent = statusLabels[appUpdateStatus];
  statusElement.classList.toggle("enabled", appUpdateStatus === "latest" || appUpdateStatus === "available");
  statusElement.classList.toggle("unsupported", appUpdateStatus === "unsupported" || appUpdateStatus === "failed");
  checkButton.disabled = appUpdateStatus === "checking" || appUpdateStatus === "installing" || appUpdateStatus === "unsupported";
  checkButton.textContent = appUpdateStatus === "checking" ? "检查中" : "检查更新";
  installButton.classList.toggle("hidden", appUpdateStatus !== "available");
  installButton.disabled = appUpdateStatus !== "available";

  const hasPendingUpdate = Boolean(pendingAppUpdate);
  const updateIndicatorVisible = hasPendingUpdate && ["available", "installing", "failed"].includes(appUpdateStatus);
  $("appUpdateAnchor").classList.toggle("hidden", !updateIndicatorVisible);
  updateButton.classList.toggle("hidden", !updateIndicatorVisible);
  if (!updateIndicatorVisible) closeAppUpdatePopover();
  updateButton.classList.toggle("installing", appUpdateStatus === "installing");
  updateButton.classList.toggle("active", !popover.classList.contains("hidden"));
  updateButton.setAttribute("aria-expanded", String(!popover.classList.contains("hidden")));
  const updateLabel = appUpdateStatus === "installing"
    ? "正在安装更新"
    : appUpdateStatus === "failed"
      ? "更新失败，点击查看"
      : "有新版本可用，点击查看";
  updateButton.setAttribute("aria-label", updateLabel);
  updateButton.title = updateLabel;

  if (pendingAppUpdate) {
    const releaseNote = pendingAppUpdate.body
      ?.split(/\r?\n/)
      .map((line) => line.trim().replace(/^#+\s*/, ""))
      .find(Boolean);
    $("appUpdatePopoverTitle").textContent = appUpdateStatus === "installing" ? "正在安装更新" : "发现新版本";
    $("appUpdatePopoverVersion").textContent = `OtterDive ${pendingAppUpdate.version} · 当前 ${pendingAppUpdate.currentVersion}`;
    $("appUpdatePopoverDetail").textContent = appUpdateStatus === "installing"
      ? appUpdateDetail
      : appUpdateStatus === "failed"
        ? "下载安装失败，请重试或稍后从设置中操作。"
        : releaseNote || "有新的 OtterDive 版本可用。";
    $("appUpdatePopoverStatus").textContent = appUpdateStatus === "installing"
      ? "正在后台下载安装，完成后会自动重启"
      : "可在后台下载，不影响当前工作";
  }
  const canInstall = hasPendingUpdate && (appUpdateStatus === "available" || appUpdateStatus === "failed");
  popoverInstallButton.classList.toggle("hidden", !canInstall);
  popoverInstallButton.disabled = !canInstall;
  popoverInstallButton.querySelector("span:last-child")!.textContent = appUpdateStatus === "failed" ? "重试安装" : "下载安装";
}

function toggleAppUpdatePopover() {
  if ($<HTMLElement>("appUpdatePopover").classList.contains("hidden")) openAppUpdatePopover();
  else closeAppUpdatePopover();
}

function openAppUpdatePopover() {
  if (!pendingAppUpdate) return;
  closeMenus();
  closeFontDropdowns();
  const popover = $("appUpdatePopover");
  popover.classList.remove("hidden");
  $("appUpdateButton").classList.add("active");
  $("appUpdateButton").setAttribute("aria-expanded", "true");
}

function closeAppUpdatePopover() {
  $("appUpdatePopover").classList.add("hidden");
  $("appUpdateButton").classList.remove("active");
  $("appUpdateButton").setAttribute("aria-expanded", "false");
}

async function refreshSystemIntegrationStatus() {
  if (!isWindowsRuntime) return;
  await Promise.all([refreshShellIntegrationStatus(), refreshDefaultAppCandidateStatus()]);
}

async function refreshShellIntegrationStatus() {
  try {
    state.shellIntegration = await invoke<ShellIntegrationStatusDto>("shell_integration_status");
  } catch (error) {
    state.shellIntegration = integrationErrorStatus("以 OtterDive 打开", "读取右键菜单状态", error);
  } finally {
    state.shellIntegrationLoaded = true;
    renderSettingsMenu();
  }
}

async function refreshDefaultAppCandidateStatus() {
  try {
    state.defaultAppCandidate = await invoke<ShellIntegrationStatusDto>("default_app_candidate_status");
  } catch (error) {
    state.defaultAppCandidate = integrationErrorStatus("Windows 默认应用候选", "读取默认应用候选状态", error);
  } finally {
    state.defaultAppCandidateLoaded = true;
    renderSettingsMenu();
  }
}

async function syncSystemIntegrationPreferences() {
  if (!isWindowsRuntime) return;
  const [contextMenu, defaultApp] = await Promise.allSettled([
    invoke<ShellIntegrationStatusDto>("set_shell_integration", { enabled: state.contextMenuEnabled }),
    invoke<ShellIntegrationStatusDto>("set_default_app_candidate", { enabled: state.defaultAppCandidateEnabled }),
  ]);
  state.shellIntegration = contextMenu.status === "fulfilled"
    ? contextMenu.value
    : integrationErrorStatus("以 OtterDive 打开", "同步右键菜单", contextMenu.reason);
  state.defaultAppCandidate = defaultApp.status === "fulfilled"
    ? defaultApp.value
    : integrationErrorStatus("Windows 默认应用候选", "同步默认应用候选", defaultApp.reason);
  state.shellIntegrationLoaded = true;
  state.defaultAppCandidateLoaded = true;
  renderSettingsMenu();
}

async function toggleShellIntegration() {
  if (!isWindowsRuntime || state.shellIntegrationBusy || !state.shellIntegrationLoaded || !state.shellIntegration.supported) return;
  const enabled = !state.shellIntegration.enabled;
  state.shellIntegrationBusy = true;
  renderSettingsMenu();
  try {
    state.shellIntegration = await invoke<ShellIntegrationStatusDto>("set_shell_integration", { enabled });
    state.contextMenuEnabled = enabled;
    scheduleSessionSave();
    log(enabled ? "已添加“以 OtterDive 打开”右键菜单" : "已移除“以 OtterDive 打开”右键菜单");
  } catch (error) {
    state.shellIntegration.detail = integrationErrorMessage(`${enabled ? "添加" : "移除"}右键菜单`, error);
    log(state.shellIntegration.detail);
  } finally {
    state.shellIntegrationBusy = false;
    state.shellIntegrationLoaded = true;
    renderSettingsMenu();
  }
}

async function toggleDefaultAppCandidate() {
  if (
    !isWindowsRuntime
    || state.defaultAppCandidateBusy
    || !state.defaultAppCandidateLoaded
    || !state.defaultAppCandidate.supported
  ) return;
  const enabled = !state.defaultAppCandidate.enabled;
  state.defaultAppCandidateBusy = true;
  renderSettingsMenu();
  try {
    state.defaultAppCandidate = await invoke<ShellIntegrationStatusDto>("set_default_app_candidate", { enabled });
    state.defaultAppCandidateEnabled = enabled;
    scheduleSessionSave();
    log(enabled ? "已注册 OtterDive 默认应用候选" : "已移除 OtterDive 默认应用候选");
  } catch (error) {
    state.defaultAppCandidate.detail = integrationErrorMessage(
      `${enabled ? "注册" : "移除"}默认应用候选`,
      error,
    );
    log(state.defaultAppCandidate.detail);
  } finally {
    state.defaultAppCandidateBusy = false;
    state.defaultAppCandidateLoaded = true;
    renderSettingsMenu();
  }
}

function integrationErrorStatus(label: string, action: string, error: unknown): ShellIntegrationStatusDto {
  return {
    supported: false,
    enabled: false,
    label,
    detail: integrationErrorMessage(action, error),
  };
}

function integrationErrorMessage(action: string, error: unknown) {
  return `${action}失败：${error instanceof Error ? error.message : String(error)}`;
}

function bindOpenRequestListener() {
  void listen("open-request", () => {
    if (!openRequestsReady) return;
    openRequestTask = openRequestTask
      .then(drainOpenRequests)
      .catch((error) => log(`接收系统打开请求失败：${String(error)}`));
  }).catch((error) => log(`监听系统打开请求失败：${String(error)}`));
}

function setThemePreference(preference: ThemePreference, button?: HTMLElement) {
  const rect = button?.getBoundingClientRect();
  const origin = rect && { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  runThemeViewTransition(() => {
    state.themePreference = preference;
    persistThemePreference();
    applyResolvedTheme(resolveThemeDark(preference));
    triggerTransientClass($("themeButton"), "theme-morphing", 260);
  }, origin);
}

function applyResolvedTheme(darkMode: boolean) {
  state.darkMode = darkMode;
  syncDocumentThemeState();
  applyThemePalette();
  defineThemes();
  monaco.editor.setTheme(state.workbench.highContrast ? (state.darkMode ? "hc-black" : "hc-light") : state.darkMode ? "otterdive-dark" : "otterdive-light");
  markdownEditor?.updateAppearance(state.darkMode, state.fontSize, resolveEditorFontStack());
  if (isMarkdownPreviewEnabled()) void renderMarkdownPreview();
  setThemeButton();
  renderSettingsMenu();
  scheduleSessionSave();
}

function handleSystemThemeChange() {
  if (state.themePreference !== "system") return;
  applyResolvedTheme(SYSTEM_THEME_QUERY.matches);
}

function setThemeColor(key: ThemeColorKey, value: string) {
  const normalized = normalizeThemeColor(value);
  if (!normalized) return;
  const mode = currentThemeMode();
  state.themeOverrides[mode] = {
    ...state.themeOverrides[mode],
    [key]: normalized,
  };
  applyThemePalette();
  defineThemes();
  monaco.editor.setTheme(state.workbench.highContrast ? (state.darkMode ? "hc-black" : "hc-light") : state.darkMode ? "otterdive-dark" : "otterdive-light");
  markdownEditor?.updateAppearance(state.darkMode, state.fontSize, resolveEditorFontStack());
  if (isMarkdownPreviewEnabled()) void renderMarkdownPreview();
  renderSettingsMenu();
  scheduleSessionSave();
}

function resetCurrentThemeColors() {
  state.themeOverrides[currentThemeMode()] = {};
  applyResolvedTheme(state.darkMode);
}

function setThemePreset(id: string) {
  const mode = currentThemeMode();
  const preset = THEME_PRESETS.find((item) => item.id === id && item.mode === mode);
  if (!preset) return;
  state.themeOverrides[mode] = id === `default-${mode}` ? {} : { ...preset.palette };
  applyResolvedTheme(state.darkMode);
}

function setShellFontSize(size: number) {
  state.shellFontSize = Math.min(18, Math.max(12, size));
  applyShellFontSettings();
  renderSettingsMenu();
  scheduleSessionSave();
}

function setFontMode(target: "shell" | "editor", mode: string) {
  if (mode !== "preset" && mode !== "custom") return;
  if (target === "shell") {
    state.shellFontMode = mode;
    applyShellFontSettings();
  } else {
    state.editorFontMode = mode;
    applyEditorSettings();
  }
  renderSettingsMenu();
  scheduleSessionSave();
}

function setFontPreset(target: "shell" | "editor", preset: string) {
  if (target === "shell") {
    if (!isShellFontPreset(preset)) return;
    state.shellFontMode = "preset";
    state.shellFontPreset = preset;
    applyShellFontSettings();
  } else {
    if (!isEditorFontPreset(preset)) return;
    state.editorFontMode = "preset";
    state.editorFontPreset = preset;
    applyEditorSettings();
  }
  renderSettingsMenu();
  scheduleSessionSave();
}

function setCustomFont(target: "shell" | "editor", value: string, commit: boolean) {
  if (target === "shell") {
    state.shellFontMode = "custom";
    state.shellFontCustom = commit ? normalizeFontStack(value, SHELL_FONT_STACKS[DEFAULT_SHELL_FONT_PRESET]) : value;
    applyShellFontSettings();
  } else {
    state.editorFontMode = "custom";
    state.editorFontCustom = commit ? normalizeFontStack(value, EDITOR_FONT_STACKS[DEFAULT_EDITOR_FONT_PRESET]) : value;
    applyEditorSettings();
  }
  renderSettingsMenu();
  scheduleSessionSave();
}

function setWordWrap(enabled: boolean) {
  if (state.wordWrap === enabled) return;
  state.wordWrap = enabled;
  applyEditorSettings();
  renderChrome();
  renderSettingsMenu();
  scheduleSessionSave();
  log(`自动换行 ${state.wordWrap ? "已开启" : "已关闭"}`);
}

function normalizeAutoSaveDelaySeconds(value: unknown) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds)) return DEFAULT_AUTO_SAVE_DELAY_SECONDS;
  return Math.min(MAX_AUTO_SAVE_DELAY_SECONDS, Math.max(MIN_AUTO_SAVE_DELAY_SECONDS, Math.round(seconds)));
}

function setAutoSaveDelaySeconds(value: unknown) {
  const seconds = normalizeAutoSaveDelaySeconds(value);
  if (state.autoSaveDelaySeconds === seconds) {
    $<HTMLInputElement>("settingsAutoSaveDelayInput").value = String(seconds);
    return;
  }
  state.autoSaveDelaySeconds = seconds;
  state.documents.forEach(scheduleAutoSave);
  renderSettingsMenu();
  scheduleSessionSave();
  log(`自动保存延迟已设为 ${seconds} 秒`);
}

function setMinimap(enabled: boolean) {
  if (state.minimap === enabled) return;
  state.minimap = enabled;
  applyEditorSettings();
  renderSettingsMenu();
  scheduleSessionSave();
  log(`缩略图 ${state.minimap ? "已开启" : "已关闭"}`);
}

function setSmoothCaretAnimation(enabled: boolean) {
  if (state.smoothCaretAnimation === enabled) return;
  state.smoothCaretAnimation = enabled;
  applyEditorSettings();
  renderSettingsMenu();
  scheduleSessionSave();
  log(`光标平滑移动 ${state.smoothCaretAnimation ? "已开启" : "已关闭"}`);
}

function setWhitespace(value: RenderWhitespaceMode) {
  if (!["none", "selection", "all"].includes(value) || state.renderWhitespace === value) return;
  state.renderWhitespace = value;
  applyEditorSettings();
  renderSettingsMenu();
  scheduleSessionSave();
  log(`空白符显示：${whitespaceLabel(state.renderWhitespace)}`);
}

function setMarkdownContentWidth(value: string) {
  if (!isMarkdownContentWidth(value) || state.markdownContentWidth === value) return;
  state.markdownContentWidth = value;
  applyMarkdownContentWidth();
  renderSettingsMenu();
  scheduleSessionSave();
}

function setDoubleClickDocumentType(value: string) {
  if (!isDoubleClickDocumentType(value) || state.doubleClickDocumentType === value) return;
  state.doubleClickDocumentType = value;
  renderSettingsMenu();
  scheduleSessionSave();
  log(`双击标签栏新建：${value === "md" ? "Markdown" : "TXT"}`);
}

function setMissingFileBehavior(value: string) {
  if ((value !== "keep" && value !== "close") || state.missingFileBehavior === value) return;
  state.missingFileBehavior = value;
  renderSettingsMenu();
  scheduleSessionSave();
}

function setMarkdownEditMode(mode: MarkdownEditMode, preserveLocation = true) {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc) || !isMarkdownEditMode(mode) || doc.markdownEditMode === mode) return;
  syncMarkdownModelFromEditor(doc);
  const location = preserveLocation ? currentMarkdownLocation(doc) : null;
  markdownEditor?.hideFloatTools();
  pendingMarkdownLocation = null;
  doc.markdownEditMode = mode;
  if (mode !== "wysiwyg") attachEditorModel(doc);
  closeMenus();
  renderMarkdownSurface();
  if (isOutlineVisible()) renderMarkdownOutline();
  renderChrome();
  renderSettingsMenu();
  if (location) void restoreMarkdownLocation(doc, { ...location, mode });
  scheduleSessionSave();
  log(`Markdown 模式：${markdownEditModeLabel(mode)}`);
}

function bindWindowControls() {
  const titlebar = $("windowTitlebar");
  const dragSurfaces = [titlebar];
  const toolbar = document.querySelector<HTMLElement>(".toolbar");
  if (isMacOSRuntime && toolbar) dragSurfaces.push(toolbar);
  for (const surface of dragSurfaces) {
    surface.addEventListener("mousedown", (event) => {
      if (event.button !== 0 || isInteractiveTarget(event.target)) return;
      event.preventDefault();
      if (event.detail >= 2) {
        toggleTitlebarMaximize();
        return;
      }
      void appWindow?.startDragging();
    });
    surface.addEventListener("dblclick", (event) => {
      if (isInteractiveTarget(event.target)) return;
      event.preventDefault();
      toggleTitlebarMaximize();
    });
  }
  $("windowMinimize").addEventListener("click", () => void appWindow?.minimize());
  const syncMaximize = async () => {
    if (!isWindowsRuntime || !appWindow) return;
    const maximized = await appWindow.isMaximized();
    const icon = maximized ? "Copy" : "Maximize2";
    const slot = $("windowMaximize").querySelector<HTMLElement>(".icon-slot");
    if (slot?.dataset.icon === icon) return;
    setButtonLabel("windowMaximize", maximized ? "还原" : "最大化");
    setIconSlot(slot, icon);
  };
  $("windowMaximize").addEventListener("click", () => void appWindow?.toggleMaximize().then(syncMaximize));
  if (isWindowsRuntime && appWindow) {
    let resizeTimer = 0;
    void syncMaximize();
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(syncMaximize, 80);
    });
  }
  $("windowClose").addEventListener("click", () => void requestWindowClose());
}

function toggleTitlebarMaximize() {
  const now = window.performance.now();
  if (now - titlebarMaximizeToggleAt < 260) return;
  titlebarMaximizeToggleAt = now;
  void appWindow?.toggleMaximize();
}

function bindExplorerResize() {
  const handle = $("explorerResize");
  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const workspace = $("workspace");
    const workspaceRect = workspace.getBoundingClientRect();
    const railWidth = $("activityRail").getBoundingClientRect().width;
    const resize: HorizontalResizeState = {
      pointerId: event.pointerId,
      frameId: 0,
      latestClientX: event.clientX,
      anchorX: workspaceRect.left + railWidth,
      maxWidth: maxExplorerWidth(workspace.clientWidth, railWidth),
    };
    explorerResizeState = resize;
    freezeEditorLayoutForPaneResize();
    document.body.classList.add("resizing-explorer");
    event.preventDefault();

    const applyResize = (clientX: number) => {
      setExplorerWidth(clientX - resize.anchorX, resize.maxWidth, true);
    };
    const moveResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      scheduleHorizontalResize(resize, pointerEvent.clientX, applyResize);
    };
    const stopResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      flushHorizontalResize(
        resize,
        pointerEvent.type === "pointerup" ? pointerEvent.clientX : resize.latestClientX,
        applyResize,
      );
      explorerResizeState = null;
      document.body.classList.remove("resizing-explorer");
      window.removeEventListener("pointermove", moveResize);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
      applyExplorerWidth(true, resize.maxWidth);
      releaseEditorLayoutAfterPaneResize();
      scheduleSessionSave();
    };
    window.addEventListener("pointermove", moveResize);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setExplorerWidth(state.explorerWidth + (event.key === "ArrowLeft" ? -20 : 20));
    scheduleSessionSave();
  });
  handle.addEventListener("dblclick", () => {
    setExplorerWidth(DEFAULT_EXPLORER_WIDTH);
    scheduleSessionSave();
  });
  window.addEventListener("resize", () => applyExplorerWidth());
}

function setExplorerWidth(width: number, maxWidth = maxExplorerWidth(), fast = false) {
  state.explorerWidth = clampExplorerWidth(width, maxWidth);
  applyExplorerWidth(fast, maxWidth);
}

function applyExplorerWidth(fast = false, maxWidth = maxExplorerWidth()) {
  state.explorerWidth = clampExplorerWidth(state.explorerWidth, maxWidth);
  const workspace = $("workspace");
  const handle = $("explorerResize");
  workspace.style.setProperty("--explorer-width", `${state.explorerWidth}px`);
  handle.setAttribute("aria-valuenow", String(state.explorerWidth));
  handle.setAttribute("aria-valuemax", String(maxWidth));
  if (!editorLayoutFrozen) requestEditorLayout(!fast);
}

function clampExplorerWidth(width: number, maxWidth = maxExplorerWidth()) {
  return Math.min(maxWidth, Math.max(MIN_EXPLORER_WIDTH, Math.round(width)));
}

function maxExplorerWidth(workspaceWidth = $("workspace").clientWidth, railWidth = $("activityRail").getBoundingClientRect().width) {
  const available = workspaceWidth - railWidth - MIN_WORKSPACE_EDITOR_WIDTH - EXPLORER_RESIZE_WIDTH;
  return Math.min(MAX_EXPLORER_WIDTH, Math.max(MIN_EXPLORER_WIDTH, Math.floor(available)));
}

function scheduleHorizontalResize(resize: HorizontalResizeState, clientX: number, apply: (clientX: number) => void) {
  resize.latestClientX = clientX;
  if (resize.frameId !== 0) return;
  resize.frameId = window.requestAnimationFrame(() => {
    resize.frameId = 0;
    apply(resize.latestClientX);
  });
}

function flushHorizontalResize(resize: HorizontalResizeState, clientX: number, apply: (clientX: number) => void) {
  if (resize.frameId !== 0) {
    window.cancelAnimationFrame(resize.frameId);
    resize.frameId = 0;
  }
  resize.latestClientX = clientX;
  apply(clientX);
}

function paneResizeActive() {
  return Boolean(explorerResizeState || rightSidebarResizeState || bottomResultsResizeState || markdownPreviewResizeState);
}

function freezeEditorLayoutForPaneResize() {
  if (editorLayoutFrozen) return;
  const area = $<HTMLElement>("editorArea");
  const editorWrap = area.querySelector<HTMLElement>(".editor-wrap");
  if (!editorWrap) return;
  cancelPendingEditorLayout();
  editorLayoutFrozen = true;
  if (area.classList.contains("preview-open") && !$("markdownPreview").classList.contains("hidden")) {
    const editorWidth = editorWrap.getBoundingClientRect().width;
    const resizeWidth = $("markdownPreviewResize").getBoundingClientRect().width;
    const previewWidth = $("markdownPreview").getBoundingClientRect().width;
    area.style.gridTemplateColumns = `${editorWidth}px ${resizeWidth}px ${previewWidth}px`;
    return;
  }
  area.style.gridTemplateColumns = `${area.getBoundingClientRect().width}px`;
}

function releaseEditorLayoutAfterPaneResize() {
  if (!editorLayoutFrozen) {
    requestEditorLayout();
    return;
  }
  $("editorArea").style.removeProperty("grid-template-columns");
  editorLayoutFrozen = false;
  editorLayoutWidth = -1;
  editorLayoutHeight = -1;
  requestEditorLayout();
}

function cancelPendingEditorLayout() {
  if (editorLayoutFrame !== 0) window.cancelAnimationFrame(editorLayoutFrame);
  if (editorLayoutSettleFrame !== 0) window.cancelAnimationFrame(editorLayoutSettleFrame);
  editorLayoutFrame = 0;
  editorLayoutSettleFrame = 0;
  editorLayoutForceRender = false;
}

function bindRightSidebarResize() {
  const handle = $("rightSidebarResize");
  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const resize: HorizontalResizeState = {
      pointerId: event.pointerId,
      frameId: 0,
      latestClientX: event.clientX,
      anchorX: window.innerWidth,
      maxWidth: Math.max(320, Math.floor(window.innerWidth * 0.55)),
    };
    rightSidebarResizeState = resize;
    freezeEditorLayoutForPaneResize();
    document.body.classList.add("resizing-sidebar");
    event.preventDefault();

    const applyResize = (clientX: number) => {
      setRightSidebarWidth(resize.anchorX - clientX, resize.maxWidth, true);
    };
    const moveResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      scheduleHorizontalResize(resize, pointerEvent.clientX, applyResize);
    };
    const stopResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      flushHorizontalResize(
        resize,
        pointerEvent.type === "pointerup" ? pointerEvent.clientX : resize.latestClientX,
        applyResize,
      );
      rightSidebarResizeState = null;
      document.body.classList.remove("resizing-sidebar");
      window.removeEventListener("pointermove", moveResize);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
      positionOpenSearchHistoryMenu();
      releaseEditorLayoutAfterPaneResize();
      scheduleSessionSave();
    };
    window.addEventListener("pointermove", moveResize);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setRightSidebarWidth(state.rightSidebarWidth + (event.key === "ArrowLeft" ? 20 : -20));
    scheduleSessionSave();
  });
  $("searchToolPane").addEventListener("scroll", positionOpenSearchHistoryMenu, true);
  window.addEventListener("resize", positionOpenSearchHistoryMenu);
}

function setRightSidebarWidth(
  width: number,
  maxWidth = Math.max(320, Math.floor(window.innerWidth * 0.55)),
  fast = false,
) {
  state.rightSidebarWidth = Math.min(maxWidth, Math.max(320, Math.round(width)));
  $("app").style.setProperty("--right-sidebar-width", `${state.rightSidebarWidth}px`);
  if (!fast) positionOpenSearchHistoryMenu();
  if (!editorLayoutFrozen) requestEditorLayout(!fast);
}

function bindBottomResultsResize() {
  const handle = $("bottomResultsResize");
  const applyCurrentHeight = () => setBottomResultsHeight(state.bottomResultsHeight);
  applyCurrentHeight();
  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || $("bottomResultsDock").classList.contains("hidden")) return;
    const dockRect = $("bottomResultsDock").getBoundingClientRect();
    const resize: VerticalResizeState = {
      pointerId: event.pointerId,
      frameId: 0,
      latestClientY: event.clientY,
      anchorY: dockRect.bottom,
      maxHeight: bottomResultsMaxHeight(),
    };
    bottomResultsResizeState = resize;
    freezeEditorLayoutForPaneResize();
    document.body.classList.add("resizing-results");
    event.preventDefault();

    const applyResize = (clientY: number) => {
      setBottomResultsHeight(resize.anchorY - clientY, resize.maxHeight, true);
    };
    const moveResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      resize.latestClientY = pointerEvent.clientY;
      if (resize.frameId !== 0) return;
      resize.frameId = window.requestAnimationFrame(() => {
        resize.frameId = 0;
        applyResize(resize.latestClientY);
      });
    };
    const stopResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      if (resize.frameId !== 0) window.cancelAnimationFrame(resize.frameId);
      applyResize(pointerEvent.type === "pointerup" ? pointerEvent.clientY : resize.latestClientY);
      bottomResultsResizeState = null;
      document.body.classList.remove("resizing-results");
      window.removeEventListener("pointermove", moveResize);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
      releaseEditorLayoutAfterPaneResize();
      analysePanel?.layout();
      scheduleSessionSave();
    };
    window.addEventListener("pointermove", moveResize);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    setBottomResultsHeight(state.bottomResultsHeight + (event.key === "ArrowUp" ? 20 : -20));
    scheduleSessionSave();
  });
  window.addEventListener("resize", applyCurrentHeight);
}

function bottomResultsMaxHeight() {
  const compact = window.innerWidth <= 760 || window.innerHeight <= 760;
  const fraction = compact ? 0.32 : 0.6;
  return Math.max(MIN_BOTTOM_RESULTS_HEIGHT, Math.floor(window.innerHeight * fraction));
}

function setBottomResultsHeight(
  height: number,
  maxHeight = bottomResultsMaxHeight(),
  fast = false,
) {
  state.bottomResultsHeight = Math.min(maxHeight, Math.max(MIN_BOTTOM_RESULTS_HEIGHT, Math.round(height)));
  $("app").style.setProperty("--bottom-results-height", `${state.bottomResultsHeight}px`);
  $("bottomResultsResize").setAttribute("aria-valuenow", String(state.bottomResultsHeight));
  if (!fast && !editorLayoutFrozen) {
    requestEditorLayout();
    analysePanel?.layout();
  }
}

function bindWindowCloseGuard() {
  if (!appWindow) return;
  void appWindow.onCloseRequested(async (event) => {
    if (windowCloseConfirmed) return;
    event.preventDefault();
    await requestWindowClose();
  });
}

async function requestWindowClose() {
  if (!appWindow || windowCloseInProgress) return;
  if (workspaceMoveInProgress) {
    await showAlert({ title: "正在维护文档链接", subtitle: "文件移动尚未完成", body: "请等待移动和链接更新完成后再关闭窗口。", okLabel: "继续等待" });
    return;
  }
  windowCloseInProgress = true;
  try {
    if (!(await confirmCloseAll()) || !(await flushSessionBeforeClose())) return;
    windowCloseConfirmed = true;
    await appWindow.close();
  } catch (error) {
    windowCloseConfirmed = false;
    log(`关闭窗口失败：${String(error)}`);
    await showAlert({ title: "尚未退出", subtitle: "内容仍保留在编辑器中", body: String(error), okLabel: "返回编辑器" });
  } finally {
    windowCloseInProgress = false;
  }
}

function blockInputDuringWindowClose(event: Event) {
  if (!closingEditorsLocked) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

function closingDocumentSignature(doc: OpenDocument) {
  return JSON.stringify([doc.path, documentVersion(doc), doc.encoding, doc.lineEnding, doc.dirty]);
}

function setClosingEditorsLocked(locked: boolean) {
  const app = $("app");
  if (locked && !closingEditorsLocked) closingAppWasInert = app.inert;
  closingEditorsLocked = locked;
  app.inert = locked || closingAppWasInert;
  for (const event of ["keydown", "beforeinput", "paste", "drop", "pointerdown"]) {
    if (locked) window.addEventListener(event, blockInputDuringWindowClose, true);
    else window.removeEventListener(event, blockInputDuringWindowClose, true);
  }
  const doc = activeDocument();
  const readOnly = locked || editorBusyDepth > 0 || !!doc?.readOnly || isReadingDocument(doc);
  editor?.updateOptions({ readOnly });
  markdownEditor?.setReadOnly(readOnly);
  const sideDoc = state.documents.find((item) => item.id === sideDocumentId);
  sideEditor?.updateOptions({ readOnly: locked || editorBusyDepth > 0 || !sideDoc || sideDoc.readOnly || isReadingDocument(sideDoc) });
}

async function flushSessionBeforeClose() {
  if (closingEditorsLocked) return false;
  window.clearTimeout(sessionTimer);
  setClosingEditorsLocked(true);
  let failure: string | undefined;
  try {
    const documents = [...state.documents];
    for (const doc of documents) {
      if (doc.saving) throw new Error(`${doc.title} 正在保存，请等待保存完成后再退出`);
      syncMarkdownModelFromEditor(doc);
      cancelAutoSave(doc.id);
      const discarded = closingDiscardedVersions.get(doc.id);
      if (discarded !== undefined && closingDocumentSignature(doc) !== discarded) {
        throw new Error(`${doc.title} 在确认后又有修改，请重新确认退出`);
      }
    }
    const signatures = new globalThis.Map(documents.map((doc) => [doc, closingDocumentSignature(doc)]));
    const assertUnchanged = () => {
      if (state.documents.length !== documents.length || documents.some((doc) =>
        !state.documents.includes(doc) || doc.saving || closingDocumentSignature(doc) !== signatures.get(doc))) {
        throw new Error("文档在退出保存期间发生变化，请重新确认退出");
      }
    };
    for (const timer of recoveryTimers.values()) window.clearTimeout(timer);
    recoveryTimers.clear();
    await recoveryQueue;
    assertUnchanged();
    for (const doc of documents) {
      if (!closingDiscardedVersions.has(doc.id) && doc.dirty) await persistRecovery(doc);
      assertUnchanged();
    }
    await saveSession();
    assertUnchanged();
    for (const doc of documents) {
      if (!closingDiscardedVersions.has(doc.id)) continue;
      const key = recoveryKey(doc);
      const id = recoveryIds.get(key);
      if (id !== undefined) { await invoke("delete_snapshot", { request: { id } }); recoveryIds.delete(key); }
      assertUnchanged();
    }
    closingDiscardedVersions.clear();
  } catch (error) {
    closingDiscardedVersions.clear();
    failure = String(error);
    // A late edit or an I/O failure can occur after an earlier backup was removed.
    // Recreate durable copies before returning control to the editor.
    await recoveryQueue;
    for (const doc of state.documents) {
      syncMarkdownModelFromEditor(doc);
      if (!doc.dirty) continue;
      try { await persistRecovery(doc); }
      catch (recoveryError) { log(`退出中断后的恢复副本保存失败：${String(recoveryError)}`); }
    }
    state.documents.forEach(scheduleRecovery);
    log(`退出前保存失败：${failure}`);
  } finally {
    setClosingEditorsLocked(false);
  }
  if (failure !== undefined) {
    await showAlert({ title: "尚未退出", subtitle: "内容仍保留在编辑器中", body: `无法完成退出前的数据保存：${failure}`, okLabel: "返回编辑器" });
    return false;
  }
  return true;
}

async function confirmCloseAll() {
  closingDiscardedVersions.clear();
  for (const doc of state.documents) {
    if (!(await confirmDocumentCanClose(doc, "退出 OtterDive", () => closingDiscardedVersions.set(doc.id, closingDocumentSignature(doc))))) {
      closingDiscardedVersions.clear();
      return false;
    }
  }
  return true;
}

function bindOutsideDismissal() {
  document.addEventListener("pointerdown", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (!target.closest(".current-find-query, .current-find-history-menu")) {
      closeCurrentFindHistory();
    }
    if (!target.closest(".search-history-field, .search-history-menu")) closeSearchHistory();
    if (!target.closest(".app-update-anchor")) closeAppUpdatePopover();
    if (
      target.closest(".popover, .command-popover, .find-popover, .modal, .font-dropdown") ||
      target.closest("[data-menu-trigger]")
    ) {
      return;
    }
    closeMenus();
    closeFontDropdowns();
    $("commandPalette").classList.add("hidden");
  });
}

function isInteractiveTarget(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("button, input, select, textarea, a, [role='button']"));
}

function askUnsavedChoice(title: string, subtitle: string, body: string): Promise<UnsavedChoice> {
  $("unsavedTitle").textContent = title;
  $("unsavedSubtitle").textContent = subtitle;
  $("unsavedBody").textContent = body;
  $("unsavedDialog").classList.remove("hidden");
  $("unsavedSaveButton").focus();
  return new Promise((resolve) => {
    unsavedResolver = resolve;
  });
}

function resolveUnsavedDialog(choice: UnsavedChoice) {
  $("unsavedDialog").classList.add("hidden");
  unsavedResolver?.(choice);
  unsavedResolver = null;
}

function askConfirm(options: ConfirmOptions): Promise<boolean> {
  $("confirmTitle").textContent = options.title;
  $("confirmSubtitle").textContent = options.subtitle;
  $("confirmBody").textContent = options.body;
  $("confirmCancelButton").textContent = options.cancelLabel ?? "取消";
  $("confirmCancelButton").classList.toggle("hidden", options.cancelLabel === null);
  $("confirmOkButton").textContent = options.okLabel ?? "确认";
  $("confirmOkButton").classList.toggle("danger", !!options.danger);
  $("confirmDialog").classList.remove("hidden");
  $("confirmOkButton").focus();
  return new Promise((resolve) => {
    confirmResolver = resolve;
  });
}

async function showAlert(options: Omit<ConfirmOptions, "cancelLabel">) {
  await askConfirm({ ...options, cancelLabel: null });
}

function resolveConfirmDialog(value: boolean) {
  $("confirmDialog").classList.add("hidden");
  confirmResolver?.(value);
  confirmResolver = null;
}

function askTextInput(options: TextInputOptions): Promise<string | null> {
  $("inputTitle").textContent = options.title;
  $("inputSubtitle").textContent = options.subtitle;
  $("inputLabel").textContent = options.label;
  const input = $("inputDialogInput") as HTMLInputElement;
  input.value = options.value ?? "";
  input.inputMode = options.inputMode ?? "text";
  $("inputDialog").classList.remove("hidden");
  input.focus();
  if (options.selectBaseName) {
    const extensionIndex = input.value.lastIndexOf(".");
    input.setSelectionRange(0, extensionIndex > 0 ? extensionIndex : input.value.length);
  } else {
    input.select();
  }
  return new Promise((resolve) => {
    textInputResolver = resolve;
  });
}

function resolveTextInputDialog(value?: string | null) {
  const input = $("inputDialogInput") as HTMLInputElement;
  $("inputDialog").classList.add("hidden");
  textInputResolver?.(value === undefined ? input.value.trim() : value);
  textInputResolver = null;
}

async function withBusy<T>(
  message: string,
  task: () => Promise<T>,
  options: { lockEditor?: boolean; succeeded?: (result: T) => boolean } = {},
): Promise<T> {
  const lockEditor = options.lockEditor !== false;
  let completed = false;
  busyDepth += 1;
  if (lockEditor) editorBusyDepth += 1;
  setBusy(message);
  try {
    const result = await task();
    completed = options.succeeded ? options.succeeded(result) : result !== false;
    return result;
  } finally {
    busyDepth -= 1;
    if (lockEditor) editorBusyDepth -= 1;
    if (busyDepth <= 0) {
      busyDepth = 0;
      editorBusyDepth = 0;
      setBusy("", completed);
    } else {
      setBusy(state.busyMessage);
    }
  }
}

function setBusy(message: string, completed = false) {
  state.busyMessage = message;
  renderBusyStatus(completed);
  $("app").classList.toggle("is-busy", Boolean(message));
  if (editor) {
    editor.updateOptions({ readOnly: editorBusyDepth > 0 || activeDocument().readOnly || isReadingDocument() });
  }
  markdownEditor?.setReadOnly(editorBusyDepth > 0 || activeDocument().readOnly || isReadingDocument());
  const sideDoc = state.documents.find(doc => doc.id === sideDocumentId);
  sideEditor?.updateOptions({ readOnly: editorBusyDepth > 0 || !sideDoc || sideDoc.readOnly || isReadingDocument(sideDoc) });
  renderChrome();
}

function pagedController(doc: OpenDocument) {
  let controller = pagedDocuments.get(doc.id);
  if (!controller) {
    controller = new PagedDocumentController({ path: doc.path!, encoding: doc.encoding, revision: doc.diskRevision! }, invoke,
      (page, previous, transition) => {
        if (!state.documents.includes(doc)) return;
        const preserving = transition !== "replace" && previous && state.activeId === doc.id;
        const top = editor.getVisibleRanges()[0]?.startLineNumber ?? 1;
        const sourceTop = top+(previous?.startLine ?? 1)-1;
        const topDelta = editor.getScrollTop()-editor.getTopForLineNumber(top);
        const oldPosition = editor.getPosition() ?? { lineNumber: 1, column: 1 };
        const sourcePosition = { line: oldPosition.lineNumber+(previous?.startLine ?? 1)-1,
          column: oldPosition.column+(oldPosition.lineNumber===1 ? (previous?.startColumn ?? 1)-1 : 0) };
        const left = editor.getScrollLeft();
        pagedScrollGuard = true;
        ensureDocumentModel(doc).setValue(page.text);
        if (state.activeId === doc.id) {
          applyEditorPerformanceProfile(doc);
          if (preserving) {
            editor.setPosition(pageLocalPosition(page, sourcePosition.line, sourcePosition.column));
            const line = Math.max(1,sourceTop-page.startLine+1);
            const width = editor.getOption(monaco.editor.EditorOption.fontInfo).typicalHalfwidthCharacterWidth;
            const columnDelta = previous.startLine===page.startLine ? previous.startColumn-page.startColumn : 0;
            editor.setScrollPosition({ scrollTop: editor.getTopForLineNumber(line)+topDelta, scrollLeft: Math.max(0,left+columnDelta*width) });
          } else { editor.setScrollTop(0); editor.setPosition({ lineNumber: 1, column: 1 }); }
          renderBookmarkDecorations();
          renderAnalyseBookmarkDecorations();
          renderDocumentStatus();
        }
        window.requestAnimationFrame(() => { pagedScrollGuard = false; });
      }, () => { if (state.activeId === doc.id) renderPagedDocumentControls(); });
    pagedDocuments.set(doc.id, controller);
  }
  return controller;
}

let updatePagedWheel: (() => void) | undefined;
function renderPagedDocumentControls() {
  markdownSections?.sync();
  updatePagedWheel?.();
  const doc = activeDocument(); const toolbar = $("pagedDocumentToolbar");
  toolbar.classList.toggle("hidden", !doc?.paged);
  $("editorWrap").classList.toggle("paged-document-open", Boolean(doc?.paged));
  if (!doc?.paged) return;
  const controller = pagedController(doc); const page = controller.page;
  $("pagedDocumentStatus").textContent = controller.error || (controller.busy ? "正在按需读取…（可关闭标签取消）" : page
    ? `只读 · 源行 ${page.startLine}:${page.startColumn}–${page.endLine}:${page.endColumn} · ${formatBytes(page.nextOffset)} / ${formatBytes(page.size)}${page.warning ? ` · ${page.warning}` : ""}` : "准备按需读取…");
  for (const id of ["pagedFirstButton", "pagedPreviousButton"]) $<HTMLButtonElement>(id).disabled = controller.busy || !page || page.startOffset <= 3;
  for (const id of ["pagedNextButton", "pagedLastButton"]) $<HTMLButtonElement>(id).disabled = controller.busy || !page?.hasMore;
  $<HTMLButtonElement>("pagedCancelButton").disabled = !controller.busy;
  const position = $<HTMLInputElement>("pagedFilePosition"); position.max = String(Math.max(1, doc.fileSize-1)); position.value = String(page?.startOffset ?? 0);
  requestEditorLayout();
}

function bindPagedDocumentControls() {
  const load = (target: (doc: OpenDocument, controller: PagedDocumentController) => PageTarget) => {
    const doc = activeDocument(); if (!doc.paged) return;
    const controller = pagedController(doc); void controller.load(target(doc, controller));
  };
  $("pagedFirstButton").addEventListener("click", () => load(() => ({ offset: 0 })));
  $("pagedPreviousButton").addEventListener("click", () => load((_doc,c) => ({ offset: Math.max(0,(c.page?.startOffset ?? 0)-1) })));
  $("pagedNextButton").addEventListener("click", () => load((_doc,c) => ({ offset: c.page?.nextOffset ?? 0 })));
  $("pagedLastButton").addEventListener("click", () => load(doc => ({ offset: Math.max(0,doc.fileSize-1) })));
  $("pagedCancelButton").addEventListener("click", () => { const doc = activeDocument(); if (doc.paged) { pagedController(doc).cancel(); renderPagedDocumentControls(); } });
  $("pagedFilePosition").addEventListener("change", () => load(() => ({ offset: Number($<HTMLInputElement>("pagedFilePosition").value) })));
  let scrollbarDragging = false;
  const continueScroll = (direction: number) => {
    const doc = activeDocument(); if (!doc.paged || markdownSections?.active || pagedScrollGuard || scrollbarDragging) return false;
    const controller = pagedController(doc); if (controller.busy || !controller.page) return false;
    const height = editor.getLayoutInfo().height;
    const nearBottom = editor.getScrollTop()+height >= editor.getScrollHeight()-height;
    if (direction>0 && nearBottom && controller.page.hasMore) {
      void controller.load({ offset: controller.page.nextOffset }, "append"); return true;
    }
    if (direction<0 && editor.getScrollTop()<=height && controller.page.startOffset>3) {
      void controller.load({ offset: controller.page.startOffset-1 }, "prepend"); return true;
    }
    return false;
  };
  $("editor").addEventListener("pointerdown", event => {
    const target = event.target as (EventTarget & { closest?: (selector: string) => Element | null }) | null;
    if (target?.closest?.(".monaco-scrollable-element > .scrollbar.vertical")) scrollbarDragging = true;
  }, true);
  const releaseScrollbarDrag = () => { scrollbarDragging = false; };
  $("editor").addEventListener("pointerup", releaseScrollbarDrag, true);
  $("editor").addEventListener("pointercancel", releaseScrollbarDrag, true);
  globalThis.addEventListener?.("pointerup", releaseScrollbarDrag, true);
  globalThis.addEventListener?.("pointercancel", releaseScrollbarDrag, true);
  let previousTop = 0;
  editor.onDidScrollChange(event => {
    if (event.scrollTopChanged) {
      const direction = event.scrollTop-previousTop; previousTop = event.scrollTop;
      if (direction) continueScroll(direction);
    }
  });
  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) return;
    if (continueScroll(event.deltaY)) {
      const edge = event.deltaY>0 ? editor.getScrollTop()+editor.getLayoutInfo().height>=editor.getScrollHeight()-4 : editor.getScrollTop()<=0;
      if (edge) event.preventDefault();
    }
  };
  let attached = false;
  function syncWheel() {
    const enabled = !!activeDocument()?.paged;
    if (enabled === attached) return;
    attached = enabled;
    if (enabled) $("editor").addEventListener("wheel", onWheel, { passive: false });
    else $("editor").removeEventListener("wheel", onWheel);
  }
  syncWheel();
  return syncWheel;
}

function validatePagedSearchPattern(query: string) {
  const error = currentSearchPatternError(query);
  if (error && hasCurrentSearchResults()) resetSearchResults(true);
  setCurrentFindError(error);
  return !error;
}

async function searchPagedDocuments(scope: "current" | "open", showPanel: boolean, recordHistory: boolean, navigate: boolean, direction: FindDirection = "none") {
  const documents = scope === "open" ? [...state.documents] : [activeDocument()];
  const query = $<HTMLInputElement>("findInput").value;
  if (!query || !validatePagedSearchPattern(query)) return;
  if (scope === "current" && $<HTMLInputElement>("searchSelectionInput").checked) {
    setCurrentFindError("按需文档当前不支持跨页选区查找；取消“仅选区”后执行全文查找"); return;
  }
  if (state.workspaceSearchStatus === "applying") return;
  if (state.workspaceSearchStatus === "searching") void cancelWorkspaceSearch();
  if (recordHistory) commitSearchHistory(); resetResultAnalysis();
  const requestId = beginWorkspaceSearch("search", "searching");
  const hits = documents.filter(doc => !doc.paged).map(doc => ({ path: doc.path || doc.title, fileName: doc.title, encoding: doc.encoding, matches: modelMatches(doc, false) })).filter(hit => hit.matches.length);
  const hitsByPath = new globalThis.Map<string, FileHitDto>(hits.map(hit => [hit.path, hit]));
  const report: SearchReportDto = { hits, skipped: [], total: hits.reduce((n,hit) => n+hit.matches.length,0) };
  state.results = report; state.searchScope = scope; state.searchQuery = query; state.searchSignature = currentSearchSignature(scope); state.activeResultIndex = -1; state.panel = "results";
  if (showPanel) openBottomResults("search");
  let done = false; let timer: number | undefined;
  const channel = new Channel<SearchEvent>();
  channel.onmessage = event => {
    if (requestId !== state.workspaceSearchRequestId || done) return;
    for (const hit of event.report.hits) {
      const previous = hitsByPath.get(hit.path);
      if (previous) { for (const match of hit.matches) previous.matches.push(match); }
      else { hitsByPath.set(hit.path, hit); report.hits.push(hit); }
    }
    report.total += event.report.total;
    if (event.done) {
      done = true; window.clearTimeout(timer); workspaceSearchRunId = null;
      report.cancelled = event.cancelled; report.truncated = event.truncated; report.error = event.error;
      const completed = !event.cancelled && !event.error && !event.truncated && !workspaceSearchCancelRequested;
      finishWorkspaceSearch(requestId, completed);
      if (showPanel) state.searchResultHistory = addSearchResultHistory(state.searchResultHistory, query, scope, report);
      renderSearchSidebarResults();
      const step = completed && query === $<HTMLInputElement>("findInput").value ? direction : "none";
      if (navigate && report.total && !event.cancelled && !event.error) void openSearchResult(initialSearchResultIndex(report.total), true, step);
      else renderCurrentFindCount(step);
      if (event.error) setCurrentFindError(event.error);
      if (event.truncated) log("全文搜索结果超过 100000 条，已明确停止；请缩小查找条件");
    } else if (timer === undefined) timer = window.setTimeout(() => { timer = undefined; if (requestId === state.workspaceSearchRequestId) { renderSearchSidebarResults(); renderCurrentFindCount(); } },100);
  };
  renderSearchSidebarResults();
  try {
    const runId = await invoke<number>("start_document_search", { onEvent: channel, request: {
      documents: documents.filter(doc => doc.paged).map(doc => ({ path: doc.path!, encoding: doc.encoding, revision: doc.diskRevision! })),
      options: { root: "", query, mode: getSearchMode(), matchCase: $<HTMLInputElement>("matchCaseInput").checked, wholeWord: $<HTMLInputElement>("wholeWordInput").checked,
        includeHidden: true, recursive: false, fileGlob: "*", skipDirs: "", maxFileSize: Number.MAX_SAFE_INTEGER },
    } });
    if (requestId !== state.workspaceSearchRequestId || workspaceSearchCancelRequested) await invoke("cancel_workspace_search", { runId });
    else if (!done) workspaceSearchRunId = runId;
  } catch (error) { if (requestId === state.workspaceSearchRequestId) { failWorkspaceSearch(requestId,error); setCurrentFindError(String(error)); } }
}

function createDocument(
  dto: DocumentDto,
  options: {
    deferModel?: boolean;
    draftId?: string;
    creationIntent?: "default" | "explicit";
    dirty?: boolean;
    savedText?: string;
    origin?: DocumentOrigin;
    languageOverride?: string;
  } = {},
): OpenDocument {
  const language = languageWithOverride(dto.language, options.languageOverride);
  const savedText = options.savedText ?? (dto.path ? "" : dto.text);
  const doc: OpenDocument = {
    ...dto,
    markdownEditMode: dto.path
      ? markdownLocations[`file:${dto.path}`]?.mode ?? (state.workbench.defaultReading ? "reading" : state.defaultMarkdownEditMode)
      : state.defaultMarkdownEditMode,
    id: nextId++,
    sourceEncoding: dto.encoding,
    draftId: dto.path ? undefined : options.draftId ?? createDraftId(),
    creationIntent: options.creationIntent,
    origin: options.origin ?? "standalone",
    model: null,
    dirty: options.dirty ?? false,
    metadataDirty: false,
    savedText,
    savedAlternativeVersionId: 0,
    language,
    languageOverride: options.languageOverride,
    encodingStatus: "编码已识别",
  };
  if (!options.deferModel) ensureDocumentModel(doc);
  return doc;
}

function ensureDocumentModel(doc: OpenDocument) {
  if (doc.model && !doc.model.isDisposed()) return doc.model;
  const uri = monaco.Uri.parse(`otterdive://model/${doc.id}/${encodeURIComponent(doc.title)}`);
  const model = monaco.editor.createModel(doc.text, doc.language, uri);
  doc.model = model;
  doc.text = "";
  doc.savedAlternativeVersionId = doc.dirty ? 0 : model.getAlternativeVersionId();
  model.onDidChangeContent(() => {
    if (doc.paged) return;
    const wasDirty = doc.dirty;
    doc.dirty = doc.metadataDirty || model.getAlternativeVersionId() !== doc.savedAlternativeVersionId;
    state.searchRevision += 1;
    scheduleDocumentSizeUpdate(doc);
    if (doc.id === state.activeId) {
      if (wasDirty !== doc.dirty) renderChrome();
      else renderDocumentStatus();
      if (isOutlineVisible()) scheduleMarkdownOutline();
      scheduleMarkdownPreviewRender();
      scheduleMarkdownEditorSync(doc);
    } else if (doc.id === sideDocumentId) {
      if (wasDirty !== doc.dirty) renderChrome();
      else if (isSideEditorActive()) renderDocumentStatus(doc);
    }
    analysePanel?.notifyDocumentChanged(doc.id);
    scheduleAutoSave(doc);
    scheduleRecovery(doc);
    scheduleSessionSave();
  });
  return model;
}

function documentText(doc: OpenDocument) {
  return doc.model?.getValue() ?? doc.text;
}

function documentVersion(doc: OpenDocument) {
  if (doc.paged) return 1;
  return doc.model?.getVersionId() ?? 1;
}

function documentLineCount(doc: OpenDocument) {
  if (doc.model) return doc.model.getLineCount();
  if (doc.text.length === 0) return 1;
  return doc.text.split(/\r\n|\r|\n/).length;
}

function documentValueLength(doc: OpenDocument) {
  return doc.model?.getValueLength() ?? doc.text.length;
}

function scheduleDocumentSizeUpdate(doc: OpenDocument) {
  const previous = documentSizeTimers.get(doc.id);
  if (previous !== undefined) window.clearTimeout(previous);
  const timer = window.setTimeout(() => {
    documentSizeTimers.delete(doc.id);
    doc.fileSize = utf8Size(documentText(doc));
    if (doc.id === commandDocument().id) renderDocumentStatus(doc);
  }, 400);
  documentSizeTimers.set(doc.id, timer);
}

function cancelDocumentSizeUpdate(documentId: number) {
  const timer = documentSizeTimers.get(documentId);
  if (timer === undefined) return;
  window.clearTimeout(timer);
  documentSizeTimers.delete(documentId);
}

function activeDocument() {
  return state.documents.find((doc) => doc.id === state.activeId) ?? state.documents[0];
}

function createDraftId() {
  return `${DRAFT_ID_PREFIX}-${Date.now().toString(36)}-${nextId.toString(36)}`;
}

function nextUntitledTitle(extension = "txt") {
  const used = new Set(state.documents.map((doc) => doc.title));
  let max = 0;
  for (const title of used) {
    const match = title.match(new RegExp(`^Untitled-(\\d+)\\.${extension}$`, "i"));
    if (match) max = Math.max(max, Number(match[1]));
  }
  let index = max + 1;
  while (used.has(`Untitled-${index}.${extension}`)) index += 1;
  return `Untitled-${index}.${extension}`;
}

function flashJumpLine(lineNumber: number) {
  window.clearTimeout(jumpFlashTimer);
  jumpDecoration.clear();
  if (prefersReducedMotion() || lineNumber > (editor.getModel()?.getLineCount() ?? 0)) return;
  jumpDecoration.set([{
    range: new monaco.Range(lineNumber, 1, lineNumber, 1),
    options: { isWholeLine: true, className: "jump-target-flash-line" },
  }]);
  jumpFlashTimer = window.setTimeout(() => jumpDecoration.clear(), 460);
}

async function navigateSourceLine(doc: OpenDocument, line: number, column: number) {
  if (!Number.isSafeInteger(line) || line < 1 || state.activeId !== doc.id) return;
  if (doc.paged) {
    markdownSections?.close();
    const page = await pagedController(doc).load({ line, column });
    if (!page || !state.documents.includes(doc) || state.activeId !== doc.id) return;
    const position = pageLocalPosition(page, line, column);
    editor.setPosition(position);
    editor.revealPositionInCenter(position);
    flashJumpLine(position.lineNumber);
    editor.focus();
    return;
  }
  editor.revealPositionInCenter({ lineNumber: line, column });
  editor.setPosition({ lineNumber: line, column });
  flashJumpLine(line);
  editor.focus();
}

function activateDocument(id: number) {
  const doc = state.documents.find((item) => item.id === id);
  if (!doc) return;
  sideEditorFocused = false;
  const previous = state.documents.find(item => item.id === state.activeId);
  if (previous?.id !== id) {
    if (previous) {
      syncMarkdownModelFromEditor(previous);
      rememberMarkdownLocation(previous);
      syncActiveBookmarkLines(previous);
      saveOnFocusChange(previous);
      if (previous.model && editor.getModel() === previous.model) previous.viewState = editor.saveViewState() ?? undefined;
    }
    pendingMarkdownLocation = null;
    currentSearchSelection?.clear();
    currentSearchSelectionDocumentId = 0;
  }
  state.activeId = id;
  attachEditorModel(doc);
  renderAll();
  if (doc.paged || previous?.paged) renderPagedDocumentControls();
  if (doc.paged && !pagedController(doc).page && !pagedController(doc).busy) void pagedController(doc).load({ offset: 0 });
  const location = markdownLocations[documentSessionKey(doc)];
  if (previous?.id !== id && location) void restoreMarkdownLocation(doc, location);
  scheduleSessionSave();
  scheduleLanguageDetection();
}

function scheduleLanguageDetection() {
  window.clearTimeout(languageDetectionTimer);
  languageDetectionTimer = window.setTimeout(() => void offerDetectedLanguage(), 250);
}

async function offerDetectedLanguage() {
  const doc = activeDocument();
  if (!doc?.path || doc.languageDetectionChecked || doc.languageOverride || doc.language !== "plaintext"
    || doc.largeFile || documentValueLength(doc) > 256 * 1024) return;
  if (state.restoring || busyDepth > 0 || promptingDetectedLanguage || confirmResolver || unsavedResolver || textInputResolver) {
    scheduleLanguageDetection();
    return;
  }
  doc.languageDetectionChecked = true;
  const language = suggestLanguageFromContent(doc.path, documentText(doc), monaco.languages.getLanguages());
  if (!language) return;
  const version = documentVersion(doc);
  const path = doc.path;
  const label = languageLabel(language);
  const canFormat = !doc.readOnly && (supportsDprintLanguage(language) || ["sql", "html", "css"].includes(language));
  promptingDetectedLanguage = true;
  try {
    const accepted = await askConfirm({
      title: "识别到文件格式",
      subtitle: doc.title,
      body: canFormat
        ? `根据文件内容判断，这可能是 ${label}。是否按此格式整理内容并启用语法高亮？选择“否”将保持原文和普通文本显示。`
        : `根据文件内容判断，这可能是 ${label}。是否启用语法高亮？${doc.readOnly ? "此文件为只读" : "此格式暂无可用格式化器"}，内容将保持不变。`,
      okLabel: canFormat ? "是，格式化并高亮" : "是，启用高亮",
      cancelLabel: "否，保持原样",
    });
    if (!state.documents.includes(doc) || doc.id !== state.activeId || doc.path !== path
      || documentVersion(doc) !== version || doc.languageOverride || doc.language !== "plaintext") return;
    setLanguage(accepted ? language : "plaintext");
    if (accepted && canFormat) await formatDocument(doc);
    else editor.focus();
  } finally {
    promptingDetectedLanguage = false;
    scheduleLanguageDetection();
  }
}

function activateAdjacentDocument(delta: number) {
  if (state.documents.length <= 1) return;
  const index = Math.max(0, state.documents.findIndex((doc) => doc.id === state.activeId));
  const next = ((index + delta) % state.documents.length + state.documents.length) % state.documents.length;
  activateDocument(state.documents[next].id);
}

function newDocument() {
  const doc = createUntitledDocument();
  state.documents.push(doc);
  activateDocument(doc.id);
  log(`新建 ${doc.title}`);
  scheduleSessionSave();
}

function newMarkdownDocument() {
  const doc = createUntitledMarkdownDocument();
  state.documents.push(doc);
  activateDocument(doc.id);
  log(`新建 ${doc.title}`);
  scheduleSessionSave();
}

function createUntitledDocument() {
  return createDocument({
    title: nextUntitledTitle(),
    path: null,
    text: "",
    encoding: "UTF-8",
    lineEnding: "LF",
    fileSize: 0,
    readOnly: false,
    readOnlyReason: null,
    language: "plaintext",
    largeFile: false,
  }, { creationIntent: "explicit" });
}

function createUntitledMarkdownDocument() {
  return createDocument({
    title: nextUntitledTitle("md"),
    path: null,
    text: "",
    encoding: "UTF-8",
    lineEnding: "LF",
    fileSize: 0,
    readOnly: false,
    readOnlyReason: null,
    language: "markdown",
    largeFile: false,
  }, { creationIntent: "explicit" });
}

function createDefaultUntitledDocument() {
  const doc = state.doubleClickDocumentType === "md"
    ? createUntitledMarkdownDocument()
    : createUntitledDocument();
  doc.creationIntent = "default";
  return doc;
}

function updateStartupDocumentType(initial: OpenDocument) {
  const index = state.documents.indexOf(initial);
  const language = state.doubleClickDocumentType === "md" ? "markdown" : "plaintext";
  if (index < 0 || initial.path || initial.dirty || initial.languageOverride || documentText(initial) !== "" || initial.language === language) {
    return initial;
  }
  const replacement = createDefaultUntitledDocument();
  state.documents[index] = replacement;
  if (state.activeId === initial.id) {
    state.activeId = replacement.id;
    editor.setModel(ensureDocumentModel(replacement));
  }
  initial.model?.dispose();
  return replacement;
}

async function openDocument() {
  const path = await invoke<string | null>("pick_file_path", {
    request: { defaultDir: preferredDialogDirectory() },
  });
  if (!path) return;
  await openPath(path, true);
}

async function openPath(path: string, remember = false) {
  const existing = state.documents.find((doc) => doc.path === path);
  if (existing) {
    if (remember) existing.origin = "standalone";
    activateDocument(existing.id);
    if (remember) rememberRecentPath(path);
    return;
  }
  try {
    const dto = await withBusy(`打开 ${fileNameFromPath(path)}`, () => invoke<DocumentDto>("open_path", { path }), { lockEditor: false });
    addOrReplaceDocument(dto, remember ? "standalone" : "workspace");
  } catch (error) {
    await showOpenFailures([{ path, error }]);
    throw error;
  }
  if (remember) rememberRecentPath(path);
}

function addOrReplaceDocument(
  dto: DocumentDto,
  origin: DocumentOrigin,
  options: { activate?: boolean; deferModel?: boolean } = {},
) {
  const shouldActivate = options.activate !== false;
  const pathKey = dto.path && normalizePathForCompare(dto.path);
  if (pathKey && state.documents.some((doc) => doc.pendingSavePath && normalizePathForCompare(doc.pendingSavePath) === pathKey)) {
    throw new Error("此路径正在被另存为，请在保存完成后打开");
  }
  const existing = state.documents.find((doc) => doc.path && doc.path === dto.path);
  if (existing) {
    if (!existing.dirty) {
      applyDocumentDto(existing, dto, "编码已识别");
    }
    if (origin === "standalone") existing.origin = "standalone";
    if (shouldActivate) activateDocument(existing.id);
    return existing;
  }
  const doc = createDocument(dto, { deferModel: options.deferModel, origin });
  state.documents.push(doc);
  if (shouldActivate) activateDocument(doc.id);
  log(`打开 ${doc.title}`);
  return doc;
}

function applyDocumentDto(
  doc: OpenDocument,
  dto: DocumentDto,
  encodingStatus: OpenDocument["encodingStatus"],
) {
  if (doc.paged || dto.paged) { pagedDocuments.get(doc.id)?.close(); pagedDocuments.delete(doc.id); }
  doc.externalRevision = undefined;
  if (doc.model) doc.model.setValue(dto.text);
  cancelAutoSave(doc.id);
  cancelDocumentSizeUpdate(doc.id);
  Object.assign(doc, dto, {
    dirty: false,
    metadataDirty: false,
    savedText: dto.path ? "" : dto.text,
    encodingStatus,
    sourceEncoding: dto.encoding,
  });
  if (doc.model) {
    doc.text = "";
    doc.savedAlternativeVersionId = doc.model.getAlternativeVersionId();
  }
  applyDetectedDocumentLanguage(doc, dto.language);
  if (doc.paged && state.activeId === doc.id) void pagedController(doc).load({ offset: 0 });
}

interface OpenPathsOptions {
  activate?: "first" | "last" | false;
  concurrency?: number;
  origin: DocumentOrigin | ((path: string) => DocumentOrigin);
  remember?: boolean;
}

interface OpenPathsResult {
  documents: OpenDocument[];
  failed: Array<{ error: unknown; path: string }>;
}

async function showOpenFailures(failed: Array<{ error: unknown; path: string }>) {
  if (failed.length === 0) return;
  const details = failed.slice(0, 5).map(({ path, error }) =>
    `${fileNameFromPath(path)}：${error instanceof Error ? error.message : String(error)}`);
  if (failed.length > 5) details.push(`另有 ${failed.length - 5} 个文件未载入。`);
  await showAlert({
    title: "无法打开文件", subtitle: `${failed.length} 个文件未载入`,
    body: details.join("\n"), okLabel: "返回编辑器",
  });
}

async function openPaths(paths: string[], options: OpenPathsOptions): Promise<OpenPathsResult> {
  const requestedPaths = uniquePathsForOpen(paths);
  if (requestedPaths.length === 0) return { documents: [], failed: [] };
  const performanceMark = startOpenPerformance(requestedPaths.length);
  const pathsToLoad = requestedPaths.filter((path) => !state.documents.some((doc) =>
    doc.path && normalizePathForCompare(doc.path) === normalizePathForCompare(path)
  ));
  const loadedResults = pathsToLoad.length > 0
    ? await withBusy(
      `正在打开 ${requestedPaths.length} 个文件`,
      () => loadPathDtos(pathsToLoad, options.concurrency),
      { lockEditor: false, succeeded: results => results.every(result => Boolean(result.value)) },
    )
    : [];
  const loadedByPath = new globalThis.Map<string, BatchResult<DocumentDto>>(
    pathsToLoad.map((path, index) => [normalizePathForCompare(path), loadedResults[index]]),
  );
  const documents: OpenDocument[] = [];
  const failed: Array<{ error: unknown; path: string }> = [];
  requestedPaths.forEach((path) => {
    const existing = state.documents.find((doc) => doc.path
      && normalizePathForCompare(doc.path) === normalizePathForCompare(path));
    if (existing) {
      const origin = typeof options.origin === "function" ? options.origin(path) : options.origin;
      if (origin === "standalone") existing.origin = "standalone";
      documents.push(existing);
      return;
    }
    const result = loadedByPath.get(normalizePathForCompare(path));
    if (result?.value) {
      const origin = typeof options.origin === "function" ? options.origin(path) : options.origin;
      try { documents.push(addOrReplaceDocument(result.value, origin, { activate: false, deferModel: true })); }
      catch (error) { failed.push({ error, path }); }
    } else {
      failed.push({ error: result?.error ?? new Error("打开任务没有返回结果"), path });
    }
  });

  if (options.remember) rememberRecentPaths(documents.flatMap((doc) => doc.path ? [doc.path] : []));
  const target = options.activate === "first"
    ? documents[0]
    : options.activate === false
      ? null
      : documents.at(-1);
  if (target) activateDocument(target.id);
  else {
    renderAll();
    scheduleSessionSave();
  }
  await waitForNextPaint();
  const metrics = finishOpenPerformance(performanceMark, documents.length, failed.length);
  const heap = metrics.heapDeltaBytes === null
    ? "不可用"
    : `${metrics.heapDeltaBytes >= 0 ? "+" : "-"}${formatBytes(Math.abs(metrics.heapDeltaBytes))}`;
  log(`批量打开性能：${metrics.opened}/${metrics.total}，${metrics.durationMs.toFixed(1)} ms，长任务 ${metrics.longTaskCount} 个/${metrics.longTaskDurationMs.toFixed(1)} ms，堆变化 ${heap}${metrics.failed ? `，失败 ${metrics.failed}` : ""}`);
  await showOpenFailures(failed);
  return { documents, failed };
}

function loadPathDtos(paths: string[], concurrency = 4, priorityPath?: string) {
  const priorityIndex = priorityPath
    ? paths.findIndex((path) => normalizePathForCompare(path) === normalizePathForCompare(priorityPath))
    : 0;
  return mapWithConcurrency(
    paths,
    (path) => invoke<DocumentDto>("open_path", { path }),
    { concurrency, priorityIndex },
  );
}

function uniquePathsForOpen(paths: string[]) {
  const seen = new Set<string>();
  return paths.filter((path) => {
    if (!path) return false;
    const normalized = normalizePathForCompare(path);
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

async function saveActive() {
  const doc = commandDocument();
  try { await saveDocument(doc, false); }
  catch (error) { await showWorkbenchError(error); }
}

async function saveAsActive() {
  const doc = commandDocument();
  try { await saveDocument(doc, true); }
  catch (error) { await showWorkbenchError(error); }
}

async function exportActiveMarkdownPdf() {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc)) {
    log("仅 Markdown 文档支持导出带大纲 PDF");
    return;
  }
  syncMarkdownModelFromEditor(doc);
  const outputPath = await invoke<string | null>("pick_pdf_save_path", {
    request: {
      defaultDir: preferredDialogDirectory(doc),
      fileName: markdownPdfFileName(doc.title),
    },
  });
  if (!outputPath) return;

  const markdown = documentText(doc);
  try {
    const result = await withBusy(`导出带大纲 PDF ${doc.title}`, async () => {
      const { renderMarkdownPreviewDiagrams, renderMarkdownPreviewHtml } = await loadMarkdownModule();
      const prepared = await createMarkdownPdfExport({
        title: doc.title,
        markdown,
        layout: markdownPrintLayout(),
        renderHtml: (source) => renderMarkdownPreviewHtml(source, markdownPreviewOptions(false)),
        renderDiagrams: (root) => renderMarkdownPreviewDiagrams(root, markdownPreviewOptions(false)),
        prepareResources: (root) => refreshMarkdownResources(root, doc),
        onResourceWarning: (message) => log(`Markdown PDF 导出提示：${message}`),
      });
      const browser = await invoke<string>("export_pdf_with_outline", {
        request: {
          outputPath,
          html: prepared.html,
          headingCount: prepared.headingCount,
        },
      });
      return { browser, headingCount: prepared.headingCount };
    }, { lockEditor: false });
    log(`已通过 ${result.browser} 导出带大纲 PDF：${outputPath}（${result.headingCount} 个标题）`);
  } catch (error) {
    log(`带大纲 PDF 导出失败：${error instanceof Error ? error.message : String(error)}`);
  }
}

async function printActiveMarkdown() {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc)) {
    log("仅 Markdown 文档支持打印为 PDF");
    return;
  }
  syncMarkdownModelFromEditor(doc);
  const markdown = documentText(doc);
  try {
    const { renderMarkdownPreviewDiagrams, renderMarkdownPreviewHtml } = await loadMarkdownModule();
    await withBusy(`准备打印 ${doc.title}`, () => printMarkdownDocument({
      title: doc.title,
      markdown,
      layout: markdownPrintLayout(),
      renderHtml: (source) => renderMarkdownPreviewHtml(source, markdownPreviewOptions(false)),
      renderDiagrams: (root) => renderMarkdownPreviewDiagrams(root, markdownPreviewOptions(false)),
      prepareResources: (root) => refreshMarkdownResources(root, doc),
      onResourceWarning: (message) => log(`Markdown 打印提示：${message}，PDF 中可能显示为空白`),
    }), { lockEditor: false });
    log("系统打印流程已启动；PDF 大纲和文档内跳转是否保留取决于所选打印驱动");
  } catch (error) {
    log(`Markdown 打印失败：${error instanceof Error ? error.message : String(error)}`);
  }
}

async function saveDocument(doc: OpenDocument, forceSaveAs: boolean, automatic = false) {
  if (!doc || doc.saving) return false;
  doc.saving = true;
  try {
    renderChrome();
    syncMarkdownModelFromEditor(doc);
    cancelAutoSave(doc.id);
    if (doc.readOnly) {
      log(`只读文档未保存：${doc.readOnlyReason ?? doc.title}`);
      return false;
    }
    const path = forceSaveAs || !doc.path ? await pickSavePath(doc) : doc.path;
    if (!path) {
      log("已取消保存");
      return false;
    }
    const sourcePath = doc.path ?? null;
    if (forceSaveAs || !sourcePath) {
      const target = normalizePathForCompare(path);
      if (state.documents.some((item) => item !== doc && (
        (item.path && normalizePathForCompare(item.path) === target)
        || (item.pendingSavePath && normalizePathForCompare(item.pendingSavePath) === target)
      ))) throw new Error("目标文件已在其他标签中打开或正在保存，请选择其他路径");
      if (!sourcePath || normalizePathForCompare(sourcePath) !== target) doc.pendingSavePath = path;
    }
    const [current] = await invoke<FileRevision[]>("file_revisions", { paths: [path] });
    if (!current?.revision) throw new Error(current?.error ?? "无法检查文件状态");
    const expectedRevision = current.revision;
    if (path === sourcePath && doc.diskRevision && current.revision !== doc.diskRevision) {
      if (automatic || confirmResolver || unsavedResolver || textInputResolver) return false;
      const overwrite = current.revision === "missing" ? await askConfirm({
        title: "文件已被删除或移走", subtitle: doc.title,
        body: "是否将当前内容重新保存到原路径？", okLabel: "保存当前内容", cancelLabel: "取消", danger: true,
      }) : await confirmDiskOverwrite(doc);
      if (!overwrite || !state.documents.includes(doc)) return false;
    }
    const oldRecoveryKey = recoveryKey(doc);
    const migratedImages = await migrateDocumentImages(doc, path);
    if (state.workbench.historyEnabled && doc.path) {
      try {
        const disk = await invoke<DocumentDto>("open_path", { path: doc.path });
        if (disk.text !== documentText(doc)) await preserveHistory(doc, disk.text, doc.title, disk.encoding);
      } catch (error) { log(`保存前历史副本：${String(error)}`); }
    }
    if (!state.documents.includes(doc) || (doc.path ?? null) !== sourcePath) throw new Error("文档路径在保存准备期间发生变化，请重试保存");
    const model = ensureDocumentModel(doc);
    const textToSave = applyImageMigrations(model.getValue(), migratedImages);
    const encodingToSave = doc.encoding;
    const lineEndingToSave = doc.lineEnding;
    let savedAlternativeVersionId = model.getAlternativeVersionId();
    const saved = await withBusy(`保存 ${doc.title}`, () =>
      invoke<DocumentDto>("save_document", {
        request: {
          path,
          text: textToSave,
          expectedRevision,
          encoding: encodingToSave,
          sourceEncoding: doc.sourceEncoding,
          sourcePath,
          otherOpenPaths: forceSaveAs || !sourcePath
            ? state.documents.filter((item) => item !== doc)
              .flatMap((item) => [item.path, item.pendingSavePath].filter((value): value is string => Boolean(value)))
            : [],
          lineEnding: lineEndingToSave || "LF",
        },
      }),
      { lockEditor: false },
    );
    clearPersistenceError(`save:${doc.id}`);
    if (!state.documents.includes(doc) || model.isDisposed()) {
      log(`文件已保存，但标签已关闭：${saved.path ?? path}`);
      return true;
    }
    const editedDuringSave = model.getAlternativeVersionId() !== savedAlternativeVersionId;
    const modelText = model.getValue();
    const currentText = editedDuringSave ? applyImageMigrations(modelText, migratedImages) : textToSave;
    if (currentText !== modelText) {
      model.pushStackElement();
      replaceModelText(model, currentText);
      model.pushStackElement();
      if (!editedDuringSave) savedAlternativeVersionId = model.getAlternativeVersionId();
    }
    const currentEncoding = doc.encoding;
    const currentLineEnding = doc.lineEnding;
    const metadataChanged = currentEncoding !== encodingToSave || currentLineEnding !== lineEndingToSave;
    syncActiveBookmarkLines(doc);
    const oldSessionKey = documentSessionKey(doc);
    Object.assign(doc, saved, {
      encoding: metadataChanged ? currentEncoding : saved.encoding,
      lineEnding: metadataChanged ? currentLineEnding : saved.lineEnding,
      dirty: editedDuringSave || metadataChanged,
      metadataDirty: metadataChanged,
      savedText: "",
      text: "",
      fileSize: new Blob([currentText]).size,
      encodingStatus: "编码已识别",
    });
    doc.externalRevision = undefined;
    doc.sourceEncoding = saved.encoding;
    doc.savedAlternativeVersionId = savedAlternativeVersionId;
    doc.draftId = undefined;
    const nextSessionKey = documentSessionKey(doc);
    moveReadingBookmarks(readingBookmarks, oldSessionKey, nextSessionKey, Boolean(sourcePath));
    if (!sourcePath && oldSessionKey !== nextSessionKey) readingAnnotations.remap(key => key === oldSessionKey ? nextSessionKey : key);
    if (oldSessionKey !== nextSessionKey && state.bookmarks[oldSessionKey]) {
      state.bookmarks[nextSessionKey] = [...state.bookmarks[oldSessionKey]];
      if (!sourcePath) delete state.bookmarks[oldSessionKey];
    }
    if (doc.dirty) {
      // Keep the last durable copy until edits made during this save are durable too.
      await recoveryQueue;
      try {
        await persistRecovery(doc);
        if (oldRecoveryKey !== recoveryKey(doc) && state.workbench.recoveryEnabled) discardRecovery(doc, oldRecoveryKey);
      } catch (error) { log(`保存后的恢复副本未更新：${String(error)}`); scheduleRecovery(doc); }
    } else discardRecovery(doc, oldRecoveryKey);
    cancelDocumentSizeUpdate(doc.id);
    applyDetectedDocumentLanguage(doc, saved.language);
    renderAll({ savedDocumentId: doc.id });
    scheduleSessionSave();
    log(`保存 ${doc.title}`);
    // An edit's timer may have fired while this write was still in flight.
    if (doc.dirty) scheduleAutoSave(doc);
    return true;
  } catch (error) {
    reportPersistenceError(`save:${doc.id}`, `${automatic ? "自动保存" : "保存"}失败：${doc.title}`, error);
    throw error;
  } finally {
    doc.pendingSavePath = undefined;
    doc.saving = false;
    renderChrome();
  }
}

interface FileRevision {
  path: string;
  revision: string | null;
  error: string | null;
}

async function checkExternalFiles() {
  if (!appReady || checkingExternalFiles || closingEditorsLocked || state.restoring || busyDepth > 0 || !state.documents.length
    || document.visibilityState === "hidden" || confirmResolver || unsavedResolver || textInputResolver) return;
  checkingExternalFiles = true;
  try {
    const documents = state.documents.filter((doc) => doc.path && doc.diskRevision && !doc.saving);
    if (!documents.length) return;
    const baselines = new globalThis.Map(documents.map((doc) => [doc.id, doc.diskRevision]));
    const revisions = await invoke<FileRevision[]>("file_revisions", { paths: documents.map((doc) => doc.path) });
    for (const result of revisions) {
      const doc = documents.find((item) => item.path === result.path);
      if (!doc || !state.documents.includes(doc) || doc.saving || closingEditorsLocked
        || doc.diskRevision !== baselines.get(doc.id) || busyDepth > 0
        || confirmResolver || unsavedResolver || textInputResolver) continue;
      if (!result.revision || result.revision === doc.diskRevision || result.revision === doc.externalRevision) continue;
      syncMarkdownModelFromEditor(doc);
      cancelAutoSave(doc.id);
      if (result.revision === "missing") {
        await handleMissingDocument(doc);
        continue;
      }
      const confirmedConflictReload = doc.dirty;
      if (confirmedConflictReload) {
        doc.externalRevision = result.revision;
        const reload = await showExternalConflict(doc);
        if (!reload) continue;
      }
      if (!state.documents.includes(doc) || doc.saving) continue;
      doc.externalRevision = undefined;
      // A new edit while disk I/O is pending must never be overwritten.
      const version = documentVersion(doc);
      const baseline = doc.diskRevision;
      const path = doc.path;
      const encoding = doc.encoding;
      const sourceEncoding = doc.sourceEncoding;
      const lineEnding = doc.lineEnding;
      // Conflict previews use automatic decoding; apply that same interpretation.
      const dto = confirmedConflictReload
        ? await invoke<DocumentDto>("open_path", { path })
        : await invoke<DocumentDto>("reopen_path_with_encoding", {
          request: { path, encoding: sourceEncoding || encoding },
        });
      if (confirmedConflictReload && dto.diskRevision !== result.revision) {
        doc.externalRevision = undefined;
        cancelAutoSave(doc.id);
        continue;
      }
      if (doc.dirty) await preserveHistory(doc);
      syncMarkdownModelFromEditor(doc);
      if (!state.documents.includes(doc) || doc.saving || closingEditorsLocked || doc.diskRevision !== baseline) continue;
      if (documentVersion(doc) !== version || doc.path !== path
        || doc.encoding !== encoding || doc.sourceEncoding !== sourceEncoding || doc.lineEnding !== lineEnding) {
        doc.externalRevision = undefined; // Retry with a conflict prompt on the next check.
        cancelAutoSave(doc.id);
        continue;
      }
      const viewState = doc.id === state.activeId ? editor.saveViewState() ?? undefined : doc.viewState;
      applyDocumentDto(doc, dto, doc.encodingStatus);
      discardRecovery(doc);
      doc.viewState = viewState;
      state.searchRevision += 1;
      analysePanel?.notifyDocumentChanged(doc.id);
      if (doc.id === state.activeId) {
        attachEditorModel(doc);
        if (doc.viewState) editor.restoreViewState(doc.viewState);
      }
      renderAll();
      scheduleSessionSave();
      log(`已刷新外部修改：${doc.title}`);
    }
  } catch (error) {
    log(`检查外部文件修改失败：${String(error)}`);
  } finally {
    checkingExternalFiles = false;
  }
}

async function handleMissingDocument(doc: OpenDocument, confirmClose = true) {
  syncMarkdownModelFromEditor(doc);
  cancelAutoSave(doc.id);
  doc.externalRevision = "missing";
  if (state.missingFileBehavior === "close" && await closeDocument(doc.id, confirmClose)) return;
  // Saving from the close dialog may have recreated the file.
  if (!state.documents.includes(doc) || doc.externalRevision !== "missing") return;
  if (!doc.readOnly) {
    doc.metadataDirty = true;
    doc.dirty = true;
  }
  scheduleRecovery(doc);
  renderChrome();
  scheduleSessionSave();
  log(`文件已被删除或移走，已保留当前内容：${doc.title}`);
}

function cancelAutoSave(documentId: number) {
  const timer = autoSaveTimers.get(documentId);
  if (timer === undefined) return;
  window.clearTimeout(timer);
  autoSaveTimers.delete(documentId);
}

function scheduleAutoSave(doc: OpenDocument) {
  cancelAutoSave(doc.id);
  if (workspaceMoveInProgress) return;
  if (state.workbench.autoSaveMode !== "afterDelay" || state.restoring || !doc.dirty || doc.readOnly || !doc.path || doc.externalRevision !== undefined) return;
  const timer = window.setTimeout(() => {
    autoSaveTimers.delete(doc.id);
    const current = state.documents.find((item) => item.id === doc.id);
    if (!current || !current.dirty || current.readOnly || !current.path || current.externalRevision !== undefined) return;
    void saveDocument(current, false, true).catch((error) => {
      log(`自动保存失败：${current.title}：${String(error)}`);
    });
  }, state.autoSaveDelaySeconds * 1000);
  autoSaveTimers.set(doc.id, timer);
}

async function saveAll() {
  try {
    for (const doc of [...state.documents]) {
      if (!state.documents.includes(doc) || !doc.dirty || doc.readOnly) continue;
      const saved = await saveDocument(doc, false);
      if (!saved) break;
    }
  } catch (error) {
    await showWorkbenchError(error);
  }
}

function setWorkMode(mode: WorkMode) {
  state.mode = mode;
  if (mode === "single") {
    state.showDirectory = false;
  } else if (state.workspace) {
    state.showDirectory = true;
  }
  renderWorkspace();
  renderChrome();
  renderRightSidebar();
  renderSettingsMenu();
  scheduleSessionSave();
}

async function enterWorkspaceMode() {
  if (!state.workspace) {
    await chooseWorkspace();
    return;
  }
  setWorkMode("workspace");
}

async function toggleExplorer() {
  if (!state.workspace) {
    await chooseWorkspace();
    return;
  }
  state.mode = "workspace";
  state.showDirectory = !state.showDirectory;
  renderWorkspace();
  renderChrome();
  renderRightSidebar();
  scheduleSessionSave();
  if (state.showDirectory) focusExplorer();
}

function focusExplorer() {
  if (!state.workspace) return;
  state.mode = "workspace";
  state.showDirectory = true;
  renderWorkspace();
  renderChrome();
  const index = treeRowIndices.get(activeDocument()?.path ?? "");
  if (index !== undefined) treeWindow?.reveal(index);
  const target = $("tree").querySelector<HTMLButtonElement>(".tree-item.active") ?? $("tree").querySelector<HTMLButtonElement>(".tree-item");
  (target ?? $<HTMLButtonElement>("directoryToggle")).focus();
  scheduleSessionSave();
}

async function chooseWorkspace() {
  const path = await invoke<string | null>("pick_workspace_path", {
    request: { defaultDir: preferredWorkspaceDialogDirectory() },
  });
  if (!path) return;
  await openWorkspacePath(path);
}

async function openWorkspacePath(path: string) {
  const workspace = await withBusy(`读取目录 ${fileNameFromPath(path)}`, () =>
    invoke<WorkspaceDto>("read_workspace", { path }),
  );
  if (state.workspace?.root !== workspace.root) {
    discardWorkspacePreview();
    referencePanel.reset();
    if (state.searchScope === "workspace") resetSearchResults();
    else renderSearchSidebarResults();
  }
  state.workspace = workspace;
  state.mode = "workspace";
  state.showDirectory = true;
  state.collapsedDirs = new Set(
    workspace.items.filter((item) => item.isDir).map((item) => item.path),
  );
  ($("directoryInput") as HTMLInputElement).value = workspace.root;
  renderWorkspace();
  renderChrome();
  renderRightSidebar();
  renderSettingsMenu();
  rememberRecentWorkspace(workspace.root);
  scheduleSessionSave();
  log(`工作目录 ${workspace.name}`);
}

function releaseDocumentResources(doc: OpenDocument) {
  pagedDocuments.get(doc.id)?.close();
  pagedDocuments.delete(doc.id);
  discardRecovery(doc);
  closeSideEditorFor(doc);
  writingStatsCache.delete(doc.id);
  markdownSessions.delete(doc.id);
  cancelAutoSave(doc.id);
}

async function closeWorkspace() {
  if (!state.workspace) return;
  const workspaceDocuments = state.documents.filter((doc) => doc.origin === "workspace");
  for (const doc of workspaceDocuments) {
    if (!(await confirmDocumentCanClose(doc, "关闭工作区"))) return;
  }

  const name = state.workspace.name;
  const active = activeDocument();
  if (active) rememberMarkdownLocation(active);
  if (active) active.viewState = editor.saveViewState() ?? undefined;
  const workspaceDocumentIds = new Set(workspaceDocuments.map((doc) => doc.id));
  workspaceDocuments.forEach(releaseDocumentResources);
  workspaceDocuments.forEach((doc) => disposeMarkdownEditor(doc.id));
  state.documents = state.documents.filter((doc) => !workspaceDocumentIds.has(doc.id));
  workspaceDocuments.forEach((doc) => {
    cancelDocumentSizeUpdate(doc.id);
    doc.model?.dispose();
  });
  if (state.documents.length === 0) state.documents.push(createDefaultUntitledDocument());

  referencePanel.reset();
  state.workspace = null;
  state.mode = "single";
  state.showDirectory = false;
  state.collapsedDirs.clear();
  ($("directoryInput") as HTMLInputElement).value = "";
  discardWorkspacePreview();
  resetSearchResults();
  if (isWorkspaceFindView()) setFindView("find", false);
  if (state.rightTool === "search" && !$("findPopover").classList.contains("hidden")) closeRightSidebar();
  activateDocument(activeDocument().id);
  renderSettingsMenu();
  scheduleSessionSave();
  log(`已关闭工作区 ${name}`);
}

async function refreshWorkspace() {
  if (!state.workspace) return;
  const workspace = await withBusy("刷新目录中", () =>
    invoke<WorkspaceDto>("read_workspace", { path: state.workspace!.root }),
  );
  state.workspace = workspace;
  state.mode = "workspace";
  state.showDirectory = true;
  renderWorkspace();
  renderChrome();
  scheduleSessionSave();
  log(`目录已刷新 ${workspace.name}`);
}

async function closeDocument(id: number, confirmClose = true): Promise<boolean> {
  const doc = state.documents.find((item) => item.id === id);
  if (!doc) return false;
  if ((confirmClose || doc.saving) && !(await confirmDocumentCanClose(doc, "关闭文档"))) return false;
  if (doc.saving) { log(`文档正在保存，暂未关闭：${doc.title}`); return false; }
  const index = state.documents.indexOf(doc);
  if (index < 0) return false;
  if (doc.paged && state.searchScope !== "workspace" && state.workspaceSearchStatus === "searching") {
    void cancelWorkspaceSearch(); state.workspaceSearchRequestId++; state.workspaceSearchStatus = "idle";
  }
  rememberMarkdownLocation(doc);
  rememberClosedDocument(doc);
  releaseDocumentResources(doc);
  disposeMarkdownEditor(doc.id);
  state.documents.splice(index, 1);
  cancelDocumentSizeUpdate(doc.id);
  doc.model?.dispose();
  if (state.documents.length === 0) state.documents.push(createDefaultUntitledDocument());
  if (state.activeId === id) activateDocument(state.documents[Math.max(0, index - 1)].id);
  else renderAll();
  if (state.searchScope === "open" && state.searchQuery) {
    const keepResultsVisible = !$("bottomResultsDock").classList.contains("hidden");
    findOpenDocuments(keepResultsVisible, false, false);
  }
  scheduleSessionSave();
  return true;
}

function rememberClosedDocument(doc: OpenDocument) {
  closedDocuments.unshift({
    markdownEditMode: doc.markdownEditMode,
    title: doc.title,
    path: doc.path,
    text: doc.paged ? "" : documentText(doc),
    encoding: doc.encoding,
    sourceEncoding: doc.sourceEncoding,
    diskRevision: doc.diskRevision,
    externalRevision: doc.externalRevision,
    encodingStatus: doc.encodingStatus,
    lineEnding: doc.lineEnding,
    fileSize: doc.fileSize,
    readOnly: doc.readOnly,
    readOnlyReason: doc.readOnlyReason,
    language: doc.language,
    languageOverride: doc.languageOverride,
    largeFile: doc.largeFile,
    paged: doc.paged,
    draftId: doc.draftId,
    creationIntent: doc.creationIntent,
    dirty: doc.dirty,
    metadataDirty: doc.metadataDirty,
    savedText: doc.savedText,
    origin: doc.origin,
    viewState: doc.viewState,
  });
  if (closedDocuments.length > 20) closedDocuments.length = 20;
}

async function reopenClosedDocument() {
  const snapshot = closedDocuments.shift();
  if (!snapshot) {
    log("没有可重新打开的标签");
    return;
  }
  if (snapshot.path) {
    const existing = state.documents.find((doc) => doc.path === snapshot.path);
    if (existing) {
      activateDocument(existing.id);
      return;
    }
  }
  if (snapshot.paged && snapshot.path) {
    try { await openPath(snapshot.path, true); }
    catch (error) { closedDocuments.unshift(snapshot); throw error; }
    return;
  }
  const doc = createDocument(snapshot, {
    draftId: snapshot.draftId,
    creationIntent: snapshot.creationIntent,
    dirty: snapshot.dirty,
    savedText: snapshot.savedText,
    origin: snapshot.origin,
    languageOverride: snapshot.languageOverride,
  });
  doc.markdownEditMode = snapshot.markdownEditMode;
  doc.sourceEncoding = snapshot.sourceEncoding ?? snapshot.encoding;
  doc.externalRevision = snapshot.externalRevision;
  doc.metadataDirty = snapshot.metadataDirty;
  doc.encodingStatus = snapshot.encodingStatus;
  doc.viewState = snapshot.viewState;
  state.documents.push(doc);
  activateDocument(doc.id);
  log(`重新打开 ${doc.title}`);
}

async function confirmDocumentCanClose(doc: OpenDocument, title: string, onDiscard?: () => void) {
  if (doc.saving) {
    await showAlert({ title: "文档正在保存", subtitle: doc.title, body: "请等待保存完成后再关闭文档。", okLabel: "返回编辑器" });
    return false;
  }
  syncMarkdownModelFromEditor(doc);
  if (!shouldPromptToSave(doc)) return true;
  cancelAutoSave(doc.id);
  const choice = await askUnsavedChoice(title, `"${doc.title}" 有未保存修改。`, doc.path);
  if (choice === "cancel") {
    state.documents.forEach(scheduleAutoSave);
    return false;
  }
  if (choice !== "save") { onDiscard?.(); return true; }
  try {
    await saveDocument(doc, false);
  } catch (error) {
    log(`保存取消或失败：${String(error)}`);
    state.documents.forEach(scheduleAutoSave);
    return false;
  }
  if (!doc.dirty) return true;
  state.documents.forEach(scheduleAutoSave);
  return false;
}

function shouldPromptToSave<T extends Pick<OpenDocument, "dirty" | "path" | "readOnly">>(
  doc: T,
): doc is T & { path: string } {
  return doc.dirty && typeof doc.path === "string" && doc.path.length > 0 && !doc.readOnly;
}

function openTabMenu(id: number, event: MouseEvent) {
  event.preventDefault();
  tabMenuDocumentId = id;
  closeMenus();
  document.querySelector<HTMLElement>(`.tab[data-document-id="${id}"]`)?.classList.add("context-open");
  const menu = $("tabMenu");
  updateTabMenuState();
  showContextMenu(menu, event, 264, 370);
}

function tabMenuDocument() {
  return state.documents.find((doc) => doc.id === tabMenuDocumentId) ?? null;
}

function updateTabMenuState() {
  const doc = tabMenuDocument();
  const index = doc ? state.documents.findIndex((item) => item.id === doc.id) : -1;
  const savedClosableCount = state.documents.filter((item) => !item.dirty).length;
  $<HTMLButtonElement>("tabSaveButton").disabled = !doc || doc.readOnly || (!doc.dirty && Boolean(doc.path));
  $<HTMLButtonElement>("tabSaveAsButton").disabled = !doc || doc.readOnly;
  $<HTMLButtonElement>("tabRenameButton").disabled = !doc;
  $<HTMLButtonElement>("tabCopyPathButton").disabled = !doc?.path;
  $<HTMLButtonElement>("tabRevealButton").disabled = !doc?.path;
  $<HTMLButtonElement>("tabCloseButton").disabled = !doc || state.documents.length <= 1;
  $<HTMLButtonElement>("tabCloseOthersButton").disabled = !doc || state.documents.length <= 1;
  $<HTMLButtonElement>("tabCloseLeftButton").disabled = !doc || index <= 0;
  $<HTMLButtonElement>("tabCloseRightButton").disabled = !doc || index < 0 || index >= state.documents.length - 1;
  $<HTMLButtonElement>("tabCloseSavedButton").disabled = savedClosableCount === 0 || state.documents.length <= 1;
}

function showContextMenu(menu: HTMLElement, event: MouseEvent, fallbackWidth: number, fallbackHeight: number) {
  menu.style.visibility = "hidden";
  menu.style.right = "auto";
  menu.style.left = "8px";
  menu.style.top = "48px";
  menu.classList.remove("hidden");
  const width = menu.offsetWidth || fallbackWidth;
  const height = menu.offsetHeight || fallbackHeight;
  const maxLeft = Math.max(8, window.innerWidth - width - 8);
  const maxTop = Math.max(48, window.innerHeight - height - 8);
  menu.style.left = `${Math.min(Math.max(8, event.clientX), maxLeft)}px`;
  menu.style.top = `${Math.min(Math.max(48, event.clientY), maxTop)}px`;
  menu.style.visibility = "visible";
  contextMenuButtons(menu)[0]?.focus();
}

function activeContextMenu() {
  return [
    $("tabOverflowMenu"),
    $("tabMenu"),
    $("treeMenu"),
    $("markdownContextMenu"),
    $("markdownImageContextMenu"),
    $("markdownTableContextMenu"),
    $("fileMenu"),
    $("editMenu"),
    $("searchMenu"),
    $("viewMenu"),
  ].find(
    (menu) => !menu.classList.contains("hidden"),
  ) ?? null;
}

function contextMenuButtons(menu: HTMLElement) {
  const focusedSubmenu = document.activeElement instanceof Element
    ? document.activeElement.closest<HTMLElement>(".markdown-context-submenu")
    : null;
  const scopeSubmenu = menu.classList.contains("markdown-context-submenu")
    ? menu
    : focusedSubmenu && menu.contains(focusedSubmenu)
      ? focusedSubmenu
      : null;
  return Array.from(menu.querySelectorAll<HTMLButtonElement>(
    ".menu-row:not(:disabled), .markdown-context-control:not(:disabled)",
  )).filter((button) => {
    if (button.offsetParent === null) return false;
    const ownerSubmenu = button.closest<HTMLElement>(".markdown-context-submenu");
    return scopeSubmenu ? ownerSubmenu === scopeSubmenu : !ownerSubmenu;
  });
}

function moveContextMenuFocus(menu: HTMLElement, delta: number) {
  const buttons = contextMenuButtons(menu);
  if (buttons.length === 0) return;
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const next = current < 0 ? 0 : (current + delta + buttons.length) % buttons.length;
  buttons[next].focus();
}

function handleContextMenuKeydown(event: KeyboardEvent) {
  const menu = activeContextMenu();
  if (!menu) return false;
  if (event.key === "Escape") {
    event.preventDefault();
    const submenu = document.activeElement instanceof Element
      ? document.activeElement.closest<HTMLElement>(".markdown-context-submenu")
      : null;
    if (menu.classList.contains("markdown-context-menu") && submenu) {
      closeMarkdownSubmenus();
      menu.querySelectorAll<HTMLButtonElement>("[data-markdown-submenu]").forEach((trigger) => {
        if (trigger.dataset.markdownSubmenu === submenu.id) trigger.focus();
      });
      return true;
    }
    const trigger = menu.classList.contains("app-menu")
      ? $<HTMLButtonElement>(`${menu.id.replace("Menu", "MenuButton")}`)
      : null;
    closeMenus();
    trigger?.focus();
    return true;
  }
  if (menu.classList.contains("markdown-context-menu") && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
    const button = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    const submenu = button?.closest<HTMLElement>(".markdown-context-submenu");
    if (event.key === "ArrowRight" && button?.dataset.markdownSubmenu) {
      event.preventDefault();
      openMarkdownSubmenu(button, true);
      return true;
    }
    if (event.key === "ArrowLeft" && submenu) {
      event.preventDefault();
      closeMarkdownSubmenus();
      menu.querySelectorAll<HTMLButtonElement>("[data-markdown-submenu]").forEach((trigger) => {
        if (trigger.dataset.markdownSubmenu === submenu.id) trigger.focus();
      });
      return true;
    }
  }
  if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && menu.classList.contains("app-menu")) {
    event.preventDefault();
    const menuIds = ["fileMenu", "editMenu", "searchMenu", "viewMenu"] as const;
    const current = menuIds.indexOf(menu.id as (typeof menuIds)[number]);
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = (current + delta + menuIds.length) % menuIds.length;
    const trigger = $<HTMLButtonElement>(`${menuIds[next]}Button`);
    openAppMenu(menuIds[next], trigger);
    return true;
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    moveContextMenuFocus(menu, event.key === "ArrowDown" ? 1 : -1);
    return true;
  }
  if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    const buttons = contextMenuButtons(menu);
    buttons[event.key === "Home" ? 0 : buttons.length - 1]?.focus();
    return true;
  }
  if (event.key === "Enter" || event.key === " ") {
    const button = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    if (button?.closest(".tab-menu, .tree-menu, .app-menu, .markdown-context-menu")) {
      event.preventDefault();
      button.click();
      return true;
    }
  }
  return false;
}

async function saveTabFromMenu(forceSaveAs: boolean) {
  const doc = tabMenuDocument();
  closeMenus();
  if (!doc) return;
  await saveDocument(doc, forceSaveAs);
}

async function renameTabFromMenu() {
  const doc = tabMenuDocument();
  closeMenus();
  if (!doc) return;

  let value = doc.title;
  let subtitle = doc.path ? pathDirectory(doc.path) : "临时文档";
  while (true) {
    const name = await askTextInput({
      title: "重命名",
      subtitle,
      label: "文件名称",
      value,
      selectBaseName: true,
    });
    if (name === null) return;
    const error = validateFileName(name);
    if (error) {
      value = name;
      subtitle = error;
      continue;
    }
    if (name === doc.title) return;

    try {
      if (!doc.path) {
        applyDocumentRename(doc, name);
        renderAll();
        scheduleSessionSave();
      } else {
        const root = state.workspace && pathMatchesTarget(doc.path, state.workspace.root, true) ? state.workspace.root : pathDirectory(doc.path);
        if (!(await moveWorkspaceEntry(root, doc.path, joinWorkspacePath(pathDirectory(doc.path), name), false))) return;
      }
      log(`重命名为 ${name}`);
      return;
    } catch (error) {
      value = name;
      subtitle = `重命名失败：${String(error)}`;
    }
  }
}

function validateFileName(value: string) {
  const name = value.trim();
  if (!name) return "名称不能为空";
  if (name === "." || name === "..") return "名称不能是 . 或 ..";
  if (/[ .]$/.test(name)) return "名称不能以空格或点结尾";
  if (/[\\/:*?\"<>|\0]/.test(name)) return "名称包含 Windows 不支持的字符";
  return "";
}

function applyDocumentRename(doc: OpenDocument, name: string, nextPath?: string) {
  const oldSessionKey = documentSessionKey(doc);
  const oldRecoveryKey = recoveryKey(doc);
  if (doc.id === state.activeId) syncMarkdownModelFromEditor(doc);
  doc.title = name;
  if (nextPath) doc.path = nextPath;
  applyDetectedDocumentLanguage(doc, languageFromFilePath(nextPath || name));
  const nextSessionKey = documentSessionKey(doc);
  migrateRenamedRecovery(doc, oldRecoveryKey);
  if (oldSessionKey !== nextSessionKey && state.bookmarks[oldSessionKey]) {
    state.bookmarks[nextSessionKey] = state.bookmarks[oldSessionKey];
    delete state.bookmarks[oldSessionKey];
  }
}

async function copyTabPath() {
  const doc = tabMenuDocument();
  closeMenus();
  if (!doc?.path) return;
  try {
    await navigator.clipboard.writeText(doc.path);
    log(`已复制路径 ${doc.path}`);
  } catch (error) {
    log(`复制路径失败：${String(error)}`);
  }
}

async function revealTabPath() {
  const doc = tabMenuDocument();
  closeMenus();
  if (!doc?.path) return;
  await revealPathInExplorer(doc.path);
}

async function closeTabFromMenu() {
  const id = tabMenuDocumentId;
  closeMenus();
  await closeDocument(id);
}

async function closeOtherTabsFromMenu() {
  const targetId = tabMenuDocumentId || state.activeId;
  closeMenus();
  await closeOtherTabsFor(targetId);
}

async function closeOtherTabsFor(targetId: number) {
  if (state.documents.some((doc) => doc.id === targetId)) activateDocument(targetId);
  const ids = state.documents.filter((doc) => doc.id !== targetId).map((doc) => doc.id);
  for (const id of ids) {
    if (!(await closeDocument(id))) break;
  }
  if (state.documents.some((doc) => doc.id === targetId)) activateDocument(targetId);
}

async function closeTabsToLeftFromMenu() {
  const targetId = tabMenuDocumentId || state.activeId;
  closeMenus();
  await closeTabsToLeftFor(targetId);
}

async function closeTabsToLeftFor(targetId: number) {
  const targetIndex = state.documents.findIndex((doc) => doc.id === targetId);
  if (targetIndex <= 0) return;
  const ids = state.documents.slice(0, targetIndex).map((doc) => doc.id);
  for (const id of ids) {
    if (!(await closeDocument(id))) break;
  }
  if (state.documents.some((doc) => doc.id === targetId)) activateDocument(targetId);
}

async function closeTabsToRightFromMenu() {
  const targetId = tabMenuDocumentId || state.activeId;
  closeMenus();
  await closeTabsToRightFor(targetId);
}

async function closeTabsToRightFor(targetId: number) {
  const targetIndex = state.documents.findIndex((doc) => doc.id === targetId);
  if (targetIndex < 0) return;
  const ids = state.documents.slice(targetIndex + 1).map((doc) => doc.id);
  for (const id of ids) {
    if (!(await closeDocument(id))) break;
  }
  if (state.documents.some((doc) => doc.id === targetId)) activateDocument(targetId);
}

async function closeSavedTabs() {
  closeMenus();
  const ids = state.documents.filter((doc) => !doc.dirty).map((doc) => doc.id);
  let closed = 0;
  for (const id of ids) {
    if (state.documents.length === 1) break;
    if (await closeDocument(id)) closed += 1;
  }
  log(closed > 0 ? `已关闭 ${closed} 个已保存标签` : "没有可关闭的已保存标签");
}

function openTreeMenu(event: Event) {
  const pointerEvent = event as MouseEvent;
  if (!state.workspace) return;
  pointerEvent.preventDefault();
  const target = pointerEvent.target instanceof Element ? pointerEvent.target : null;
  const row = target?.closest<HTMLButtonElement>(".tree-item");
  if (row?.dataset.path) {
    treeMenuTarget = treeContextTargetFromRow(row);
  } else {
    treeMenuTarget = {
      path: state.workspace.root,
      name: state.workspace.name,
      isDir: true,
      isRoot: true,
    };
  }
  closeMenus();
  closeFontDropdowns();
  const menu = $("treeMenu");
  updateTreeMenuState();
  showContextMenu(menu, pointerEvent, 268, 300);
}

function treeContextTargetFromRow(row: HTMLButtonElement): TreeContextTarget {
  const path = row.dataset.path ?? "";
  return {
    path,
    name: row.querySelector<HTMLElement>(".tree-name")?.textContent || fileNameFromPath(path),
    isDir: row.classList.contains("dir"),
    isRoot: false,
  };
}

async function handleTreeItemKeydown(button: HTMLButtonElement, event: KeyboardEvent) {
  if (event.key !== "F2" && event.key !== "Delete") return;
  event.preventDefault();
  event.stopPropagation();
  treeMenuTarget = treeContextTargetFromRow(button);
  if (event.key === "F2") {
    await renameTreeEntry();
  } else {
    await deleteTreeEntry();
  }
}

function updateTreeMenuState() {
  const target = treeMenuTarget;
  const open = $<HTMLButtonElement>("treeOpenButton");
  const rename = $<HTMLButtonElement>("treeRenameButton");
  const remove = $<HTMLButtonElement>("treeDeleteButton");
  const openLabel = open.querySelector("strong");
  if (openLabel) openLabel.textContent = target?.isDir ? "展开/收起" : "打开";
  open.disabled = !target || target.isRoot;
  rename.disabled = !target || target.isRoot;
  $<HTMLButtonElement>("treeMoveButton").disabled = !target || target.isRoot;
  remove.disabled = !target || target.isRoot;
}

async function openTreeTarget() {
  const target = treeMenuTarget;
  closeMenus();
  if (!target || target.isRoot) return;
  if (target.isDir) {
    toggleDirectoryCollapse(target.path);
    return;
  }
  await openPath(target.path);
}

async function createTreeEntry(isDir: boolean) {
  if (workspaceMoveInProgress) throw new Error("文件移动尚未完成，请稍后再整理目录");
  const target = treeMenuTarget;
  closeMenus();
  if (!state.workspace || !target) return;
  const parent = target.isDir ? target.path : pathDirectory(target.path);
  const name = await askTextInput({
    title: isDir ? "新建文件夹" : "新建文件",
    subtitle: fileNameFromPath(parent),
    label: isDir ? "文件夹名称" : "文件名称",
    value: isDir ? "新建文件夹" : "新建文件.txt",
  });
  if (!name) return;
  const result = await withBusy(isDir ? "新建文件夹" : "新建文件", () =>
    invoke<WorkspaceMutationDto>("create_workspace_entry", {
      request: {
        root: state.workspace!.root,
        parent,
        name,
        isDir,
      },
    }),
  );
  state.collapsedDirs.delete(parent);
  applyWorkspaceMutation(result);
  if (!isDir && result.path) {
    await openPath(result.path);
  }
  log(`${isDir ? "新建文件夹" : "新建文件"} ${name}`);
}

async function renameTreeEntry() {
  const target = treeMenuTarget;
  closeMenus();
  if (!state.workspace || !target || target.isRoot) return;
  beginInlineTreeRename(target);
}

function beginInlineTreeRename(target: TreeContextTarget) {
  const index = treeRowIndices.get(target.path);
  if (index !== undefined) treeWindow?.reveal(index);
  const row = $("tree").querySelector<HTMLButtonElement>(`.tree-item[data-path="${CSS.escape(target.path)}"]`);
  if (!row) return;

  const renameRow = document.createElement("div");
  renameRow.className = `${row.className} renaming`;
  renameRow.style.cssText = row.style.cssText;
  renameRow.dataset.path = target.path;
  renameRow.innerHTML = row.innerHTML;

  const name = renameRow.querySelector<HTMLElement>(".tree-name");
  const input = document.createElement("input");
  input.className = "tree-rename-input";
  input.value = target.name;
  input.size = Math.max(8, Math.min(40, target.name.length + 2));
  input.setAttribute("aria-label", `重命名 ${target.name}`);
  input.spellcheck = false;
  name?.replaceWith(input);
  row.replaceWith(renameRow);
  if (index !== undefined) treeWindow?.replace(index, renameRow);

  let settled = false;
  const finish = (commit: boolean) => {
    if (settled) return;
    settled = true;
    renderedWorkspace = null;
    if (!commit) {
      renderWorkspace();
      return;
    }
    void commitInlineTreeRename(target, input.value.trim());
  };

  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
  input.focus();
  const extensionIndex = target.isDir ? -1 : target.name.lastIndexOf(".");
  input.setSelectionRange(0, extensionIndex > 0 ? extensionIndex : target.name.length);
}

async function commitInlineTreeRename(target: TreeContextTarget, name: string) {
  if (!state.workspace || !name || name === target.name) {
    renderWorkspace();
    return;
  }
  try {
    const error = validateFileName(name);
    if (error) throw new Error(error);
    await moveWorkspaceEntry(state.workspace.root, target.path, joinWorkspacePath(pathDirectory(target.path), name), target.isDir);
    renderWorkspace();
  } catch (error) {
    renderWorkspace();
    log(`重命名失败：${String(error)}`);
    await showWorkbenchError(error);
  }
}

function joinWorkspacePath(parent: string, name: string) {
  return parent.replace(/[\\/]+$/, "") + pathSeparatorFor(parent) + name;
}

async function moveTreeEntry() {
  const target = treeMenuTarget;
  const root = state.workspace?.root;
  closeMenus();
  if (!target || target.isRoot || !root) return;
  const destination = await askTextInput({ title: "移动并维护文档链接", subtitle: "输入工作区内的目标路径，目标文件夹需要已存在", label: "目标路径（相对于工作区）", value: relativeMarkdownPath(root, target.path) });
  if (!destination?.trim()) return;
  await moveWorkspaceEntry(root, target.path, joinWorkspacePath(root, destination.trim()), target.isDir);
}

type WorkspaceMovePreview = {
  token: string; root: string; path: string; destination: string; referenceCount: number;
  changedDocuments: Array<{ path: string; destinationPath: string; referenceCount: number }>;
};

async function moveWorkspaceEntry(root: string, path: string, destination: string, isDir: boolean) {
  if (workspaceMoveInProgress) throw new Error("另一个文件移动正在进行，请稍后重试");
  const workspaceWasInert = $("workspace").inert;
  $("workspace").inert = true;
  workspaceMoveInProgress = true;
  return withBusy("准备移动与链接更新", async () => {
    syncMarkdownModelFromEditor(activeDocument());
    const relevant = state.documents.filter(doc => doc.path && pathMatchesTarget(doc.path, root, true)
      && (isMarkdownLikeDocument(doc) || pathMatchesTarget(doc.path, path, isDir)));
    if (relevant.some(doc => doc.saving)) throw new Error("文档正在保存，请稍后重试");
    const dirty = relevant.filter(doc => doc.dirty);
    if (dirty.length && !(await askConfirm({ title: "先保存文档", subtitle: "移动时将同步维护工作区内的链接", body: `以下文档有未保存修改，需要先保存：\n${dirty.map(doc => doc.title).join("\n")}`, okLabel: "保存并继续", cancelLabel: "取消" }))) return false;
    for (const doc of dirty) {
      if (!(await saveDocument(doc, false)) || doc.dirty) return false;
    }
    relevant.forEach(doc => cancelAutoSave(doc.id));
    const request = { root, path, destination };
    const preview = await invoke<WorkspaceMovePreview>("preview_workspace_move", { request });
    if (preview.referenceCount && !(await askConfirm({ title: "移动并更新链接", subtitle: `${preview.changedDocuments.length} 份文档 · ${preview.referenceCount} 处引用`,
      body: `${preview.path}\n→ ${preview.destination}\n\n将同步更新：\n${preview.changedDocuments.map(doc => `${relativeMarkdownPath(root, doc.path)}（${doc.referenceCount} 处）`).join("\n")}`,
      okLabel: "移动并更新", cancelLabel: "取消" }))) return false;
    if (relevant.some(doc => doc.dirty || doc.saving)) throw new Error("文档在准备期间发生修改，请重新执行移动");
    // Preserve the pre-refactor text in the existing history store before any disk mutation.
    for (const changed of preview.changedDocuments) {
      if (!state.workbench.historyEnabled) break;
      const doc = state.documents.find(item => item.path && normalizePathForCompare(item.path) === normalizePathForCompare(changed.path));
      if (doc) await preserveHistory(doc, documentText(doc), doc.title, doc.encoding);
    }
    const versions = new globalThis.Map(relevant.map(doc => [doc.id, { version: documentVersion(doc), encoding: doc.encoding, lineEnding: doc.lineEnding }]));
    const result = await invoke<WorkspaceMovePreview & { warnings?: string[] }>("apply_workspace_move", { request, token: preview.token });
    rememberMarkdownLocation(activeDocument());
    updateOpenDocumentsForRename(path, result.destination, isDir);
    updateCollapsedDirsForRename(path, result.destination);
    const touched = new Set(result.changedDocuments.map(doc => normalizePathForCompare(doc.destinationPath)));
    const warnings = [...result.warnings ?? []];
    for (const doc of relevant) {
      if (!doc.path) continue;
      const changed = touched.has(normalizePathForCompare(doc.path));
      const moved = pathMatchesTarget(doc.path, result.destination, isDir);
      if (!changed && !moved) continue;
      const baseline = versions.get(doc.id)!;
      const unchanged = () => state.documents.includes(doc) && !doc.dirty && !doc.saving && documentVersion(doc) === baseline.version
        && doc.encoding === baseline.encoding && doc.lineEnding === baseline.lineEnding;
      const retainEdits = () => {
        cancelAutoSave(doc.id);
        if (state.documents.includes(doc)) scheduleRecovery(doc);
        warnings.push(`已保留 ${doc.title} 在移动期间的新修改，请与磁盘版本比较后保存。`);
      };
      if (!unchanged()) {
        retainEdits();
        continue;
      }
      try {
        let reloaded: DocumentDto | undefined;
        let revision: FileRevision | undefined;
        if (changed) {
          reloaded = await invoke<DocumentDto>("open_path", { path: doc.path });
        } else {
          [revision] = await invoke<FileRevision[]>("file_revisions", { paths: [doc.path] });
          if (!revision?.revision || revision.revision === "missing") throw new Error(revision?.error || "移动后文件不可读");
        }
        if (!unchanged()) { retainEdits(); continue; }
        if (reloaded) {
          applyDocumentDto(doc, reloaded, "编码已识别");
          discardRecovery(doc);
        } else {
          doc.diskRevision = revision!.revision!;
        }
        disposeMarkdownEditor(doc.id);
        if (changed) markdownSessions.delete(doc.id);
      } catch (error) {
        doc.externalRevision = undefined;
        cancelAutoSave(doc.id);
        warnings.push(`文件移动已完成，刷新 ${doc.title} 失败，请重新打开：${String(error)}`);
      }
    }
    if (state.workspace && normalizePathForCompare(state.workspace.root) === normalizePathForCompare(root)) {
      try { state.workspace = await invoke<WorkspaceDto>("read_workspace", { path: root }); }
      catch (error) { warnings.push(`文件移动已完成，请手动刷新目录：${String(error)}`); }
    }
    renderAll();
    const location = markdownLocations[documentSessionKey(activeDocument())];
    if (location) await restoreMarkdownLocation(activeDocument(), location);
    scheduleSessionSave();
    log(`已移动至 ${result.destination}，更新 ${result.referenceCount} 处链接`);
    for (const warning of warnings) log(warning);
    if (warnings.length) await showAlert({ title: "文件移动已完成", subtitle: result.destination, body: warnings.join("\n"), okLabel: "知道了" });
    return true;
  }).finally(() => {
    workspaceMoveInProgress = false;
    $("workspace").inert = workspaceWasInert || !$("settingsPage").classList.contains("hidden");
    state.documents.forEach(scheduleAutoSave);
  });
}

async function deleteTreeEntry() {
  if (workspaceMoveInProgress) throw new Error("文件移动尚未完成，请稍后再移到回收站");
  const target = treeMenuTarget;
  closeMenus();
  if (!state.workspace || !target || target.isRoot) return;
  if (!(await confirmDirtyDocumentsForTreeDelete(target))) return;
  const confirmed = await askConfirm({
    title: target.isDir ? "将文件夹移到回收站" : "将文件移到回收站",
    subtitle: "可从系统回收站恢复",
    body: target.isDir
      ? `将文件夹及其中所有内容移到系统回收站：\n${target.path}`
      : `将文件移到系统回收站：\n${target.path}`,
    okLabel: "移到回收站",
    danger: true,
  });
  if (!confirmed) return;
  const result = await withBusy("删除中", () =>
    invoke<WorkspaceMutationDto>("delete_workspace_entry", {
      request: {
        root: state.workspace!.root,
        path: target.path,
      },
    }),
  );
  await removeOpenDocumentsForDeletedPath(target.path, target.isDir);
  removeCollapsedDirsForDeletedPath(target.path);
  applyWorkspaceMutation(result);
  log(`已移到系统回收站：${target.name}`);
}

async function copyTreePath() {
  const target = treeMenuTarget;
  closeMenus();
  if (!target) return;
  try {
    await navigator.clipboard.writeText(target.path);
    log(`已复制路径 ${target.path}`);
  } catch (error) {
    log(`复制路径失败：${String(error)}`);
  }
}

async function revealTreeEntry() {
  const target = treeMenuTarget;
  closeMenus();
  if (!state.workspace || !target) return;
  await revealPathInExplorer(target.path, state.workspace.root);
}

async function revealPathInExplorer(path: string, root = pathDirectory(path)) {
  try { await invoke("reveal_workspace_entry", { request: { root, path } }); }
  catch (error) { await showWorkbenchError(error); }
}

async function refreshWorkspaceFromTreeMenu() {
  closeMenus();
  await refreshWorkspace();
}

function applyWorkspaceMutation(result: WorkspaceMutationDto) {
  state.workspace = result.workspace;
  state.mode = "workspace";
  state.showDirectory = true;
  renderAll();
  scheduleSessionSave();
}

async function confirmDirtyDocumentsForTreeDelete(target: TreeContextTarget) {
  const affected = state.documents.filter((doc) => doc.path && pathMatchesTarget(doc.path, target.path, target.isDir));
  for (const doc of affected.filter((item) => item.dirty && !item.readOnly)) {
    const choice = await askUnsavedChoice("删除前保存", `"${doc.title}" 有未保存修改。`, doc.path || doc.title);
    if (choice === "cancel") return false;
    if (choice === "save") {
      const saved = await saveDocument(doc, false);
      if (!saved || doc.dirty) return false;
    }
  }
  return true;
}

function updateOpenDocumentsForRename(oldPath: string, newPath: string, isDir: boolean) {
  const renamePath = (path: string) => pathMatchesTarget(path, oldPath, isDir) ? (isDir ? replacePathPrefix(path, oldPath, newPath) : newPath) : path;
  for (const key of Object.keys(readingBookmarks)) {
    if (key.startsWith("file:")) moveReadingBookmarks(readingBookmarks, key, `file:${renamePath(key.slice(5))}`);
  }
  for (const [key, location] of Object.entries(markdownLocations)) {
    if (!key.startsWith("file:")) continue;
    const next = `file:${renamePath(key.slice(5))}`;
    if (next !== key) { markdownLocations[next] = location; delete markdownLocations[key]; }
  }
  readingAnnotations.remap(key => key.startsWith("file:") ? `file:${renamePath(key.slice(5))}` : key);
  markdownNavigation.remap(entry => entry.path ? { ...entry, path: renamePath(entry.path), key: `file:${renamePath(entry.path)}` } : entry);
  for (const doc of state.documents) {
    if (!doc.path || !pathMatchesTarget(doc.path, oldPath, isDir)) continue;
    const nextPath = isDir ? replacePathPrefix(doc.path, oldPath, newPath) : newPath;
    if (!isDir) {
      applyDocumentRename(doc, fileNameFromPath(nextPath), nextPath);
    } else {
      const oldSessionKey = documentSessionKey(doc);
      const oldRecoveryKey = recoveryKey(doc);
      doc.path = nextPath;
      migrateRenamedRecovery(doc, oldRecoveryKey);
      const nextSessionKey = documentSessionKey(doc);
      if (oldSessionKey !== nextSessionKey && state.bookmarks[oldSessionKey]) {
        state.bookmarks[nextSessionKey] = state.bookmarks[oldSessionKey];
        delete state.bookmarks[oldSessionKey];
      }
    }
  }
  state.recentFiles = uniquePaths(state.recentFiles.map((path) =>
    pathMatchesTarget(path, oldPath, isDir) ? (isDir ? replacePathPrefix(path, oldPath, newPath) : newPath) : path,
  )).slice(0, 40);
}

async function removeOpenDocumentsForDeletedPath(path: string, isDir: boolean) {
  const affected = state.documents.filter((doc) => doc.path && pathMatchesTarget(doc.path, path, isDir));
  for (const doc of affected) await handleMissingDocument(doc, false);
}

function updateCollapsedDirsForRename(oldPath: string, newPath: string) {
  state.collapsedDirs = new Set(
    [...state.collapsedDirs].map((path) =>
      pathMatchesTarget(path, oldPath, true) ? replacePathPrefix(path, oldPath, newPath) : path,
    ),
  );
}

function removeCollapsedDirsForDeletedPath(path: string) {
  state.collapsedDirs = new Set([...state.collapsedDirs].filter((item) => !pathMatchesTarget(item, path, true)));
}

function setLanguage(language: string) {
  const doc = commandDocument();
  doc.languageOverride = language;
  doc.language = language;
  if (doc.model) monaco.editor.setModelLanguage(doc.model, language);
  closeMenus();
  renderAll();
  scheduleSessionSave();
  log(`语言切换 ${languageLabel(language)}`);
}

async function useEncoding(encoding: EncodingLabel) {
  const doc = commandDocument();
  if (doc.path) {
    if (doc.dirty && !(await askConfirm({
      title: "重新解释编码",
      subtitle: "当前文档有未保存修改",
      body: "重新解释编码会从磁盘重新读取文件，当前未保存内容可能被覆盖。",
      okLabel: "重新读取",
      cancelLabel: "取消",
      danger: true,
    }))) {
      return;
    }
    const reopened = await withBusy(`使用 ${encoding} 重新读取`, () =>
      invoke<DocumentDto>("reopen_path_with_encoding", {
        request: { path: doc.path, encoding },
      }),
    );
    applyDocumentDto(doc, reopened, "重新解释");
  } else {
    doc.encoding = encoding;
    doc.encodingStatus = "重新解释";
  }
  closeMenus();
  renderAll();
  scheduleSessionSave();
  log(`使用 ${encoding} 编码解释当前文档`);
}

function convertEncoding(encoding: EncodingLabel) {
  const doc = commandDocument();
  if (doc.readOnly || isReadingDocument(doc)) return;
  doc.encoding = encoding;
  doc.encodingStatus = "转换待保存";
  doc.metadataDirty = true;
  doc.dirty = true;
  closeMenus();
  renderAll();
  scheduleAutoSave(doc);
  scheduleRecovery(doc);
  scheduleSessionSave();
  log(`转为 ${encoding}，保存时写入`);
}

function findSelectedDocuments(showPanel = false, recordHistory = true, navigateToInitial = showPanel, direction: FindDirection = "none") {
  if (recordHistory) cancelScheduledCurrentFind();
  const scope = searchAllOpenFilesEnabled() ? "open" : "current";
  if ((scope === "open" ? state.documents : [activeDocument()]).some(doc => doc.paged)) {
    void searchPagedDocuments(scope, showPanel, recordHistory, navigateToInitial, direction); return;
  }
  if (searchAllOpenFilesEnabled()) {
    findOpenDocuments(showPanel, recordHistory, navigateToInitial, direction);
    return;
  }
  findCurrent(showPanel, recordHistory, navigateToInitial, direction);
}

function findCurrent(showPanel = false, recordHistory = true, navigateToInitial = true, direction: FindDirection = "none") {
  if (activeDocument().paged) { void searchPagedDocuments("current", showPanel, recordHistory, navigateToInitial, direction); return; }
  const query = ($("findInput") as HTMLInputElement).value;
  if (!query) {
    log("查找内容不能为空");
    return;
  }
  const patternError = currentSearchPatternError(query);
  setCurrentFindError(patternError);
  if (patternError) {
    resetSearchResults(true);
    setCurrentFindError(patternError);
    log(patternError);
    return;
  }
  if (recordHistory) commitSearchHistory();
  const doc = activeDocument();
  const activeMarkdownEditor = isMarkdownWysiwygActive(doc) ? markdownEditor : null;
  let matches: TextMatchDto[] = [];
  let total = 0;
  let activeIndex = -1;
  if (activeMarkdownEditor) {
    let result = activeMarkdownEditor.search(editorSearchQuery(query), markdownSearchOptions());
    total = result.total;
    activeIndex = initialSearchResultIndex(total);
    if (activeIndex >= 0 && activeIndex !== result.index) {
      result = activeMarkdownEditor.search(editorSearchQuery(query), {
        ...markdownSearchOptions(),
        highlightIndex: activeIndex,
      });
      activeIndex = result.index;
    }
    matches = showPanel ? markdownMatchesToDto(activeMarkdownEditor.searchMatches()) : [];
  } else {
    matches = modelMatches(doc);
    total = matches.length;
    activeIndex = initialSearchResultIndex(total);
  }
  setSearchResults({
    total,
    skipped: [],
    hits: [
      {
        path: doc.path || doc.title,
        fileName: doc.title,
        encoding: doc.encoding,
        matches,
      },
    ],
  }, "current", activeIndex, showPanel, direction);
  if (!activeMarkdownEditor && matches.length > 0) {
    if (navigateToInitial) {
      void openSearchResult(activeIndex);
    } else if (isReadingDocument(doc)) {
      revealReadingSearchResult(matches[activeIndex], matches);
    } else {
      // Live search may scroll, but must not activate/focus the editor asynchronously.
      const match = matches[activeIndex];
      editor.revealPositionInCenter({
        lineNumber: match.line,
        column: match.column,
      });
    }
  }
  log(`当前文件查找 ${total} 个命中`);
}

function findOpenDocuments(showPanel = false, recordHistory = true, navigateToInitial = showPanel, direction: FindDirection = "none") {
  if (state.documents.some(doc => doc.paged)) { void searchPagedDocuments("open", showPanel, recordHistory, navigateToInitial, direction); return; }
  const query = ($("findInput") as HTMLInputElement).value;
  if (!query) {
    log("查找内容不能为空");
    return;
  }
  const patternError = currentSearchPatternError(query);
  setCurrentFindError(patternError);
  if (patternError) {
    resetSearchResults(true);
    setCurrentFindError(patternError);
    log(patternError);
    return;
  }
  if (recordHistory) commitSearchHistory();
  syncMarkdownModelFromEditor(activeDocument());
  const hits = state.documents
    .map((doc) => ({
      path: doc.path || doc.title,
      fileName: doc.title,
      encoding: doc.encoding,
      matches: modelMatches(doc, false),
    }))
    .filter((hit) => hit.matches.length > 0);
  const report = {
    hits,
    skipped: [],
    total: hits.reduce((sum, hit) => sum + hit.matches.length, 0),
  };
  const activeIndex = navigateToInitial ? initialSearchResultIndex(report.total) : -1;
  setSearchResults(report, "open", activeIndex, showPanel, direction);
  if (activeIndex >= 0) void openSearchResult(activeIndex);
  log(`打开文档查找 ${report.total} 个命中`);
}

function setSearchResults(
  report: SearchReportDto,
  scope: SearchScope,
  activeIndex = report.total > 0 ? 0 : -1,
  showPanel = false,
  direction: FindDirection = "none",
) {
  if (state.workspaceSearchStatus === "searching") {
    void cancelWorkspaceSearch();
    state.workspaceSearchRequestId += 1;
    state.workspaceSearchStatus = "idle";
  }
  resetResultAnalysis();
  const query = ($("findInput") as HTMLInputElement).value;
  state.results = report;
  state.searchScope = scope;
  state.searchQuery = query;
  state.searchSignature = currentSearchSignature(scope);
  state.activeResultIndex = activeIndex;
  state.panel = "results";
  if (showPanel) {
    state.searchResultHistory = addSearchResultHistory(state.searchResultHistory, query, scope, report);
  }
  if (scope === "workspace") {
    state.rightTool = "search";
    $("findPopover").classList.remove("hidden");
    $("app").classList.add("right-sidebar-open");
    setRightSidebarWidth(state.rightSidebarWidth);
    renderRightSidebar();
    renderRightSidebarToggle();
    scheduleSessionSave();
  }
  if (scope !== "current" || showPanel) openBottomResults("search");
  renderSearchSidebarResults();
  renderCurrentFindCount(direction);
  renderSearchDecorations();
}

function searchResultAt(report: SearchReportDto | null, index: number) {
  if (!report || index < 0) return;
  for (const hit of report.hits) {
    if (index < hit.matches.length) return { path: hit.path, match: hit.matches[index] };
    index -= hit.matches.length;
  }
}

function currentSearchSignature(scope = state.searchScope ?? "current") {
  const bits = [
    scope,
    ($("findInput") as HTMLInputElement).value,
    getSearchMode(),
    String(($("matchCaseInput") as HTMLInputElement).checked),
    String(($("wholeWordInput") as HTMLInputElement).checked),
    String(($("reverseSearchInput") as HTMLInputElement).checked),
    String(($("wrapSearchInput") as HTMLInputElement).checked),
    String(scope === "current" && ($("searchSelectionInput") as HTMLInputElement).checked),
    scope === "current" ? selectionSignature() : "all-open-documents",
    String(state.searchRevision),
  ];
  if (scope === "current") {
    const doc = activeDocument();
    bits.push(doc.path || doc.title);
  }
  if (scope === "open") {
    bits.push(state.documents.map((doc) => `${doc.id}:${doc.path || doc.title}:${documentVersion(doc)}`).join("|"));
  }
  if (scope === "workspace") {
    bits.push(
      ($("directoryInput") as HTMLInputElement).value || state.workspace?.root || "",
      ($("fileGlobInput") as HTMLInputElement).value || "*.*",
      ($("skipDirsInput") as HTMLInputElement).value || DEFAULT_SKIP_DIRS,
      String(($("recursiveInput") as HTMLInputElement).checked),
      String(($("includeHiddenInput") as HTMLInputElement).checked),
    );
  }
  return bits.join("|::|");
}

async function findNextResult() {
  if (isSideEditorActive()) { commandEditor().trigger("command", "editor.action.nextMatchFindAction", null); return; }
  cancelScheduledCurrentFind();
  const query = ($("findInput") as HTMLInputElement).value;
  if (!query) {
    log("查找内容不能为空");
    return;
  }
  const requestedScope: SearchScope = searchAllOpenFilesEnabled() ? "open" : "current";
  if (
    !state.results ||
    state.results.total === 0 ||
    state.searchScope !== requestedScope ||
    state.searchQuery !== query ||
    state.searchSignature !== currentSearchSignature(requestedScope)
  ) {
    await rerunSearchForNavigation(1);
    return;
  }
  if (isMarkdownWysiwygActive() && markdownEditor && state.searchScope === "current") {
    navigateMarkdownSearch(searchDirection());
  } else {
    await navigateSearchResult(searchDirection());
  }
}

async function findPreviousResult() {
  if (isSideEditorActive()) { commandEditor().trigger("command", "editor.action.previousMatchFindAction", null); return; }
  cancelScheduledCurrentFind();
  const query = ($("findInput") as HTMLInputElement).value;
  if (!query) {
    log("查找内容不能为空");
    return;
  }
  const requestedScope: SearchScope = searchAllOpenFilesEnabled() ? "open" : "current";
  if (
    !state.results ||
    state.results.total === 0 ||
    state.searchScope !== requestedScope ||
    state.searchQuery !== query ||
    state.searchSignature !== currentSearchSignature(requestedScope)
  ) {
    await rerunSearchForNavigation(-1);
    return;
  }
  if (isMarkdownWysiwygActive() && markdownEditor && state.searchScope === "current") {
    navigateMarkdownSearch(-searchDirection());
  } else {
    await navigateSearchResult(-searchDirection());
  }
}

function navigateMarkdownSearch(delta: number) {
  if (!markdownEditor) return;
  const total = state.results?.total ?? 0;
  const nextIndex = state.activeResultIndex + delta;
  if (!$("wrapSearchInput").matches(":checked") && (nextIndex < 0 || nextIndex >= total)) {
    log(delta > 0 ? "已经到最后一个命中" : "已经到第一个命中");
    return;
  }
  const result = markdownEditor.find(delta > 0 ? "next" : "previous");
  state.activeResultIndex = result.index;
  renderCurrentFindCount(delta > 0 ? "up" : "down");
  renderSearchSidebarResults();
}

async function rerunSearchForNavigation(delta: number) {
  findSelectedDocuments(false, true, true, delta * searchDirection() > 0 ? "up" : "down");
}

async function navigateSearchResult(delta: number) {
  const total = state.results?.total;
  if (!total) return;
  const nextIndex = state.activeResultIndex + delta;
  if (!($("wrapSearchInput") as HTMLInputElement).checked && (nextIndex < 0 || nextIndex >= total)) {
    log(delta > 0 ? "已经到最后一个命中" : "已经到第一个命中");
    return;
  }
  await openSearchResult(nextIndex, true, delta > 0 ? "up" : "down");
}

function handleEditorWheelZoom(event: WheelEvent) {
  if (!event.ctrlKey || event.deltaY === 0) return;
  event.preventDefault();
  const now = performance.now();
  if (now - editorWheelZoomAt < 55) return;
  editorWheelZoomAt = now;
  setFontSize(state.fontSize + (event.deltaY < 0 ? 1 : -1));
}

function handleSearchResultWheel(event: WheelEvent) {
  if (event.ctrlKey && event.deltaY !== 0) {
    event.preventDefault();
    event.stopPropagation();
    const now = performance.now();
    if (searchResultWheelZoomAt !== 0 && now - searchResultWheelZoomAt < 55) return;
    searchResultWheelZoomAt = now;
    setSearchResultFontSize(searchResultFontSize + (event.deltaY < 0 ? 1 : -1));
    return;
  }
  handleSearchResultHorizontalScroll(event);
}

function setSearchResultFontSize(value: number) {
  searchResultFontSize = Math.min(24, Math.max(10, value));
  $("findResultsBody").style.setProperty("--search-result-font-size", `${searchResultFontSize}px`);
  for (const mounted of virtualSearchLists.values()) mounted.measureRows();
  layoutPinnedSearchResult();
}

function handleSearchResultHorizontalScroll(event: WheelEvent) {
  const target = event.target instanceof Element ? event.target : null;
  const resultList = target?.closest<HTMLElement>(".find-result-history-list")
    ?? target?.closest<HTMLElement>(".find-result-list, .pinned-results-list");
  if (!resultList || Math.abs(event.deltaX) < 1 || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
  event.preventDefault();
  resultList.scrollLeft += event.deltaX;
}

function searchResultPinButton(index: number, line: number, batchId?: number, analysis = false) {
  const source = analysis ? `data-pin-analysis-row="${index}"`
    : `data-pin-result-index="${index}"${batchId === undefined ? "" : ` data-pin-search-batch-id="${batchId}"`}`;
  return `<button class="search-result-pin" type="button" ${source} aria-label="固定第 ${line} 行用于对比" title="固定此行用于对比">${iconSvg("Pin")}</button>`;
}

function searchResultSnapshot(dataset: DOMStringMap): PinnedResultInput | undefined {
  if (dataset.pinAnalysisRow !== undefined) {
    const row = analysedRows?.[Number(dataset.pinAnalysisRow)];
    if (row) return { kind: "search-analysis", text: row.text, fields: row.fields,
      sources: [{ path: row.path, fileName: fileNameFromPath(row.path), line: row.line, column: row.column }] };
    return;
  }
  const report = dataset.pinSearchBatchId === undefined ? state.results
    : state.searchResultHistory.find(entry => entry.id === Number(dataset.pinSearchBatchId))?.report;
  let index = Number(dataset.pinResultIndex);
  if (!Number.isInteger(index) || index < 0) return;
  for (const hit of report?.hits ?? []) {
    if (index < hit.matches.length) {
      const match = hit.matches[index];
      const draft = state.documents.find(doc => !doc.path && doc.title === hit.path);
      return { kind: "search", text: match.lineText,
        sources: [{ path: draft ? null : hit.path, documentId: draft?.id, fileName: hit.fileName, line: match.line, column: match.column }] };
    }
    index -= hit.matches.length;
  }
}

function handleSearchResultPin(event: MouseEvent) {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-pin-result-index], [data-pin-analysis-row]");
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  const snapshot = searchResultSnapshot(button.dataset);
  if (snapshot) addPinnedResults([snapshot]);
}

function selectedSearchResultRows(): HTMLElement[] {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return [];
  return [...$("findResultsBody").querySelectorAll<HTMLElement>(".find-result-row")].filter(row => {
    for (let i = 0; i < selection.rangeCount; i++) {
      const range = selection.getRangeAt(i);
      if (!range.intersectsNode(row)) continue;
      const bounds = document.createRange(); bounds.selectNodeContents(row);
      const overlap = range.cloneRange();
      if (range.compareBoundaryPoints(Range.START_TO_START, bounds) < 0) overlap.setStart(bounds.startContainer, bounds.startOffset);
      if (range.compareBoundaryPoints(Range.END_TO_END, bounds) > 0) overlap.setEnd(bounds.endContainer, bounds.endOffset);
      if (!overlap.collapsed && overlap.toString().length > 0) return true;
    }
    return false;
  });
}

function pinSelectedSearchResults() {
  const snapshots = selectedSearchResultRows().flatMap(row => {
    const button = row.closest(".find-result-item")?.querySelector<HTMLButtonElement>(".search-result-pin");
    const snapshot = button && searchResultSnapshot(button.dataset);
    return snapshot ? [snapshot] : [];
  });
  addPinnedResults(snapshots);
}

function addPinnedResults(inputs: readonly PinnedResultInput[]) {
  if (inputs.length === 0) return;
  const next = appendPinnedResults(state.pinnedResults, inputs);
  state.pinnedResults = next;
  pinnedResultsOpen = true;
  renderPinnedSearchResult(); // Preserve both result scroll axes and the result selection.
}

function setPinnedResultsOpen(open: boolean) {
  pinnedResultsOpen = open;
  renderPinnedSearchResult();
  if (!open) $("togglePinnedResultsButton").focus();
}

let pinnedObserver: MutationObserver | undefined;
function layoutPinnedSearchResult() {
  if (state.pinnedResults.length) pinnedObserver?.observe($("findResultsBody"), { childList: true, subtree: true });
  else pinnedObserver?.disconnect();
  const body = $("findResultsBody");
  if (!state.pinnedResults.length) {
    body.style.removeProperty("--pinned-search-width");
    return;
  }
  const dock = $("bottomResultsDock");
  if (!pinnedResultsOpen || dock.classList.contains("hidden")) return;
  const viewport = activeBottomResultTool === "search"
    ? $("findResultsBody")
    : $("analyseResultHost").querySelector<HTMLElement>(".analyse-result-editor");
  if (!viewport) return;
  const bounds = viewport.getBoundingClientRect();
  if (!bounds.height) return;
  const origin = dock.getBoundingClientRect();
  const panel = $("pinnedSearchComparison");
  panel.style.top = `${bounds.top - origin.top - dock.clientTop}px`;
  panel.style.left = `${bounds.left - origin.left - dock.clientLeft}px`;
  panel.style.width = `${bounds.width}px`;
  panel.style.setProperty("--pinned-results-max-height", `${Math.floor(bounds.height / 2)}px`);
  panel.style.setProperty("--search-result-font-size", `${searchResultFontSize}px`);
  const list = $("pinnedResultsList");
  if (activeBottomResultTool === "search") {
    const row = body.querySelector<HTMLElement>(".find-result-row");
    panel.style.setProperty("--pinned-result-line-width", row ? getComputedStyle(row).gridTemplateColumns.split(" ")[0] : "48px");
    if (!row) {
      body.style.removeProperty("--pinned-search-width");
      list.style.removeProperty("--search-results-width");
      return;
    }
    // Give both viewports the same scroll range, including retained Pins from an older search.
    const pinWidth = [...list.querySelectorAll<HTMLElement>(".find-result-row")]
      .reduce((width, row) => Math.max(width, row.scrollWidth + 28), 0);
    body.style.setProperty("--pinned-search-width", `${pinWidth}px`);
    const results = searchResultScrollViewport();
    list.style.setProperty("--search-results-width", `${results.scrollWidth}px`);
    list.scrollLeft = results.scrollLeft;
  } else {
    list.style.removeProperty("--search-results-width");
  }
}

function searchResultScrollViewport() {
  const body = $("findResultsBody");
  return body.querySelector<HTMLElement>(".find-result-history-list, :scope > .find-result-list") ?? body;
}

function syncPinnedSearchResultScroll(event: Event) {
  if (activeBottomResultTool !== "search" || !state.pinnedResults.length || !pinnedResultsOpen) return;
  const list = $("pinnedResultsList");
  const results = searchResultScrollViewport();
  if (!results.querySelector(".find-result-row")) return;
  const source = event.target;
  if (!(source instanceof HTMLElement) || (source !== list && source !== results)) return;
  const target = source === list ? results : list;
  if (target.scrollLeft !== source.scrollLeft) target.scrollLeft = source.scrollLeft;
}

function renderPinnedSearchResult() {
  const pins = state.pinnedResults;
  const showPins = pins.length > 0 && activeBottomResultTool !== "references";
  $("pinnedSearchComparison").classList.toggle("hidden", !showPins || !pinnedResultsOpen);
  $("togglePinnedResultsButton").classList.toggle("hidden", !showPins);
  $("togglePinnedResultsButton").setAttribute("aria-expanded", String(pins.length > 0 && pinnedResultsOpen));
  $("pinnedResultsToggleLabel").textContent = `固定对比 · ${pins.length}`;
  $("pinnedResultsActions").classList.toggle("hidden", !showPins || !pinnedResultsOpen);
  const list = $("pinnedResultsList");
  const existing = new globalThis.Map([...list.children].map(node => [(node as HTMLElement).dataset.pinId, node]));
  const retained = new Set(pins.map(pin => pin.id));
  for (const [id, node] of existing) if (!id || !retained.has(id)) node.remove();
  for (const pin of pins) {
    if (existing.has(pin.id)) continue;
    const item = document.createElement("article"); item.className = "pinned-result-item find-result-item"; item.dataset.pinId = pin.id;
    const header = document.createElement("div"); header.className = "pinned-result-row find-result-row";
    const label = pin.kind === "analyse" ? "Analyse" : pin.kind === "search-analysis" ? "二次分析" : "搜索";
    const description = `${label} · ${pin.sources.map(row => `${row.fileName} · 第 ${row.line} 行 · 第 ${row.column} 列`).join("；")}`;
    header.title = `${description}\n${pin.sources.map(row => row.path || row.fileName).join("\n")}`;
    if (pin.fields) header.title += `\n${JSON.stringify(pin.fields)}`;
    else if (pin.analysis?.matchingPatternIds.length) header.title += `\nPattern ${pin.analysis.matchingPatternIds.join(", ")}`;
    const source = document.createElement("button");
    source.type = "button";
    source.className = "find-result-line";
    source.dataset.pinSource = pin.id;
    source.title = `跳转到来源：${header.title}`;
    source.setAttribute("aria-label", `跳转到来源：${description}`);
    source.textContent = pin.sources.map(row => `${row.line}:${row.column}`).join("；");
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "search-result-pin pinned-result-unpin";
    remove.dataset.unpinId = pin.id; remove.innerHTML = iconSvg("Pin"); remove.title = `取消固定：${description}`; remove.setAttribute("aria-label", remove.title);
    const text = document.createElement("pre"); text.className = "find-result-preview"; text.tabIndex = 0; text.textContent = pin.text;
    text.setAttribute("aria-label", `${label}固定内容`);
    header.append(source, text);
    item.append(remove, header);
    list.append(item);
  }
  layoutPinnedSearchResult();
}

async function openPinnedResult(id: string) {
  const source = state.pinnedResults.find(pin => pin.id === id)?.sources[0];
  if (!source) return;
  const doc = source.documentId !== undefined
    ? state.documents.find(item => item.id === source.documentId)
    : state.documents.find(item => (item.path || item.title) === source.path);
  const path = doc?.path || doc?.title || source.path;
  if (!path || (!doc && path === source.fileName)) {
    log("固定结果的来源文档已关闭");
    return;
  }
  const current = await openResult(path, source.line, source.column, state.results?.hits, doc);
  if (current && isMarkdownWysiwygActive(current) && markdownEditor) {
    const point = { line: source.line - 1, ch: source.column - 1 };
    markdownEditor.setCursorOffset({ anchor: point, focus: point });
  }
}

function unpinSearchResult(id?: string) {
  const index = state.pinnedResults.findIndex(pin => pin.id === id);
  state.pinnedResults = id ? removePinnedResult(state.pinnedResults, id) : [];
  renderPinnedSearchResult();
  syncBottomResults();
  const buttons = $("pinnedResultsList").querySelectorAll<HTMLButtonElement>("[data-unpin-id]");
  if (id && buttons.length) buttons[Math.min(Math.max(0, index), buttons.length - 1)].focus();
  else if ($("bottomResultsDock").classList.contains("hidden")) focusActiveEditor();
  else $(activeBottomResultTool === "search" ? "bottomSearchResultsTab" : "bottomAnalyseResultsTab").focus();
}

function handleSearchResultKeydown(event: KeyboardEvent) {
  if (event.key !== "Enter" && event.key !== " ") return;
  const target = event.target instanceof HTMLElement ? event.target : null;
  const row = target?.closest<HTMLElement>('.find-result-row[role="button"]');
  if (!row) return;
  event.preventDefault();
  if (!event.repeat) row.click();
}

async function openSearchResult(index: number, revealInResults = true, direction: FindDirection = "none") {
  const total = state.results?.total;
  if (!total) return;
  const normalized = ($("wrapSearchInput") as HTMLInputElement).checked
    ? ((index % total) + total) % total
    : Math.min(total - 1, Math.max(0, index));
  const item = searchResultAt(state.results, normalized);
  if (!item) return;
  const previousIndex = state.activeResultIndex;
  state.activeResultIndex = normalized;
  const body = $("findResultsBody");
  body.querySelectorAll<HTMLElement>(`[data-current-search-results="true"] [data-result-index="${previousIndex}"]`)
    .forEach(row => row.classList.remove("result-active"));
  body.querySelectorAll<HTMLElement>(`[data-current-search-results="true"] [data-result-index="${normalized}"]`)
    .forEach(row => row.classList.add("result-active"));
  renderCurrentFindCount(direction);
  if (state.searchScope === "current" && isMarkdownWysiwygActive() && markdownEditor) {
    markdownEditor.search(editorSearchQuery(state.searchQuery), {
      ...markdownSearchOptions(),
      highlightIndex: normalized,
    });
    if (revealInResults) scrollActiveResultIntoView();
    return;
  }
  searchResultNavigationDepth += 1;
  let targetDocument: OpenDocument | undefined;
  try {
    targetDocument = await openResult(item.path, item.match.line, item.match.column);
  } finally {
    searchResultNavigationDepth -= 1;
  }
  if (targetDocument && isMarkdownWysiwygActive(targetDocument)) {
    const targetEditor = await ensureMarkdownEditor(targetDocument);
    const targetHit = state.results?.hits.find((hit) => hit.path === item.path);
    const localIndex = targetHit?.matches.findIndex((match) =>
      match.line === item.match.line
      && match.column === item.match.column
      && match.matchedText === item.match.matchedText
    ) ?? -1;
    if (targetEditor && localIndex >= 0) {
      targetEditor.search(editorSearchQuery(state.searchQuery), {
        ...markdownSearchOptions(),
        selectionOnly: false,
        highlightIndex: localIndex,
      });
      targetEditor.focus();
    }
  }
  renderSearchDecorations();
  if (revealInResults) scrollActiveResultIntoView();
}

async function openHistoricalSearchResult(batchId: number, resultIndex: number) {
  const entry = state.searchResultHistory.find((item) => item.id === batchId);
  if (!entry) return;
  if (entry.report === state.results) {
    await openSearchResult(resultIndex, false);
    return;
  }
  const item = searchResultAt(entry.report, resultIndex);
  if (item) {
    searchResultNavigationDepth += 1;
    try {
      await openResult(item.path, item.match.line, item.match.column, entry.report.hits);
    } finally {
      searchResultNavigationDepth -= 1;
    }
  }
}

function initialSearchResultIndex(total: number) {
  if (total <= 0) return -1;
  return ($("reverseSearchInput") as HTMLInputElement).checked ? total - 1 : 0;
}

function searchDirection() {
  return ($("reverseSearchInput") as HTMLInputElement).checked ? -1 : 1;
}

function scrollActiveResultIntoView() {
  for (const mounted of virtualSearchLists.values()) {
    if (mounted.report === state.results) mounted.reveal(state.activeResultIndex);
  }
  $("findResultsBody")
    .querySelector<HTMLElement>(`[data-current-search-results="true"] [data-result-index="${state.activeResultIndex}"]`)
    ?.scrollIntoView({ block: "nearest" });
}

function clearSearchResults() {
  resetResultAnalysis();
  state.searchResultHistory = [];
  resetSearchResults();
  log("已清除查找结果");
}

function resetSearchResults(preserveMarkdownSelection = false) {
  if (state.workspaceSearchStatus === "searching") {
    void cancelWorkspaceSearch();
    state.workspaceSearchRequestId += 1;
    state.workspaceSearchStatus = "idle";
  }
  state.results = null;
  state.searchScope = null;
  state.searchQuery = "";
  state.searchSignature = "";
  state.activeResultIndex = -1;
  searchDecorations?.clear();
  searchDecorations = null;
  activeSearchDecoration?.clear();
  markdownEditor?.clearSearch(preserveMarkdownSelection);
  setCurrentFindError("");
  renderSearchSidebarResults();
  renderCurrentFindCount();
}

function discardWorkspacePreview() {
  if (state.workspaceSearchStatus === "previewing") {
    state.workspaceSearchRequestId++;
    state.workspaceSearchStatus = "idle";
  }
  replaceSelections.clear();
  state.replacePreview = null;
  state.replacePreviewApplied = false;
  if (state.panel === "preview") state.panel = "results";
}

function clearReplacePreview() {
  discardWorkspacePreview();
  renderSearchSidebarResults();
  log("已清除替换预览");
}

function replaceCurrentFile() {
  const context = currentReplaceContext();
  if (!context) return;
  const { doc, model, query, replacement } = context;
  const matches = modelMatches(doc);
  if (isMarkdownWysiwygActive(doc) && markdownEditor) {
    const result = markdownEditor.search(editorSearchQuery(query), markdownSearchOptions());
    if (result.total === 0) {
      log("当前文件没有可替换内容");
      return;
    }
    const activeIndex = state.activeResultIndex >= 0
      ? Math.min(state.activeResultIndex, result.total - 1)
      : initialSearchResultIndex(result.total);
    markdownEditor.search(editorSearchQuery(query), { ...markdownSearchOptions(), highlightIndex: activeIndex });
    markdownEditor.replace(
      getSearchMode() === "extended" ? translateExtended(replacement) : replacement,
      false,
      getSearchMode() === "regex",
    );
    window.requestAnimationFrame(() => {
      syncMarkdownModelFromEditor(doc);
      findSelectedDocuments(false, false);
    });
    log("当前文件替换 1 处");
    return;
  }
  if (matches.length === 0) {
    log("当前文件没有可替换内容");
    return;
  }
  const match = matches[currentReplaceMatchIndex(matches)];
  const replacementText = replacementForMatch(match.matchedText, query, replacement, model.getValue(monaco.editor.EndOfLinePreference.LF),
    match.start - (model.getEOL() === "\r\n" ? match.line - 1 : 0), match.lineText, match.column);
  model.pushStackElement();
  model.pushEditOperations(
    [],
    [{
      range: rangeFromMatch(match),
      text: replacementText,
    }],
    () => null,
  );
  model.pushStackElement();
  log("当前文件替换 1 处");
  findSelectedDocuments(false, false);
}

function replaceAllCurrentFile() {
  const context = currentReplaceContext();
  if (!context) return;
  const { doc, model, query, replacement } = context;
  const matches = modelMatches(doc);
  if (isMarkdownWysiwygActive(doc) && markdownEditor) {
    const result = markdownEditor.search(editorSearchQuery(query), { ...markdownSearchOptions(), highlightIndex: 0 });
    if (result.total === 0) {
      log("当前文件没有可替换内容");
      return;
    }
    markdownEditor.replace(
      getSearchMode() === "extended" ? translateExtended(replacement) : replacement,
      true,
      getSearchMode() === "regex",
    );
    window.requestAnimationFrame(() => {
      syncMarkdownModelFromEditor(doc);
      findCurrent(false);
    });
    log(`当前文件全部替换 ${result.total} 处`);
    return;
  }
  if (matches.length === 0) {
    log("当前文件没有可替换内容");
    return;
  }
  const source = model.getValue(monaco.editor.EndOfLinePreference.LF);
  const edits = matches
    .map((match) => ({
      range: rangeFromMatch(match),
      text: replacementForMatch(match.matchedText, query, replacement, source,
        match.start - (model.getEOL() === "\r\n" ? match.line - 1 : 0), match.lineText, match.column),
    }))
    .reverse();
  model.pushStackElement();
  model.pushEditOperations([], edits, () => null);
  model.pushStackElement();
  log(`当前文件全部替换 ${edits.length} 处`);
  findCurrent(false);
}

function replaceAllSelectedDocuments() {
  if (searchAllOpenFilesEnabled()) replaceOpenDocuments();
  else replaceAllCurrentFile();
}

function currentReplaceContext() {
  const query = ($("findInput") as HTMLInputElement).value;
  const replacement = ($("replaceInput") as HTMLInputElement).value;
  if (!query) {
    log("替换需要查找内容");
    return null;
  }
  const doc = activeDocument();
  if (doc.readOnly || isReadingDocument(doc)) {
    log(`当前文件只读，已跳过替换：${isReadingDocument(doc) ? "阅读模式" : doc.readOnlyReason ?? "只读"}`);
    return null;
  }
  const patternError = currentSearchPatternError(query);
  setCurrentFindError(patternError);
  if (patternError) return null;
  commitSearchHistory();
  commitReplaceHistory();
  return { doc, model: ensureDocumentModel(doc), query, replacement };
}

function currentReplaceMatchIndex(matches: TextMatchDto[]) {
  const active = searchResultAt(state.results, state.activeResultIndex);
  if (active && (active.path === activeDocument().path || active.path === activeDocument().title)) {
    const activeIndex = matches.findIndex((match) =>
      match.line === active.match.line &&
      match.column === active.match.column &&
      match.matchedText === active.match.matchedText
    );
    if (activeIndex >= 0) return activeIndex;
  }
  const position = editor.getPosition();
  if (!position) return initialSearchResultIndex(matches.length);
  if (($("reverseSearchInput") as HTMLInputElement).checked) {
    const preferred = [...matches]
      .map((match, index) => ({ match, index }))
      .reverse()
      .find(({ match }) => comparePosition(match.line, match.column, position.lineNumber, position.column) <= 0);
    if (preferred) return preferred.index;
    return ($("wrapSearchInput") as HTMLInputElement).checked ? matches.length - 1 : 0;
  }
  const preferred = matches.findIndex((match) =>
    comparePosition(match.line, match.column, position.lineNumber, position.column) >= 0
  );
  if (preferred >= 0) return preferred;
  return ($("wrapSearchInput") as HTMLInputElement).checked ? 0 : matches.length - 1;
}

function replaceOpenDocuments() {
  const query = ($("findInput") as HTMLInputElement).value;
  const replacement = ($("replaceInput") as HTMLInputElement).value;
  if (!query) {
    log("替换需要查找内容");
    return;
  }
  const patternError = currentSearchPatternError(query);
  setCurrentFindError(patternError);
  if (patternError) {
    log(patternError);
    return;
  }
  commitSearchHistory();
  commitReplaceHistory();
  syncMarkdownModelFromEditor(activeDocument());

  let total = 0;
  let skipped = 0;
  for (const doc of state.documents) {
    if (doc.readOnly || isReadingDocument(doc)) {
      skipped += 1;
      continue;
    }
    const mode = getSearchMode();
    const model = ensureDocumentModel(doc);
    const matches = model.findMatches(
      editorSearchQuery(query),
      false,
      mode === "regex",
      ($("matchCaseInput") as HTMLInputElement).checked,
      null,
      true,
      Number.MAX_SAFE_INTEGER,
    ).filter((match) => matchAllowed(doc, match, false));
    const source = model.getValue(monaco.editor.EndOfLinePreference.LF);
    const edits = matches
      .map((match) => ({
        range: match.range,
        text: replacementForMatch(model.getValueInRange(match.range), query, replacement, source,
          model.getOffsetAt({ lineNumber: match.range.startLineNumber, column: match.range.startColumn })
            - (model.getEOL() === "\r\n" ? match.range.startLineNumber - 1 : 0),
          model.getLineContent(match.range.startLineNumber), match.range.startColumn),
      }))
      .reverse();
    if (edits.length > 0) {
      model.pushStackElement();
      model.pushEditOperations([], edits, () => null);
      model.pushStackElement();
      total += edits.length;
    }
  }
  findOpenDocuments(true, false, false);
  log(`打开文档替换 ${total} 处${skipped ? `，跳过 ${skipped} 个只读文档` : ""}`);
}


function resetResultAnalysis() {
  cancelActiveAnalysis?.();
  analysedRows = null;
  analysisUndo = [];
  $("resultAnalysisStatus").textContent = "";
  renderSearchSidebarResults();
}

function resultAnalysisRows() {
  if (analysedRows) return analysedRows;
  const source = $<HTMLSelectElement>("resultAnalysisSource").value;
  const report = source === "current" ? state.results : state.searchResultHistory.find(entry => String(entry.id) === source)?.report;
  return report ? report.hits.flatMap(hit => hit.matches.map(match => ({
    path: hit.path, line: match.line, column: match.column, text: match.lineText,
  }))) : [];
}

async function runResultAnalysis(action: AnalysisStep["action"]) {
  if (cancelActiveAnalysis || workspaceSearchIsBusy()) return;
  const rows = resultAnalysisRows();
  if (!rows.length) { $("resultAnalysisStatus").textContent = "没有可分析的结果"; return; }
  const worker = idleAnalysisWorker ?? new Worker(new URL("./resultAnalysisWorker.ts", import.meta.url), { type: "module" });
  idleAnalysisWorker = null;
  $("resultAnalysisStatus").textContent = "正在分析…";
  let settled = false;
  const timer = window.setTimeout(() => finish("分析超时，请简化正则表达式"), 3000);
  const detach = () => {
    settled = true;
    worker.onmessage = null;
    worker.onerror = null;
    window.clearTimeout(timer);
    cancelActiveAnalysis = null;
  };
  cancelActiveAnalysis = () => {
    detach();
    worker.terminate();
  };
  const finish = (error?: string, next?: ResultRow[]) => {
    if (settled) return;
    detach();
    if (next) idleAnalysisWorker = worker; else worker.terminate();
    if (next) {
      analysisUndo = [...analysisUndo.slice(-4), rows];
      analysedRows = next;
      analysisVisibleRows = 400;
      renderSearchSidebarResults();
    }
    $("resultAnalysisStatus").textContent = error || `本步 ${rows.length} → ${next?.length ?? 0} 条；可继续筛选`;
  };
  worker.onmessage = event => finish(event.data.error, event.data.rows);
  worker.onerror = event => finish(event.message);
  worker.postMessage({ rows, step: { action, query: $<HTMLInputElement>("resultAnalysisQuery").value, regex: $<HTMLInputElement>("resultAnalysisRegex").checked, matchCase: $<HTMLInputElement>("resultAnalysisCase").checked } });
}

async function exportResultAnalysis(format: "csv" | "json") {
  try {
    const rows = resultAnalysisRows();
    const path = await invoke<string | null>("pick_save_path", { request: { defaultDir: preferredDialogDirectory(), fileName: `分析结果.${format}` } });
    if (!path) return;
    await invoke("save_document", { request: { path, text: exportResultRows(rows, format), encoding: "UTF-8", lineEnding: "LF" } });
    $("resultAnalysisStatus").textContent = `已导出 ${rows.length} 条结果`;
  } catch (error) { $("resultAnalysisStatus").textContent = `导出失败：${String(error)}`; }
}

function bindResultAnalysis() {
  $("resultAnalysisToolbar").querySelectorAll<HTMLButtonElement>("[data-result-action]").forEach(button => {
    button.addEventListener("click", () => void runResultAnalysis(button.dataset.resultAction as AnalysisStep["action"]));
  });
  $("resultAnalysisSource").addEventListener("change", resetResultAnalysis);
  $("resultAnalysisReset").addEventListener("click", resetResultAnalysis);
  $("resultAnalysisUndo").addEventListener("click", () => {
    if (cancelActiveAnalysis) return;
    const previous = analysisUndo.pop();
    if (previous) { analysedRows = previous; $("resultAnalysisStatus").textContent = `已撤销，恢复 ${previous.length} 条`; renderSearchSidebarResults(); }
  });
  $("resultAnalysisCsv").addEventListener("click", () => void exportResultAnalysis("csv"));
  $("resultAnalysisJson").addEventListener("click", () => void exportResultAnalysis("json"));
  $("clearResultsButton").addEventListener("click", clearSearchResults);
}

function renderResultAnalysis(body: HTMLElement, summary: HTMLElement) {
  const rows = analysedRows!;
  summary.textContent = `二次分析 · ${rows.length} 条 · 保留原始文件位置`;
  const list = document.createElement("div"); list.className = "find-result-list";
  const more = document.createElement("button"); more.className = "tool-button"; more.textContent = "继续显示";
  body.replaceChildren(list, more);
  let rendered = 0;
  const append = () => {
    const limit = Math.min(analysisVisibleRows, rows.length);
    const parts = [];
    for (; rendered < limit; rendered++) {
      const row = rows[rendered];
      parts.push(`<div class="find-result-item">${searchResultPinButton(rendered, row.line, undefined, true)}<div class="find-result-row" role="button" tabindex="0" data-analysis-row="${rendered}"><span class="find-result-line">${row.line}:${row.column}</span><span class="find-result-preview">${escapeHtml(row.text)}</span><small>${escapeHtml(row.path)}</small></div></div>`);
    }
    list.insertAdjacentHTML("beforeend", parts.join(""));
    more.classList.toggle("hidden", rendered >= rows.length);
  };
  list.addEventListener("click", event => {
    const button = (event.target as HTMLElement).closest<HTMLElement>("[data-analysis-row]");
    if (!button || mouseClickHasTextSelection(event, button)) return;
    const row = rows[Number(button.dataset.analysisRow)];
    void openResult(row.path, row.line, row.column);
  });
  more.onclick = () => { analysisVisibleRows += 400; append(); };
  append();
}


async function cancelWorkspaceSearch() {
  workspaceSearchCancelRequested = true;
  if (workspaceSearchRunId !== null) {
    const runId = workspaceSearchRunId;
    workspaceSearchRunId = null;
    try { await invoke("cancel_workspace_search", { runId }); }
    catch (error) { log(`取消搜索失败：${String(error)}`); }
  }
}

async function searchWorkspace() {
  const root = ($("directoryInput") as HTMLInputElement).value || state.workspace?.root;
  const query = ($("findInput") as HTMLInputElement).value;
  if (!query || !root) { log("请输入查找内容并选择目录"); return; }
  if (workspaceSearchIsBusy()) return;
  commitSearchHistory();
  resetResultAnalysis();
  const requestId = beginWorkspaceSearch("search", "searching");
  const report: SearchReportDto = { hits: [], skipped: [], total: 0, filesScanned: 0, elapsedMs: 0 };
  state.results = report;
  state.activeResultIndex = -1;
  state.searchScope = "workspace";
  state.searchQuery = query;
  state.panel = "results";
  const hitsByPath = new globalThis.Map<string, FileHitDto>();
  let renderTimer: number | undefined;
  let done = false;
  const channel = new Channel<SearchEvent>();
  channel.onmessage = (event) => {
    if (requestId !== state.workspaceSearchRequestId || done) return;
    for (const hit of event.report.hits) {
      const existing = hitsByPath.get(hit.path);
      if (existing) { for (const match of hit.matches) existing.matches.push(match); }
      else { hitsByPath.set(hit.path, hit); report.hits.push(hit); }
    }
    report.total += event.report.total;
    for (const skipped of event.report.skipped) report.skipped.push(skipped);
    report.filesScanned = Math.max(report.filesScanned ?? 0, event.report.filesScanned ?? 0);
    report.elapsedMs = event.report.elapsedMs;
    if (event.done) {
      done = true;
      window.clearTimeout(renderTimer);
      workspaceSearchRunId = null;
      report.cancelled = event.cancelled;
      report.truncated = event.truncated;
      report.error = event.error;
      finishWorkspaceSearch(requestId, !event.cancelled && !event.error && !event.truncated && !workspaceSearchCancelRequested);
      // Keep the submitted query even if the user edited the search field during scanning.
      state.searchResultHistory = addSearchResultHistory(state.searchResultHistory, query, "workspace", report);
      renderSearchSidebarResults();
      renderCurrentFindCount();
      if (event.error) log(`搜索失败：${event.error}`);
      else if (event.truncated) log(`已保留前 ${report.total} 个目录查找命中，请缩小查找范围`);
      else log(`${event.cancelled ? "搜索已取消，保留" : "目录查找"} ${report.total} 个命中`);
      return;
    }
    if (renderTimer === undefined) renderTimer = window.setTimeout(() => {
      renderTimer = undefined;
      if (requestId === state.workspaceSearchRequestId) renderSearchSidebarResults();
    }, 100);
  };
  renderSearchSidebarResults();
  try {
    const runId = await invoke<number>("start_workspace_search", {
      onEvent: channel,
      request: {
        root, query, mode: getSearchMode(),
        matchCase: ($("matchCaseInput") as HTMLInputElement).checked,
        wholeWord: ($("wholeWordInput") as HTMLInputElement).checked,
        includeHidden: ($("includeHiddenInput") as HTMLInputElement).checked,
        recursive: ($("recursiveInput") as HTMLInputElement).checked,
        fileGlob: ($("fileGlobInput") as HTMLInputElement).value || "*.*",
        skipDirs: ($("skipDirsInput") as HTMLInputElement).value || DEFAULT_SKIP_DIRS,
        maxFileSize: Number.MAX_SAFE_INTEGER,
      },
    });
    if (requestId !== state.workspaceSearchRequestId) {
      await invoke("cancel_workspace_search", { runId });
    } else if (!done) {
      workspaceSearchRunId = runId;
      if (workspaceSearchCancelRequested) await cancelWorkspaceSearch();
    }
  } catch (error) { window.clearTimeout(renderTimer); failWorkspaceSearch(requestId, error); }
}

async function previewWorkspaceReplace() {
  if (workspaceSearchIsBusy()) return;
  const root = ($("directoryInput") as HTMLInputElement).value || state.workspace?.root;
  const query = ($("findInput") as HTMLInputElement).value;
  const replacement = ($("replaceInput") as HTMLInputElement).value;
  if (!query) {
    log("替换预览需要查找内容");
    return;
  }
  if (!root) {
    log("替换预览需要先进入文件夹模式并选择目录");
    return;
  }

  const requestId = beginWorkspaceSearch("preview", "previewing");
  try {
    const preview = await invoke<ReplacePreviewDto>("preview_workspace_replace", {
      request: searchReplaceRequest(root, query, replacement),
    });
    if (!finishWorkspaceSearch(requestId, preview.skipped.length === 0)) return;
    state.replacePreview = preview;
    replaceSelections.clear();
    preview.items.forEach((item) => replaceSelections.set(item.fileId, new Set(item.matches.map((match) => match.matchId))));
    state.replacePreviewApplied = false;
    state.workspaceReplaceVisibleResults = 400;
    state.panel = "preview";
    setRightTool("search");
    $("findPopover").classList.remove("hidden");
    $("app").classList.add("right-sidebar-open");
    renderRightSidebarToggle();
    renderSearchSidebarResults();
    log(`替换预览 ${preview.total} 处修改${preview.skipped.length ? `，跳过 ${preview.skipped.length} 项` : ""}`);
  } catch (error) {
    failWorkspaceSearch(requestId, error);
  }
}

interface ReplaceApplyResult { batchId: string; appliedFiles: number; appliedMatches: number; undoneFiles: number; failures: Array<{ path: string; error: string }> }

const groupWarning = "替换串含有未定义或有歧义的捕获组引用，请核对预览。数字组用 $1，命名组用 $<name>，美元符号用 $$。";

async function applyWorkspaceReplace() {
  const preview = state.replacePreview;
  if (!preview || state.replacePreviewApplied || state.undoingWorkspaceReplace || workspaceSearchIsBusy()) return;
  const selections = preview.items.map((item) => ({ fileId: item.fileId, matchIds: [...(replaceSelections.get(item.fileId) ?? [])] })).filter((item) => item.matchIds.length);
  const selectedCounts = new globalThis.Map(selections.map(selection => [selection.fileId, selection.matchIds.length]));
  const selectedFiles = preview.items.filter(item => selectedCounts.has(item.fileId));
  const total = selections.reduce((sum, item) => sum + item.matchIds.length, 0);
  if (!total) { log("尚未选择要应用的替换"); return; }
  const dirty = state.documents.filter((doc) => doc.dirty && selectedFiles.some((file) => doc.path && normalizePathForCompare(file.path) === normalizePathForCompare(doc.path)));
  if (dirty.length) { await showWorkbenchError(`以下文件有未保存修改，请先保存，或在预览中取消选择：${dirty.map((doc) => doc.title).join("、")}`); return; }
  let deletions = 0;
  for (const item of selectedFiles) {
    const selected = replaceSelections.get(item.fileId)!;
    for (const match of item.matches) {
      if (match.replacementText === "" && selected.has(match.matchId)) deletions++;
    }
  }
  const body = [
    preview.skipped.length ? `预览不完整，已跳过 ${preview.skipped.length} 项。` : "",
    preview.hasAmbiguousGroup ? groupWarning : "",
    deletions ? `其中 ${deletions} 处将删除匹配的原文。` : "",
    "仅应用已勾选的预览结果。磁盘版本变化的文件会跳过。完成后可撤销最近一批替换。",
  ].filter(Boolean).join("\n");
  const confirmed = await askConfirm({ title: "写入目录替换", subtitle: `${selectedFiles.length} 个文件，${total} 处修改`, body, okLabel: "应用已选替换", cancelLabel: "取消" });
  if (!confirmed || preview !== state.replacePreview || state.replacePreviewApplied || state.undoingWorkspaceReplace || workspaceSearchIsBusy()) return;
  const requestId = beginWorkspaceSearch("apply", "applying");
  try {
    if (state.workbench.historyEnabled) {
      for (const item of selectedFiles) {
        try {
          const dto = await invoke<DocumentDto>("open_path", { path: item.path });
          await invoke("save_snapshot", { request: { kind: "history", key: `file:${normalizePathForCompare(item.path)}`, title: item.fileName, path: item.path, text: dto.text, encoding: dto.encoding, metadata: JSON.stringify({ language: dto.language, lineEnding: dto.lineEnding }), retentionDays: state.workbench.retentionDays, maxEntries: state.workbench.historyEntries } });
        } catch (error) {
          // The native apply independently validates each preview and retains successful originals for undo.
          log(`本地历史未保存：${item.fileName}：${String(error)}；仍将逐项校验替换并保留批次撤销`);
        }
      }
    }
    const applied = await invoke<ReplaceApplyResult>("apply_workspace_replace", { request: { previewId: preview.previewId, selections } });
    // A committed write still needs its undo token and document refresh if the panel changed.
    const failures = new globalThis.Map(applied.failures.map(failure => [failure.path, failure.error]));
    const written = selectedFiles.filter(item => !failures.has(item.path));
    for (const item of preview.items) {
      const count = selectedCounts.get(item.fileId) ?? 0;
      item.writeStatus = !count ? "未选择" : failures.has(item.path)
        ? `写入失败：${failures.get(item.path)}` : `已写入 ${count} 处`;
    }
    const writtenPreview = { ...preview, items: written };
    if (applied.appliedFiles) {
      lastReplaceBatchId = applied.batchId;
      lastReplacePreview = writtenPreview;
    }
    if (state.replacePreview === preview) state.replacePreviewApplied = true;
    await refreshOpenDocumentsAfterReplace(writtenPreview);
    if (finishWorkspaceSearch(requestId, applied.failures.length === 0)) renderSearchSidebarResults();
    log(`已替换 ${applied.appliedFiles} 个文件的 ${applied.appliedMatches} 处匹配；跳过 ${applied.failures.length} 个文件`);
    if (applied.failures.length) await showWorkbenchError(applied.failures.map((item) => `${item.path}：${item.error}`).join("\n"));
  } catch (error) { failWorkspaceSearch(requestId, error); }
}

async function undoWorkspaceReplace() {
  if (state.undoingWorkspaceReplace || state.workspaceSearchStatus === "applying") throw new Error("目录替换正在写入，请在完成后撤销");
  if (!lastReplaceBatchId || !lastReplacePreview) throw new Error("没有可撤销的目录替换");
  state.undoingWorkspaceReplace = true;
  try {
    const result = await invoke<ReplaceApplyResult>("undo_workspace_replace", { batchId: lastReplaceBatchId });
    const failedPaths = new Set(result.failures.map(failure => failure.path));
    const undone = lastReplacePreview.items.filter(item => !failedPaths.has(item.path));
    for (const item of undone) item.writeStatus = "已撤销";
    const restored = { ...lastReplacePreview, items: undone };
    lastReplacePreview.items = lastReplacePreview.items.filter(item => failedPaths.has(item.path));
    if (!lastReplacePreview.items.length) { lastReplaceBatchId = null; lastReplacePreview = null; }
    await refreshOpenDocumentsAfterReplace(restored);
    log(`已撤销 ${result.undoneFiles} 个文件的替换`);
    if (result.failures.length) await showWorkbenchError(result.failures.map((item) => `${item.path}：${item.error}`).join("\n"));
  } finally {
    state.undoingWorkspaceReplace = false;
    renderSearchSidebarResults();
  }
}

function beginWorkspaceSearch(action: WorkspaceSearchAction, status: WorkspaceSearchStatus) {
  if (status === "searching") {
    workspaceSearchCancelRequested = false;
    workspaceSearchRunId = null;
  }
  state.workspaceSearchRequestId += 1;
  state.workspaceSearchAction = action;
  state.workspaceSearchStatus = status;
  state.workspaceSearchError = "";
  openBottomResults("search");
  renderSearchSidebarResults();
  return state.workspaceSearchRequestId;
}

function finishWorkspaceSearch(requestId: number, completed: boolean) {
  if (requestId !== state.workspaceSearchRequestId) return false;
  state.workspaceSearchStatus = "idle";
  state.workspaceSearchError = "";
  renderBusyStatus(completed);
  return true;
}

function failWorkspaceSearch(requestId: number, error: unknown) {
  if (requestId !== state.workspaceSearchRequestId) return;
  const message = error instanceof Error ? error.message : String(error);
  state.workspaceSearchStatus = "error";
  state.workspaceSearchError = message;
  renderBusyStatus(false);
  renderSearchSidebarResults();
  log(`文件搜索失败：${message}`);
}

async function refreshOpenDocumentsAfterReplace(applied: ReplacePreviewDto) {
  const touched = new Set(applied.items.map((item) => normalizePathForCompare(item.path)));
  for (const doc of [...state.documents]) {
    if (!doc.path || !touched.has(normalizePathForCompare(doc.path))) continue;
    syncMarkdownModelFromEditor(doc);
    if (doc.dirty && !(await askConfirm({
      title: "重新载入文档", subtitle: doc.title,
      body: "目录替换已经修改了磁盘文件，但当前打开的文档还有未保存内容。重新载入会丢弃当前编辑器中的未保存修改。",
      okLabel: "重新载入", cancelLabel: "保留当前", danger: true,
    }))) continue;
    if (!state.documents.includes(doc) || doc.saving) continue;
    const path = doc.path;
    const version = documentVersion(doc);
    const encoding = doc.encoding;
    const lineEnding = doc.lineEnding;
    const revision = doc.diskRevision;
    try {
      const reopened = await withBusy(`重新载入 ${doc.title}`, () => invoke<DocumentDto>("open_path", { path }));
      if (!state.documents.includes(doc)) continue;
      syncMarkdownModelFromEditor(doc);
      if (doc.saving || doc.path !== path || documentVersion(doc) !== version
        || doc.encoding !== encoding || doc.lineEnding !== lineEnding || doc.diskRevision !== revision) {
        if (doc.path === path) doc.externalRevision = reopened.diskRevision ?? "changed";
        cancelAutoSave(doc.id);
        scheduleRecovery(doc);
        log(`保留重新载入期间的新修改：${doc.title}`);
        continue;
      }
      applyDocumentDto(doc, reopened, "编码已识别");
      discardRecovery(doc);
    } catch (error) { log(`替换后刷新失败：${doc.title}：${String(error)}`); }
  }
  renderAll();
}

function searchReplaceRequest(root: string, query: string, replacement: string) {
  commitSearchHistory();
  commitReplaceHistory();
  return {
    root,
    query,
    replacement,
    mode: getSearchMode(),
    matchCase: ($("matchCaseInput") as HTMLInputElement).checked,
    wholeWord: ($("wholeWordInput") as HTMLInputElement).checked,
    includeHidden: ($("includeHiddenInput") as HTMLInputElement).checked,
    recursive: ($("recursiveInput") as HTMLInputElement).checked,
    fileGlob: ($("fileGlobInput") as HTMLInputElement).value || "*.*",
    skipDirs: ($("skipDirsInput") as HTMLInputElement).value || DEFAULT_SKIP_DIRS,
    maxFileSize: 20 * 1024 * 1024,
  };
}

function modelMatches(doc: OpenDocument, allowSelection = true): TextMatchDto[] {
  const query = ($("findInput") as HTMLInputElement).value;
  const mode = getSearchMode();
  const needle = editorSearchQuery(query);
  const matchCase = $<HTMLInputElement>("matchCaseInput").checked;
  const wholeWord = $<HTMLInputElement>("wholeWordInput").checked;
  const selectionOnly = allowSelection && $<HTMLInputElement>("searchSelectionInput").checked;
  // Keep Monaco's parser and empty-match semantics. Line-local searches can emit
  // offsets directly, without allocating a Range and resolving two positions per hit.
  if (!selectionOnly && doc.model && doc.model.getValueLength() >= 64 * 1024) {
    const pattern = new SearchParams(needle, mode === "regex", matchCase, null).parseSearchRequest();
    if (pattern && !pattern.regex.multiline) {
      return singleLineMatches(doc.model.getValue(), new Searcher(null, pattern.regex), wholeWord ? wholeWordBounds : undefined);
    }
  }
  if (!doc.model && !allowSelection) {
    const { textBuffer, disposable } = createTextBuffer(doc.text, 1);
    try {
      const buffer = {
        getLineContent: (line: number) => textBuffer.getLineContent(line),
        getPositionAt: (offset: number) => textBuffer.getPositionAt(offset),
        getOffsetAt: (p: monaco.IPosition) => textBuffer.getOffsetAt(p.lineNumber, p.column),
        getEOL: () => textBuffer.getEOL(),
        getValueInRange: (range: monaco.IRange, eol?: number) => textBuffer.getValueInRange(range, eol),
      };
      const last = textBuffer.getLineCount();
      const range = new monaco.Range(1, 1, last, textBuffer.getLineLength(last) + 1);
      const params = new SearchParams(needle, mode === "regex", matchCase, null);
      return TextModelSearch.findMatches(buffer, params, range, false, Number.MAX_SAFE_INTEGER)
        .filter(m => !wholeWord || wholeWordMatch(buffer, m.range))
        .map(({ range }) => ({
          start: buffer.getOffsetAt(range.getStartPosition()), end: buffer.getOffsetAt(range.getEndPosition()),
          line: range.startLineNumber, column: range.startColumn,
          lineText: buffer.getLineContent(range.startLineNumber), matchedText: buffer.getValueInRange(range),
        }));
    } finally { disposable.dispose(); }
  }
  const model = ensureDocumentModel(doc);
  let matches = model.findMatches(needle, false, mode === "regex", matchCase, null, false, Number.MAX_SAFE_INTEGER);
  if (wholeWord || selectionOnly) matches = matches.filter((match) => matchAllowed(doc, match, allowSelection));
  return matches.map((match) => {
    const line = model.getLineContent(match.range.startLineNumber);
    return {
      start: model.getOffsetAt({ lineNumber: match.range.startLineNumber, column: match.range.startColumn }),
      end: model.getOffsetAt({ lineNumber: match.range.endLineNumber, column: match.range.endColumn }),
      line: match.range.startLineNumber,
      column: match.range.startColumn,
      lineText: line,
      matchedText: model.getValueInRange(match.range),
    };
  });
}

function matchAllowed(doc: OpenDocument, match: monaco.editor.FindMatch, allowSelection = true) {
  const selectedRange = activeSearchSelectionRange(doc);
  if (allowSelection && ($("searchSelectionInput") as HTMLInputElement).checked && !isMarkdownWysiwygActive(doc)) {
    if (!selectedRange || !rangeContainsRange(selectedRange, match.range)) return false;
  }
  if (!($("wholeWordInput") as HTMLInputElement).checked) return true;
  return wholeWordMatch(ensureDocumentModel(doc), match.range);
}

function wholeWordMatch(model: { getLineContent(line: number): string }, range: monaco.IRange) {
  return wholeWordBounds(model.getLineContent(range.startLineNumber), range.startColumn - 1,
    range.endColumn - 1, model.getLineContent(range.endLineNumber));
}

function wholeWordBounds(line: string, start: number, end: number, endLine = line) {
  const before = Array.from(line.slice(Math.max(0, start - 2), start)).at(-1) ?? "";
  const after = Array.from(endLine.slice(end, end + 2))[0] ?? "";
  return !isWordChar(before) && !isWordChar(after);
}

function activeSearchSelectionRange(doc: OpenDocument) {
  if (doc.id !== activeDocument().id) return null;
  if (currentSearchSelectionDocumentId === doc.id) return currentSearchSelection?.getRange(0) ?? null;
  const selection = editor.getSelection();
  if (!selection || selection.isEmpty()) return null;
  return selection;
}

function captureCurrentSearchSelection() {
  const selection = editor.getSelection();
  currentSearchSelection ??= editor.createDecorationsCollection();
  currentSearchSelectionDocumentId = activeDocument().id;
  currentSearchSelection.set(selection && !selection.isEmpty() ? [{ range: selection, options: {} }] : []);
}

function rangeContainsRange(outer: monaco.IRange, inner: monaco.IRange) {
  return (
    comparePosition(inner.startLineNumber, inner.startColumn, outer.startLineNumber, outer.startColumn) >= 0 &&
    comparePosition(inner.endLineNumber, inner.endColumn, outer.endLineNumber, outer.endColumn) <= 0
  );
}

function comparePosition(lineA: number, columnA: number, lineB: number, columnB: number) {
  if (lineA !== lineB) return lineA - lineB;
  return columnA - columnB;
}

function selectionSignature() {
  if (!($("searchSelectionInput") as HTMLInputElement).checked) return "all";
  if (isMarkdownWysiwygActive() && markdownEditor) return markdownEditor.searchSelectionSignature();
  const selection = activeSearchSelectionRange(activeDocument());
  if (!selection) return "empty-selection";
  return [
    selection.startLineNumber,
    selection.startColumn,
    selection.endLineNumber,
    selection.endColumn,
  ].join(":");
}

function isWordChar(value: string) {
  return /^[\p{L}\p{N}_]$/u.test(value);
}

function focusMonacoFind(query: string) {
  const controller = editor.getContribution("editor.contrib.findController") as unknown as {
    getState?: () => { change: (value: Record<string, unknown>, moveCursor: boolean) => void };
    start?: (options: Record<string, unknown>) => void;
  };
  controller?.getState?.().change(
    {
      searchString: editorSearchQuery(query),
      isRegex: getSearchMode() === "regex",
      matchCase: ($("matchCaseInput") as HTMLInputElement).checked,
      wholeWord: ($("wholeWordInput") as HTMLInputElement).checked,
    },
    false,
  );
  editor.trigger("find", "actions.find", null);
}

function replacementForMatch(matched: string, query: string, replacement: string, source = matched, start = 0, lineText?: string, column = 1) {
  const mode = getSearchMode();
  if (mode === "extended") return translateExtended(replacement);
  if (mode !== "regex") return replacement;
  return regexReplacementAt(source, start, matched.replace(/\r\n/g, "\n"), query, replacement,
    ($("matchCaseInput") as HTMLInputElement).checked, lineText, column);
}

function getSearchMode(): SearchMode {
  const value = document.querySelector<HTMLInputElement>('input[name="searchMode"]:checked')?.value;
  if (value === "extended" || value === "regex") return value;
  return "literal";
}

function setSearchMode(mode: SearchMode) {
  const target = document.querySelector<HTMLInputElement>(`input[name="searchMode"][value="${mode}"]`);
  if (target) target.checked = true;
}

function editorSearchQuery(query: string) {
  return getSearchMode() === "extended" ? translateExtended(query) : query;
}

function translateExtended(input: string) {
  let out = "";
  for (let index = 0; index < input.length; index += 1) {
    const ch = input[index];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = input[index + 1];
    if (next === undefined) {
      out += "\\";
    } else if (next === "n") {
      out += "\n";
      index += 1;
    } else if (next === "r") {
      out += "\r";
      index += 1;
    } else if (next === "t") {
      out += "\t";
      index += 1;
    } else if (next === "0") {
      out += "\0";
      index += 1;
    } else if (next === "\\") {
      out += "\\";
      index += 1;
    } else {
      out += `\\${next}`;
      index += 1;
    }
  }
  return out;
}

function commitSearchHistory() {
  const query = ($("findInput") as HTMLInputElement).value.trim();
  if (!query) return;
  state.searchHistory = [query, ...state.searchHistory.filter((item) => item !== query)].slice(0, 30);
  renderHistoryLists();
  scheduleSessionSave();
}

function commitReplaceHistory() {
  const replacement = ($("replaceInput") as HTMLInputElement).value;
  if (!replacement) return;
  state.replaceHistory = [replacement, ...state.replaceHistory.filter((item) => item !== replacement)].slice(0, 30);
  renderHistoryLists();
  scheduleSessionSave();
}

function favoriteCurrentSearch() {
  const query = ($("findInput") as HTMLInputElement).value.trim();
  if (!query) return;
  state.searchFavorites = [query, ...state.searchFavorites.filter((item) => item !== query)].slice(0, 30);
  renderHistoryLists();
  scheduleSessionSave();
  log(`已收藏搜索：${query}`);
}

function clearSearchFavorites() {
  state.searchFavorites = [];
  renderHistoryLists();
  scheduleSessionSave();
}

function clearSearchReplaceHistory() {
  state.searchHistory = [];
  state.replaceHistory = [];
  renderHistoryLists();
  scheduleSessionSave();
}

function currentThemeMode(): ThemeMode {
  return state.darkMode ? "dark" : "light";
}

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function readInitialThemePreference(): ThemePreference {
  const hinted = document.documentElement.dataset.themePreference;
  if (isThemePreference(hinted)) return hinted;
  try {
    const stored = localStorage.getItem(THEME_PREFERENCE_KEY);
    if (isThemePreference(stored)) return stored;
  } catch {}
  return "system";
}

function resolveThemeDark(preference: ThemePreference) {
  return preference === "dark" || (preference === "system" && SYSTEM_THEME_QUERY.matches);
}

function persistThemePreference() {
  try {
    localStorage.setItem(THEME_PREFERENCE_KEY, state.themePreference);
  } catch {}
}

function syncDocumentThemeState() {
  document.body.classList.toggle("dark", state.darkMode);
  document.documentElement.classList.toggle("startup-dark", state.darkMode);
  document.documentElement.dataset.themePreference = state.themePreference;
  document.documentElement.style.colorScheme = state.darkMode ? "dark" : "light";
}

function resolvedThemePalette(mode: ThemeMode): ThemePalette {
  return resolveThemePalette(mode, state.themeOverrides);
}

function applyThemePalette() {
  const palette = resolvedThemePalette(currentThemeMode());
  document.body.dataset.customTheme = String(Object.keys(state.themeOverrides[currentThemeMode()]).length > 0);
  const style = document.body.style;
  style.setProperty("--bg", palette.background);
  style.setProperty("--surface", palette.surface);
  style.setProperty("--input-surface", palette.input);
  style.setProperty("--editor", palette.editor);
  style.setProperty("--text", palette.text);
  style.setProperty("--primary", palette.accent);
}

function renderThemePresets() {
  const mode = currentThemeMode();
  const container = $("settingsThemePresets");
  if (container.dataset.mode !== mode) {
    container.dataset.mode = mode;
    container.replaceChildren(...THEME_PRESETS.filter((preset) => preset.mode === mode).map((preset) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "theme-preset-card";
      button.dataset.themePreset = preset.id;
      button.innerHTML = `<span class="theme-preset-swatches" aria-hidden="true"><i></i><i></i><i></i></span><strong>${preset.name}</strong><small>${preset.description}</small><em aria-hidden="true">当前</em>`;
      const swatches = button.querySelectorAll<HTMLElement>("i");
      [preset.palette.editor, preset.palette.text, preset.palette.accent].forEach((color, index) => {
        swatches[index].style.backgroundColor = color;
      });
      return button;
    }));
  }
  const selected = matchingThemePreset(mode, resolvedThemePalette(mode));
  container.querySelectorAll<HTMLButtonElement>("[data-theme-preset]").forEach((button) => {
    const active = button.dataset.themePreset === selected?.id;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const modeLabel = mode === "dark" ? "深色" : "亮色";
  $("settingsThemePresetStatus").textContent = `当前${modeLabel}配色：${selected?.name ?? "自定义"}。亮色与深色分别保存，跟随系统时自动切换。`;
}

function applyShellFontSettings() {
  const shellFont = resolveShellFontStack();
  const shellFontSize = `${state.shellFontSize}px`;
  document.documentElement.style.setProperty("--font", shellFont);
  document.documentElement.style.setProperty("--ui-font-size", shellFontSize);
  document.body.style.setProperty("--font", shellFont);
  document.body.style.setProperty("--ui-font-size", shellFontSize);
}

function resolveShellFontStack() {
  if (state.shellFontMode === "custom") {
    return normalizeFontStack(state.shellFontCustom, SHELL_FONT_STACKS[DEFAULT_SHELL_FONT_PRESET]);
  }
  if (state.shellFontPreset === "system" && isMacOSRuntime) return MACOS_SYSTEM_FONT_STACK;
  return SHELL_FONT_STACKS[state.shellFontPreset] ?? SHELL_FONT_STACKS[DEFAULT_SHELL_FONT_PRESET];
}

function resolveEditorFontStack() {
  if (state.editorFontMode === "custom") {
    return normalizeFontStack(state.editorFontCustom, EDITOR_FONT_STACKS[DEFAULT_EDITOR_FONT_PRESET]);
  }
  return EDITOR_FONT_STACKS[state.editorFontPreset] ?? EDITOR_FONT_STACKS[DEFAULT_EDITOR_FONT_PRESET];
}

function editorLineHeight() {
  return Math.round(state.fontSize * 1.64);
}

function normalizeFontStack(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
}

function normalizeKeybindingOverrides(value: unknown): KeybindingOverrides {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const normalized: KeybindingOverrides = {};
  for (const [commandId, binding] of Object.entries(value)) {
    if (binding === null) normalized[commandId] = null;
    else if (typeof binding === "string" && binding.trim()) normalized[commandId] = normalizeBinding(binding);
  }
  return normalized;
}

function normalizeBookmarkSnapshot(value: unknown): Record<string, number[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, lines]) => {
    if (!Array.isArray(lines)) return [];
    const normalized = [...new Set(lines.filter((line): line is number => Number.isInteger(line) && line > 0))]
      .sort((a, b) => a - b);
    return normalized.length > 0 ? [[key, normalized]] : [];
  }));
}

function isShellFontPreset(value: unknown): value is ShellFontPreset {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(SHELL_FONT_STACKS, value);
}

function isEditorFontPreset(value: unknown): value is EditorFontPreset {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(EDITOR_FONT_STACKS, value);
}

function normalizeFontMode(value: unknown, fallback: FontMode): FontMode {
  return value === "preset" || value === "custom" ? value : fallback;
}

function applyEditorPerformanceProfile(doc: OpenDocument, target = editor) {
  const large = doc.largeFile || doc.fileSize > 2 * 1024 * 1024;
  const editorFont = resolveEditorFontStack();
  document.documentElement.style.setProperty("--editor-font", editorFont);
  document.documentElement.style.setProperty("--editor-font-size", `${state.fontSize}px`);
  target.updateOptions({
    readOnly: editorBusyDepth > 0 || closingEditorsLocked || doc.readOnly || isReadingDocument(doc),
    lineNumbers: doc.paged ? (line => String((pagedDocuments.get(doc.id)?.page?.startLine ?? 1)+line-1)) : "on",
    readOnlyMessage: { value: doc.readOnlyReason || "当前文档只读" },
    minimap: { enabled: !large && state.minimap },
    wordWrap: !large && state.wordWrap ? "on" : "off",
    cursorSmoothCaretAnimation: state.smoothCaretAnimation ? "on" : "off",
    renderWhitespace: large ? "none" : state.renderWhitespace,
    fontFamily: editorFont,
    fontSize: state.fontSize,
    lineHeight: editorLineHeight(),
    contextmenu: !doc.paged,
    folding: !large,
    links: !large,
    // Keep current-word occurrences available for large documents too. The
    // heavier selection and suggestion features remain disabled below.
    occurrencesHighlight: "singleFile",
    selectionHighlight: !large,
    renderLineHighlight: large ? "none" : "line",
    quickSuggestions: large ? false : { other: true, comments: false, strings: false },
    wordBasedSuggestions: large ? "off" : "currentDocument",
    suggestOnTriggerCharacters: !large,
  });
  if (target === editor) {
    markdownEditor?.updateAppearance(state.darkMode, state.fontSize, editorFont);
    markdownEditor?.setReadOnly(editorBusyDepth > 0 || doc.readOnly || isReadingDocument(doc));
  }
}

function markdownSearchOptions(): MarkdownSearchOptions {
  return {
    matchCase: ($("matchCaseInput") as HTMLInputElement).checked,
    wholeWord: ($("wholeWordInput") as HTMLInputElement).checked,
    regex: getSearchMode() === "regex",
    selectionOnly: ($("searchSelectionInput") as HTMLInputElement).checked,
  };
}

function renderAll({ savedDocumentId }: { savedDocumentId?: number } = {}) {
  renderPagedDocumentControls();
  renderMenus();
  renderWorkspace();
  renderChrome();
  renderMarkdownSurface();
  renderSearchDecorations();
  renderHistoryLists();
  renderRightSidebar();
  renderBookmarkDecorations();
  renderAnalyseBookmarkDecorations();
  requestEditorLayout();
  if (savedDocumentId !== undefined) {
    const savedTab = $("tabs").querySelector<HTMLElement>(`.tab[data-document-id="${savedDocumentId}"]`);
    triggerTransientClass(savedTab, "save-pulse", 260);
    triggerTransientClass($("saveButton"), "save-pulse", 260);
  }
}

function bindMarkdownPreviewResize() {
  const handle = $("markdownPreviewResize");
  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const area = $<HTMLElement>("editorArea");
    const areaRect = area.getBoundingClientRect();
    const resize: HorizontalResizeState = {
      pointerId: event.pointerId,
      frameId: 0,
      latestClientX: event.clientX,
      anchorX: areaRect.right,
      maxWidth: Math.max(280, area.clientWidth - 288),
    };
    markdownPreviewResizeState = resize;
    document.body.classList.add("resizing-markdown-preview");
    event.preventDefault();

    const applyResize = (clientX: number) => {
      setMarkdownPreviewWidth(resize.anchorX - clientX, resize.maxWidth, true);
    };
    const moveResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      scheduleHorizontalResize(resize, pointerEvent.clientX, applyResize);
    };
    const stopResize = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== resize.pointerId) return;
      flushHorizontalResize(
        resize,
        pointerEvent.type === "pointerup" ? pointerEvent.clientX : resize.latestClientX,
        applyResize,
      );
      markdownPreviewResizeState = null;
      document.body.classList.remove("resizing-markdown-preview");
      window.removeEventListener("pointermove", moveResize);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
      applyMarkdownPreviewWidth(false, resize.maxWidth);
      scheduleSessionSave();
    };
    window.addEventListener("pointermove", moveResize);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const current = currentMarkdownPreviewWidth();
    setMarkdownPreviewWidth(current + (event.key === "ArrowLeft" ? 20 : -20));
    scheduleSessionSave();
  });
  handle.addEventListener("dblclick", () => {
    state.markdownPreviewWidth = 0;
    applyMarkdownPreviewWidth();
    scheduleSessionSave();
  });
  window.addEventListener("resize", () => applyMarkdownPreviewWidth());
}

function setMarkdownPreviewWidth(width: number, maxWidth?: number, fast = false) {
  const minWidth = 280;
  const resolvedMaxWidth = maxWidth ?? Math.max(minWidth, $<HTMLElement>("editorArea").clientWidth - minWidth - 8);
  state.markdownPreviewWidth = Math.min(resolvedMaxWidth, Math.max(minWidth, Math.round(width)));
  applyMarkdownPreviewWidth(fast, resolvedMaxWidth);
}

function applyMarkdownPreviewWidth(fast = false, maxWidth?: number) {
  const area = $<HTMLElement>("editorArea");
  const resolvedMaxWidth = maxWidth ?? Math.max(280, area.clientWidth - 288);
  if (state.markdownPreviewWidth > 0) {
    const minWidth = 280;
    state.markdownPreviewWidth = Math.min(resolvedMaxWidth, Math.max(minWidth, state.markdownPreviewWidth));
    area.style.setProperty("--markdown-preview-width", `${state.markdownPreviewWidth}px`);
  } else {
    area.style.removeProperty("--markdown-preview-width");
  }
  const handle = $("markdownPreviewResize");
  handle.setAttribute("aria-valuemax", String(resolvedMaxWidth));
  handle.setAttribute("aria-valuenow", String(Math.round(state.markdownPreviewWidth || currentMarkdownPreviewWidth())));
  requestEditorLayout(!fast);
}

function currentMarkdownPreviewWidth() {
  if (state.markdownPreviewWidth > 0) return state.markdownPreviewWidth;
  return $("markdownPreview").getBoundingClientRect().width || $<HTMLElement>("editorArea").clientWidth * 0.42;
}

function renderTabs() {
  const structureSignature = JSON.stringify(
    state.documents.map((item) => ({
      dirty: item.dirty,
      id: item.id,
      language: item.language,
      path: item.path,
      title: item.title,
    })),
  );
  const signature = `${state.activeId}\u0000${structureSignature}`;
  if (signature === renderedTabsSignature) return;
  renderedTabsSignature = signature;

  const tabs = $("tabs");
  if (structureSignature === renderedTabsStructureSignature && tabs.childElementCount === state.documents.length) {
    const activeKey = String(state.activeId);
    for (let i = 0; i < tabs.children.length; i += 1) {
      const tab = tabs.children[i] as HTMLElement;
      const active = tab.dataset.documentId === activeKey;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    revealActiveTab();
    return;
  }
  renderedTabsStructureSignature = structureSignature;

  const previousScrollLeft = tabs.scrollLeft;
  const moved = tabs.childElementCount > state.documents.length ||
    (tabs.childElementCount === state.documents.length &&
      state.documents.some((doc, index) => (tabs.children[index] as HTMLElement).dataset.documentId !== String(doc.id)));
  const before = moved && !prefersReducedMotion() ? captureTabRects(tabs) : null;
  tabs.innerHTML = "";
  for (const item of state.documents) {
    const active = item.id === state.activeId;
    const tab = document.createElement("div");
    tab.className = `tab ${active ? "active" : ""}`;
    tab.classList.toggle("is-dirty", item.dirty);
    tab.dataset.documentId = String(item.id);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(active));
    tab.setAttribute("aria-grabbed", "false");
    tab.tabIndex = active ? 0 : -1;
    tab.draggable = true;
    tab.title = item.path || item.title;
    const icon = document.createElement("span");
    icon.className = "tab-icon-wrap";
    icon.innerHTML = documentTabIcon(item);
    const title = document.createElement("span");
    title.className = "tab-title";
    title.textContent = item.title;
    const close = document.createElement("button");
    close.className = "tab-close";
    close.type = "button";
    close.draggable = false;
    close.title = `关闭 ${item.title}`;
    close.setAttribute("aria-label", `关闭 ${item.title}`);
    close.innerHTML = iconSvg("X");
    close.addEventListener("click", (event) => {
      event.stopPropagation();
      void closeDocument(item.id);
    });
    tab.addEventListener("click", () => activateDocument(item.id));
    tab.addEventListener("dragstart", (event) => {
      if ((event.target as HTMLElement).closest(".tab-close")) {
        event.preventDefault();
        return;
      }
      draggedTabDocumentId = item.id;
      tab.setAttribute("aria-grabbed", "true");
      event.dataTransfer?.setData("text/plain", String(item.id));
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
      window.requestAnimationFrame(() => tab.classList.add("dragging"));
    });
    tab.addEventListener("dragover", (event) => {
      if (draggedTabDocumentId === null || draggedTabDocumentId === item.id) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      clearTabDropIndicators();
      const rect = tab.getBoundingClientRect();
      const placeAfter = shouldPlaceTabAfter(draggedTabDocumentId, item.id, event.clientX, rect);
      tab.classList.add(placeAfter ? "drop-after" : "drop-before");
    });
    tab.addEventListener("dragleave", (event) => {
      const relatedTarget = event.relatedTarget;
      if (relatedTarget instanceof Node && tab.contains(relatedTarget)) return;
      tab.classList.remove("drop-before", "drop-after");
    });
    tab.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const sourceId = draggedTabDocumentId;
      const rect = tab.getBoundingClientRect();
      const placeAfter = sourceId !== null && shouldPlaceTabAfter(sourceId, item.id, event.clientX, rect);
      finishTabDrag();
      if (sourceId !== null) reorderDocumentTabs(sourceId, item.id, placeAfter);
    });
    tab.addEventListener("dragend", finishTabDrag);
    tab.addEventListener("mousedown", (event) => {
      if (event.button === 1) event.preventDefault();
    });
    tab.addEventListener("auxclick", (event) => {
      if (event.button !== 1) return;
      event.preventDefault();
      event.stopPropagation();
      void closeDocument(item.id);
    });
    tab.addEventListener("contextmenu", (event) => openTabMenu(item.id, event));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      activateDocument(item.id);
    });
    tab.append(icon, title);
    if (item.dirty) {
      const dirty = document.createElement("span");
      dirty.className = "tab-dirty-dot";
      dirty.title = "未保存";
      tab.appendChild(dirty);
    }
    tab.appendChild(close);
    tabs.appendChild(tab);
  }
  tabs.scrollLeft = previousScrollLeft;
  if (before) playTabFlip(tabs, before);
  revealActiveTab();
}

function clearTabDropIndicators() {
  $("tabs").querySelectorAll(".drop-before, .drop-after").forEach((tab) => {
    tab.classList.remove("drop-before", "drop-after");
  });
}

function finishTabDrag() {
  draggedTabDocumentId = null;
  clearTabDropIndicators();
  $("tabs").querySelectorAll<HTMLElement>(".tab").forEach((tab) => {
    tab.classList.remove("dragging");
    tab.setAttribute("aria-grabbed", "false");
  });
}

function shouldPlaceTabAfter(sourceId: number, targetId: number, clientX: number, rect: DOMRect) {
  const midpoint = rect.left + rect.width / 2;
  if (Math.abs(clientX - midpoint) > 4) return clientX > midpoint;
  const sourceIndex = state.documents.findIndex((doc) => doc.id === sourceId);
  const targetIndex = state.documents.findIndex((doc) => doc.id === targetId);
  return sourceIndex >= 0 && targetIndex >= 0 && sourceIndex < targetIndex;
}

function reorderDocumentTabs(sourceId: number, targetId: number, placeAfter: boolean) {
  if (sourceId === targetId) return;
  const sourceIndex = state.documents.findIndex((doc) => doc.id === sourceId);
  if (sourceIndex < 0) return;
  const [source] = state.documents.splice(sourceIndex, 1);
  const targetIndex = state.documents.findIndex((doc) => doc.id === targetId);
  if (targetIndex < 0) {
    state.documents.splice(sourceIndex, 0, source);
    return;
  }
  state.documents.splice(targetIndex + (placeAfter ? 1 : 0), 0, source);
  renderTabs();
  scheduleSessionSave();
}

function renderChrome() {
  const doc = commandDocument();
  const sideDoc = state.documents.find((item) => item.id === sideDocumentId);
  if (sideEditor && sideDoc) sideEditor.updateOptions({ readOnly: closingEditorsLocked || editorBusyDepth > 0 || sideDoc.readOnly || isReadingDocument(sideDoc) });
  setButtonLabel("wordWrapButton", "自动换行", `自动换行 ${state.wordWrap ? "已开启" : "已关闭"}`);
  $("wordWrapButton").classList.toggle("state-on", state.wordWrap);
  $("wordWrapButton").setAttribute("aria-pressed", String(state.wordWrap));
  setButtonLabel("languageButton", languageLabel(doc.language), `语言 ${languageLabel(doc.language)}`);
  setButtonLabel("encodingButton", doc.encoding, `编码 ${doc.encoding}`);
  $("encodingNotice").textContent = `${doc.encodingStatus} ${doc.encoding}`;
  setButtonLabel("lineEndingButton", doc.lineEnding || "LF", `行尾 ${doc.lineEnding || "LF"}`);
  const markdownDocument = !isSideEditorActive() && isMarkdownLikeDocument(doc);
  const previousMode = activeMarkdownMode();
  markdownModeControl.classList.toggle("hidden", !markdownDocument);
  $<HTMLButtonElement>("markdownBackButton").disabled = markdownNavigating || !markdownNavigation.canBack;
  $<HTMLButtonElement>("markdownForwardButton").disabled = markdownNavigating || !markdownNavigation.canForward;
  document.querySelectorAll<HTMLButtonElement>("[data-markdown-mode]").forEach((button) => {
    const active = markdownDocument && button.dataset.markdownMode === doc.markdownEditMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (previousMode !== activeMarkdownMode()) requestAnimationFrame(syncMarkdownModeIndicator);
  $<HTMLButtonElement>("saveButton").disabled = doc.readOnly || (Boolean(doc.path) && !doc.dirty);
  $<HTMLButtonElement>("saveAsButton").disabled = doc.readOnly;
  $<HTMLButtonElement>("saveAllButton").disabled = !state.documents.some((item) => item.dirty && !item.readOnly);
  $<HTMLButtonElement>("printButton").disabled = !markdownDocument;
  $<HTMLButtonElement>("uppercaseButton").disabled = doc.readOnly || isReadingDocument(doc);
  $<HTMLButtonElement>("lowercaseButton").disabled = doc.readOnly || isReadingDocument(doc);
  $<HTMLButtonElement>("menuSaveButton").disabled = $<HTMLButtonElement>("saveButton").disabled;
  $<HTMLButtonElement>("menuSaveAsButton").disabled = $<HTMLButtonElement>("saveAsButton").disabled;
  $<HTMLButtonElement>("menuSaveAllButton").disabled = $<HTMLButtonElement>("saveAllButton").disabled;
  $<HTMLButtonElement>("menuExportPdfButton").disabled = !markdownDocument;
  $<HTMLButtonElement>("menuPrintButton").disabled = !markdownDocument;
  $<HTMLButtonElement>("menuUppercaseButton").disabled = doc.readOnly || isReadingDocument(doc);
  $<HTMLButtonElement>("menuLowercaseButton").disabled = doc.readOnly || isReadingDocument(doc);
  const formattingDisabled = doc.readOnly || isReadingDocument(doc) || (!isSideEditorActive() && isMarkdownWysiwygActive(doc));
  $<HTMLButtonElement>("formatDocumentButton").disabled = formattingDisabled;
  $<HTMLButtonElement>("menuFormatDocumentButton").disabled = formattingDisabled;
  $<HTMLButtonElement>("menuOptimizeSpacingButton").disabled = !canOptimizeTextSpacing(doc);
  ["menuMarkdownWysiwygButton", "menuMarkdownSplitButton", "menuMarkdownSourceButton"].forEach((id) => {
    $<HTMLButtonElement>(id).disabled = !markdownDocument;
  });
  $<HTMLButtonElement>("menuCloseWorkspaceButton").disabled = !state.workspace;
  $("menuOutlineButton").classList.toggle("hidden", !isMarkdownLikeDocument(doc));
  $("menuWordWrapButton").classList.toggle("active", state.wordWrap);
  ["wysiwyg", "split", "source"].forEach((mode) => {
    const button = $<HTMLButtonElement>(`menuMarkdown${mode[0].toUpperCase()}${mode.slice(1)}Button`);
    const active = markdownDocument && doc.markdownEditMode === mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-checked", String(active));
  });
  setThemeButton();

  renderTabs();

  renderDocumentStatus(doc);
  renderShortcutHints();
}

function workspaceSearchMessage() {
  switch (state.workspaceSearchStatus) {
    case "searching": return "正在搜索文件";
    case "previewing": return "正在生成替换预览";
    case "applying": return "正在写入替换";
    default: return "";
  }
}

function renderBusyStatus(completed?: boolean) {
  const message = state.busyMessage || workspaceSearchMessage();
  if (message || state.keybindingHint || completed !== undefined) {
    window.clearTimeout(busyDoneTimer);
    busyDoneTimer = 0;
  }
  if (completed && !message && !state.keybindingHint) {
    busyDoneTimer = window.setTimeout(() => {
      busyDoneTimer = 0;
      renderBusyStatus();
    }, 600);
  }
  // Cursor updates must not restart an animation or repeat the live announcement.
  const content = message
    ? `<span class="busy-pill">${semanticScanBarsSvg()}${escapeHtml(message)}</span>`
    : busyDoneTimer
      ? `<span class="busy-pill is-done">${semanticCheckmarkSvg()}已完成</span>`
      : state.keybindingHint ? `<span class="keybinding-hint">${escapeHtml(state.keybindingHint)}</span>` : "";
  if (content === renderedBusyContent) return;
  renderedBusyContent = content;
  $("statusBusy").innerHTML = content;
}

function renderDocumentStatus(doc = commandDocument()) {
  renderBusyStatus();
  $("statusDocumentState").textContent = [doc.readOnly ? "只读" : doc.saving ? "正在保存" : doc.dirty ? "未保存" : "", doc.encodingStatus]
    .filter(Boolean)
    .join(" · ");
  $("statusRight").innerHTML = [
    cursorLabel(doc),
    `${documentLineCount(doc)} 行${doc.paged ? "（当前窗口）" : ""}`,
    `${documentValueLength(doc)} 字符${doc.paged ? "（当前窗口）" : ""}`,
    `${formatBytes(doc.fileSize)}`,
    writingStatisticsLabel(doc),
  ].filter(Boolean).map((item) => `<span>${item}</span>`).join(`<span class="dot"></span>`);
}

function cursorLabel(doc: OpenDocument) {
  const position = commandEditor().getPosition() ?? { lineNumber: 1, column: 1 };
  const page = doc.paged ? pagedDocuments.get(doc.id)?.page : undefined;
  const sourceLine = position.lineNumber + (page?.startLine ?? 1) - 1;
  const sourceColumn = position.column + (position.lineNumber === 1 ? (page?.startColumn ?? 1) - 1 : 0);
  return `第 ${sourceLine} 行，第 ${sourceColumn} 列`;
}

let cursorFrame = 0;
let selectionStatusTimer = 0;
function scheduleCursorStatus() {
  if (!cursorFrame) cursorFrame = requestAnimationFrame(() => { cursorFrame = 0; renderCursorPosition(); });
  window.clearTimeout(selectionStatusTimer);
  selectionStatusTimer = window.setTimeout(() => renderDocumentStatus(), 120);
}

function renderCursorPosition() {
  const label = $("statusRight").firstElementChild;
  if (label) label.textContent = cursorLabel(commandDocument());
}

function commandElementIds(): Record<string, string> {
  return {
  newButton: "file.new",
  openButton: "file.open",
  workspaceButton: "file.openFolder",
  settingsButton: "view.openSettings",
  saveButton: "file.save",
  saveAsButton: "file.saveAs",
  saveAllButton: "file.saveAll",
  printButton: "file.exportPdf",
  undoButton: "edit.undo",
  redoButton: "edit.redo",
  uppercaseButton: "edit.uppercase",
  lowercaseButton: "edit.lowercase",
  formatDocumentButton: "editor.formatDocument",
  findButton: "search.find",
  analyseButton: "analyse.togglePanel",
  replaceButton: "search.replace",
  goToLineButton: "navigation.goToLine",
  commandButton: "navigation.commandPalette",
  findRailButton: "search.workspaceFind",
  menuNewButton: "file.new",
  menuNewMarkdownButton: "file.newMarkdown",
  menuOpenButton: "file.open",
  menuRecentButton: "file.openRecent",
  menuWorkspaceButton: "file.openFolder",
  menuCloseWorkspaceButton: "workspace.close",
  menuSaveButton: "file.save",
  menuSaveAsButton: "file.saveAs",
  menuSaveAllButton: "file.saveAll",
  menuExportPdfButton: "file.exportPdf",
  menuPrintButton: "file.print",
  menuCloseButton: "file.close",
  menuUndoButton: "edit.undo",
  menuRedoButton: "edit.redo",
  menuUppercaseButton: "edit.uppercase",
  menuLowercaseButton: "edit.lowercase",
  menuFormatDocumentButton: "editor.formatDocument",
  menuOptimizeSpacingButton: "edit.optimizeSpacing",
  menuSelectAllButton: "edit.selectAll",
  menuFindButton: "search.find",
  menuReplaceButton: "search.replace",
  menuFindWorkspaceButton: "search.workspaceFind",
  menuReplaceWorkspaceButton: "search.workspaceReplace",
  menuGoToLineButton: "navigation.goToLine",
  menuCommandButton: "navigation.commandPalette",
  menuWordWrapButton: "view.toggleWordWrap",
  menuOutlineButton: "markdown.outline",
  tabSaveButton: "file.save",
  tabSaveAsButton: "file.saveAs",
  tabCloseButton: "file.close",
  tabCloseOthersButton: "tabs.closeOthers",
  tabCloseLeftButton: "tabs.closeLeft",
  tabCloseRightButton: "tabs.closeRight",
  tabCloseSavedButton: "tabs.closeSaved",
  };
}

function renderShortcutHints() {
  for (const [elementId, commandId] of Object.entries(commandElementIds())) {
    const element = document.getElementById(elementId) as HTMLButtonElement | null;
    const item = appCommands.get(commandId);
    if (!element || !item) continue;
    const binding = activeCommandBindings(commandId)[0] ?? "";
    const label = binding ? bindingLabel(binding) : "";
    const small = element.querySelector("small");
    if (small) small.textContent = label;
    element.title = label ? `${item.title} ${label}` : item.title;
    element.setAttribute("aria-label", element.title);
    if (binding && !binding.includes(" ")) element.setAttribute("aria-keyshortcuts", ariaKeyShortcut(binding));
    else element.removeAttribute("aria-keyshortcuts");
  }
  const markdownActions: Record<string, string> = {
    "format:strong": "markdown.bold",
    "format:em": "markdown.italic",
    "format:inline_code": "markdown.inlineCode",
    "format:link": "markdown.link",
    "paragraph:heading 1": "markdown.heading1",
    "paragraph:heading 2": "markdown.heading2",
    "paragraph:heading 3": "markdown.heading3",
    "paragraph:heading 4": "markdown.heading4",
    "paragraph:heading 5": "markdown.heading5",
    "paragraph:heading 6": "markdown.heading6",
    "paragraph:paragraph": "markdown.paragraph",
    "insert:image": "markdown.insertImage",
    "insert:table": "markdown.insertTable",
    "paragraph:pre": "markdown.codeBlock",
    "paragraph:mathblock": "markdown.mathBlock",
  };
  document.querySelectorAll<HTMLButtonElement>("[data-markdown-action]").forEach((button) => {
    const commandId = markdownActions[button.dataset.markdownAction ?? ""];
    if (!commandId) return;
    const binding = activeCommandBindings(commandId)[0] ?? "";
    const label = binding ? bindingLabel(binding) : "";
    const small = button.querySelector("small");
    if (small) small.textContent = label;
    const item = appCommands.get(commandId);
    if (item) button.title = label ? `${item.title} ${label}` : item.title;
  });
}

function renderWorkspace() {
  const workspace = $("workspace");
  const inWorkspaceMode = state.mode === "workspace" && !!state.workspace;
  workspace.classList.toggle("single-mode", !inWorkspaceMode);
  workspace.classList.toggle("workspace-mode", inWorkspaceMode);
  workspace.classList.toggle("panel-collapsed", inWorkspaceMode && !state.showDirectory);
  $("directoryToggle").classList.toggle("active", inWorkspaceMode && state.showDirectory);
  if (!state.workspace) {
    treeWindow?.dispose(); treeWindow = undefined;
    treeRowIndices.clear();
    renderedWorkspace = null;
    renderedCollapsedDirsSignature = "";
    $("tree").innerHTML = `<div class="empty">还没有打开目录，带水獭去看看吧</div>`;
    return;
  }
  $("workspaceTitle").textContent = state.workspace.name.toUpperCase();
  renderWorkspaceTree();
}

let treeWindow: ReturnType<typeof mountVirtualRows> | undefined;
let treeActive: HTMLElement | null = null;
const treeRowIndices = new globalThis.Map<string, number>();
function renderWorkspaceTree() {
  if (!state.workspace) return;
  const tree = $("tree");
  const signature = [...state.collapsedDirs].join("\u0000");
  if (renderedWorkspace !== state.workspace || renderedCollapsedDirsSignature !== signature) {
    treeWindow?.dispose();
    treeWindow = undefined;
    renderedWorkspace = state.workspace;
    renderedCollapsedDirsSignature = signature;
    const visible = visibleTreeItems(state.workspace.items);
    const rows: Array<{ item: TreeItemDto; empty: boolean }> = [];
    treeRowIndices.clear();
    visible.forEach((item, i) => {
      treeRowIndices.set(item.path, rows.length);
      rows.push({ item, empty: false });
      if (item.isDir && !state.collapsedDirs.has(item.path) && (!visible[i + 1] || visible[i + 1].depth <= item.depth)) rows.push({ item, empty: true });
    });
    if (rows.length === 0) tree.innerHTML = '<div class="empty compact">这个文件夹空空的</div>';
    else treeWindow = mountVirtualRows(tree, tree, () => rows.length, i => 27 * i, i => {
      const { item, empty } = rows[i];
      const node = document.createElement(empty ? "div" : "button");
      node.style.setProperty("--tree-depth", String(item.depth + Number(empty)));
      if (empty) { node.className = "tree-empty-row"; node.textContent = "这个文件夹空空的"; return node; }
      const expanded = item.isDir && !state.collapsedDirs.has(item.path);
      node.className = "tree-item " + (item.isDir ? "dir" : "file");
      node.dataset.path = item.path;
      node.innerHTML = (item.isDir ? treeChevron(expanded) : '<span class="tree-chevron spacer" aria-hidden="true"></span>')
        + treeEntryIcon(item, expanded) + `<span class="tree-name">${escapeHtml(item.name)}</span>`;
      if (!item.isDir && item.path === activeDocument()?.path) { node.classList.add("active"); treeActive = node; }
      return node;
    });
  }
  const path = activeDocument()?.path;
  if (!treeActive?.isConnected || treeActive.dataset.path !== path) {
    treeActive?.classList.remove("active");
    treeActive = path ? tree.querySelector<HTMLElement>(`.file[data-path="${CSS.escape(path)}"]`) : null;
    treeActive?.classList.add("active");
  }
}

function visibleTreeItems(items: TreeItemDto[]) {
  const visible: TreeItemDto[] = [];
  let collapsedDepth: number | null = null;
  for (const item of items) {
    if (collapsedDepth !== null && item.depth <= collapsedDepth) collapsedDepth = null;
    if (collapsedDepth !== null) continue;
    visible.push(item);
    if (item.isDir && state.collapsedDirs.has(item.path)) collapsedDepth = item.depth;
  }
  return visible;
}

function toggleDirectoryCollapse(path: string) {
  if (!path) return;
  if (state.collapsedDirs.has(path)) {
    const items = state.workspace?.items ?? [];
    const index = items.findIndex(item => item.path === path);
    if (index >= 0) for (let i = index + 1; i < items.length && items[i].depth > items[index].depth; i++) {
      if (items[i].isDir) state.collapsedDirs.add(items[i].path);
    }
    state.collapsedDirs.delete(path);
  } else {
    state.collapsedDirs.add(path);
  }
  renderWorkspaceTree();
  scheduleSessionSave();
}

function renderMenus() {
  if (!$("languageMenu").classList.contains("hidden")) {
    renderLanguageList(($("languageSearchInput") as HTMLInputElement).value);
  }
  if (!$("encodingMenu").classList.contains("hidden")) {
    renderEncodingList("useEncodingList", useEncoding);
    renderEncodingList("convertEncodingList", convertEncoding);
  }
  if (!$("lineEndingMenu").classList.contains("hidden")) {
    renderLineEndingList();
  }
  if (!$("settingsPage").classList.contains("hidden")) {
    renderSettingsMenu();
  }
  if (!$("recentMenu").classList.contains("hidden")) {
    renderRecentFiles();
  }
}

function renderLanguageList(filter = "") {
  const languageList = $("languageList");
  const query = filter.trim().toLowerCase();
  const current = commandDocument().language;
  const options = languageOptions().filter(([id, label, hint]) => {
    if (!query) return true;
    return `${id} ${label} ${hint}`.toLowerCase().includes(query);
  });
  if (options.length === 0) {
    languageList.innerHTML = `<div class="empty compact">没有匹配语言</div>`;
    return;
  }
  languageList.innerHTML = "";
  for (const [id, label, hint] of options) {
    const row = document.createElement("button");
    row.className = `menu-row ${id === current ? "active" : ""}`;
    row.title = label;
    row.innerHTML = `<span>${id === current ? "●" : ""}</span><strong>${label}</strong><small>${hint}</small>`;
    row.addEventListener("click", () => setLanguage(id));
    languageList.appendChild(row);
  }
}

function renderSettingsMenu() {
  syncWorkbenchSettings(state.workbench);
  if (state.settingsSection === "system" && !isWindowsRuntime) state.settingsSection = "appearance";
  const settingsOpen = !$("settingsPage").classList.contains("hidden");
  $("settingsButton").classList.toggle("active", settingsOpen);
  document.querySelectorAll<HTMLButtonElement>("[data-settings-section]").forEach((button) => {
    if (button.dataset.settingsSection === "system") button.classList.toggle("hidden", !isWindowsRuntime);
    button.classList.toggle("active", button.dataset.settingsSection === state.settingsSection);
  });
  document.querySelectorAll<HTMLElement>("[data-settings-panel]").forEach((panel) => {
    if (panel.dataset.settingsPanel === "system") panel.classList.toggle("hidden", !isWindowsRuntime);
    panel.classList.toggle("active", panel.dataset.settingsPanel === state.settingsSection);
  });
  $("settingsThemeSystem").classList.toggle("active", state.themePreference === "system");
  $("settingsThemeLight").classList.toggle("active", state.themePreference === "light");
  $("settingsThemeDark").classList.toggle("active", state.themePreference === "dark");
  renderThemePresets();
  const palette = resolvedThemePalette(currentThemeMode());
  for (const [key, id] of Object.entries(THEME_COLOR_CONTROLS) as Array<[ThemeColorKey, string]>) {
    $<HTMLInputElement>(id).value = palette[key];
  }
  $("settingsShellFontValue").textContent = `${state.shellFontSize} px`;
  $("settingsFontValue").textContent = `${state.fontSize} px`;
  $<HTMLInputElement>("settingsAutoSaveDelayInput").value = String(state.autoSaveDelaySeconds);
  setFontDropdownLabel("settingsShellFontModeLabel", FONT_MODE_LABELS[state.shellFontMode]);
  setFontDropdownLabel("settingsShellFontPresetLabel", SHELL_FONT_LABELS[state.shellFontPreset]);
  setFontDropdownLabel("settingsEditorFontModeLabel", FONT_MODE_LABELS[state.editorFontMode]);
  setFontDropdownLabel("settingsEditorFontPresetLabel", EDITOR_FONT_LABELS[state.editorFontPreset]);
  setFontMenuValue("settingsShellFontModeMenu", state.shellFontMode);
  setFontMenuValue("settingsShellFontPresetMenu", state.shellFontPreset);
  setFontMenuValue("settingsEditorFontModeMenu", state.editorFontMode);
  setFontMenuValue("settingsEditorFontPresetMenu", state.editorFontPreset);
  $("settingsShellFontPresetWrap").classList.toggle("hidden", state.shellFontMode !== "preset");
  $("settingsEditorFontPresetWrap").classList.toggle("hidden", state.editorFontMode !== "preset");
  setFontInputValue("settingsShellFontCustom", state.shellFontCustom, state.shellFontMode === "custom");
  setFontInputValue("settingsEditorFontCustom", state.editorFontCustom, state.editorFontMode === "custom");
  $("settingsWordWrapControl").setAttribute("aria-checked", String(state.wordWrap));
  $("settingsMinimapControl").setAttribute("aria-checked", String(state.minimap));
  $("settingsCaretAnimationControl").setAttribute("aria-checked", String(state.smoothCaretAnimation));
  setSegmentedValue("settingsWhitespaceControl", state.renderWhitespace);
  setSegmentedValue("settingsKeymapProfileControl", state.keymapProfile);
  setSegmentedValue("settingsMarkdownWidthControl", state.markdownContentWidth);
  setSegmentedValue("settingsMarkdownControl", state.defaultMarkdownEditMode);
  setSegmentedValue("settingsDoubleClickDocumentControl", state.doubleClickDocumentType);
  setSegmentedValue("settingsMissingFileControl", state.missingFileBehavior);
  setSegmentedValue("settingsModeControl", state.mode === "workspace" && state.workspace ? "workspace" : "single");
  renderAppUpdateStatus();
  $("keymapProfileDetail").textContent = keymapProfileDetail();
  renderSystemIntegrationControl(
    "settingsShellIntegrationDetail",
    "settingsShellIntegrationStatus",
    "settingsShellIntegrationButton",
    state.shellIntegration,
    state.shellIntegrationLoaded,
    state.shellIntegrationBusy,
  );
  renderSystemIntegrationControl(
    "settingsDefaultAppDetail",
    "settingsDefaultAppStatus",
    "settingsDefaultAppButton",
    state.defaultAppCandidate,
    state.defaultAppCandidateLoaded,
    state.defaultAppCandidateBusy,
  );
  if (state.settingsSection === "keybindings") renderKeybindingSettings();
  if (settingsOpen) window.requestAnimationFrame?.(syncSettingsIndicators);
}

function renderSystemIntegrationControl(
  detailId: string,
  statusId: string,
  buttonId: string,
  status: ShellIntegrationStatusDto,
  loaded: boolean,
  busy: boolean,
) {
  const statusElement = $(statusId);
  const button = $<HTMLButtonElement>(buttonId);
  $(detailId).textContent = status.detail;
  statusElement.textContent = !loaded
    ? "检测中"
    : busy
      ? "处理中"
      : status.supported
        ? status.enabled ? "已开启" : "未开启"
        : "不支持";
  statusElement.classList.toggle("enabled", status.enabled && !busy);
  statusElement.classList.toggle("unsupported", loaded && !status.supported);
  button.disabled = !loaded || busy || !status.supported;
  button.setAttribute("aria-checked", String(status.enabled));
  button.setAttribute("aria-busy", String(busy));
}

function setSegmentedValue(id: string, value: string) {
  $(id).querySelectorAll<HTMLButtonElement>("button[data-value]").forEach((button) => {
    button.classList.toggle("active", button.dataset.value === value);
    button.setAttribute("aria-pressed", String(button.dataset.value === value));
  });
}

function setFontDropdownLabel(id: string, value: string) {
  $(id).textContent = value;
}

function setFontMenuValue(id: string, value: string) {
  $(id).querySelectorAll<HTMLButtonElement>("button[data-value]").forEach((button) => {
    const current = button.dataset.value === value;
    button.classList.toggle("current", current);
    button.setAttribute("aria-checked", String(current));
  });
}

function setFontInputValue(id: string, value: string, active: boolean) {
  const input = $<HTMLInputElement>(id);
  input.classList.toggle("hidden", !active);
  if (document.activeElement !== input) {
    input.value = value;
  }
  input.classList.toggle("custom-active", active);
}

function renderRecentFiles() {
  const list = $("recentList");
  if (state.recentWorkspaces.length === 0 && state.recentFiles.length === 0) {
    list.innerHTML = `<div class="empty">还没有留下足迹，先打开一个文件吧</div>`;
    return;
  }
  list.innerHTML = "";
  if (state.recentWorkspaces.length > 0) {
    const title = document.createElement("div");
    title.className = "menu-section-title";
    title.textContent = "最近工作区";
    list.appendChild(title);
    for (const path of state.recentWorkspaces) {
      const row = document.createElement("button");
      row.className = "menu-row recent-workspace-row";
      row.innerHTML = `<span>${iconSvg("FolderTree")}</span><strong>${escapeHtml(fileNameFromPath(path))}</strong><small>${escapeHtml(path)}</small>`;
      row.addEventListener("click", () => {
        closeMenus();
        void openWorkspacePath(path);
      });
      list.appendChild(row);
    }
  }
  if (state.recentFiles.length > 0) {
    const title = document.createElement("div");
    title.className = "menu-section-title";
    title.textContent = "最近文件";
    list.appendChild(title);
  }
  for (const path of state.recentFiles) {
    const row = document.createElement("button");
    row.className = "menu-row";
    row.innerHTML = `<span>${iconSvg("FileText")}</span><strong>${escapeHtml(fileNameFromPath(path))}</strong><small>${escapeHtml(path)}</small>`;
    row.addEventListener("click", () => {
      closeMenus();
      void openPath(path, true);
    });
    list.appendChild(row);
  }
}

function renderHistoryLists() {
  renderSearchHistory("find");
  renderSearchHistory("replace");
  renderCurrentFindHistory();
}

function searchHistoryConfig(field: "find" | "replace") {
  return field === "find"
    ? {
        input: $<HTMLInputElement>("findInput"),
        button: $<HTMLButtonElement>("findHistoryButton"),
        menu: $("findHistoryMenu"),
        history: state.searchHistory,
        empty: "暂无搜索历史",
      }
    : {
        input: $<HTMLInputElement>("replaceInput"),
        button: $<HTMLButtonElement>("replaceHistoryButton"),
        menu: $("replaceHistoryMenu"),
        history: state.replaceHistory,
        empty: "暂无替换历史",
      };
}

function renderSearchHistory(field: "find" | "replace") {
  const { menu, history, empty } = searchHistoryConfig(field);
  menu.innerHTML = "";
  const items = history.slice(0, 12);
  if (items.length === 0) {
    const placeholder = document.createElement("div");
    placeholder.className = "search-history-empty";
    placeholder.textContent = empty;
    menu.appendChild(placeholder);
    if (searchHistoryField === field) searchHistoryActiveIndex = -1;
    return;
  }
  if (searchHistoryField === field && searchHistoryActiveIndex >= items.length) {
    searchHistoryActiveIndex = items.length - 1;
  }
  items.forEach((value, index) => {
    const button = document.createElement("button");
    const active = searchHistoryField === field && index === searchHistoryActiveIndex;
    button.type = "button";
    button.className = "search-history-item";
    button.dataset.historyIndex = String(index);
    button.setAttribute("role", "option");
    button.setAttribute("aria-selected", String(active));
    button.classList.toggle("active", active);
    button.textContent = value;
    button.title = value;
    button.addEventListener("click", () => applySearchHistory(field, value));
    menu.appendChild(button);
  });
}

function openSearchHistory(field: "find" | "replace") {
  closeSearchHistory();
  searchHistoryField = field;
  searchHistoryActiveIndex = -1;
  renderSearchHistory(field);
  const { input, button, menu } = searchHistoryConfig(field);
  $("findPopover").appendChild(menu);
  menu.classList.remove("hidden");
  positionSearchHistoryMenu(field);
  button.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-expanded", "true");
  input.focus();
}

function positionOpenSearchHistoryMenu() {
  if (searchHistoryField) positionSearchHistoryMenu(searchHistoryField);
}

function positionSearchHistoryMenu(field: "find" | "replace") {
  const { input, menu } = searchHistoryConfig(field);
  if (menu.classList.contains("hidden")) return;
  const sidebar = $("findPopover");
  const control = input.closest<HTMLElement>(".search-history-control");
  if (!control) return;

  const sidebarRect = sidebar.getBoundingClientRect();
  const controlRect = control.getBoundingClientRect();
  const gap = 5;
  const edge = 8;
  const maxMenuHeight = 220;
  const desiredHeight = Math.min(maxMenuHeight, menu.scrollHeight);
  const availableBelow = Math.max(0, sidebarRect.bottom - controlRect.bottom - gap - edge);
  const availableAbove = Math.max(0, controlRect.top - sidebarRect.top - gap - edge);
  const openAbove = availableBelow < desiredHeight && availableAbove > availableBelow;
  const availableHeight = Math.max(48, openAbove ? availableAbove : availableBelow);
  const menuHeight = Math.min(desiredHeight, availableHeight);

  menu.classList.toggle("open-above", openAbove);
  menu.style.left = `${Math.round(controlRect.left - sidebarRect.left)}px`;
  menu.style.width = `${Math.round(controlRect.width)}px`;
  menu.style.maxHeight = `${Math.floor(Math.min(maxMenuHeight, availableHeight))}px`;
  menu.style.top = openAbove
    ? `${Math.round(controlRect.top - sidebarRect.top - gap - menuHeight)}px`
    : `${Math.round(controlRect.bottom - sidebarRect.top + gap)}px`;
}

function closeSearchHistory() {
  (["find", "replace"] as const).forEach((field) => {
    const { input, button, menu } = searchHistoryConfig(field);
    menu.classList.add("hidden");
    button.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-expanded", "false");
  });
  searchHistoryField = null;
  searchHistoryActiveIndex = -1;
}

function toggleSearchHistory(field: "find" | "replace") {
  const { menu } = searchHistoryConfig(field);
  if (searchHistoryField === field && !menu.classList.contains("hidden")) closeSearchHistory();
  else openSearchHistory(field);
}

function moveSearchHistorySelection(field: "find" | "replace", delta: number) {
  const { menu } = searchHistoryConfig(field);
  const items = Array.from(menu.querySelectorAll<HTMLButtonElement>(".search-history-item"));
  if (items.length === 0) return;
  searchHistoryActiveIndex = searchHistoryActiveIndex < 0
    ? (delta > 0 ? 0 : items.length - 1)
    : (searchHistoryActiveIndex + delta + items.length) % items.length;
  items.forEach((item, index) => {
    const active = index === searchHistoryActiveIndex;
    item.classList.toggle("active", active);
    item.setAttribute("aria-selected", String(active));
  });
  items[searchHistoryActiveIndex]?.scrollIntoView({ block: "nearest" });
}

function handleSearchHistoryKeydown(event: KeyboardEvent, field: "find" | "replace") {
  const { menu, history } = searchHistoryConfig(field);
  if (event.altKey && event.key === "ArrowDown") {
    event.preventDefault();
    openSearchHistory(field);
    moveSearchHistorySelection(field, 1);
    return true;
  }
  if (searchHistoryField !== field || menu.classList.contains("hidden")) return false;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    moveSearchHistorySelection(field, event.key === "ArrowDown" ? 1 : -1);
    return true;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    closeSearchHistory();
    return true;
  }
  if (event.key === "Enter" && searchHistoryActiveIndex >= 0) {
    const value = history[searchHistoryActiveIndex];
    if (value !== undefined) {
      event.preventDefault();
      applySearchHistory(field, value);
      return true;
    }
  }
  return false;
}

function applySearchHistory(field: "find" | "replace", value: string) {
  const { input } = searchHistoryConfig(field);
  input.value = value;
  closeSearchHistory();
  input.focus();
  input.setSelectionRange(value.length, value.length);
  scheduleSessionSave();
}

function renderCurrentFindHistory() {
  const menu = $("currentFindHistoryMenu");
  menu.innerHTML = "";
  const history = state.searchHistory.slice(0, 12);
  if (history.length === 0) {
    const empty = document.createElement("div");
    empty.className = "current-find-history-empty";
    empty.textContent = "暂无搜索历史";
    menu.appendChild(empty);
    currentFindHistoryActiveIndex = -1;
    return;
  }
  if (currentFindHistoryActiveIndex >= history.length) currentFindHistoryActiveIndex = history.length - 1;
  history.forEach((value, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "current-find-history-item";
    button.dataset.historyIndex = String(index);
    button.setAttribute("role", "option");
    button.setAttribute("aria-selected", String(index === currentFindHistoryActiveIndex));
    button.classList.toggle("active", index === currentFindHistoryActiveIndex);
    button.textContent = value;
    button.title = value;
    button.addEventListener("click", () => applyCurrentFindHistory(value));
    menu.appendChild(button);
  });
}

function openCurrentFindHistory() {
  renderCurrentFindHistory();
  $("currentFindHistoryMenu").classList.remove("hidden");
  $<HTMLButtonElement>("currentFindHistoryButton").setAttribute("aria-expanded", "true");
  $<HTMLInputElement>("currentFindInput").setAttribute("aria-expanded", "true");
}

function closeCurrentFindHistory() {
  $("currentFindHistoryMenu").classList.add("hidden");
  $<HTMLButtonElement>("currentFindHistoryButton").setAttribute("aria-expanded", "false");
  $<HTMLInputElement>("currentFindInput").setAttribute("aria-expanded", "false");
  currentFindHistoryActiveIndex = -1;
}

function toggleCurrentFindHistory() {
  if ($("currentFindHistoryMenu").classList.contains("hidden")) openCurrentFindHistory();
  else closeCurrentFindHistory();
}

function moveCurrentFindHistorySelection(delta: number) {
  const items = Array.from($("currentFindHistoryMenu").querySelectorAll<HTMLButtonElement>(".current-find-history-item"));
  if (items.length === 0) return;
  currentFindHistoryActiveIndex = currentFindHistoryActiveIndex < 0
    ? (delta > 0 ? 0 : items.length - 1)
    : (currentFindHistoryActiveIndex + delta + items.length) % items.length;
  items.forEach((item, index) => {
    const active = index === currentFindHistoryActiveIndex;
    item.classList.toggle("active", active);
    item.setAttribute("aria-selected", String(active));
  });
  items[currentFindHistoryActiveIndex]?.scrollIntoView({ block: "nearest" });
}

function selectActiveCurrentFindHistory() {
  const value = state.searchHistory[currentFindHistoryActiveIndex];
  if (currentFindHistoryActiveIndex < 0 || value === undefined) return false;
  applyCurrentFindHistory(value);
  return true;
}

function applyCurrentFindHistory(value: string) {
  const input = $<HTMLInputElement>("currentFindInput");
  input.value = value;
  syncCurrentFindControls();
  commitSearchHistory();
  closeCurrentFindHistory();
  scheduleCurrentFind();
  input.focus();
  input.setSelectionRange(value.length, value.length);
}

function renderHistoryButtons(id: string, items: string[], handler: (value: string) => void) {
  const list = $(id);
  if (items.length === 0) {
    list.innerHTML = `<div class="empty compact">暂无</div>`;
    return;
  }
  list.innerHTML = "";
  for (const item of items.slice(0, 12)) {
    const button = document.createElement("button");
    button.textContent = item;
    button.title = item;
    button.addEventListener("click", () => handler(item));
    list.appendChild(button);
  }
}

function renderEncodingList(id: string, handler: (encoding: EncodingLabel) => void | Promise<void>) {
  const list = $(id);
  list.innerHTML = "";
  for (const encoding of encodings) {
    const row = document.createElement("button");
    row.className = "menu-row";
    row.innerHTML = `<span>${commandDocument().encoding === encoding ? "●" : ""}</span><strong>${encoding}</strong><small>${id === "useEncodingList" ? "解释" : "改写"}</small>`;
    row.addEventListener("click", () => void handler(encoding));
    list.appendChild(row);
  }
}

function renderLineEndingList() {
  const list = $("lineEndingList");
  list.innerHTML = "";
  for (const lineEnding of ["LF", "CRLF", "CR"]) {
    const row = document.createElement("button");
    row.className = "menu-row";
    row.innerHTML = `<span>${commandDocument().lineEnding === lineEnding ? "●" : ""}</span><strong>${lineEnding}</strong><small>转换</small>`;
    row.addEventListener("click", () => setLineEnding(lineEnding));
    list.appendChild(row);
  }
}

function setLineEnding(lineEnding: string) {
  const doc = commandDocument();
  if (doc.readOnly || isReadingDocument(doc)) return;
  syncMarkdownModelFromEditor(doc);
  const model = ensureDocumentModel(doc);
  const text = normalizeLineEndings(model.getValue(), lineEnding);
  model.pushStackElement();
  replaceModelText(model, text);
  model.pushStackElement();
  doc.lineEnding = lineEnding;
  doc.metadataDirty = true;
  doc.dirty = true;
  scheduleAutoSave(doc);
  scheduleRecovery(doc);
  syncMarkdownEditorFromModel(doc);
  closeMenus();
  renderAll();
  scheduleSessionSave();
  log(`行尾已转换为 ${lineEnding}`);
}

function toggleWordWrap() {
  setWordWrap(!state.wordWrap);
}

function toggleMinimap() {
  setMinimap(!state.minimap);
}

function cycleWhitespace() {
  setWhitespace(state.renderWhitespace === "none" ? "selection" : state.renderWhitespace === "selection" ? "all" : "none");
}

function setFontSize(size: number) {
  state.fontSize = Math.min(24, Math.max(11, size));
  applyEditorSettings();
  renderChrome();
  renderSettingsMenu();
  scheduleSessionSave();
}

function resetEditorView() {
  state.wordWrap = false;
  state.minimap = false;
  state.smoothCaretAnimation = false;
  state.renderWhitespace = "selection";
  state.fontSize = DEFAULT_EDITOR_FONT_SIZE;
  state.shellFontMode = "preset";
  state.shellFontPreset = DEFAULT_SHELL_FONT_PRESET;
  state.shellFontCustom = SHELL_FONT_STACKS[DEFAULT_SHELL_FONT_PRESET];
  state.shellFontSize = DEFAULT_SHELL_FONT_SIZE;
  state.editorFontMode = "preset";
  state.editorFontPreset = DEFAULT_EDITOR_FONT_PRESET;
  state.editorFontCustom = EDITOR_FONT_STACKS[DEFAULT_EDITOR_FONT_PRESET];
  state.markdownContentWidth = "typora";
  state.explorerWidth = DEFAULT_EXPLORER_WIDTH;
  state.markdownPreviewWidth = 0;
  applyShellFontSettings();
  applyEditorSettings();
  applyMarkdownContentWidth();
  applyExplorerWidth();
  applyMarkdownPreviewWidth();
  renderAll();
  scheduleSessionSave();
  log("视图和字体设置已重置");
}

function applyEditorSettings() {
  applyWorkbenchAppearance();
  applyEditorPerformanceProfile(activeDocument());
  const sideDoc = state.documents.find((doc) => doc.id === sideDocumentId);
  if (sideEditor && sideDoc) applyEditorPerformanceProfile(sideDoc, sideEditor.editor);
}

function applyMarkdownContentWidth() {
  document.documentElement.dataset.markdownWidth = state.markdownContentWidth;
  layoutDocumentOutline();
}

function isMarkdownContentWidth(value: unknown): value is MarkdownContentWidth {
  return value === "typora" || value === "compact" || value === "wide" || value === "full";
}

function isDoubleClickDocumentType(value: unknown): value is DoubleClickDocumentType {
  return value === "txt" || value === "md";
}

function whitespaceLabel(value: RenderWhitespaceMode) {
  if (value === "all") return "全部";
  if (value === "selection") return "选区";
  return "关";
}

function normalizeLineEndings(text: string, lineEnding: string) {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (lineEnding === "CRLF") return normalized.replace(/\n/g, "\r\n");
  if (lineEnding === "CR") return normalized.replace(/\n/g, "\r");
  return normalized;
}

function nativeResultsAvailable() {
  return workspaceSearchIsBusy()
    || state.workspaceSearchStatus === "error"
    || state.results !== null
    || state.searchResultHistory.length > 0
    || state.pinnedResults.length > 0
    || state.replacePreview !== null;
}

function openBottomResults(tool: BottomResultTool) {
  if (tool === "search" && !nativeResultsAvailable()) return;
  if (tool === "analyse" && !analyseResultsAvailable) return;
  if (tool === "references" && !referencePanel?.available) return;
  activeBottomResultTool = tool;
  $("bottomResultsDock").classList.remove("hidden");
  $("app").classList.add("bottom-results-open");
  setBottomResultsHeight(state.bottomResultsHeight);
  syncBottomResults();
  requestEditorLayout();
  window.requestAnimationFrame(() => analysePanel?.layout());
}

function closeBottomResults() {
  $("bottomResultsDock").classList.add("hidden");
  $("app").classList.remove("bottom-results-open");
  requestEditorLayout();
  focusActiveEditor();
}

function syncBottomResults() {
  const tabs = [
    { tool: "search", tab: "bottomSearchResultsTab", pane: "searchResultsPane", available: nativeResultsAvailable() },
    { tool: "analyse", tab: "bottomAnalyseResultsTab", pane: "analyseResultHost", available: analyseResultsAvailable },
    { tool: "references", tab: "bottomReferenceResultsTab", pane: "markdownReferencePane", available: referencePanel?.available },
  ] as const;
  const fallback = tabs.find(tab => tab.available);
  if (!tabs.some(tab => tab.tool === activeBottomResultTool && tab.available) && fallback) activeBottomResultTool = fallback.tool;
  for (const { tool, tab, pane, available } of tabs) {
    const selected = Boolean(available && tool === activeBottomResultTool);
    $(tab).classList.toggle("hidden", !available);
    $(tab).classList.toggle("active", selected);
    $(tab).setAttribute("aria-selected", String(selected));
    $(pane).classList.toggle("hidden", !selected);
  }
  renderPinnedSearchResult();
  if (!fallback) {
    $("bottomResultsDock").classList.add("hidden");
    $("app").classList.remove("bottom-results-open");
    requestEditorLayout();
    return;
  }
  if (!$("bottomResultsDock").classList.contains("hidden")) {
    window.requestAnimationFrame(() => analysePanel?.layout());
  }
}

function renderSearchSidebarResults() {
  const body = $("findResultsBody");
  const title = $("findResultsTitle");
  const summary = $("findResultsSummary");
  const stream = document.getElementById("streamSearchResults");
  const live = stream && virtualSearchLists.get(stream);
  const keepStream = state.workspaceSearchStatus === "searching" && live && live.report === state.results;
  if (!keepStream) {
    for (const mounted of virtualSearchLists.values()) mounted.dispose();
    virtualSearchLists.clear();
  }
  const renderVersion = ++searchResultRenderVersion;
  renderWorkspaceSearchControls();
  syncBottomResults();
  const source = $<HTMLSelectElement>("resultAnalysisSource");
  const options = `<option value="current">当前搜索结果</option>` + state.searchResultHistory.map(entry => `<option value="${entry.id}">${escapeHtml(entry.query)}</option>`).join("");
  if (source.innerHTML !== options) { const selected = source.value; source.innerHTML = options; if ([...source.options].some(option => option.value === selected)) source.value = selected; }
  $("resultAnalysisToolbar").classList.toggle("hidden", (!state.results && state.searchResultHistory.length === 0) || workspaceSearchIsBusy() || state.panel === "preview");
  if (analysedRows && !workspaceSearchIsBusy() && state.panel !== "preview") { renderResultAnalysis(body, summary); return; }

  const busy = workspaceSearchIsBusy();
  body.closest(".find-results-pane")?.setAttribute("aria-busy", String(busy));
  if (state.workspaceSearchStatus === "searching") {
    title.textContent = "搜索结果";
    summary.textContent = state.results ? searchReportSummary(state.results) : "准备搜索";
    if (keepStream) { live.refresh(); return; }
    body.innerHTML = `<div class="find-result-actions" role="status"><span>正在扫描文件…</span><button class="tool-button" id="cancelWorkspaceSearchButton">取消搜索</button></div><div class="find-result-list" id="streamSearchResults"></div>`;
    $("cancelWorkspaceSearchButton").addEventListener("click", () => void cancelWorkspaceSearch());
    const list = $("streamSearchResults");
    list.addEventListener("click", (event) => {
      const row = (event.target as HTMLElement).closest<HTMLElement>("[data-result-index]");
      if (row && !mouseClickHasTextSelection(event, row)) {
        void openSearchResult(Number(row.dataset.resultIndex), false);
      }
    });
    if (state.results) renderProgressiveSearchResults(state.results, list, renderVersion);
    return;
  }
  if (busy) {
    const label = workspaceSearchMessage();
    title.textContent = "替换预览";
    summary.textContent = label;
    body.innerHTML = `<div class="workspace-search-progress" role="status">${iconSvg("LoaderCircle")}<strong>${label}</strong><span>水獭正在扫描目录，请稍候…</span></div><div class="search-skeleton" aria-hidden="true">${Array.from({ length: 5 }, () => `<span></span>`).join("")}</div>`;
    return;
  }
  if (state.workspaceSearchStatus === "error") {
    title.textContent = state.workspaceSearchAction === "search" ? "搜索结果" : "替换预览";
    summary.textContent = "操作失败";
    body.innerHTML = `<div class="workspace-search-error" role="alert">${iconSvg("CircleAlert")}<strong>未能完成操作</strong><span>${escapeHtml(state.workspaceSearchError)}</span><button class="tool-button primary" id="retryWorkspaceSearchButton">${iconSvg("RefreshCw")}<span>重试</span></button></div>`;
    $("retryWorkspaceSearchButton").addEventListener("click", retryWorkspaceSearch);
    return;
  }

  if (state.panel === "preview") {
    title.textContent = "替换预览";
    if (!state.replacePreview || state.replacePreview.total === 0) {
      if (state.replacePreview) {
        summary.textContent = state.replacePreview.skipped.length
          ? `预览不完整 · 跳过 ${state.replacePreview.skipped.length} 项`
          : state.replacePreviewApplied ? "替换已完成" : "没有可替换内容";
        body.innerHTML = `${skippedSearchDetails(state.replacePreview)}<div class="find-result-empty"><button class="tool-button" id="clearReplacePreviewButton">${iconSvg("X")}<span>清除预览</span></button></div>`;
        $("clearReplacePreviewButton").addEventListener("click", clearReplacePreview);
      } else {
        summary.textContent = "等待预览";
        body.innerHTML = `<div class="empty">还没有生成替换预览</div>`;
      }
      return;
    }
    const skipped = state.replacePreview.skipped.length;
    summary.textContent = `${state.replacePreview.total} 处 · ${state.replacePreview.items.length} 个文件${skipped ? ` · 预览不完整，跳过 ${skipped} 项` : ""}`;
    const applyButton = state.replacePreviewApplied
      ? ""
      : `<button class="tool-button primary" id="applyReplaceButton">${iconSvg("Save")}<span>写入文件</span></button>`;
    const warning = state.replacePreview.hasAmbiguousGroup ? `<div class="search-skipped" role="alert">${escapeHtml(groupWarning)}</div>` : "";
    body.innerHTML = `<div class="find-result-actions">${applyButton}<button class="tool-button" id="clearReplacePreviewButton">${iconSvg("X")}<span>清除</span></button></div><div class="find-result-list" id="replacePreviewResultList">${warning}${skippedSearchDetails(state.replacePreview)}</div>`;
    $("applyReplaceButton")?.addEventListener("click", () => void applyWorkspaceReplace());
    $("clearReplacePreviewButton").addEventListener("click", clearReplacePreview);
    const list = $("replacePreviewResultList");
    list.addEventListener("click", (event) => {
      const row = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-path]");
      if (row && !mouseClickHasTextSelection(event, row)) {
        void openResult(row.dataset.path ?? "", Number(row.dataset.line ?? "1"), Number(row.dataset.column ?? "1"), state.replacePreview?.items);
      }
    });
    renderProgressiveReplaceResults(state.replacePreview, list, renderVersion);
    return;
  }
  title.textContent = "搜索结果";
  if (state.searchResultHistory.length > 0) {
    renderSearchResultHistory(body, summary, renderVersion);
    return;
  }
  if (!state.results) {
    summary.textContent = "等待搜索";
    body.innerHTML = `<div class="empty">输入关键词，让水獭帮你捞出线索</div>`;
    return;
  }
  if (state.results.total === 0) {
    summary.textContent = searchReportSummary(state.results);
    body.innerHTML = `<div class="find-result-empty"><span>这次没捞到内容，可检查大小写、全词或文件过滤。</span></div>`;
    return;
  }
  summary.textContent = searchReportSummary(state.results);
  body.innerHTML = `<div class="find-result-list" id="workspaceSearchResultList" data-current-search-results="true"></div>`;
  const list = $("workspaceSearchResultList");
  list.addEventListener("click", (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-result-index]");
    if (row && !mouseClickHasTextSelection(event, row)) {
      void openSearchResult(Number(row.dataset.resultIndex ?? "0"), false);
    }
  });
  renderProgressiveSearchResults(state.results, list, renderVersion);
}

function renderSearchResultHistory(body: HTMLElement, summary: HTMLElement, renderVersion: number) {
  const entries = state.searchResultHistory;
  const latest = entries[entries.length - 1];
  summary.textContent = `${entries.length} 次搜索 · ${searchReportSummary(latest.report)}`;
  body.innerHTML = `<div class="find-result-history-list" id="searchResultHistoryList"></div>`;
  const historyList = $("searchResultHistoryList");
  historyList.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const toggle = target.closest<HTMLButtonElement>("[data-search-history-toggle]");
    if (toggle) {
      const batchId = Number(toggle.dataset.searchBatchId ?? "0");
      state.searchResultHistory = toggleSearchResultHistory(state.searchResultHistory, batchId);
      renderSearchSidebarResults();
      return;
    }
    const row = target.closest<HTMLElement>("[data-search-batch-id][data-result-index]");
    if (row && !mouseClickHasTextSelection(event, row)) {
      const batchId = Number(row.dataset.searchBatchId ?? "0");
      const resultIndex = Number(row.dataset.resultIndex ?? "0");
      void openHistoricalSearchResult(batchId, resultIndex);
    }
  });

  for (const entry of entries) {
    const section = document.createElement("section");
    section.className = "find-result-history-entry";
    const resultsId = `search-result-history-${entry.id}`;
    const details = `${searchScopeLabel(entry.scope)} · ${searchReportSummary(entry.report)}`;
    section.innerHTML = `<button class="find-result-history-toggle" type="button" data-search-history-toggle data-search-batch-id="${entry.id}" aria-expanded="${String(entry.expanded)}" aria-controls="${resultsId}">${iconSvg(entry.expanded ? "ChevronDown" : "ChevronRight")}<strong title="${escapeAttr(entry.query)}">“${escapeHtml(entry.query)}”</strong><span>${escapeHtml(details)}</span></button>${entry.expanded ? skippedSearchDetails(entry.report) : ""}<div class="find-result-list ${entry.expanded ? "" : "hidden"}" id="${resultsId}"></div>`;
    historyList.appendChild(section);
    if (!entry.expanded) continue;
    const list = section.lastElementChild as HTMLElement;
    if (entry.report.total === 0) {
      list.innerHTML = `<div class="find-result-history-empty">没有找到匹配内容</div>`;
      continue;
    }
    renderProgressiveSearchResults(entry.report, list, renderVersion, entry.id);
  }
}

function searchScopeLabel(scope: SearchScope) {
  if (scope === "current") return "当前文件";
  if (scope === "open") return "所有打开文件";
  return "工作区";
}

function mouseClickHasTextSelection(event: MouseEvent, row: HTMLElement) {
  if (event.detail === 0) return false;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return false;
  return Boolean(
    (selection.anchorNode && row.contains(selection.anchorNode))
    || (selection.focusNode && row.contains(selection.focusNode)),
  );
}

function workspaceSearchIsBusy() {
  return state.workspaceSearchStatus === "searching"
    || state.workspaceSearchStatus === "previewing"
    || state.workspaceSearchStatus === "applying";
}

function renderWorkspaceSearchControls() {
  renderBusyStatus();
  const busy = workspaceSearchIsBusy();
  const searchButton = $<HTMLButtonElement>("findWorkspaceButton");
  const previewButton = $<HTMLButtonElement>("previewWorkspaceReplaceButton");
  searchButton.disabled = busy;
  previewButton.disabled = busy;
  searchButton.classList.toggle("is-searching", state.workspaceSearchStatus === "searching");
  previewButton.classList.toggle("is-searching", state.workspaceSearchStatus === "previewing" || state.workspaceSearchStatus === "applying");
  setIconSlot(searchButton.querySelector(".workspace-action-icon"), state.workspaceSearchStatus === "searching" ? "LoaderCircle" : "Search");
  setIconSlot(previewButton.querySelector(".workspace-action-icon"), state.workspaceSearchStatus === "previewing" || state.workspaceSearchStatus === "applying" ? "LoaderCircle" : "ReplaceAll");
  const searchLabel = searchButton.querySelector<HTMLElement>(".workspace-action-label");
  const previewLabel = previewButton.querySelector<HTMLElement>(".workspace-action-label");
  if (searchLabel) searchLabel.textContent = state.workspaceSearchStatus === "searching" ? "正在搜索" : "在文件中查找";
  if (previewLabel) previewLabel.textContent = state.workspaceSearchStatus === "applying"
    ? "正在写入"
    : state.workspaceSearchStatus === "previewing"
      ? "正在生成预览"
      : "预览全部替换";
}

function retryWorkspaceSearch() {
  if (state.workspaceSearchAction === "search") void searchWorkspace();
  else if (state.workspaceSearchAction === "preview") void previewWorkspaceReplace();
  else void applyWorkspaceReplace();
}

function skippedSearchDetails(report: Pick<SearchReportDto, "skipped">) {
  if (!report.skipped.length) return "";
  return `<details class="search-skipped"><summary>跳过 ${report.skipped.length} 项（点击查看原因）</summary><pre>${escapeHtml(report.skipped.slice(0, 100).join("\n"))}${report.skipped.length > 100 ? "\n仅展示前 100 项" : ""}</pre></details>`;
}

function searchReportSummary(report: SearchReportDto) {
  const parts = [`捞出 ${report.total} 处`, `${report.hits.length} 个文件`];
  if (report.error) parts.push(`搜索失败：${report.error}`);
  if (report.cancelled) parts.push("已取消 · 部分结果");
  if (report.truncated) parts.push("达到指定结果上限 · 部分结果");
  if (report.skipped.length) parts.push(`跳过 ${report.skipped.length} 项`);
  if (report.filesScanned !== undefined) parts.push(`扫描 ${report.filesScanned}`);
  if (report.elapsedMs !== undefined) parts.push(formatSearchDuration(report.elapsedMs));
  return parts.join(" · ");
}

function formatSearchDuration(milliseconds: number) {
  return milliseconds < 1000 ? `${milliseconds} ms` : `${(milliseconds / 1000).toFixed(1)} s`;
}

type SearchGroup = { file: FileHitDto; firstRow: number; firstMatch: number; count: number };
type SearchList = { measureRows: () => void; report: SearchReportDto; refresh: () => void; reveal: (index: number) => void; dispose: () => void };
const virtualSearchLists = new globalThis.Map<HTMLElement, SearchList>();
function mountSearchList(list: HTMLElement, report: SearchReportDto, batchId?: number) {
  const groups: SearchGroup[] = [];
  let rows = 0, matches = 0, processed = 0;
  function appendGroups() {
    const previous = groups.at(-1);
    let dirty = -1;
    if (previous && previous.file.matches.length !== previous.count) {
      dirty = previous.firstRow;
      rows += previous.file.matches.length - previous.count;
      matches += previous.file.matches.length - previous.count;
      previous.count = previous.file.matches.length;
    }
    while (processed < report.hits.length) {
      const file = report.hits[processed++];
      if (!file.matches.length) continue;
      groups.push({ file, firstRow: rows, firstMatch: matches, count: file.matches.length });
      rows += 1 + file.matches.length;
      matches += file.matches.length;
    }
    return dirty;
  }
  function groupFor(index: number, key: "firstRow" | "firstMatch") {
    let lo = 0, hi = groups.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (groups[mid][key] <= index) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  }
  appendGroups();
  let rowHeight = 30, headerHeight = 32;
  const height = (i: number) => rowHeight * i + (headerHeight - rowHeight) * (groupFor(i - 1, "firstRow") + 1);
  const viewport = list.closest<HTMLElement>(".find-result-history-list") ?? list;
  const windowed = mountVirtualRows(list, viewport, () => rows, height, i => {
    const group = groups[groupFor(i, "firstRow")];
    const node = document.createElement("div");
    if (i === group.firstRow) {
      node.className = "find-result-group";
      node.style.borderBottom = "0";
      node.innerHTML = `<header>${iconSvg("FileText")}<strong title="${escapeAttr(group.file.path)}">${escapeHtml(group.file.fileName)}</strong><span>${group.count} 处</span></header>`;
    } else {
      const within = i - group.firstRow - 1, index = group.firstMatch + within;
      const hit = group.file.matches[within];
      node.className = "find-result-item";
      node.innerHTML = searchResultPinButton(index, hit.line, batchId) + `<div class="find-result-row ${report === state.results && index === state.activeResultIndex ? "result-active" : ""}" role="button" tabindex="0" data-result-index="${index}" ${batchId === undefined ? "" : `data-search-batch-id="${batchId}"`}><span class="find-result-line">${hit.line}:${hit.column}</span><span class="find-result-preview">${highlightMatchLine(hit)}</span></div>`;
    }
    return node;
  });
  function measureRows() {
    rowHeight = list.querySelector<HTMLElement>(".find-result-item")?.getBoundingClientRect().height || rowHeight;
    headerHeight = list.querySelector<HTMLElement>(".find-result-group")?.getBoundingClientRect().height || headerHeight;
    windowed.update();
  }
  if (rows > 0) measureRows();
  virtualSearchLists.set(list, {
    report, measureRows, dispose: windowed.dispose,
    refresh() {
      const wasEmpty = rows === 0;
      const dirty = appendGroups();
      windowed.update(dirty);
      if (wasEmpty && rows > 0) measureRows();
    }, reveal(index) {
      const group = groups[groupFor(index, "firstMatch")];
      if (group) windowed.reveal(group.firstRow + 1 + index - group.firstMatch);
    },
  });
}

function renderProgressiveSearchResults(
  report: SearchReportDto,
  list: HTMLElement,
  renderVersion: number,
  batchId?: number,
) {
  let hitIndex = 0;
  let matchIndex = 0;
  let resultIndex = 0;
  let rows: HTMLElement | null = null;
  list.dataset.currentSearchResults = String(report === state.results);
  if (list.clientHeight || report.total > 1024 || list.id === "streamSearchResults") {
    mountSearchList(list, report, batchId);
    return;
  }

  const appendBatch = () => {
    if (renderVersion !== searchResultRenderVersion || !list.isConnected) return;
    const started = performance.now();
    let appended = 0;
    while (hitIndex < report.hits.length && appended < 120 && performance.now() - started < 8) {
      const hit = report.hits[hitIndex];
      // Live Markdown search keeps its count without materializing result rows.
      if (hit.matches.length === 0) {
        hitIndex += 1;
        continue;
      }
      if (matchIndex === 0) {
        const group = document.createElement("section");
        group.className = "find-result-group";
        group.innerHTML = `<header>${iconSvg("FileText")}<strong title="${escapeAttr(hit.path)}">${escapeHtml(hit.fileName)}</strong><span>${hit.matches.length} 处</span></header><div></div>`;
        list.appendChild(group);
        rows = group.lastElementChild as HTMLElement;
      }
      const match = hit.matches[matchIndex];
      // WebKit does not allow dragging a text selection through native buttons.
      const row = document.createElement("div");
      const active = report === state.results && resultIndex === state.activeResultIndex;
      row.className = `find-result-row ${active ? "result-active" : ""}`;
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      row.dataset.resultIndex = String(resultIndex);
      if (batchId !== undefined) row.dataset.searchBatchId = String(batchId);
      row.innerHTML = `<span class="find-result-line">${match.line}:${match.column}</span><span class="find-result-preview">${highlightMatchLine(match)}</span>`;
      const item = document.createElement("div");
      item.className = "find-result-item";
      item.innerHTML = searchResultPinButton(resultIndex, match.line, batchId);
      item.appendChild(row);
      rows?.appendChild(item);
      matchIndex += 1;
      resultIndex += 1;
      appended += 1;
      if (matchIndex >= hit.matches.length) {
        hitIndex += 1;
        matchIndex = 0;
        rows = null;
      }
    }
    if (hitIndex < report.hits.length) {
      window.requestAnimationFrame(appendBatch);
    }
  };
  appendBatch();
}

function renderProgressiveReplaceResults(
  report: ReplacePreviewDto,
  list: HTMLElement,
  renderVersion: number,
) {
  let itemIndex = 0;
  let matchIndex = 0;
  let rendered = 0;
  let rows: HTMLElement | null = null;
  let limit = Math.min(report.total, state.workspaceReplaceVisibleResults);
  list.addEventListener("change", event => {
    const check = event.target as HTMLInputElement;
    const file = report.items[Number(check.dataset.fileIndex)];
    if (!file || check.type !== "checkbox") return;
    const ids = replaceSelections.get(file.fileId) ?? new Set<number>();
    if (check.dataset.matchId === undefined) {
      ids.clear();
      if (check.checked) for (const match of file.matches) ids.add(match.matchId);
      list.querySelectorAll<HTMLInputElement>(`input[data-file-index="${check.dataset.fileIndex}"][data-match-id]`).forEach(row => { row.checked = check.checked; });
    } else {
      const id = Number(check.dataset.matchId);
      if (check.checked) ids.add(id); else ids.delete(id);
      const header = list.querySelector<HTMLInputElement>(`input[data-file-index="${check.dataset.fileIndex}"]:not([data-match-id])`);
      if (header) { header.checked = ids.size === file.matches.length; header.indeterminate = ids.size > 0 && !header.checked; }
    }
    replaceSelections.set(file.fileId, ids);
  });
  const appendBatch = () => {
    if (renderVersion !== searchResultRenderVersion || !list.isConnected) return;
    const started = performance.now();
    let appended = 0;
    while (itemIndex < report.items.length && rendered < limit && appended < 120 && performance.now() - started < 8) {
      const item = report.items[itemIndex];
      if (matchIndex === 0) {
        const group = document.createElement("section");
        group.className = "find-result-group";
        group.innerHTML = `<header>${iconSvg("FileText")}<strong title="${escapeAttr(item.path)}">${escapeHtml(item.fileName)}</strong><span>${item.matches.length} 处 · ${escapeHtml(item.writeStatus ?? "待确认")}</span></header><div></div>`;
        const check = document.createElement("input"); check.type = "checkbox"; check.setAttribute("aria-label", `选择 ${item.fileName} 的全部替换`);
        const selected = replaceSelections.get(item.fileId) ?? new Set<number>();
        check.checked = selected.size === item.matches.length; check.indeterminate = selected.size > 0 && !check.checked; check.disabled = state.replacePreviewApplied;
        check.dataset.fileIndex = String(itemIndex);
        group.querySelector("header")?.prepend(check);
        list.appendChild(group);
        rows = group.lastElementChild as HTMLElement;
      }
      const match = item.matches[matchIndex];
      const row = document.createElement("button");
      row.className = "find-result-row";
      row.dataset.path = item.path;
      row.dataset.line = String(match.line);
      row.dataset.column = String(match.column);
      const replacement = match.replacementText === "" ? '<em class="replace-deletion">删除</em>' : escapeHtml(match.replacementText);
      row.innerHTML = `<span class="find-result-line">${match.line}:${match.column}</span><span class="find-result-preview">${escapeHtml(match.matchedText)} <span class="replace-arrow">→</span> ${replacement}</span>`;
      const choice = document.createElement("div"); choice.className = "workbench-replace-choice";
      const check = document.createElement("input"); check.type = "checkbox"; check.checked = replaceSelections.get(item.fileId)?.has(match.matchId) ?? false;
      check.disabled = state.replacePreviewApplied; check.setAttribute("aria-label", `选择 ${item.fileName} 第 ${match.line} 行的替换`);
      check.dataset.fileIndex = String(itemIndex); check.dataset.matchId = String(match.matchId);
      choice.append(check, row); rows?.append(choice);
      matchIndex += 1;
      rendered += 1;
      appended += 1;
      if (matchIndex >= item.matches.length) {
        itemIndex += 1;
        matchIndex = 0;
        rows = null;
      }
    }
    if (rendered < limit && itemIndex < report.items.length) {
      window.requestAnimationFrame(appendBatch);
      return;
    }
    if (limit < report.total) appendMoreResultsButton(list, report.total - limit, () => {
      state.workspaceReplaceVisibleResults += 600;
      limit = Math.min(report.total, state.workspaceReplaceVisibleResults);
      appendBatch();
    });
  };
  appendBatch();
}

function appendMoreResultsButton(list: HTMLElement, remaining: number, append: () => void) {
  const footer = document.createElement("div");
  footer.className = "find-results-more";
  footer.innerHTML = `<span>还有 ${remaining} 处结果</span><button class="tool-button">${iconSvg("ListPlus")}<span>继续显示</span></button>`;
  footer.querySelector("button")?.addEventListener("click", () => {
    footer.remove();
    append();
  });
  list.appendChild(footer);
}

function currentOutlineHeadings(): { level: number; text: string; line?: number }[] {
  if (isReadingDocument()) {
    const preview = $("markdownPreview");
    if (preview.dataset.documentId !== String(state.activeId)) return [];
    return [...preview.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6")].map(heading => ({
      level: Number(heading.tagName.slice(1)), text: heading.textContent ?? "",
    }));
  }
  if (activeDocument().markdownEditMode === "wysiwyg") {
    if (!isMarkdownWysiwygActive() || !markdownEditor) return [];
    const locations = documentHeadings(activeDocument());
    return markdownEditor.getOutline().map((heading, index) => ({ ...heading, line: locations[index]?.line ?? 1 }));
  }
  return documentHeadings(activeDocument());
}

function applyOutlineFilter() {
  const rows = $("outlineList").querySelectorAll<HTMLButtonElement>(".outline-row");
  const matches = filterOutlineRows(rows, $<HTMLInputElement>("outlineFilter").value);
  $("outlineEmpty").textContent = matches ? "" : rows.length ? "没有匹配的标题" : "添加标题后在这里导航";
}

let outlineTimer = 0;
function scheduleMarkdownOutline() {
  window.clearTimeout(outlineTimer);
  outlineTimer = window.setTimeout(() => { if (isOutlineVisible()) renderMarkdownOutline(); }, 150);
}
function renderMarkdownOutline() {
  outlineNavigation = null;
  const list = $("outlineList");
  if (!isMarkdownLikeDocument()) {
    list.innerHTML = "";
    return;
  }
  const headings = currentOutlineHeadings();
  list.innerHTML = headings.map((heading, index) => {
    const indent = (heading.level - 1) * 10;
    return `<button class="outline-row" title="${escapeHtml(heading.text)}" aria-label="${escapeHtml(heading.text)}" data-outline-line="${heading.line ?? ""}" data-outline-index="${index}" data-outline-level="${heading.level}" style="--outline-indent:${indent}px"><i class="outline-mark" aria-hidden="true"></i><span>${escapeHtml(heading.text)}</span></button>`;
  }).join("");
  applyOutlineFilter();
  scheduleOutlineActiveHeading();
  list.querySelectorAll<HTMLButtonElement>("[data-outline-line]").forEach((button) => {
    button.addEventListener("click", () => {
      if (pendingMarkdownLocation) {
        ++markdownLocationRevision;
        pendingMarkdownLocation = null;
      }
      if (isReadingDocument()) {
        const preview = $("markdownPreview");
        const index = Number(button.dataset.outlineIndex ?? "0");
        const heading = preview.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6")[index];
        if (heading) {
          revealReadingSections(heading);
          preview.scrollTop += heading.getBoundingClientRect().top - preview.getBoundingClientRect().top - markdownPreviewHeadingOffset();
          triggerTransientClass(heading, "jump-target-flash", 460);
          outlineNavigation = { index, scrollTop: preview.scrollTop };
          preview.focus({ preventScroll: true });
          scheduleOutlineActiveHeading();
        }
        return;
      }
      if (isMarkdownWysiwygActive() && markdownEditor) {
        const index = Number(button.dataset.outlineIndex ?? "0");
        outlineNavigation = markdownEditor.revealHeading(index);
        triggerTransientClass(markdownEditor.root.querySelectorAll<HTMLElement>(outlineHeadingSelector)[index], "jump-target-flash", 460);
        scheduleOutlineActiveHeading();
        return;
      }
      const lineNumber = Number(button.dataset.outlineLine ?? "1");
      editor.setPosition({ lineNumber, column: 1 });
      editor.focus();
      editor.revealLineNearTop(lineNumber, monaco.editor.ScrollType.Immediate);
      flashJumpLine(lineNumber);
      if (isMarkdownPreviewEnabled()) {
        const heading = $("markdownPreview").querySelectorAll<HTMLElement>(".markdown-body > :is(h1,h2,h3,h4,h5,h6)")[Number(button.dataset.outlineIndex)];
        triggerTransientClass(heading, "jump-target-flash", 460);
      }
      outlineNavigation = { index: Number(button.dataset.outlineIndex ?? "0"), scrollTop: editor.getScrollTop() };
      scheduleOutlineActiveHeading();
    });
  });
}

function revealReadingSearchResult(target: Pick<TextMatchDto, "line" | "column" | "matchedText">, matches: TextMatchDto[], flash = false) {
  const body = $("markdownPreview").querySelector<HTMLElement>(".markdown-body");
  if (!body) return;
  const { root, firstLine, endBefore } = readingSearchScope(body, target.line);
  const occurrence = matches.filter(match => match.line >= firstLine && match.matchedText === target.matchedText
    && (match.line < target.line || match.line === target.line && match.column < target.column)).length;
  if (revealReadingMatch(root, target.matchedText, occurrence, endBefore)) {
    const selected = window.getSelection()?.anchorNode?.parentElement;
    if (flash && selected && root.contains(selected)) triggerTransientClass(selected, "jump-target-flash", 460);
  } else if (root !== body) {
    revealReadingSections(root);
    root.scrollIntoView({ block: "start" });
    if (flash) triggerTransientClass(root, "jump-target-flash", 460);
  }
}

async function openResult(path: string, line: number, column: number, hits = state.results?.hits, sourceDocument?: OpenDocument) {
  const openDocument = sourceDocument ?? state.documents.find((doc) => doc.path === path || (!doc.path && doc.title === path));
  if (openDocument && openDocument.id !== state.activeId) {
    activateDocument(openDocument.id);
  } else if (!openDocument) {
    await openPath(path);
  }
  const current = activeDocument();
  if (isReadingDocument(current)) {
    const revision = ++markdownLocationRevision;
    pendingMarkdownLocation = null;
    await renderMarkdownPreview(false);
    if (state.activeId !== current.id || revision !== markdownLocationRevision || !isReadingDocument(current)) return;
    const matches = hits?.find(hit => hit.path === path)?.matches;
    const match = matches?.find(item => item.line === line && item.column === column);
    editor.setPosition({ lineNumber: line, column });
    $("markdownPreview").focus({ preventScroll: true });
    if (match && matches) revealReadingSearchResult(match, matches, true);
    else if (current.model && line <= current.model.getLineCount()) {
      // A retained pin can outlive the search report that produced it.
      revealReadingSearchResult({ line, column, matchedText: current.model.getLineContent(line).trim() }, [], true);
    }
    return current;
  }
  if (isMarkdownWysiwygActive(current)) {
    (await ensureMarkdownEditor(current))?.focus();
    return current;
  }
  await navigateSourceLine(current, line, column);
  editor.focus();
  return current;
}

function scheduleSearchHighlights() {
  if (!searchDecorations?.dense || searchDecorationFrame) return;
  searchDecorationFrame = requestAnimationFrame(() => {
    searchDecorationFrame = 0;
    if (searchDecorations?.dense) renderSearchDecorations();
  });
}

function renderSearchDecorations() {
  if (!activeSearchDecoration) return;
  const doc = activeDocument();
  const report = state.results;
  if (!doc?.model || doc.paged || !report?.total) {
    searchDecorations?.clear();
    searchDecorations = null;
    activeSearchDecoration.clear();
    return;
  }
  const version = documentVersion(doc);
  if (searchDecorations?.doc !== doc || searchDecorations.model !== doc.model
    || searchDecorations.report !== report || searchDecorations.total !== report.total || searchDecorations.version !== version) {
    searchDecorations?.clear();
    searchDecorations = createSearchHighlights(doc, doc.model, report, version);
  }
  searchDecorations.update(state.activeResultIndex);
}

function createSearchHighlights(doc: OpenDocument, model: monaco.editor.ITextModel, report: SearchReportDto, version: number) {
  let offset = 0;
  let matches: TextMatchDto[] = [];
  for (const hit of report.hits) {
    if (hit.path === (doc.path || doc.title)) { matches = hit.matches; break; }
    offset += hit.matches.length;
  }
  const dense = matches.length > 2_000;
  const ids = new globalThis.Map<number, string>();
  const markers = {
    overviewRuler: { color: "#f59e0b", position: monaco.editor.OverviewRulerLane.Center },
    minimap: { color: "#f59e0b", position: monaco.editor.MinimapPosition.Inline },
  };
  const overview: monaco.editor.IModelDeltaDecoration[] = [];
  if (dense) {
    // One overview marker per vertical pixel band, including hits outside the viewport.
    const step = Math.ceil(model.getLineCount() / Math.max(1, editor.getLayoutInfo().height));
    for (let i = 0; i < matches.length;) {
      overview.push({ range: rangeFromMatch(matches[i]), options: markers });
      i = firstMatchAtLine(matches, matches[i].line + step);
    }
  }
  const overviewIds = editor.deltaDecorations([], overview);
  const options = dense ? { className: "search-highlight" } : { className: "search-highlight", ...markers };
  let previous: number | undefined;
  return {
    doc, model, report, total: report.total, version, dense,
    clear() {
      if (!model.isDisposed()) model.deltaDecorations([...ids.values(), ...overviewIds], []);
      ids.clear();
    },
    update(activeIndex: number) {
      const current = activeIndex - offset;
      if (!dense && previous === current) return;
      const visible = new Set<number>();
      if (dense) {
        const columnLimit = editor.getOption(monaco.editor.EditorOption.stopRenderingLineAfter);
        for (const range of editor.getVisibleRanges()) {
          // Include the preceding non-overlapping match in case it spans the top edge.
          const start = Math.max(0, firstMatchAtLine(matches, range.startLineNumber - 8) - 1);
          const end = firstMatchAtLine(matches, range.endLineNumber + 9);
          for (let i = start; i < end; i++) {
            if (columnLimit > 0 && matches[i].column > columnLimit && !matches[i].endPosition) {
              i = firstMatchAtLine(matches, matches[i].line + 1) - 1;
            } else visible.add(i);
          }
        }
      } else {
        for (let i = 0; i < matches.length; i++) visible.add(i);
      }
      visible.delete(current);
      const remove: string[] = [];
      for (const [index, id] of ids) {
        if (!visible.delete(index)) { remove.push(id); ids.delete(index); }
      }
      if (remove.length || visible.size) {
        const add = [...visible];
        editor.deltaDecorations(remove, add.map(i => ({ range: rangeFromMatch(matches[i]), options })))
          .forEach((id, i) => ids.set(add[i], id));
      }
      if (previous === current) return;
      previous = current;
      activeSearchDecoration?.set(matches[current] ? [{
        range: rangeFromMatch(matches[current]),
        options: {
          className: "search-highlight active-search-highlight",
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
      }] : []);
    },
  };
}

function rangeFromMatch(match: TextMatchDto) {
  if (match.endPosition) return new monaco.Range(match.line, match.column, ...match.endPosition);
  const parts = match.matchedText.split(/\r\n|\n|\r/);
  if (parts.length === 1) {
    return new monaco.Range(match.line, match.column, match.line, match.column + match.matchedText.length);
  }
  return new monaco.Range(
    match.line,
    match.column,
    match.line + parts.length - 1,
    parts[parts.length - 1].length + 1,
  );
}

const inspectedDiagramSources = new WeakSet<OpenDocument>();
function preloadMarkdownDiagrams(doc: OpenDocument) {
  if (doc.largeFile || inspectedDiagramSources.has(doc)) return;
  inspectedDiagramSources.add(doc);
  const source = documentText(doc);
  const mermaid = /^ {0,3}(?:`{3,}|~{3,})[ \t]*mermaid\b/im.test(source);
  const vega = /^ {0,3}(?:`{3,}|~{3,})[ \t]*vega-lite\b/im.test(source);
  if (!mermaid && !vega) return;
  // Rendering still handles import failures. A text-only session never loads these chunks.
  void loadMarkdownModule().catch(() => {});
  if (mermaid) void import("mermaid").catch(() => {});
  if (vega) void import("vega-embed").catch(() => {});
}

function renderMarkdownSurface() {
  const doc = activeDocument();
  const markdownDocument = isMarkdownLikeDocument(doc);
  if (markdownDocument && doc.markdownEditMode === "source") preloadMarkdownDiagrams(doc);
  $("editorArea").classList.toggle("markdown-reading", markdownDocument && doc.markdownEditMode === "reading");
  const wantsWysiwyg = markdownDocument && doc.markdownEditMode === "wysiwyg";
  disposeInactiveMarkdownEditors(wantsWysiwyg ? doc.id : 0);
  const cachedEntry = wantsWysiwyg ? markdownEditorCache.get(doc.id) : null;
  if (cachedEntry) activateMarkdownEditor(cachedEntry, doc);
  else if (wantsWysiwyg && (!state.restoring || appReady)) void ensureMarkdownEditor(doc);

  const showWysiwyg = wantsWysiwyg && markdownEditorDocumentId === doc.id && Boolean(markdownEditor);
  $("editor").style.zIndex = showWysiwyg ? "0" : "2";
  $("editor").setAttribute("aria-hidden", String(showWysiwyg));
  $("markdownWysiwyg").style.zIndex = showWysiwyg ? "2" : "0";
  $("markdownWysiwyg").setAttribute("aria-hidden", String(!showWysiwyg));
  $("editor").parentElement?.classList.toggle("wysiwyg-open", showWysiwyg);

  if (showWysiwyg) {
    markdownEditor?.setReadOnly(editorBusyDepth > 0 || doc.readOnly || isReadingDocument(doc));
    scheduleMarkdownImageRefresh();
  } else {
    markdownEditorCache.forEach((item) => item.bridge.hideFloatTools());
  }
  void renderMarkdownPreview();
  requestEditorLayout();
}

async function ensureMarkdownEditor(doc: OpenDocument) {
  const cached = markdownEditorCache.get(doc.id);
  if (cached) {
    activateMarkdownEditor(cached, doc);
    return cached.bridge;
  }

  let promise = markdownEditorPromises.get(doc.id);
  if (!promise) {
    promise = createMarkdownEditor(doc).finally(() => {
      markdownEditorPromises.delete(doc.id);
    });
    markdownEditorPromises.set(doc.id, promise);
  }

  const entry = await promise;
  if (!entry) return null;
  const active = activeDocument();
  if (active.id === doc.id && isMarkdownLikeDocument(active) && doc.markdownEditMode === "wysiwyg") {
    activateMarkdownEditor(entry, active, !$("documentOutline").contains(document.activeElement));
    renderMarkdownSurface();
    if (isOutlineVisible()) renderMarkdownOutline();
  }
  return entry.bridge;
}

async function createMarkdownEditor(doc: OpenDocument): Promise<MarkdownEditorCacheEntry | null> {
  try {
    const { MarkdownEditorBridge } = await loadMarkdownModule();
    if (
      !state.documents.some((item) => item.id === doc.id)
      || state.activeId !== doc.id
      || doc.markdownEditMode !== "wysiwyg"
      || !isMarkdownLikeDocument(doc)
    ) return null;

    const pane = document.createElement("div");
    pane.className = "markdown-editor-pane";
    pane.dataset.documentId = String(doc.id);
    pane.style.zIndex = "0";
    pane.setAttribute("aria-hidden", "true");
    pane.addEventListener("scroll", () => {
      if (state.activeId === doc.id && !pendingMarkdownLocation) scheduleSessionSave();
    }, true);
    $("markdownWysiwyg").append(pane);

    let bridge: MarkdownEditorBridge | null = null;
    bridge = new MarkdownEditorBridge({
      element: pane,
      markdown: documentText(doc),
      darkMode: state.darkMode,
      fontSize: state.fontSize,
      fontFamily: resolveEditorFontStack(),
      readOnly: editorBusyDepth > 0 || doc.readOnly || isReadingDocument(doc),
      writingOptions: markdownWritingOptions(),
      imageAction: (image) => storeMarkdownImage(doc, image.src),
      pickImagePath: pickMarkdownImagePath,
      resolveImageSrc: (source) => resolveMarkdownImageSource(source, doc),
      openLink: openMarkdownLink,
      onHeadingAnchorCopied: (anchor) => log(`已复制标题锚点 ${anchor}`),
      onChange: (markdown) => {
        if (bridge) handleMarkdownEditorChange(doc.id, bridge, markdown);
      },
    });
    const savedSession = markdownSessions.get(doc.id);
    if (savedSession) bridge.restoreSessionState(savedSession, documentText(doc));
    const entry = { documentId: doc.id, bridge, pane: bridge.root, lastUsed: performance.now() };
    markdownEditorCache.set(doc.id, entry);
    evictMarkdownEditorCache(doc.id);
    return entry;
  } catch (error) {
    log(`Markdown 即时编辑器加载失败：${String(error)}`);
    throw error;
  }
}

function activateMarkdownEditor(entry: MarkdownEditorCacheEntry, doc: OpenDocument, focus = false) {
  const alreadyActive = markdownEditor === entry.bridge && markdownEditorDocumentId === doc.id;
  markdownEditorCache.forEach((item) => {
    const inactive = item.documentId !== doc.id;
    item.pane.style.zIndex = inactive ? "0" : "1";
    item.pane.setAttribute("aria-hidden", String(inactive));
    if (inactive) item.bridge.hideFloatTools();
  });
  if (!alreadyActive) {
    markdownEditor = entry.bridge;
    markdownEditorDocumentId = doc.id;
    entry.bridge.updateAppearance(state.darkMode, state.fontSize, resolveEditorFontStack());
    observeMarkdownImages(entry.bridge.root);
  }
  entry.lastUsed = performance.now();
  syncMarkdownEditorFromModel(doc, focus);
}

function evictMarkdownEditorCache(keepDocumentId: number) {
  while (markdownEditorCache.size > MAX_MARKDOWN_EDITOR_CACHE) {
    const candidate = Array.from(markdownEditorCache.values())
      .filter((entry) => entry.documentId !== keepDocumentId)
      .sort((left, right) => left.lastUsed - right.lastUsed)[0];
    if (!candidate) return;
    disposeMarkdownEditor(candidate.documentId);
  }
}

function disposeInactiveMarkdownEditors(keepDocumentId: number) {
  Array.from(markdownEditorCache.keys()).forEach((documentId) => {
    if (documentId !== keepDocumentId) disposeMarkdownEditor(documentId);
  });
}

function disposeMarkdownEditor(documentId: number) {
  const entry = markdownEditorCache.get(documentId);
  if (!entry) return;
  if (markdownEditorDocumentId === documentId) {
    markdownImageObserver?.disconnect();
    markdownImageObserver = null;
    window.cancelAnimationFrame(markdownImageRefreshFrame);
    markdownEditor = null;
    markdownEditorDocumentId = 0;
  }
  markdownSessions.set(documentId, entry.bridge.captureSessionState());
  entry.bridge.destroy();
  entry.pane.remove();
  markdownEditorCache.delete(documentId);
}

function loadMarkdownModule() {
  if (!markdownModulePromise) {
    markdownModulePromise = import("./markdownEditor").catch((error) => {
      markdownModulePromise = null;
      throw error;
    });
  }
  return markdownModulePromise;
}

function handleMarkdownEditorChange(documentId: number, bridge: MarkdownEditorBridge, markdown: string) {
  const doc = state.documents.find((item) => item.id === documentId);
  if (!doc) return;
  const model = ensureDocumentModel(doc);
  const modelMarkdown = markdownForDocumentModel(doc, markdown);
  if (
    doc.id !== state.activeId ||
    doc.markdownEditMode !== "wysiwyg" ||
    bridge !== markdownEditor ||
    doc.readOnly ||
    modelMarkdown === model.getValue()
  ) {
    if (modelMarkdown === model.getValue()) bridge.markSynchronized(markdown);
    return;
  }
  markdownSyncingFromEditor = true;
  try {
    replaceModelText(model, modelMarkdown);
  } finally {
    markdownSyncingFromEditor = false;
  }
  bridge.markSynchronized(markdown);
  scheduleMarkdownImageRefresh();
}

function replaceModelText(model: monaco.editor.ITextModel, nextText: string) {
  const currentText = model.getValue();
  if (currentText === nextText) return;

  let prefix = 0;
  const prefixLimit = Math.min(currentText.length, nextText.length);
  while (prefix < prefixLimit && currentText.charCodeAt(prefix) === nextText.charCodeAt(prefix)) prefix += 1;

  let suffix = 0;
  const suffixLimit = Math.min(currentText.length - prefix, nextText.length - prefix);
  while (
    suffix < suffixLimit &&
    currentText.charCodeAt(currentText.length - suffix - 1) === nextText.charCodeAt(nextText.length - suffix - 1)
  ) {
    suffix += 1;
  }

  const start = model.getPositionAt(prefix);
  const end = model.getPositionAt(currentText.length - suffix);
  model.pushEditOperations(
    [],
    [{
      range: new monaco.Range(start.lineNumber, start.column, end.lineNumber, end.column),
      text: nextText.slice(prefix, nextText.length - suffix),
    }],
    () => null,
  );
}

function markdownForDocumentModel(doc: OpenDocument, markdown: string) {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  return ensureDocumentModel(doc).getEOL() === "\r\n" ? normalized.replace(/\n/g, "\r\n") : normalized;
}

function syncMarkdownModelFromEditor(doc = activeDocument()) {
  if (
    !markdownEditor ||
    doc.markdownEditMode !== "wysiwyg" ||
    state.activeId !== doc.id ||
    markdownEditorDocumentId !== doc.id ||
    doc.readOnly
  ) {
    return;
  }
  const editorMarkdown = markdownEditor.getUnsynchronizedMarkdown();
  if (editorMarkdown === null) return;
  const markdown = markdownForDocumentModel(doc, editorMarkdown);
  const model = ensureDocumentModel(doc);
  if (markdown === model.getValue()) {
    markdownEditor.markSynchronized(editorMarkdown);
    return;
  }
  markdownSyncingFromEditor = true;
  try {
    replaceModelText(model, markdown);
  } finally {
    markdownSyncingFromEditor = false;
  }
  markdownEditor.markSynchronized(editorMarkdown);
}

function syncMarkdownEditorFromModel(doc = activeDocument(), focus = false) {
  if (!markdownEditor || doc.id !== state.activeId || !isMarkdownLikeDocument(doc)) return;
  const preserveHistory = markdownEditorDocumentId === doc.id;
  markdownEditorDocumentId = doc.id;
  markdownEditor.setMarkdown(documentText(doc), focus, preserveHistory);
  markdownEditor.setReadOnly(editorBusyDepth > 0 || doc.readOnly || isReadingDocument(doc));
}

function scheduleMarkdownEditorSync(doc = activeDocument()) {
  if (
    markdownSyncingFromEditor ||
    doc.id !== state.activeId ||
    !isMarkdownLikeDocument(doc) ||
    doc.markdownEditMode !== "wysiwyg"
  ) {
    return;
  }
  window.clearTimeout(markdownModelSyncTimer);
  markdownModelSyncTimer = window.setTimeout(() => {
    if (doc.id === state.activeId && doc.markdownEditMode === "wysiwyg") {
      syncMarkdownEditorFromModel(doc);
    }
  }, 60);
}

function observeMarkdownImages(root: HTMLElement) {
  markdownImageObserver?.disconnect();
  markdownImageObserver = new MutationObserver(scheduleMarkdownImageRefresh);
  markdownImageObserver.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  scheduleMarkdownImageRefresh();
}

function scheduleMarkdownImageRefresh() {
  window.cancelAnimationFrame(markdownImageRefreshFrame);
  markdownImageRefreshFrame = window.requestAnimationFrame(refreshMarkdownImages);
}

function refreshMarkdownImages() {
  if (!markdownEditor || markdownEditorDocumentId !== activeDocument().id) return;
  refreshMarkdownResources(markdownEditor.root, activeDocument());
}

function resolveMarkdownImageSource(source: string, doc: OpenDocument) {
  const value = source.trim();
  if (!value || /^(?:https?:|data:|blob:|asset:)/i.test(value)) return "";
  const suffixIndex = value.search(/[?#]/);
  const path = suffixIndex >= 0 ? value.slice(0, suffixIndex) : value;
  const suffix = suffixIndex >= 0 ? value.slice(suffixIndex) : "";
  const absolute = absoluteMarkdownResourcePath(path, doc);
  return absolute ? `${convertFileSrc(absolute)}${suffix}` : "";
}

function refreshMarkdownResources(root: ParentNode, doc: OpenDocument) {
  root.querySelectorAll<HTMLImageElement>("img").forEach((image) => {
    image.loading = "lazy";
    image.decoding = "async";
    const current = image.getAttribute("src") ?? "";
    const stored = image.dataset.otterdiveSource;
    if (/^(?:https?:|data:|blob:|asset:)/i.test(current) && !stored) return;
    if (/^https?:\/\/asset\.localhost\//i.test(current) && stored) return;
    const source = stored && /^https?:\/\/asset\.localhost\//i.test(current) ? stored : current;
    if (!source || /^(?:https?:|data:|blob:|asset:)/i.test(source)) return;
    const converted = resolveMarkdownImageSource(source, doc);
    if (!converted) return;
    image.dataset.otterdiveSource = source;
    if (current !== converted) image.setAttribute("src", converted);
  });
}

const headingCache = new WeakMap<OpenDocument, { model: OpenDocument["model"]; source?: string; version: number; items: ReturnType<typeof markdownHeadingLocations> }>();
function documentHeadings(doc: OpenDocument) {
  const version = documentVersion(doc);
  const cached = headingCache.get(doc);
  if (cached?.version === version && cached.model === doc.model && (doc.model || cached.source === doc.text)) return cached.items;
  const items = markdownHeadingLocations(documentText(doc));
  headingCache.set(doc, { model: doc.model, source: doc.model ? undefined : doc.text, version, items });
  return items;
}

function markdownHeadingLocations(markdown: string) {
  const lines = markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const headings: Array<{ level: number; text: string; line: number }> = [];
  let fence: { marker: "`" | "~"; length: number } | null = null;
  const frontMatterMarkers: Record<string, string> = {
    "---": "---",
    "+++": "+++",
    ";;;": ";;;",
    "{": "}",
  };
  const frontMatterEnd = frontMatterMarkers[lines[0] ?? ""];
  let contentStart = 0;
  if (frontMatterEnd) {
    const closingIndex = lines.findIndex((line, index) => index > 0 && line === frontMatterEnd);
    if (closingIndex > 0) contentStart = closingIndex + 1;
  }

  for (let index = contentStart; index < lines.length; index += 1) {
    const line = lines[index];
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (
        fenceMatch &&
        fenceMatch[1][0] === fence.marker &&
        fenceMatch[1].length >= fence.length &&
        fenceMatch[2].trim() === ""
      ) {
        fence = null;
      }
      continue;
    }
    if (fenceMatch) {
      fence = {
        marker: fenceMatch[1][0] as "`" | "~",
        length: fenceMatch[1].length,
      };
      continue;
    }
    if (/^(?: {4}|\t)/.test(line)) continue;

    const atx = /^ {0,3}(#{1,6})(?:[ \t]+(.*?)|[ \t]*)$/.exec(line);
    if (atx) {
      const text = (atx[2] ?? "").replace(/[ \t]+#+[ \t]*$/, "").trim();
      if (text) headings.push({ level: atx[1].length, text, line: index + 1 });
      continue;
    }

    const underline = /^ {0,3}(=+|-+)[ \t]*$/.exec(lines[index + 1] ?? "");
    const text = line.trim();
    if (text && underline) {
      headings.push({ level: underline[1][0] === "=" ? 1 : 2, text, line: index + 1 });
      index += 1;
    }
  }

  return headings;
}

async function renderMarkdownPreview(syncScroll = true) {
  dismissMarkdownLinkPopover?.();
  const doc = activeDocument();
  const preview = $("markdownPreview");
  const editorArea = preview.parentElement;
  const enabled = isMarkdownPreviewEnabled(doc);
  const resize = $("markdownPreviewResize");
  const renderVersion = ++markdownPreviewRenderVersion;
  if (!enabled || !isReadingDocument(doc) || preview.dataset.documentId !== String(doc.id)) readingAnnotations.leave();
  editorArea?.classList.toggle("preview-open", enabled);
  layoutDocumentOutline();
  scheduleOutlineActiveHeading();
  resize.classList.toggle("hidden", !enabled || doc.markdownEditMode === "reading");
  preview.classList.toggle("hidden", !enabled);
  if (!enabled) {
    markdownPreviewResizeState = null;
    document.body.classList.remove("resizing-markdown-preview");
    preview.innerHTML = "";
    requestEditorLayout();
    return;
  }
  applyMarkdownPreviewWidth();
  const source = documentText(doc);
  const previousDocumentId = preview.dataset.documentId;
  if (previousDocumentId !== String(doc.id)) outlineNavigation = null;
  preview.dataset.documentId = String(doc.id);
  if (!source.trim()) {
    preview.innerHTML = markdownPreviewShell(doc, source, `<div class="markdown-preview-empty">空白 Markdown</div>`);
    if (isReadingDocument(doc)) attachReadingAnnotations(preview, doc);
    if (isReadingDocument(doc) && isOutlineVisible()) renderMarkdownOutline();
    requestEditorLayout();
    return;
  }

  if (!preview.querySelector(".markdown-preview-body") || previousDocumentId !== String(doc.id)) {
    preview.innerHTML = markdownPreviewShell(doc, source, `<div class="markdown-preview-empty">正在生成预览</div>`);
  }
  requestEditorLayout();

  try {
    const { renderMarkdownPreviewDiagrams, renderMarkdownPreviewHtml } = await loadMarkdownModule();
    const body = renderMarkdownPreviewHtml(source, markdownPreviewOptions());
    if (!isCurrentMarkdownPreview(renderVersion, doc, source)) return;
    preview.innerHTML = markdownPreviewShell(doc, source, body);
    const previewBody = preview.querySelector<HTMLElement>(".markdown-preview-body");
    if (previewBody) {
      const article = previewBody.querySelector<HTMLElement>(".markdown-body");
      if (article && isReadingDocument(doc)) {
        doc.collapsedMarkdownHeadings ??= new Set(markdownLocations[documentSessionKey(doc)]?.collapsedHeadings);
        installReadingSections(article, markdownHeadingLocations(source), doc.collapsedMarkdownHeadings, () => {
          outlineNavigation = null;
          scheduleOutlineActiveHeading();
          scheduleSessionSave();
        });
      }
      if (isReadingDocument(doc)) {
        // WebKit's default Tab traversal skips links without an explicit tab stop.
        previewBody.querySelectorAll<HTMLAnchorElement>("a[href]:not([tabindex])").forEach(link => { link.tabIndex = 0; });
      }
      refreshMarkdownResources(previewBody, doc);
      void renderMarkdownPreviewDiagrams(previewBody, markdownPreviewOptions())
        .then(() => {
          if (!isCurrentMarkdownPreview(renderVersion, doc, source)) return;
          refreshMarkdownResources(previewBody, doc);
          requestEditorLayout();
        })
        .catch((error) => {
          if (isCurrentMarkdownPreview(renderVersion, doc, source)) {
            log(`Markdown 图表预览失败：${error instanceof Error ? error.message : String(error)}`);
          }
        });
    }
    if (isReadingDocument(doc)) attachReadingAnnotations(preview, doc);
    requestEditorLayout();
    if (syncScroll) window.requestAnimationFrame(syncMarkdownPreviewScroll);
  } catch (error) {
    if (!isCurrentMarkdownPreview(renderVersion, doc, source)) return;
    preview.innerHTML = markdownPreviewShell(doc, source, `<div class="markdown-preview-empty">预览生成失败</div>`);
    if (isReadingDocument(doc)) attachReadingAnnotations(preview, doc);
    log(`Markdown 预览失败：${error instanceof Error ? error.message : String(error)}`);
  }
  if (isReadingDocument(doc) && isOutlineVisible()) renderMarkdownOutline();
}

function attachReadingAnnotations(pane: HTMLElement, doc: OpenDocument) {
  const body = pane.querySelector<HTMLElement>(".markdown-preview-body")!;
  const header = pane.querySelector<HTMLElement>(".markdown-preview-head")!;
  readingAnnotations.attach({
    body, pane, key: documentSessionKey(doc), title: doc.title,
    exportFile: async (text) => {
      const fileName = doc.title.replace(/\.[^.]+$/, "") + "-阅读摘录.md";
      const sourcePath = doc.path;
      const path = await invoke<string | null>("pick_save_path", { request: { defaultDir: preferredDialogDirectory(doc), fileName } });
      if (!path) return;
      if (sourcePath && normalizePathForCompare(sourcePath) === normalizePathForCompare(path)) throw Error("请选择源文档以外的摘录文件");
      // The native save guard also checks aliases, symlinks and hard links.
      const otherOpenPaths = [sourcePath, ...state.documents.flatMap(item => [item.path, item.pendingSavePath])].filter(Boolean);
      await invoke("save_document", { request: { path, text, encoding: "UTF-8", lineEnding: "LF", otherOpenPaths } });
      log(`已导出阅读摘录：${path}`);
    },
  }, header);
}

function markdownPreviewShell(doc: OpenDocument, source: string, body: string) {
  return `
    <header class="markdown-preview-head">
      <div>
        <strong>预览</strong>
        <span>${escapeHtml(doc.title)}</span>
      </div>
      ${isReadingDocument(doc) ? '<button type="button" class="tool-button" data-reading-bookmarks>标题书签</button>' : ""}
      <small>${formatBytes(new Blob([source]).size)}</small>
    </header>
    <div class="markdown-preview-body">${body}</div>
  `;
}

function isCurrentMarkdownPreview(renderVersion: number, doc: OpenDocument, source: string) {
  const active = activeDocument();
  return (
    renderVersion === markdownPreviewRenderVersion &&
    active.id === doc.id &&
    documentText(active) === source &&
    isMarkdownPreviewEnabled(active)
  );
}

function handleMarkdownPreviewClick(event: Event) {
  const button = $("markdownPreview").querySelector(":scope > .markdown-preview-head > [data-reading-bookmarks]");
  if (button && event.target instanceof Node && button.contains(event.target)) {
    void openReadingBookmarks();
    return;
  }
  const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
  if (!anchor || !$("markdownPreview").contains(anchor)) return;
  event.preventDefault();
  const href = anchor.getAttribute("href") ?? "";
  void openMarkdownLink(href);
}

async function readMarkdownPopoverSource(path: string) {
  const key = normalizePathForCompare(path);
  const opened = state.documents.find(doc => !doc.paged && doc.path && normalizePathForCompare(doc.path) === key);
  const limit = markdownPopoverCharacterLimit;
  if (opened) {
    const model = opened.model;
    const text = model
      ? model.getValueInRange(monaco.Range.fromPositions({ lineNumber: 1, column: 1 }, model.getPositionAt(limit)))
      : opened.text.slice(0, limit);
    return { text, truncated: documentValueLength(opened) > limit };
  }
  const chunk = await invoke<FileChunk>("read_file_chunk", { request: { path, offset: 0, limit, encoding: "auto" } });
  return { text: chunk.text, truncated: chunk.hasMore };
}

function scheduleMarkdownPreviewRender() {
  window.clearTimeout(markdownPreviewTimer);
  markdownPreviewTimer = window.setTimeout(() => void renderMarkdownPreview(), 100);
}

function requestEditorLayout(forceRender = true) {
  editorLayoutForceRender ||= forceRender;
  if (editorLayoutFrame !== 0 || editorLayoutSettleFrame !== 0) return;
  editorLayoutFrame = window.requestAnimationFrame(() => {
    editorLayoutFrame = 0;
    if (editorLayoutForceRender) {
      editorLayoutSettleFrame = window.requestAnimationFrame(runEditorLayout);
      return;
    }
    runEditorLayout();
  });
}

function runEditorLayout() {
  editorLayoutSettleFrame = 0;
  const forceRender = editorLayoutForceRender;
  editorLayoutForceRender = false;
  const container = $("editor");
  const rect = container.getBoundingClientRect();
  const width = Math.floor(rect.width);
  const height = Math.floor(rect.height);
  if (width > 0 && height > 0) {
    if (width === editorLayoutWidth && height === editorLayoutHeight) return;
    if (!editor) return;
    editor.layout({ width, height });
    editorLayoutWidth = width;
    editorLayoutHeight = height;
  } else {
    if (forceRender) editor?.layout();
    editorLayoutWidth = -1;
    editorLayoutHeight = -1;
  }
  if (forceRender) editor?.render(true);
}

function restoreEditorSurface() {
  const doc = activeDocument();
  if (!doc || !editor) return;
  const model = ensureDocumentModel(doc);
  if (editor.getModel() !== model) {
    editor.setModel(model);
    if (doc.viewState) editor.restoreViewState(doc.viewState);
  }
  applyEditorPerformanceProfile(doc);
  requestEditorLayout();
}

function attachEditorModel(doc: OpenDocument) {
  // Keep model attachment to one swap. A forced render in requestEditorLayout
  // handles the first-layout race without detaching and rebuilding the view.
  const model = ensureDocumentModel(doc);
  if (editor.getModel() !== model) {
    editor.setModel(model);
    if (doc.viewState) editor.restoreViewState(doc.viewState);
  }
  applyEditorPerformanceProfile(doc);
  renderBookmarkDecorations();
  renderAnalyseBookmarkDecorations();
  requestEditorLayout();
}

function toggleBookmark() {
  const doc = commandDocument();
  const localLine = commandEditor().getPosition()?.lineNumber;
  if (!doc || !localLine) return;
  const firstLine = doc.paged ? pagedDocuments.get(doc.id)?.page?.startLine : 1;
  if (!firstLine) return;
  const line = firstLine + localLine - 1;
  const key = documentSessionKey(doc);
  const lines = new Set(state.bookmarks[key] ?? []);
  if (lines.has(line)) lines.delete(line);
  else lines.add(line);
  state.bookmarks[key] = [...lines].sort((a, b) => a - b);
  if (state.bookmarks[key].length === 0) delete state.bookmarks[key];
  renderBookmarkDecorations();
  scheduleSessionSave();
  log(lines.has(line) ? `已添加第 ${line} 行书签` : `已移除第 ${line} 行书签`);
}

function navigateBookmark(delta: number) {
  const targetEditor = commandEditor();
  const doc = commandDocument();
  const lines = state.bookmarks[documentSessionKey(doc)] ?? [];
  if (lines.length === 0) {
    log("当前文档没有书签");
    return;
  }
  const firstLine = doc.paged ? pagedDocuments.get(doc.id)?.page?.startLine : 1;
  if (!firstLine) return;
  const current = firstLine + (targetEditor.getPosition()?.lineNumber ?? 1) - 1;
  const ordered = delta > 0 ? lines : [...lines].reverse();
  const target = ordered.find((line) => delta > 0 ? line > current : line < current) ?? ordered[0];
  if (doc.paged) return navigateSourceLine(doc, target, 1);
  targetEditor.setPosition({ lineNumber: target, column: 1 });
  targetEditor.revealLineInCenterIfOutsideViewport(target);
  targetEditor.focus();
}

function visibleBookmarkLines(doc: OpenDocument, sourceLines: number[]) {
  const firstLine = doc.paged ? pagedDocuments.get(doc.id)?.page?.startLine : 1;
  if (!firstLine) return [];
  const count = documentLineCount(doc);
  return sourceLines.filter(line => line >= firstLine && line < firstLine + count).map(line => line - firstLine + 1);
}

function renderBookmarkDecorations() {
  const targets = [{ doc: activeDocument(), decorations: bookmarkDecorations }];
  const sideDoc = state.documents.find((doc) => doc.id === sideDocumentId);
  if (sideDoc && sideBookmarkDecorations) targets.push({ doc: sideDoc, decorations: sideBookmarkDecorations });
  for (const { doc, decorations } of targets) {
    if (!doc.model || !decorations) continue;
    const lines = visibleBookmarkLines(doc, state.bookmarks[documentSessionKey(doc)] ?? []);
    decorations.set(lines.map((line) => ({
      range: new monaco.Range(line, 1, line, 1),
      options: {
        isWholeLine: true,
        linesDecorationsClassName: "otterdive-bookmark-glyph",
        overviewRuler: {
          color: state.darkMode ? "#858bff" : "#4f46e5",
          position: monaco.editor.OverviewRulerLane.Left,
        },
      },
    })));
  }
}

function renderAnalyseBookmarkDecorations() {
  if (!analyseBookmarkDecorations || !editor?.getModel()) return;
  const doc = activeDocument();
  const lines = visibleBookmarkLines(doc, analyseBookmarkLines.get(doc.id) ?? []);
  analyseBookmarkDecorations.set(lines.map((line) => ({
    range: new monaco.Range(line, 1, line, 1),
    options: {
      isWholeLine: true,
      linesDecorationsClassName: "otterdive-analyse-bookmark-glyph",
      overviewRuler: {
        color: state.darkMode ? "#f59e0b" : "#d97706",
        position: monaco.editor.OverviewRulerLane.Center,
      },
    },
  })));
}

function syncActiveBookmarkLines(doc = activeDocument()) {
  if (doc.paged) return; // The read-only window contains only a subset of the source bookmarks.
  const decorations = editor.getModel() === doc.model ? bookmarkDecorations
    : sideEditor?.editor.getModel() === doc.model ? sideBookmarkDecorations : null;
  if (!decorations) return;
  const lines: number[] = [];
  for (let index = 0; index < decorations.length; index += 1) {
    const range = decorations.getRange(index);
    if (range) lines.push(range.startLineNumber);
  }
  const key = documentSessionKey(doc);
  if (lines.length > 0) state.bookmarks[key] = [...new Set(lines)].sort((a, b) => a - b);
  else delete state.bookmarks[key];
}

function syncMarkdownPreviewScroll() {
  if (!state.workbench.syncScroll || activeDocument().markdownEditMode !== "split" || markdownScrollSyncing || !isMarkdownLikeDocument()) return;
  markdownScrollSyncing = true;
  $("markdownPreview").scrollTop = mapScrollPosition(editor.getScrollTop(), markdownScrollAnchors());
  window.requestAnimationFrame(() => { markdownScrollSyncing = false; });
}

function markdownScrollAnchors() {
  const preview = $("markdownPreview");
  const headings = documentHeadings(activeDocument());
  const rendered = [...preview.querySelectorAll<HTMLElement>(".markdown-preview-body h1, .markdown-preview-body h2, .markdown-preview-body h3, .markdown-preview-body h4, .markdown-preview-body h5, .markdown-preview-body h6")];
  const sourceMax = Math.max(0, editor.getScrollHeight() - editor.getLayoutInfo().height);
  const targetMax = Math.max(0, preview.scrollHeight - preview.clientHeight);
  const anchors = [{ source: 0, target: 0 }];
  for (let index = 0; index < Math.min(headings.length, rendered.length); index++) {
    anchors.push({ source: Math.min(sourceMax, editor.getTopForLineNumber(headings[index].line)), target: Math.min(targetMax, rendered[index].getBoundingClientRect().top - preview.getBoundingClientRect().top + preview.scrollTop) });
  }
  anchors.push({ source: sourceMax, target: targetMax });
  return anchors;
}

function syncMarkdownSourceScroll() {
  if (!state.workbench.syncScroll || activeDocument().markdownEditMode !== "split" || markdownScrollSyncing || !isMarkdownLikeDocument()) return;
  markdownScrollSyncing = true;
  editor.setScrollTop(mapScrollPosition($("markdownPreview").scrollTop, markdownScrollAnchors().map(({ source, target }) => ({ source: target, target: source }))));
  window.requestAnimationFrame(() => { markdownScrollSyncing = false; });
}

function isMarkdownPreviewEnabled(doc = activeDocument()) {
  return (doc.markdownEditMode === "split" || doc.markdownEditMode === "reading") && isMarkdownLikeDocument(doc);
}

function isMarkdownWysiwygActive(doc = activeDocument()) {
  return doc.markdownEditMode === "wysiwyg" && isMarkdownLikeDocument(doc) && markdownEditorDocumentId === doc.id;
}

function isMarkdownEditMode(value: unknown): value is MarkdownEditMode {
  return value === "wysiwyg" || value === "split" || value === "source" || value === "reading";
}

function markdownEditModeLabel(mode: MarkdownEditMode) {
  if (mode === "reading") return "阅读";
  if (mode === "wysiwyg") return "即时编辑";
  if (mode === "split") return "分屏预览";
  return "源码";
}

function isMarkdownLikeDocument(doc = activeDocument()) {
  return !doc.paged && hasMarkdownFormat(doc);
}

function hasMarkdownFormat(doc: OpenDocument) {
  if (isMarkdownLikeLanguage(doc.language)) return true;
  return isMarkdownFilePath(doc.path || doc.title);
}

function isMarkdownLikeLanguage(language: string) {
  return language.toLowerCase() === "markdown" || language.toLowerCase() === "mdx";
}

function setFindView(view: FindView, persist = true) {
  if (!["find", "replace", "workspace-find", "workspace-replace"].includes(view)) view = "find";
  if ((view === "workspace-find" || view === "workspace-replace") && state.mode !== "workspace") view = "find";
  state.findView = view;
  $("findPopover").dataset.view = view;
  document.querySelectorAll<HTMLButtonElement>("[data-find-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.findView === view);
  });

  const workspaceVisible = view === "workspace-find" || view === "workspace-replace";
  const replaceVisible = view === "replace" || view === "workspace-replace";
  toggleInputRow("replaceInput", replaceVisible);
  $("workspaceSearchFields").classList.toggle("hidden", !workspaceVisible);
  toggleCheckRow("reverseSearchInput", !workspaceVisible);
  toggleCheckRow("wrapSearchInput", !workspaceVisible);
  toggleCheckRow("searchSelectionInput", !workspaceVisible);
  toggleCheckRow("allOpenFilesInput", !workspaceVisible);

  toggleAction("findNextButton", view === "find");
  toggleAction("findPreviousButton", view === "find");
  toggleAction("findCurrentButton", view === "find");
  toggleAction("replaceCurrentButton", view === "replace");
  toggleAction("replaceAllCurrentButton", view === "replace");
  toggleAction("findWorkspaceButton", view === "workspace-find");
  toggleAction("previewWorkspaceReplaceButton", view === "workspace-replace");
  renderCurrentFindMode();
  renderSearchSidebarResults();
  if (persist) scheduleSessionSave();
}

function toggleInputRow(id: string, visible: boolean) {
  $(id).closest(".search-history-field, label")?.classList.toggle("hidden", !visible);
}

function toggleCheckRow(id: string, visible: boolean) {
  $(id).closest("label")?.classList.toggle("hidden", !visible);
}

function toggleAction(id: string, visible: boolean) {
  $(id).classList.toggle("hidden", !visible);
}

function isWorkspaceFindView(view = state.findView) {
  return view === "workspace-find" || view === "workspace-replace";
}

function searchAllOpenFilesEnabled() {
  return ($("allOpenFilesInput") as HTMLInputElement).checked;
}

function toggleFindOpen(options: { prefillFromSelection?: boolean } = {}) {
  const workspace = isWorkspaceFindView();
  const input = $(workspace ? "findInput" : "currentFindInput") as HTMLInputElement;
  const currentFindAlreadyOpen = !$("currentFindDock").classList.contains("hidden");
  if (!workspace && !currentFindAlreadyOpen) captureCurrentSearchSelection();
  if (!workspace && !currentFindAlreadyOpen && isMarkdownWysiwygActive() && markdownEditor) {
    markdownEditor.captureSearchSelection();
  }
  if (!workspace) syncSearchControlsToCurrent();
  if (options.prefillFromSelection) {
    const selectedText = selectedEditorTextForFind();
    if (selectedText) {
      input.value = selectedText;
      if (!workspace) syncCurrentFindControls();
      scheduleSessionSave();
    }
  }
  if (isWorkspaceFindView()) {
    setCurrentFindDockOpen(false);
    setRightTool("search");
    $("findPopover").classList.remove("hidden");
    $("app").classList.add("right-sidebar-open");
    setRightSidebarWidth(state.rightSidebarWidth);
    renderRightSidebar();
    renderRightSidebarToggle();
  } else {
    setCurrentFindDockOpen(true);
    closeCurrentFindHistory();
    renderCurrentFindMode();
    requestEditorLayout();
  }
  input.focus();
  input.select();
  if (!workspace) scheduleCurrentFind();
}

function handleCurrentFindInput(event: Event) {
  if (isInputMethodComposing(event as InputEvent)) {
    cancelScheduledCurrentFind();
    return;
  }
  scheduleCurrentFind();
}

function cancelScheduledCurrentFind() {
  window.clearTimeout(currentFindTimer);
}

function scheduleCurrentFind() {
  syncCurrentFindControls();
  window.clearTimeout(currentFindTimer);
  // A pending paged search can finish and navigate during the debounce delay.
  if (state.workspaceSearchStatus === "searching" && hasCurrentSearchResults()
    && !validatePagedSearchPattern($<HTMLInputElement>("findInput").value)) return;
  currentFindTimer = window.setTimeout(() => {
    if ($("currentFindDock").classList.contains("hidden")) return;
    if (!(($("currentFindInput") as HTMLInputElement).value)) {
      resetSearchResults(true);
      return;
    }
    const input = $("currentFindInput") as HTMLInputElement;
    const keepInputFocus = document.activeElement === input;
    findSelectedDocuments(false, false, false);
    if (keepInputFocus) input.focus();
  }, 400);
}

function syncSearchControlsToCurrent() {
  ($("currentFindInput") as HTMLInputElement).value = ($("findInput") as HTMLInputElement).value;
  ($("currentReplaceInput") as HTMLInputElement).value = ($("replaceInput") as HTMLInputElement).value;
  ($("currentMatchCaseInput") as HTMLInputElement).checked = ($("matchCaseInput") as HTMLInputElement).checked;
  ($("currentWholeWordInput") as HTMLInputElement).checked = ($("wholeWordInput") as HTMLInputElement).checked;
  ($("currentRegexInput") as HTMLInputElement).checked = getSearchMode() === "regex";
  ($("currentExtendedInput") as HTMLInputElement).checked = getSearchMode() === "extended";
  ($("currentSelectionInput") as HTMLInputElement).checked = ($("searchSelectionInput") as HTMLInputElement).checked;
  ($("currentWrapInput") as HTMLInputElement).checked = ($("wrapSearchInput") as HTMLInputElement).checked;
  ($("currentReverseInput") as HTMLInputElement).checked = ($("reverseSearchInput") as HTMLInputElement).checked;
  ($("currentAllOpenFilesInput") as HTMLInputElement).checked = searchAllOpenFilesEnabled();
  renderCurrentFindMode();
  renderCurrentFindCount();
}

function syncCurrentFindControls() {
  ($("findInput") as HTMLInputElement).value = ($("currentFindInput") as HTMLInputElement).value;
  ($("replaceInput") as HTMLInputElement).value = ($("currentReplaceInput") as HTMLInputElement).value;
  ($("matchCaseInput") as HTMLInputElement).checked = ($("currentMatchCaseInput") as HTMLInputElement).checked;
  ($("wholeWordInput") as HTMLInputElement).checked = ($("currentWholeWordInput") as HTMLInputElement).checked;
  setSearchMode(($("currentRegexInput") as HTMLInputElement).checked ? "regex"
    : ($("currentExtendedInput") as HTMLInputElement).checked ? "extended" : "literal");
  ($("searchSelectionInput") as HTMLInputElement).checked = ($("currentSelectionInput") as HTMLInputElement).checked;
  ($("wrapSearchInput") as HTMLInputElement).checked = ($("currentWrapInput") as HTMLInputElement).checked;
  ($("reverseSearchInput") as HTMLInputElement).checked = ($("currentReverseInput") as HTMLInputElement).checked;
  ($("allOpenFilesInput") as HTMLInputElement).checked = ($("currentAllOpenFilesInput") as HTMLInputElement).checked;
  scheduleSessionSave();
}

function renderCurrentFindMode() {
  const replace = state.findView === "replace";
  $("currentReplaceInput").classList.toggle("hidden", !replace);
  $("currentReplaceButton").classList.toggle("hidden", !replace);
  $("currentReplaceAllButton").classList.toggle("hidden", !replace);
  renderSearchScopeControls();
}

function renderSearchScopeControls() {
  const allOpenFiles = searchAllOpenFilesEnabled();
  ($("currentAllOpenFilesInput") as HTMLInputElement).checked = allOpenFiles;
  $("currentFindCount").classList.toggle("multi-file", allOpenFiles);
  const selectionInput = $<HTMLInputElement>("searchSelectionInput");
  selectionInput.disabled = allOpenFiles;
  const currentSelectionInput = $<HTMLInputElement>("currentSelectionInput");
  currentSelectionInput.disabled = allOpenFiles;
  const currentSelectionLabel = currentSelectionInput.closest("label");
  if (currentSelectionLabel) currentSelectionLabel.title = allOpenFiles
    ? "多文件搜索不使用当前选区"
    : "仅选区：在所选文本范围内查找";
  const selectionLabel = selectionInput.closest("label");
  selectionLabel?.classList.toggle("scope-disabled", allOpenFiles);
  if (selectionLabel) selectionLabel.title = allOpenFiles ? "多文件搜索不使用当前选区" : "选取范围内";

  const findLabel = allOpenFiles ? "查找全部打开文件" : "全部查找";
  const replaceAllLabel = allOpenFiles ? "替换全部打开文件" : "全部替换";
  const findButtonLabel = $("findCurrentButton").querySelector<HTMLElement>(":scope > span:last-child");
  const replaceButtonLabel = $("replaceAllCurrentButton").querySelector<HTMLElement>(":scope > span:last-child");
  if (findButtonLabel) findButtonLabel.textContent = findLabel;
  if (replaceButtonLabel) replaceButtonLabel.textContent = replaceAllLabel;
  $("findCurrentButton").title = findLabel;
  $("replaceAllCurrentButton").title = replaceAllLabel;
  $("currentFindAllButton").title = findLabel;
  $("currentFindAllButton").setAttribute("aria-label", findLabel);
  $("currentReplaceAllButton").title = replaceAllLabel;
  $("currentReplaceAllButton").setAttribute("aria-label", replaceAllLabel);
}

function renderCurrentFindCount(direction: FindDirection = "none") {
  const selectedScope: SearchScope = searchAllOpenFilesEnabled() ? "open" : "current";
  const currentResults = state.searchScope === selectedScope ? state.results : null;
  const currentFindCount = $("currentFindCount");
  let text = "0 个结果";
  if (currentResults?.total) {
    const active = state.activeResultIndex >= 0 ? state.activeResultIndex + 1 : 0;
    const count = active > 0 ? `${active}/${currentResults.total}` : `${currentResults.total} 个结果`;
    text = selectedScope === "open" ? `${count} · ${currentResults.hits.length} 文件` : count;
  } else if (direction !== "none" && currentResults?.total === 0 && state.searchQuery) {
    triggerNoMatchNudge($("currentFindDock").querySelector<HTMLElement>(".current-find-query"));
  }
  if (!currentFindCount.isConnected) currentFindCount.textContent = text;
  else updateOdometerText(currentFindCount, text, currentFindCount.textContent === text ? "none" : direction);
}

function currentSearchPatternError(query: string) {
  if (getSearchMode() !== "regex" || !query) return "";
  try {
    const expression = new RegExp(query);
    return expression.test("") ? "正则表达式不能匹配空字符串" : "";
  } catch {
    return "正则表达式无效";
  }
}

function setCurrentFindError(message: string) {
  const input = $<HTMLInputElement>("currentFindInput");
  input.classList.toggle("error", Boolean(message));
  input.setAttribute("aria-invalid", String(Boolean(message)));
  if (message) input.title = message;
  else input.removeAttribute("title");
}

function setCurrentFindDockOpen(open: boolean) {
  if (!open) cancelScheduledCurrentFind();
  $("currentFindDock").classList.toggle("hidden", !open);
  document.body.classList.toggle("current-find-open", open);
  if (open) markdownEditor?.hideFloatTools();
}

function closeFind() {
  if (!$("currentFindDock").classList.contains("hidden")) {
    syncCurrentFindControls();
    commitSearchHistory();
    closeCurrentFindHistory();
    setCurrentFindDockOpen(false);
    resetSearchResults();
    requestEditorLayout();
    focusActiveEditor();
    return;
  }
  closeRightSidebar();
}

function closeRightSidebar() {
  // Keep the channel alive for the final cancelled event and its partial results.
  if (state.workspaceSearchStatus === "searching") void cancelWorkspaceSearch();
  const discardPreview = state.workspaceSearchStatus === "previewing";
  if (discardPreview) discardWorkspacePreview();
  $("findPopover").classList.add("hidden");
  closeSearchHistory();
  $("app").classList.remove("right-sidebar-open");
  if (discardPreview) renderSearchSidebarResults();
  renderRightSidebarToggle();
  requestEditorLayout();
  focusActiveEditor();
  scheduleSessionSave();
}

function focusActiveEditor() {
  if (markdownSections?.active) $("pagedSectionPreview").focus();
  else if (isMarkdownWysiwygActive() && markdownEditor) markdownEditor.focus();
  else editor.focus();
}

function toggleRightSidebar() {
  if (!$("findPopover").classList.contains("hidden")) {
    closeRightSidebar();
    return;
  }
  const workspace = state.mode === "workspace" && Boolean(state.workspace);
  const currentResults = hasCurrentSearchResults();
  if (currentResults) {
    state.rightTool = "search";
  } else if (workspace) {
    setFindView(isWorkspaceFindView() ? state.findView : "workspace-find");
    state.rightTool = "search";
    setCurrentFindDockOpen(false);
  } else {
    return;
  }
  $("findPopover").classList.remove("hidden");
  $("app").classList.add("right-sidebar-open");
  setRightSidebarWidth(state.rightSidebarWidth);
  renderRightSidebar();
  renderRightSidebarToggle();
  if (state.rightTool === "search") ($("findInput") as HTMLInputElement).focus();
  scheduleSessionSave();
}

function renderRightSidebarToggle() {
  const open = !$("findPopover").classList.contains("hidden");
  const available = open || hasCurrentSearchResults()
    || (state.mode === "workspace" && Boolean(state.workspace));
  const analyseOpen = open && state.rightTool === "analyse";
  $("analyseButton").classList.toggle("active", analyseOpen);
  $("analyseButton").setAttribute("aria-pressed", String(analyseOpen));
  const button = $<HTMLButtonElement>("rightSidebarToggleButton");
  $("rightToolTabs").classList.toggle("hidden", !available);
  button.classList.toggle("hidden", !available);
  const label = open ? "收起右侧栏" : "打开侧边工具栏";
  button.classList.toggle("active", open);
  button.setAttribute("aria-label", label);
  button.title = label;
  button.innerHTML = iconSvg(open ? "PanelRightClose" : "PanelRightOpen");
}

function setRightTool(tool: RightTool) {
  state.rightTool = tool;
  renderRightSidebar();
  scheduleSessionSave();
}

function openAnalysePanel() {
  state.rightTool = "analyse";
  $("findPopover").classList.remove("hidden");
  $("app").classList.add("right-sidebar-open");
  setRightSidebarWidth(state.rightSidebarWidth);
  renderRightSidebar();
  renderRightSidebarToggle();
  analysePanel?.layout();
  scheduleSessionSave();
}

function toggleAnalysePanel() {
  const open = !$("findPopover").classList.contains("hidden") && state.rightTool === "analyse";
  if (open) closeRightSidebar();
  else openAnalysePanel();
}

function addSelectionAsAnalysePattern() {
  const selectedText = selectedSourceTextForAnalyse();
  if (!selectedText) return;
  openAnalysePanel();
  analysePanel?.addSelectionAsPattern(selectedText);
}

function openMarkdownOutline() {
  if (!isMarkdownLikeDocument()) return;
  if (!state.outlineOpen) {
    state.outlineOpen = true;
    renderDocumentOutline();
    scheduleSessionSave();
  }
  const filter = $<HTMLInputElement>("outlineFilter");
  filter.focus();
  filter.select();
}

function renderDocumentOutline() {
  const markdown = isMarkdownLikeDocument();
  const visible = markdown && state.outlineOpen;
  const filter = $<HTMLInputElement>("outlineFilter");
  if (!visible || filter.dataset.documentId !== String(state.activeId)) {
    filter.value = "";
    filter.dataset.documentId = String(state.activeId);
  }
  const view = $("documentView");
  view.classList.toggle("has-outline", visible);
  view.classList.toggle("outline-left", state.outlinePosition === "left");
  $("documentOutline").classList.toggle("hidden", !visible);
  $("documentOutline").classList.toggle("outline-on-hover", state.outlineDisplayMode === "hover");
  $("outlineButton").classList.toggle("hidden", !markdown);
  $("outlineButton").classList.toggle("active", visible);
  $("outlineButton").setAttribute("aria-pressed", String(visible));
  $<HTMLSelectElement>("outlineDisplayMode").value = state.outlineDisplayMode;
  const positionLabel = state.outlinePosition === "left" ? "移到右侧" : "移到左侧";
  $("outlinePositionButton").textContent = positionLabel;
  if (visible) renderMarkdownOutline();
  else ($("outlineOptions") as HTMLDetailsElement).open = false;
  layoutDocumentOutline();
  requestEditorLayout();
}

function layoutDocumentOutline() {
  const view = $("documentView");
  const width = view.clientWidth;
  const contentWidth = getComputedStyle($("markdownWysiwyg")).getPropertyValue("--markdown-content-width").trim();
  const layout = documentOutlineLayout(width, contentWidth, isOutlineVisible(), $("editorArea").classList.contains("preview-open"));
  view.style.setProperty("--outline-width", `${layout.outlineWidth}px`);
  view.style.setProperty("--document-inset", `${layout.inset}px`);
}

function markdownPreviewHeadingOffset() {
  return Math.max(outlineHeadingOffset, ($("markdownPreview").querySelector<HTMLElement>(".markdown-preview-head")?.offsetHeight ?? 0) + 8);
}

function activeReadingHeadingIndex(headings: NodeListOf<HTMLElement>) {
  const preview = $("markdownPreview");
  outlineNavigation = retainedOutlineNavigation(outlineNavigation, preview.scrollTop);
  if (outlineNavigation && headings[outlineNavigation.index]) return outlineNavigation.index;
  const bounds = preview.getBoundingClientRect();
  const top = bounds.top + markdownPreviewHeadingOffset() + 1;
  let active = -1;
  for (let i = 0; i < headings.length; i++) {
    const rect = headings[i].getClientRects()[0];
    if (!rect) continue;
    if (rect.top > top) {
      if (active === -1 && rect.top < bounds.bottom) active = i;
      break;
    }
    active = i;
  }
  return active;
}

async function openReadingBookmarks() {
  const doc = activeDocument();
  if (!isReadingDocument(doc) || markdownNavigating || workspaceMoveInProgress) return;
  const { showReadingBookmarks } = await import("./readingBookmarkDialog");
  const preview = $("markdownPreview");
  if (doc !== activeDocument() || !isReadingDocument(doc) || preview.dataset.documentId !== String(doc.id)
    || document.querySelector(".reading-bookmarks-dialog[open]")) return;
  const headings = preview.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6");
  const current = headings[activeReadingHeadingIndex(headings)];
  const destination = await showReadingBookmarks({
    current: current?.id ? { anchor: current.id, name: current.textContent?.trim() || current.id } : null,
    anchors: new Set([...headings].map(heading => heading.id)),
    bookmarks: readingBookmarks[documentSessionKey(doc)] ?? [],
    onChange: bookmarks => {
      const key = documentSessionKey(doc);
      if (bookmarks.length) readingBookmarks[key] = bookmarks;
      else delete readingBookmarks[key];
      scheduleSessionSave();
    },
  });
  if (destination && doc === activeDocument() && isReadingDocument(doc)) {
    await openMarkdownLink(`#${encodeURIComponent(destination)}`);
    preview.focus({ preventScroll: true });
  }
}

function scheduleOutlineActiveHeading() {
  if (outlineActiveFrame || !isOutlineVisible()) return;
  outlineActiveFrame = requestAnimationFrame(() => {
    outlineActiveFrame = 0;
    const rows = [...$("outlineList").querySelectorAll<HTMLButtonElement>(".outline-row")];
    let active = 0;
    if (isReadingDocument()) {
      active = activeReadingHeadingIndex($("markdownPreview").querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6"));
    } else if (isMarkdownWysiwygActive()) {
      const top = $("markdownWysiwyg").getBoundingClientRect().top + outlineHeadingOffset + 1;
      markdownEditor?.root.querySelectorAll<HTMLElement>(outlineHeadingSelector).forEach((heading, index) => {
        if (heading.getBoundingClientRect().top <= top) active = index;
      });
    } else {
      const line = editor.getVisibleRanges()[0]?.startLineNumber ?? 1;
      rows.forEach((row, index) => {
        if (Number(row.dataset.outlineLine) <= line) active = index;
      });
    }
    const scrollTop = isReadingDocument() ? $("markdownPreview").scrollTop
      : isMarkdownWysiwygActive() ? markdownEditor?.root.scrollTop ?? 0 : editor.getScrollTop();
    outlineNavigation = retainedOutlineNavigation(outlineNavigation, scrollTop);
    if (outlineNavigation) active = outlineNavigation.index;
    rows.forEach((row, index) => {
      if (index === active) row.setAttribute("aria-current", "location");
      else row.removeAttribute("aria-current");
    });
  });
}

function renderRightSidebar() {
  const workspace = state.mode === "workspace" && Boolean(state.workspace);
  const searchAvailable = workspace || hasCurrentSearchResults();
  $("rightSearchToolButton").classList.toggle("hidden", !searchAvailable);
  document.querySelectorAll<HTMLElement>(".workspace-find-view").forEach((button) => {
    button.classList.toggle("hidden", !workspace);
  });
  if (!searchAvailable && state.rightTool === "search") {
    $("findPopover").classList.add("hidden");
    $("app").classList.remove("right-sidebar-open");
  }
  $("rightSearchToolButton").classList.toggle("active", state.rightTool === "search");
  $("searchToolPane").classList.toggle("hidden", state.rightTool !== "search");
  $("analyseToolPane").classList.toggle("hidden", state.rightTool !== "analyse");
  const sidebarOpen = !$("findPopover").classList.contains("hidden");
  if (sidebarOpen && state.rightTool === "analyse") analysePanel?.syncDocument();
  if (sidebarOpen && state.rightTool === "search" && searchResultNavigationDepth === 0) renderSearchSidebarResults();
  renderDocumentOutline();
  renderRightSidebarToggle();
}

function isOutlineVisible() {
  return state.outlineOpen && isMarkdownLikeDocument();
}

function hasCurrentSearchResults() {
  return (state.searchScope === "current" || state.searchScope === "open") && state.results !== null;
}

function selectedEditorTextForFind() {
  if (isMarkdownWysiwygActive() && markdownEditor) {
    const normalized = markdownEditor.selectedText().replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (!normalized || normalized.includes("\n") || normalized.trim().length === 0) return "";
    return normalized.slice(0, 300);
  }
  const selection = editor.getSelection();
  const model = editor.getModel();
  if (!selection || selection.isEmpty() || !model) return "";
  const normalized = model.getValueInRange(selection).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!normalized || normalized.includes("\n") || normalized.trim().length === 0) return "";
  return normalized.slice(0, 300);
}

function selectedSourceTextForAnalyse() {
  if (isMarkdownWysiwygActive()) return "";
  const selection = editor.getSelection();
  const model = editor.getModel();
  if (!selection || selection.isEmpty() || !model) return "";
  return model.getValueInRange(selection);
}

function toggleMenu(id: "languageMenu" | "encodingMenu" | "lineEndingMenu" | "recentMenu") {
  const menu = $(id);
  const open = menu.classList.contains("hidden");
  closeMenus();
  closeFontDropdowns();
  menu.classList.toggle("hidden", !open);
  if (open) {
    if (id === "languageMenu") {
      renderLanguageList(($("languageSearchInput") as HTMLInputElement).value);
    } else if (id === "encodingMenu") {
      renderEncodingList("useEncodingList", useEncoding);
      renderEncodingList("convertEncodingList", convertEncoding);
    } else if (id === "lineEndingMenu") {
      renderLineEndingList();
    } else if (id === "recentMenu") {
      renderRecentFiles();
    }
    const triggerId = id === "recentMenu"
      ? "recentButton"
      : id === "languageMenu"
        ? "languageButton"
        : id === "encodingMenu"
          ? "encodingButton"
          : "lineEndingButton";
    const trigger = $<HTMLButtonElement>(triggerId);
    const rect = trigger.getBoundingClientRect();
    menu.style.right = "auto";
    const menuWidth = menu.offsetWidth || (id === "recentMenu" ? 480 : id === "languageMenu" ? 430 : 360);
    menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8))}px`;
    if (id === "recentMenu") {
      const menuHeight = menu.offsetHeight || Math.min(560, window.innerHeight - 120);
      menu.style.bottom = "auto";
      menu.style.top = `${Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - menuHeight - 8))}px`;
    } else {
      menu.style.top = "auto";
      menu.style.bottom = `${Math.max(34, window.innerHeight - rect.top + 4)}px`;
    }
    trigger.setAttribute("aria-expanded", "true");
  }
  if (open && id === "languageMenu") {
    const input = $("languageSearchInput") as HTMLInputElement;
    input.focus();
    input.select();
  }
}

async function openWorkspaceFind(view: "workspace-find" | "workspace-replace") {
  if (!state.workspace) {
    await enterWorkspaceMode();
    if (!state.workspace) return;
  } else if (state.mode !== "workspace") {
    setWorkMode("workspace");
  }
  ($("directoryInput") as HTMLInputElement).value ||= state.workspace.root;
  setFindView(view);
  toggleFindOpen({ prefillFromSelection: true });
}

function toggleAppMenu(id: "fileMenu" | "editMenu" | "searchMenu" | "viewMenu", trigger: HTMLButtonElement) {
  if ($(id).classList.contains("hidden")) {
    openAppMenu(id, trigger);
  } else {
    closeMenus();
    trigger.focus();
  }
}

function openAppMenu(id: "fileMenu" | "editMenu" | "searchMenu" | "viewMenu", trigger: HTMLButtonElement) {
  closeMenus();
  const menu = $(id);
  const triggerRect = trigger.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(triggerRect.left, window.innerWidth - 280))}px`;
  menu.style.top = "38px";
  menu.classList.remove("hidden");
  trigger.setAttribute("aria-expanded", "true");
  menu.querySelector<HTMLButtonElement>(".menu-row:not(:disabled)")?.focus();
}

function activeAppMenu() {
  return [$("fileMenu"), $("editMenu"), $("searchMenu"), $("viewMenu")].find(
    (menu) => !menu.classList.contains("hidden"),
  ) ?? null;
}

function closeMenus() {
  closeTabOverflowMenu();
  document.querySelectorAll(".tab.context-open").forEach((tab) => tab.classList.remove("context-open"));
  $("languageMenu").classList.add("hidden");
  $("encodingMenu").classList.add("hidden");
  $("lineEndingMenu").classList.add("hidden");
  $("recentMenu").classList.add("hidden");
  $("tabMenu").classList.add("hidden");
  $("treeMenu").classList.add("hidden");
  $("markdownContextMenu").classList.add("hidden");
  $("markdownImageContextMenu").classList.add("hidden");
  $("markdownTableContextMenu").classList.add("hidden");
  closeMarkdownSubmenus();
  $("fileMenu").classList.add("hidden");
  $("editMenu").classList.add("hidden");
  $("searchMenu").classList.add("hidden");
  $("viewMenu").classList.add("hidden");
  document.querySelectorAll<HTMLButtonElement>(".app-menu-trigger").forEach((trigger) => {
    trigger.setAttribute("aria-expanded", "false");
  });
  ["languageButton", "encodingButton", "lineEndingButton", "recentButton"].forEach((id) => {
    $<HTMLButtonElement>(id).setAttribute("aria-expanded", "false");
  });
}

function hasOpenFontDropdown() {
  return Boolean(document.querySelector(".font-dropdown-menu:not(.hidden)"));
}

function closeFontDropdowns() {
  document.querySelectorAll<HTMLElement>(".font-dropdown-menu").forEach((menu) => menu.classList.add("hidden"));
  document.querySelectorAll<HTMLButtonElement>("[data-font-dropdown-trigger]").forEach((trigger) => {
    trigger.setAttribute("aria-expanded", "false");
  });
}

function openCommandPalette(mode: "commands" | "files" = "commands") {
  commandPaletteMode = mode;
  const palette = $("commandPalette");
  palette.classList.remove("hidden");
  const input = $("commandInput") as HTMLInputElement;
  input.value = "";
  input.placeholder = mode === "files" ? "输入文件名或路径" : "输入命令";
  input.setAttribute("aria-label", mode === "files" ? "快速打开文件" : "命令面板");
  commandActiveIndex = 0;
  renderCommandList("");
  input.focus();
  input.oninput = () => {
    commandActiveIndex = 0;
    renderCommandList(input.value);
  };
  input.onkeydown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveCommandSelection(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    const active = $("commandList").querySelector<HTMLButtonElement>(".command-row.active");
    active?.click();
  };
}

function openQuickOpen() {
  openCommandPalette("files");
}

function openCurrentFind(view: "find" | "replace") {
  if (isSideEditorActive()) {
    commandEditor().trigger("command", view === "find" ? "actions.find" : "editor.action.startFindReplaceAction", null);
    return;
  }
  setFindView(view);
  toggleFindOpen({ prefillFromSelection: true });
}

function runEditorAction(actionId: string, successMessage?: string) {
  if (isSideEditorActive()) {
    const doc = commandDocument();
    if ((doc.readOnly || isReadingDocument(doc)) && !["editor.action.selectAll", "editor.action.clipboardCopyAction"].includes(actionId)) return;
    commandEditor().trigger("command", actionId, null);
    commandEditor().focus();
    if (successMessage) log(successMessage);
    return;
  }
  if (isReadingDocument()) {
    if (actionId === "editor.action.selectAll") {
      const body = $("markdownPreview").querySelector(".markdown-preview-body");
      if (body) { const range = document.createRange(); range.selectNodeContents(body); window.getSelection()?.removeAllRanges(); window.getSelection()?.addRange(range); }
    } else if (actionId === "editor.action.clipboardCopyAction") document.execCommand("copy");
    return;
  }
  if ((activeDocument().readOnly || isReadingDocument()) && !["editor.action.selectAll", "editor.action.clipboardCopyAction"].includes(actionId)) return;
  if (isMarkdownWysiwygActive() && markdownEditor) {
    if (actionId === "editor.action.selectAll") {
      markdownEditor.selectAll();
      return;
    }
    const clipboardCommands: Record<string, string> = {
      "editor.action.clipboardCopyAction": "copy",
      "editor.action.clipboardCutAction": "cut",
      "editor.action.clipboardPasteAction": "paste",
    };
    const clipboardCommand = clipboardCommands[actionId];
    if (clipboardCommand) {
      markdownEditor.focus();
      document.execCommand(clipboardCommand);
      return;
    }
  }
  editor.trigger("command", actionId, null);
  editor.focus();
  if (successMessage) log(successMessage);
}

function canOptimizeTextSpacing(doc = commandDocument()) {
  return !doc.readOnly && !doc.paged && !isReadingDocument(doc) && editorBusyDepth === 0 && !workspaceMoveInProgress
    && (isMarkdownLikeDocument(doc) || (doc.languageOverride ?? doc.language) === "plaintext");
}

async function optimizeActiveTextSpacing() {
  const doc = commandDocument();
  if (!canOptimizeTextSpacing(doc)) return;
  const target = commandEditor();
  const wysiwyg = !isSideEditorActive() && isMarkdownWysiwygActive(doc);
  syncMarkdownModelFromEditor(doc);
  const model = ensureDocumentModel(doc);
  const before = model.getValue();
  const version = model.getVersionId();
  const cursor = wysiwyg ? markdownEditor?.getCursorOffset() : sourceSelectionToMarkdownCursor(target.getSelection());
  const point = (position: { line: number; ch: number } | null | undefined) => position
    ? model.getOffsetAt({ lineNumber: position.line + 1, column: position.ch + 1 }) : 0;
  const anchor = point(cursor?.anchor), focus = point(cursor?.focus);
  const selectionStart = Math.min(anchor, focus), selectionEnd = Math.max(anchor, focus);
  const selected = selectionStart !== selectionEnd;
  const offsets = textSpacingEdits(before, isMarkdownLikeDocument(doc))
    .filter(offset => !selected || (offset > selectionStart && offset < selectionEnd));
  if (!offsets.length) { log("中英文间距已是规范格式"); return; }
  await preserveHistory(doc, before);
  if (!canOptimizeTextSpacing(doc) || commandDocument() !== doc || model.isDisposed()
    || target.getModel() !== model || model.getVersionId() !== version) {
    log("文档已变化，已取消间距优化");
    return;
  }
  model.pushStackElement();
  model.pushEditOperations([], offsets.map(offset => {
    const position = model.getPositionAt(offset);
    return { range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column), text: " " };
  }), () => null);
  model.pushStackElement();
  const moved = (offset: number) => {
    const position = model.getPositionAt(offset + offsets.filter(edit => edit <= offset).length);
    return { line: position.lineNumber - 1, ch: position.column - 1 };
  };
  const nextCursor = { anchor: moved(anchor), focus: moved(focus) };
  if (wysiwyg) {
    syncMarkdownEditorFromModel(doc, true);
    markdownEditor?.setCursorOffset(nextCursor);
  } else {
    const selection = markdownCursorToSourceSelection(nextCursor)!;
    target.setSelection(new monaco.Selection(selection.selectionStartLineNumber, selection.selectionStartColumn,
      selection.positionLineNumber, selection.positionColumn));
    target.focus();
  }
  scheduleRecovery(doc);
  log(`已优化${selected ? "选区" : "全文"}中英文间距，补充 ${offsets.length} 处空格`);
}

function isFormattingActionSupported(doc = activeDocument()) {
  if (!editor || isMarkdownWysiwygActive(doc)) return false;
  const language = ensureDocumentModel(doc).getLanguageId() || doc.language || "plaintext";
  if (language === "sql" || supportsDprintLanguage(language)) return true;
  return editor.getAction("editor.action.formatDocument")?.isSupported() ?? false;
}

async function formatActiveDocument() {
  const doc = commandDocument();
  if (doc.readOnly || isReadingDocument(doc) || (!isSideEditorActive() && isMarkdownWysiwygActive())) return;
  await formatDocument(doc, commandEditor());
}

async function formatDocument(doc: OpenDocument, target = editor) {
  const model = ensureDocumentModel(doc);
  const language = model.getLanguageId() || doc.language || "plaintext";
  const label = languageLabel(language);
  const version = model.getVersionId();
  try {
    // onLanguage registers these providers asynchronously after a language switch.
    if (language === "html") await import("monaco-editor/languages/features/html/htmlMode");
    if (["css", "scss", "less"].includes(language)) await import("monaco-editor/languages/features/css/cssMode");
    const action = target.getAction("editor.action.formatDocument");
    if (["html", "css", "scss", "less"].includes(language)) {
      const deadline = performance.now() + 3000;
      while (action && !action.isSupported() && performance.now() < deadline
        && !model.isDisposed() && target.getModel() === model && model.getLanguageId() === language) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 25));
      }
    }
    if (doc.readOnly || model.isDisposed() || model.getLanguageId() !== language
      || model.getVersionId() !== version || target.getModel() !== model) return;
    if (!(language === "sql" || supportsDprintLanguage(language) || action?.isSupported())) {
      const message = `${label} 暂无可用格式化器`;
      log(message);
      await showAlert({
        title: "无法格式化",
        subtitle: `当前按 ${label} 语言处理`,
        body: message,
        okLabel: "知道了",
      });
      return;
    }

    const before = model.getValue();
    await preserveHistory(doc, before);
    if (doc.readOnly || isReadingDocument(doc) || model.isDisposed() || target.getModel() !== model
      || model.getLanguageId() !== language || model.getVersionId() !== version) return;
    model.pushStackElement();
    if (!before.trim()) {
      log(`${label} 已是规范格式`);
      return;
    }

    if (language === "sql") {
      const options = model.getOptions();
      const formatted = await withBusy(
        "正在格式化 SQL",
        () => formatSqlInWorker(before, options.tabSize, !options.insertSpaces),
        { lockEditor: false },
      );
      if (model.isDisposed() || model.getVersionId() !== version || model.getLanguageId() !== language) {
        log("文档内容或语言已变化，已取消格式化");
        return;
      }
      replaceModelText(model, normalizeFormattedText(formatted, model, before));
    } else if (supportsDprintLanguage(language)) {
      const options = model.getOptions();
      const formatted = await withBusy(
        `正在格式化 ${label}`,
        () => formatCodeInWorker(
          language,
          formatterFilePath(language, doc.path || doc.title),
          before,
          options.tabSize,
          !options.insertSpaces,
        ),
        { lockEditor: false },
      );
      if (model.isDisposed() || model.getVersionId() !== version || model.getLanguageId() !== language) {
        log("文档内容或语言已变化，已取消格式化");
        return;
      }
      replaceModelText(model, normalizeFormattedText(formatted, model, before));
    } else {
      await action?.run();
    }
    model.pushStackElement();
    target.focus();
    log(model.getValue() === before ? `${label} 已是规范格式` : `${label} 已格式化`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log(`${label} 格式化失败：${message}`);
    await showAlert({
      title: "格式化失败",
      subtitle: `已按 ${label} 语言处理`,
      body: message,
      okLabel: "知道了",
    });
  }
}

function normalizeFormattedText(text: string, model: monaco.editor.ITextModel, original = model.getValue()) {
  return preserveTrailingNewline(text, original)
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\n/g, model.getEOL());
}

function undoEditor() {
  if (isSideEditorActive()) { runEditorAction("undo"); return; }
  if (isReadingDocument()) return;
  if (isMarkdownWysiwygActive() && markdownEditor) {
    markdownEditor.undo();
    markdownEditor.focus();
    return;
  }
  editor.trigger("command", "undo", null);
  editor.focus();
}

function redoEditor() {
  if (isSideEditorActive()) { runEditorAction("redo"); return; }
  if (isReadingDocument()) return;
  if (isMarkdownWysiwygActive() && markdownEditor) {
    markdownEditor.redo();
    markdownEditor.focus();
    return;
  }
  editor.trigger("command", "redo", null);
  editor.focus();
}

function selectAllEditor() {
  if (isSideEditorActive()) { runEditorAction("editor.action.selectAll"); return; }
  if (isMarkdownWysiwygActive() && markdownEditor) {
    markdownEditor.selectAll();
    return;
  }
  runEditorAction("editor.action.selectAll");
}

function transformToUppercase() {
  runEditorAction("editor.action.transformToUppercase", "已转为大写");
}

function transformToLowercase() {
  runEditorAction("editor.action.transformToLowercase", "已转为小写");
}

async function goToLine() {
  const doc = commandDocument();
  if (doc.paged) {
    const value = await askTextInput({ title: "跳转到行", subtitle: "在完整文件中定位，按需载入目标位置", label: "源文件行号", value: String(pagedDocuments.get(doc.id)?.page?.startLine ?? 1), inputMode: "numeric" });
    if (value !== null && Number.isSafeInteger(Number(value)) && Number(value)>0) await navigateSourceLine(doc, Number(value), 1);
    return;
  }
  const targetEditor = commandEditor();
  const model = targetEditor.getModel();
  if (!model) return;
  const lineCount = model.getLineCount();
  let value = String(targetEditor.getPosition()?.lineNumber ?? 1);
  let subtitle = `当前文档共 ${lineCount} 行`;

  while (true) {
    const input = await askTextInput({
      title: "跳转到行",
      subtitle,
      label: `行号（1 - ${lineCount}）`,
      value,
      inputMode: "numeric",
    });
    if (targetEditor.getModel() !== model || model.isDisposed()) return;
    if (input === null) {
      targetEditor.focus();
      return;
    }
    const lineNumber = Number(input);
    if (Number.isInteger(lineNumber) && lineNumber >= 1 && lineNumber <= lineCount) {
      targetEditor.setPosition({ lineNumber, column: 1 });
      targetEditor.revealLineInCenterIfOutsideViewport(lineNumber);
      targetEditor.focus();
      log(`跳转到第 ${lineNumber} 行`);
      return;
    }
    value = input;
    subtitle = `请输入 1 到 ${lineCount} 之间的整数`;
  }
}

function renderCommandList(query: string) {
  type PaletteEntry = { title: string; detail: string; shortcut: string; action: () => void };
  const normalizedQuery = query.trim().toLowerCase();
  const all: PaletteEntry[] = commandPaletteMode === "files"
    ? quickOpenEntries().filter((item) => `${item.title} ${item.detail}`.toLowerCase().includes(normalizedQuery))
    : [...appCommands.values()]
      .filter(commandVisibleInPalette)
      .filter((item) => `${item.title} ${item.category} ${item.id}`.toLowerCase().includes(normalizedQuery))
      .map((item) => ({
        title: item.title,
        detail: item.category,
        shortcut: activeCommandBindings(item.id)[0] ?? "",
        action: () => void executeAppCommand(item),
      }));
  const visible = all.slice(0, 160);
  commandActions = visible.map((item) => item.action);
  commandActiveIndex = Math.min(commandActiveIndex, Math.max(0, commandActions.length - 1));
  $("commandList").innerHTML = "";
  if (all.length === 0) {
    $("commandList").innerHTML = `<div class="empty compact">${commandPaletteMode === "files" ? "没有匹配文件" : "没有匹配命令"}</div>`;
    return;
  }
  visible.forEach((item, index) => {
    const button = document.createElement("button");
    button.className = `command-row ${index === commandActiveIndex ? "active" : ""}`;
    button.dataset.commandIndex = String(index);
    button.innerHTML = `<strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.detail)}</span>${item.shortcut ? `<kbd>${escapeHtml(bindingLabel(item.shortcut))}</kbd>` : ""}`;
    button.onpointerenter = () => {
      commandActiveIndex = index;
      renderCommandSelection();
    };
    button.onclick = () => {
      $("commandPalette").classList.add("hidden");
      item.action();
    };
    $("commandList").appendChild(button);
  });
}

function setKeymapProfile(value: string) {
  if (!isKeymapProfile(value) || value === state.keymapProfile) return;
  state.keymapProfile = value;
  clearPendingKeybindingChord();
  renderSettingsMenu();
  renderShortcutHints();
  scheduleSessionSave();
  log(`键位方案已切换为 ${KEYMAP_PROFILE_LABELS[value]}`);
}

function keymapProfileDetail() {
  if (state.keymapProfile === "adaptive") {
    const resolved = resolveKeymapProfile(state.keymapProfile, state.mode);
    return `当前${state.mode === "workspace" ? "工作区" : "单文件"}模式使用 ${KEYMAP_PROFILE_LABELS[resolved]} 键位`;
  }
  return `工作区和单文件统一使用 ${KEYMAP_PROFILE_LABELS[state.keymapProfile]} 键位`;
}

function renderKeybindingSettings() {
  const list = $("keybindingList");
  const query = ($<HTMLInputElement>("keybindingSearchInput").value ?? "").trim().toLowerCase();
  const commands = [...appCommands.values()]
    .filter((item) => {
      const bindings = activeCommandBindings(item.id).join(" ");
      return !query || `${item.title} ${item.category} ${item.id} ${bindings}`.toLowerCase().includes(query);
    })
    .sort((a, b) => KEYBINDING_CATEGORY_ORDER.indexOf(a.category) - KEYBINDING_CATEGORY_ORDER.indexOf(b.category)
      || a.title.localeCompare(b.title, "zh-CN"));
  if (commands.length === 0) {
    list.innerHTML = `<div class="empty compact">没有匹配的快捷键</div>`;
    updateKeybindingGroupToggle([], query);
    return;
  }
  const conflicts = keybindingConflictMap();
  const groups = KEYBINDING_CATEGORY_ORDER
    .map((category) => ({ category, commands: commands.filter((item) => item.category === category) }))
    .filter((group) => group.commands.length > 0);
  list.innerHTML = "";
  for (const { category, commands: categoryCommands } of groups) {
    const collapsed = !query && collapsedKeybindingCategories.has(category);
    const customCount = categoryCommands.filter((item) => Object.prototype.hasOwnProperty.call(state.keybindingOverrides, item.id)).length;
    const group = document.createElement("section");
    const groupId = `keybinding-group-${KEYBINDING_CATEGORY_ORDER.indexOf(category)}`;
    group.className = `keybinding-group ${collapsed ? "collapsed" : ""}`;
    group.setAttribute("role", "group");
    group.setAttribute("aria-labelledby", `${groupId}-label`);
    group.innerHTML = `
      <button class="keybinding-group-toggle" type="button" data-keybinding-category="${escapeAttr(category)}" aria-expanded="${String(!collapsed)}" ${query ? "disabled" : ""}>
        <span class="keybinding-group-icon">${iconSvg(KEYBINDING_CATEGORY_ICONS[category])}</span>
        <strong id="${groupId}-label">${escapeHtml(category)}</strong>
        <span class="keybinding-group-meta">${categoryCommands.length} 个命令${customCount > 0 ? ` · ${customCount} 个自定义` : ""}</span>
        <span class="keybinding-group-chevron">${iconSvg("ChevronDown")}</span>
      </button>
      <div class="keybinding-group-body"></div>
    `;
    const body = group.querySelector<HTMLElement>(".keybinding-group-body")!;
    categoryCommands.forEach((item) => body.appendChild(createKeybindingRow(item, conflicts)));
    list.appendChild(group);
  }
  updateKeybindingGroupToggle(groups.map((group) => group.category), query);
  list.querySelectorAll<HTMLButtonElement>("[data-keybinding-category]").forEach((button) => {
    button.addEventListener("click", () => toggleKeybindingGroup(button.dataset.keybindingCategory as CommandCategory));
  });
  list.querySelectorAll<HTMLButtonElement>("[data-record-command]").forEach((button) => {
    button.addEventListener("click", () => startKeybindingRecording(button.dataset.recordCommand ?? ""));
    button.addEventListener("keydown", (event) => {
      if (recordingKeybindingCommandId === button.dataset.recordCommand) handleKeybindingRecorder(event);
    });
  });
  list.querySelectorAll<HTMLButtonElement>("[data-reset-command]").forEach((button) => {
    button.addEventListener("click", () => resetKeybinding(button.dataset.resetCommand ?? ""));
  });
}

function createKeybindingRow(item: AppCommand, conflicts: ReadonlyMap<string, string[]>) {
  const row = document.createElement("div");
  row.className = "keybinding-row";
  row.setAttribute("role", "listitem");
  const bindings = activeCommandBindings(item.id);
  const recording = recordingKeybindingCommandId === item.id;
  const displayBindings = recording && recordingKeybindingStrokes.length > 0
    ? [recordingKeybindingStrokes.join(" ")]
    : bindings;
  const conflict = bindings.some((binding) => (conflicts.get(binding)?.length ?? 0) > 1);
  const custom = Object.prototype.hasOwnProperty.call(state.keybindingOverrides, item.id);
  row.innerHTML = `
    <div class="keybinding-command"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.id)}</span></div>
    <button class="keybinding-value ${recording ? "recording" : ""} ${conflict ? "conflict" : ""}" type="button" data-record-command="${escapeAttr(item.id)}" title="${conflict ? "存在快捷键冲突" : "点击重新录入"}">
      ${recording && displayBindings.length === 0 ? `<span class="keybinding-empty">请按快捷键...</span>` : renderBindingKeys(displayBindings)}
    </button>
    <div class="keybinding-actions"><span class="keybinding-source">${custom ? "自定义" : KEYMAP_PROFILE_LABELS[resolveKeymapProfile(state.keymapProfile, state.mode)]}</span><button class="keybinding-reset" type="button" data-reset-command="${escapeAttr(item.id)}" aria-label="恢复 ${escapeAttr(item.title)} 默认快捷键" title="恢复默认" ${custom ? "" : "disabled"}>${iconSvg("Undo2")}</button></div>
  `;
  return row;
}

function toggleKeybindingGroup(category: CommandCategory) {
  if (!KEYBINDING_CATEGORY_ORDER.includes(category)) return;
  if (collapsedKeybindingCategories.has(category)) collapsedKeybindingCategories.delete(category);
  else collapsedKeybindingCategories.add(category);
  renderKeybindingSettings();
}

function toggleAllKeybindingGroups() {
  if (($<HTMLInputElement>("keybindingSearchInput").value ?? "").trim()) return;
  const categories = KEYBINDING_CATEGORY_ORDER.filter((category) =>
    [...appCommands.values()].some((item) => item.category === category));
  const collapse = !categories.every((category) => collapsedKeybindingCategories.has(category));
  categories.forEach((category) => {
    if (collapse) collapsedKeybindingCategories.add(category);
    else collapsedKeybindingCategories.delete(category);
  });
  renderKeybindingSettings();
}

function updateKeybindingGroupToggle(categories: CommandCategory[], query: string) {
  const button = $<HTMLButtonElement>("toggleKeybindingGroupsButton");
  const allCollapsed = categories.length > 0 && categories.every((category) => collapsedKeybindingCategories.has(category));
  const label = button.querySelector<HTMLElement>("[data-label]");
  const text = allCollapsed ? "全部展开" : "全部收起";
  if (label) label.textContent = text;
  button.disabled = Boolean(query) || categories.length === 0;
  button.title = query ? "清除搜索后可折叠分组" : text;
}

function renderBindingKeys(bindings: string[]) {
  if (bindings.length === 0) return `<span class="keybinding-empty">未绑定</span>`;
  return bindings.map((binding) => binding
    .split(" ")
    .map((stroke) => `<kbd>${escapeHtml(bindingLabel(stroke))}</kbd>`)
    .join(`<span class="keybinding-empty">然后</span>`))
    .join(`<span class="keybinding-empty">或</span>`);
}

function keybindingConflictMap() {
  const map = new globalThis.Map<string, string[]>();
  for (const item of appCommands.values()) {
    for (const binding of activeCommandBindings(item.id)) {
      const ids = map.get(binding) ?? [];
      const overlaps = ids.some((id) => (appCommands.get(id)?.priority ?? 0) === (item.priority ?? 0));
      if (ids.length === 0 || overlaps) map.set(binding, [...ids, item.id]);
      else map.set(binding, ids);
    }
  }
  return map;
}

function startKeybindingRecording(commandId: string) {
  const item = appCommands.get(commandId);
  if (!item) return;
  window.clearTimeout(recordingKeybindingTimer);
  recordingKeybindingCommandId = commandId;
  recordingKeybindingStrokes = [];
  collapsedKeybindingCategories.delete(item.category);
  renderKeybindingSettings();
  listRecordingButton(commandId)?.focus();
}

function handleKeybindingRecorder(event: KeyboardEvent) {
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    cancelKeybindingRecording();
    return;
  }
  if (event.key === "Delete" || event.key === "Backspace") {
    state.keybindingOverrides[recordingKeybindingCommandId] = null;
    finishKeybindingRecordingState();
    renderSettingsMenu();
    renderShortcutHints();
    scheduleSessionSave();
    return;
  }
  const stroke = keyboardEventStroke(event);
  if (!stroke || stroke === "Enter") return;
  recordingKeybindingStrokes.push(stroke);
  renderKeybindingSettings();
  listRecordingButton(recordingKeybindingCommandId)?.focus();
  window.clearTimeout(recordingKeybindingTimer);
  if (recordingKeybindingStrokes.length >= 2) {
    void commitRecordedKeybinding();
  } else {
    recordingKeybindingTimer = window.setTimeout(() => void commitRecordedKeybinding(), 900);
  }
}

async function commitRecordedKeybinding() {
  const commandId = recordingKeybindingCommandId;
  const binding = normalizeBinding(recordingKeybindingStrokes.join(" "));
  if (!commandId || !binding) return;
  const conflicts = [...appCommands.values()].filter((item) =>
    item.id !== commandId && activeCommandBindings(item.id).includes(binding),
  );
  if (conflicts.length > 0) {
    const confirmed = await askConfirm({
      title: "快捷键冲突",
      subtitle: bindingLabel(binding),
      body: `该按键已用于：${conflicts.map((item) => item.title).join("、")}。继续后将移除这些命令的同键绑定。`,
      okLabel: "继续绑定",
      cancelLabel: "取消",
    });
    if (!confirmed) {
      cancelKeybindingRecording();
      return;
    }
    conflicts.forEach((item) => { state.keybindingOverrides[item.id] = null; });
  }
  state.keybindingOverrides[commandId] = binding;
  finishKeybindingRecordingState();
  renderSettingsMenu();
  renderShortcutHints();
  scheduleSessionSave();
}

function cancelKeybindingRecording() {
  finishKeybindingRecordingState();
  renderKeybindingSettings();
}

function finishKeybindingRecordingState() {
  window.clearTimeout(recordingKeybindingTimer);
  recordingKeybindingCommandId = "";
  recordingKeybindingStrokes = [];
}

function listRecordingButton(commandId: string) {
  return $("keybindingList").querySelector<HTMLButtonElement>(`[data-record-command="${CSS.escape(commandId)}"]`);
}

function resetKeybinding(commandId: string) {
  if (!Object.prototype.hasOwnProperty.call(state.keybindingOverrides, commandId)) return;
  delete state.keybindingOverrides[commandId];
  renderSettingsMenu();
  renderShortcutHints();
  scheduleSessionSave();
}

async function resetAllKeybindings() {
  if (Object.keys(state.keybindingOverrides).length === 0) return;
  const confirmed = await askConfirm({
    title: "恢复默认快捷键",
    subtitle: KEYMAP_PROFILE_LABELS[state.keymapProfile],
    body: "所有自定义快捷键将恢复为当前键位方案的默认值。",
    okLabel: "恢复默认",
    cancelLabel: "取消",
  });
  if (!confirmed) return;
  state.keybindingOverrides = {};
  renderSettingsMenu();
  renderShortcutHints();
  scheduleSessionSave();
}

async function exportKeybindings() {
  const path = await invoke<string | null>("pick_save_path", {
    request: { defaultDir: preferredDialogDirectory(), fileName: "otterdive-keybindings.json" },
  });
  if (!path) return;
  const text = JSON.stringify({
    version: 1,
    profile: state.keymapProfile,
    overrides: state.keybindingOverrides,
  }, null, 2);
  await invoke("save_document", {
    request: { path, text, encoding: "UTF-8", lineEnding: "LF" },
  });
  log(`快捷键已导出 ${path}`);
}

async function importKeybindings() {
  const path = await invoke<string | null>("pick_file_path", {
    request: { defaultDir: preferredDialogDirectory() },
  });
  if (!path) return;
  try {
    const dto = await invoke<DocumentDto>("open_path", { path });
    const parsed = JSON.parse(dto.text) as { profile?: unknown; overrides?: unknown };
    const profile = isKeymapProfile(parsed.profile) ? parsed.profile : state.keymapProfile;
    const overrides = normalizeKeybindingOverrides(parsed.overrides);
    const unknown = Object.keys(overrides).filter((commandId) => !appCommands.has(commandId));
    if (unknown.length > 0) throw new Error(`包含未知命令：${unknown.slice(0, 4).join("、")}`);
    state.keymapProfile = profile;
    state.keybindingOverrides = overrides;
    renderSettingsMenu();
    renderShortcutHints();
    scheduleSessionSave();
    log(`快捷键已导入 ${path}`);
  } catch (error) {
    log(`快捷键导入失败：${String(error)}`);
  }
}

async function pastePlainText() {
  const doc = commandDocument();
  const target = commandEditor();
  const model = target.getModel();
  if (doc.readOnly || isReadingDocument(doc)) return;
  if (!isSideEditorActive() && isMarkdownWysiwygActive() && markdownEditor) {
    await markdownEditor.pasteAsPlainText();
    return;
  }
  try {
    const text = await navigator.clipboard.readText();
    if (!model || model.isDisposed() || target.getModel() !== model || doc.readOnly || isReadingDocument(doc)) return;
    const selections = target.getSelections() ?? [];
    target.pushUndoStop();
    target.executeEdits("paste-plain", selections.map((range) => ({ range, text, forceMoveMarkers: true })));
    target.pushUndoStop();
    target.focus();
  } catch (error) {
    await showWorkbenchError(`粘贴纯文本失败：${String(error)}`);
  }
}

async function runMarkdownShortcutAction(action: string) {
  if (isMarkdownWysiwygActive() && markdownEditor) {
    await runMarkdownContextAction(action);
    return;
  }
  if (!isMarkdownLikeDocument()) return;
  if (action.startsWith("format:")) {
    applyMarkdownInlineFormat(action.slice("format:".length));
    return;
  }
  if (action.startsWith("paragraph:")) {
    applyMarkdownParagraphFormat(action.slice("paragraph:".length));
    return;
  }
  if (action === "insert:image") {
    const path = await pickMarkdownImagePath();
    if (path) insertMarkdownSnippet(`![图片](${path})`);
    return;
  }
  if (action === "insert:table") {
    insertMarkdownSnippet("| 列 1 | 列 2 |\n| --- | --- |\n|     |     |");
  }
}

function applyMarkdownInlineFormat(format: string) {
  const markers: Record<string, readonly [string, string]> = {
    strong: ["**", "**"],
    em: ["*", "*"],
    inline_code: ["`", "`"],
    link: ["[", "](url)"],
  };
  const marker = markers[format];
  if (!marker) return;
  const model = editor.getModel();
  const selections = editor.getSelections() ?? [];
  if (!model || selections.length === 0) return;
  editor.executeEdits("markdown-format", selections.map((range) => ({
    range,
    text: `${marker[0]}${model.getValueInRange(range)}${marker[1]}`,
    forceMoveMarkers: true,
  })));
  editor.focus();
}

function applyMarkdownParagraphFormat(format: string) {
  const model = editor.getModel();
  const selections = editor.getSelections() ?? [];
  if (!model || selections.length === 0) return;
  if (format === "pre" || format === "mathblock") {
    const fence = format === "pre" ? "```" : "$$";
    editor.executeEdits("markdown-block", selections.map((range) => ({
      range,
      text: `${fence}\n${model.getValueInRange(range)}\n${fence}`,
      forceMoveMarkers: true,
    })));
    editor.focus();
    return;
  }
  const heading = format.match(/^heading ([1-6])$/)?.[1];
  const lines = new Set<number>();
  selections.forEach((range) => {
    for (let line = range.startLineNumber; line <= range.endLineNumber; line += 1) lines.add(line);
  });
  editor.executeEdits("markdown-paragraph", [...lines].map((lineNumber) => {
    const range = new monaco.Range(lineNumber, 1, lineNumber, model.getLineMaxColumn(lineNumber));
    const content = model.getLineContent(lineNumber).replace(/^\s{0,3}#{1,6}\s+/, "");
    return { range, text: heading ? `${"#".repeat(Number(heading))} ${content}` : content };
  }));
  editor.focus();
}

function insertMarkdownSnippet(text: string) {
  const selections = editor.getSelections() ?? [];
  editor.executeEdits("markdown-insert", selections.map((range) => ({ range, text, forceMoveMarkers: true })));
  editor.focus();
}

function commandVisibleInPalette(item: AppCommand) {
  if (!(item.enabled?.() ?? true)) return false;
  if (item.id === "markdown.workspaceLinks") return Boolean(state.workspace);
  if (item.id === "markdown.backlinks") return Boolean(state.workspace && activeDocument().path && isMarkdownLikeDocument());
  if (item.id.startsWith("markdown.")) return isMarkdownLikeDocument();
  return true;
}

let quickFiles: { workspace: WorkspaceDto; entries: Array<{ key: string; title: string; detail: string; shortcut: string; action: () => void }> } | undefined;
function quickOpenEntries() {
  const entries: Array<{ title: string; detail: string; shortcut: string; action: () => void }> = [];
  const seen = new Set<string>();
  for (const doc of state.documents) {
    const key = doc.path ?? `document:${doc.id}`;
    seen.add(key.toLowerCase());
    entries.push({
      title: doc.title,
      detail: doc.path ?? "已打开的临时文件",
      shortcut: "",
      action: () => activateDocument(doc.id),
    });
  }
  if (state.workspace && quickFiles?.workspace !== state.workspace) {
    const keys = new Set<string>();
    const files = [];
    for (const item of state.workspace.items) {
      const key = item.path.toLowerCase();
      if (item.isDir || keys.has(key)) continue;
      keys.add(key);
      files.push({ key, title: item.name, detail: item.path, shortcut: "", action: () => void openPath(item.path) });
    }
    quickFiles = { workspace: state.workspace, entries: files };
  }
  for (const item of state.workspace && quickFiles ? quickFiles.entries : []) {
    if (!seen.has(item.key)) { seen.add(item.key); entries.push(item); }
  }
  for (const path of state.recentFiles) {
    if (seen.has(path.toLowerCase())) continue;
    seen.add(path.toLowerCase());
    entries.push({ title: fileNameFromPath(path), detail: path, shortcut: "", action: () => void openPath(path, true) });
  }
  return entries;
}

function moveCommandSelection(delta: number) {
  if (commandActions.length === 0) return;
  commandActiveIndex = ((commandActiveIndex + delta) % commandActions.length + commandActions.length) % commandActions.length;
  renderCommandSelection();
}

function renderCommandSelection() {
  $("commandList").querySelectorAll<HTMLButtonElement>(".command-row").forEach((button) => {
    const active = Number(button.dataset.commandIndex ?? "0") === commandActiveIndex;
    button.classList.toggle("active", active);
    if (active) button.scrollIntoView({ block: "nearest" });
  });
}

async function restoreSession(initialDocument: OpenDocument) {
  const restorePerformanceMark = startOpenPerformance(0);
  let raw: string | null = null;
  let migratedLegacySession = false;
  try {
    raw = await invoke<string | null>("load_session");
  } catch (error) {
    log(`读取会话数据库失败：${String(error)}`);
  }
  if (!raw) {
    raw = localStorage.getItem(SESSION_KEY);
    migratedLegacySession = Boolean(raw);
  }
  if (!raw) return;
  state.restoring = true;
  try {
    const snapshot = JSON.parse(raw) as Partial<SessionSnapshot>;
    state.workbench = normalizeWorkbenchPreferences(snapshot.workbenchPreferences);
    syncWorkbenchSettings(state.workbench);
    state.recentFiles = uniquePaths(snapshot.recentFiles ?? []).slice(0, 40);
    if ((snapshot.version ?? 1) < 3 && snapshot.workspaceRoot) {
      state.recentFiles = state.recentFiles.filter(
        (path) => !pathMatchesTarget(path, snapshot.workspaceRoot!, true),
      );
    }
    state.recentWorkspaces = uniquePaths(snapshot.recentWorkspaces ?? []).slice(0, 20);
    state.analyseRecentProfiles = uniquePaths(snapshot.analyseRecentProfiles ?? []).slice(0, 20);
    analysePanel?.syncRecentProfiles();
    state.analyseSettings = {
      autoUpdate: snapshot.analyseSettings?.autoUpdate ?? DEFAULT_ANALYSE_SETTINGS.autoUpdate,
      searchAllOpenFiles: snapshot.analyseSettings?.searchAllOpenFiles
        ?? DEFAULT_ANALYSE_SETTINGS.searchAllOpenFiles,
      showLineNumbers: snapshot.analyseSettings?.showLineNumbers ?? DEFAULT_ANALYSE_SETTINGS.showLineNumbers,
      wordWrap: snapshot.analyseSettings?.wordWrap ?? DEFAULT_ANALYSE_SETTINGS.wordWrap,
      fontSize: Math.min(24, Math.max(10, Number(snapshot.analyseSettings?.fontSize) || DEFAULT_ANALYSE_SETTINGS.fontSize)),
      scrollSync: snapshot.analyseSettings?.scrollSync ?? DEFAULT_ANALYSE_SETTINGS.scrollSync,
      boundResultPath: typeof snapshot.analyseSettings?.boundResultPath === "string"
        ? snapshot.analyseSettings.boundResultPath
        : null,
      enterAction: snapshot.analyseSettings?.enterAction === "search"
        || snapshot.analyseSettings?.enterAction === "add"
        ? snapshot.analyseSettings.enterAction
        : DEFAULT_ANALYSE_SETTINGS.enterAction,
      workingPatterns: Array.isArray(snapshot.analyseSettings?.workingPatterns)
        ? snapshot.analyseSettings.workingPatterns
        : [],
    };
    analysePanel?.syncSettings();
    state.collapsedDirs = new Set(snapshot.collapsedDirs ?? []);
    state.searchHistory = (snapshot.searchHistory ?? []).slice(0, 30);
    state.replaceHistory = (snapshot.replaceHistory ?? []).slice(0, 30);
    state.searchFavorites = (snapshot.searchFavorites ?? []).slice(0, 30);
    state.findView = snapshot.findView ?? "find";
    state.mode = snapshot.workMode ?? (snapshot.workspaceRoot ? "workspace" : "single");
    state.rightTool = snapshot.rightTool === "analyse" ? "analyse" : "search";
    Object.assign(state, restoreOutlinePreferences(snapshot));
    state.rightSidebarWidth = snapshot.rightSidebarWidth ?? state.rightSidebarWidth;
    state.bottomResultsHeight = Number.isFinite(snapshot.bottomResultsHeight)
      ? snapshot.bottomResultsHeight ?? DEFAULT_BOTTOM_RESULTS_HEIGHT
      : DEFAULT_BOTTOM_RESULTS_HEIGHT;
    state.explorerWidth = Number.isFinite(snapshot.explorerWidth)
      ? snapshot.explorerWidth ?? DEFAULT_EXPLORER_WIDTH
      : DEFAULT_EXPLORER_WIDTH;
    state.markdownPreviewWidth = Number.isFinite(snapshot.markdownPreviewWidth)
      ? Math.max(0, snapshot.markdownPreviewWidth ?? 0)
      : 0;
    state.contextMenuEnabled = snapshot.contextMenuEnabled ?? true;
    state.defaultAppCandidateEnabled = snapshot.defaultAppCandidateEnabled ?? true;
    setRightSidebarWidth(state.rightSidebarWidth);
    setBottomResultsHeight(state.bottomResultsHeight);
    applyExplorerWidth();
    applyMarkdownPreviewWidth();
    const legacyMode = isMarkdownEditMode(snapshot.markdownEditMode)
      ? snapshot.markdownEditMode
      : snapshot.markdownPreviewPreferenceSet
        ? snapshot.showMarkdownPreview ? "split" : "source"
        : "wysiwyg";
    state.defaultMarkdownEditMode = legacyMode === "reading" ? "wysiwyg" : legacyMode;
    markdownLocations = normalizeMarkdownLocations(snapshot.markdownLocations);
    readingBookmarks = normalizeReadingBookmarks(snapshot.readingBookmarks);
    state.markdownContentWidth = isMarkdownContentWidth(snapshot.markdownContentWidth)
      ? snapshot.markdownContentWidth
      : "typora";
    state.doubleClickDocumentType = isDoubleClickDocumentType(snapshot.doubleClickDocumentType)
      ? snapshot.doubleClickDocumentType
      : "txt";
    initialDocument = updateStartupDocumentType(initialDocument);
    state.missingFileBehavior = snapshot.missingFileBehavior === "close" ? "close" : "keep";
    state.wordWrap = snapshot.wordWrap ?? state.wordWrap;
    state.minimap = snapshot.minimap ?? state.minimap;
    state.smoothCaretAnimation = snapshot.smoothCaretAnimation ?? state.smoothCaretAnimation;
    state.renderWhitespace = snapshot.renderWhitespace ?? state.renderWhitespace;
    state.autoSaveDelaySeconds = normalizeAutoSaveDelaySeconds(snapshot.autoSaveDelaySeconds);
    state.fontSize = snapshot.fontSize ?? state.fontSize;
    state.themeOverrides = normalizeThemeOverrides(snapshot.themeOverrides);
    state.shellFontMode = normalizeFontMode(snapshot.shellFontMode, state.shellFontMode);
    state.shellFontPreset = isShellFontPreset(snapshot.shellFontPreset) ? snapshot.shellFontPreset : state.shellFontPreset;
    state.shellFontCustom = normalizeFontStack(snapshot.shellFontCustom, state.shellFontCustom);
    state.shellFontSize = Math.min(18, Math.max(12, snapshot.shellFontSize ?? state.shellFontSize));
    state.editorFontMode = normalizeFontMode(snapshot.editorFontMode, state.editorFontMode);
    state.editorFontPreset = isEditorFontPreset(snapshot.editorFontPreset) ? snapshot.editorFontPreset : state.editorFontPreset;
    state.editorFontCustom = normalizeFontStack(snapshot.editorFontCustom, state.editorFontCustom);
    state.keymapProfile = isKeymapProfile(snapshot.keymapProfile) ? snapshot.keymapProfile : "vscode";
    state.keybindingOverrides = normalizeKeybindingOverrides(snapshot.keybindingOverrides);
    state.bookmarks = normalizeBookmarkSnapshot(snapshot.bookmarks);
    applyShellFontSettings();
    applyEditorSettings();
    applyMarkdownContentWidth();

    applySearchSnapshot(snapshot);
    setFindView(state.findView, false);

    state.themePreference = isThemePreference(snapshot.themePreference)
      ? snapshot.themePreference
      : typeof snapshot.darkMode === "boolean"
        ? snapshot.darkMode ? "dark" : "light"
        : state.themePreference;
    persistThemePreference();
    applyResolvedTheme(resolveThemeDark(state.themePreference));

    const rightSidebarOpen = Boolean(snapshot.rightSidebarOpen) && snapshot.rightTool !== "outline";
    $("findPopover").classList.toggle("hidden", !rightSidebarOpen);
    $("app").classList.toggle("right-sidebar-open", rightSidebarOpen);

    const restoredFiles = uniquePathsForOpen(snapshot.openFiles ?? []);
    restorePerformanceMark.total = restoredFiles.length;
    const primaryPath = snapshot.activeDraftId
      ? undefined
      : snapshot.activePath && restoredFiles.some((path) =>
        normalizePathForCompare(path) === normalizePathForCompare(snapshot.activePath!))
        ? snapshot.activePath
        : restoredFiles[0];
    let restoredDraftCount = 0;
    for (const draft of snapshot.draftDocuments ?? []) {
      const isDefaultBlankDraft = restoredFiles.length === 0 && snapshot.draftDocuments?.length === 1
        && draft.creationIntent !== "explicit"
        && !draft.dirty && !draft.text && !draft.savedText && !draft.languageOverride
        && !snapshot.documentLanguageOverrides?.[`draft:${draft.id}`]
        && ((draft.language === "plaintext" && /^Untitled-[1-9]\d*\.txt$/i.test(draft.title))
          || (draft.language === "markdown" && /^Untitled-[1-9]\d*\.md$/i.test(draft.title)));
      const doc = createDraftDocument(isDefaultBlankDraft ? {
        ...draft,
        creationIntent: "default",
        title: draft.title.replace(/\.(?:txt|md)$/i, `.${state.doubleClickDocumentType}`),
        language: state.doubleClickDocumentType === "md" ? "markdown" : "plaintext",
      } : draft, true);
      doc.origin = snapshot.documentOrigins?.[documentSessionKey(doc)] ?? "standalone";
      applyRestoredDocumentMetadata(doc, snapshot, legacyMode);
      state.documents.push(doc);
      restoredDraftCount += 1;
    }

    let restoredCount = 0;
    const failedPaths = new Set<string>();
    if (primaryPath) {
      try {
        const dto = await invoke<DocumentDto>("open_path", { path: primaryPath });
        const restored = addOrReplaceDocument(dto, restoredDocumentOrigin(primaryPath, snapshot), {
          activate: false,
          deferModel: true,
        });
        applyRestoredDocumentMetadata(restored, snapshot, legacyMode);
        restoredCount += 1;
      } catch (error) {
        failedPaths.add(normalizePathForCompare(primaryPath));
        log(`恢复文件失败：${primaryPath}：${String(error)}`);
      }
    }

    const placeholder = state.documents.find((doc) => doc === initialDocument
      && !doc.path && !doc.dirty && !doc.languageOverride && documentText(doc) === "");
    const initialActive = snapshot.activePath
      ? state.documents.find((doc) => doc.path
        && normalizePathForCompare(doc.path) === normalizePathForCompare(snapshot.activePath!))
      : snapshot.activeDraftId
        ? state.documents.find((doc) => doc.draftId === snapshot.activeDraftId)
        : state.documents.find((doc) => doc.path === primaryPath);
    if (initialActive) state.activeId = initialActive.id;
    if ((restoredCount + restoredDraftCount > 0) && placeholder && state.documents.length > 1) {
      state.documents = state.documents.filter((doc) => doc !== placeholder);
    }
    if (!state.documents.some((doc) => doc.id === state.activeId)) state.activeId = state.documents[0].id;
    const firstUsableDocument = activeDocument();
    const firstUsableDocumentId = firstUsableDocument.id;
    const firstUsableModel = ensureDocumentModel(firstUsableDocument);
    editor.setModel(firstUsableModel);
    applyEditorPerformanceProfile(firstUsableDocument);
    if (firstUsableDocument.paged) void pagedController(firstUsableDocument).load({ offset: 0 });
    if (firstUsableDocument.viewState) editor.restoreViewState(firstUsableDocument.viewState);
    if (placeholder && !state.documents.includes(placeholder)) placeholder.model?.dispose();
    renderAll();
    await markAppReady();
    renderMarkdownSurface();
    const restoredLocation = markdownLocations[documentSessionKey(firstUsableDocument)];
    if (restoredLocation) await restoreMarkdownLocation(firstUsableDocument, restoredLocation);
    log(`会话活动文件可用：${(performance.now() - restorePerformanceMark.startedAt).toFixed(1)} ms`);

    const workspacePromise = restoreWorkspaceFromSnapshot(snapshot);
    const remainingPaths = restoredFiles.filter((path) =>
      (!primaryPath || normalizePathForCompare(path) !== normalizePathForCompare(primaryPath))
      && !failedPaths.has(normalizePathForCompare(path))
    );
    const remainingResultsPromise = loadPathDtos(remainingPaths, 4);
    const [remainingResults] = await Promise.all([remainingResultsPromise, workspacePromise]);
    remainingResults.forEach((result, index) => {
      const path = remainingPaths[index];
      if (!result.value) {
        log(`恢复文件失败：${path}：${String(result.error)}`);
        return;
      }
      const restored = addOrReplaceDocument(result.value, restoredDocumentOrigin(path, snapshot), {
        activate: false,
        deferModel: true,
      });
      applyRestoredDocumentMetadata(restored, snapshot, legacyMode);
      restoredCount += 1;
    });

    restoreDocumentOrder(snapshot.documentOrder);
    const userSelectedAnotherDocument = state.activeId !== firstUsableDocumentId;
    const active = snapshot.activePath
      ? state.documents.find((doc) => doc.path
        && normalizePathForCompare(doc.path) === normalizePathForCompare(snapshot.activePath!))
      : snapshot.activeDraftId
        ? state.documents.find((doc) => doc.draftId === snapshot.activeDraftId)
        : null;
    if (active && !userSelectedAnotherDocument) state.activeId = active.id;
    if (!state.documents.some((doc) => doc.id === state.activeId)) {
      state.activeId = state.documents[0].id;
    }
    const restoredActive = activeDocument();
    attachEditorModel(restoredActive);
    renderAll();
    await waitForNextPaint();
    window.requestAnimationFrame(() => {
      $("tree").scrollTop = Math.max(0, snapshot.treeScrollTop ?? 0);
    });
    const restoreMetrics = finishOpenPerformance(
      restorePerformanceMark,
      restoredCount,
      Math.max(0, restoredFiles.length - restoredCount),
    );
    log(`会话已恢复：${restoredCount} 个文件，${restoredDraftCount} 个临时文件；总耗时 ${restoreMetrics.durationMs.toFixed(1)} ms，长任务 ${restoreMetrics.longTaskCount} 个/${restoreMetrics.longTaskDurationMs.toFixed(1)} ms`);
  } catch (error) {
    log(`会话恢复失败：${String(error)}`);
  } finally {
    state.restoring = false;
    scheduleLanguageDetection();
    state.documents.forEach(scheduleAutoSave);
    renderMarkdownSurface();
    // Force a layout after shell chrome settles; Monaco can paint blank if height was 0 at create.
    window.requestAnimationFrame(() => {
      restoreEditorSurface();
      requestEditorLayout();
    });
    window.setTimeout(requestEditorLayout, 120);
    window.setTimeout(requestEditorLayout, 360);
    if (migratedLegacySession) {
      try {
        await saveSession();
        localStorage.removeItem(SESSION_KEY);
        log("旧版会话已迁移到 SQLite");
      } catch (error) {
        log(`迁移旧版会话失败：${String(error)}`);
      }
    } else {
      scheduleSessionSave();
    }
  }
}

async function openStartupArgs() {
  try {
    const args = await invoke<StartupArgsDto>("startup_args");
    await applyOpenRequest(args);
  } catch (error) {
    log(`启动参数处理失败：${String(error)}`);
  }
}

async function drainOpenRequests() {
  if (!isTauriRuntime) return;
  const requests = await invoke<StartupArgsDto[]>("take_open_requests");
  for (const request of requests) {
    await applyOpenRequest(request);
  }
}

async function applyOpenRequest(args: StartupArgsDto) {
  if (args.files.length === 0 && args.directories.length === 0) return;
  closeMenus();
  closeSettingsPage();
  if (args.directories[0]) {
    await openWorkspacePath(args.directories[0]);
  }
  const result = await openPaths(args.files, {
    activate: "last",
    origin: args.directories.length === 0 ? "standalone" : "workspace",
    remember: args.directories.length === 0,
  });
  result.failed.forEach(({ error, path }) => log(`打开失败：${path}：${String(error)}`));
}

function applySearchSnapshot(snapshot: Partial<SessionSnapshot>) {
  ($("findInput") as HTMLInputElement).value = snapshot.searchHistory?.[0] ?? "";
  ($("replaceInput") as HTMLInputElement).value = snapshot.replaceHistory?.[0] ?? "";
  setSearchMode(snapshot.searchMode ?? "literal");
  ($("matchCaseInput") as HTMLInputElement).checked = snapshot.matchCase ?? false;
  ($("wholeWordInput") as HTMLInputElement).checked = snapshot.wholeWord ?? false;
  ($("reverseSearchInput") as HTMLInputElement).checked = snapshot.reverseSearch ?? false;
  ($("wrapSearchInput") as HTMLInputElement).checked = snapshot.wrapSearch ?? true;
  ($("searchSelectionInput") as HTMLInputElement).checked = snapshot.searchSelection ?? false;
  ($("allOpenFilesInput") as HTMLInputElement).checked = snapshot.searchAllOpenFiles ?? false;
  ($("currentAllOpenFilesInput") as HTMLInputElement).checked = snapshot.searchAllOpenFiles ?? false;
  ($("recursiveInput") as HTMLInputElement).checked = snapshot.recursive ?? true;
  ($("includeHiddenInput") as HTMLInputElement).checked = snapshot.includeHidden ?? false;
  ($("fileGlobInput") as HTMLInputElement).value = snapshot.fileGlob || "*.*";
  ($("skipDirsInput") as HTMLInputElement).value = snapshot.skipDirs || DEFAULT_SKIP_DIRS;
}

function createDraftDocument(snapshot: Partial<DraftDocumentSnapshot>, deferModel = false) {
  const text = snapshot.text ?? "";
  const encoding = encodings.includes(snapshot.encoding as EncodingLabel) ? snapshot.encoding as EncodingLabel : "UTF-8";
  return createDocument(
    {
      title: snapshot.title || nextUntitledTitle(),
      path: null,
      text,
      encoding,
      lineEnding: snapshot.lineEnding || "LF",
      fileSize: new Blob([text]).size,
      readOnly: false,
      readOnlyReason: null,
      language: snapshot.language || "plaintext",
      largeFile: false,
    },
    {
      deferModel,
      draftId: snapshot.id || createDraftId(),
      creationIntent: snapshot.creationIntent === "default" || snapshot.creationIntent === "explicit"
        ? snapshot.creationIntent : undefined,
      dirty: snapshot.dirty ?? text !== (snapshot.savedText ?? ""),
      savedText: snapshot.savedText ?? "",
      languageOverride: snapshot.languageOverride,
    },
  );
}

function ensureDraftId(doc: OpenDocument) {
  if (!doc.draftId) doc.draftId = createDraftId();
  return doc.draftId;
}

function documentSessionKey(doc: OpenDocument) {
  return doc.path ? `file:${doc.path}` : `draft:${ensureDraftId(doc)}`;
}

function restoreDocumentOrder(order: unknown) {
  if (!Array.isArray(order)) return;
  const positions = new globalThis.Map(
    order
      .filter((key): key is string => typeof key === "string")
      .map((key, index) => [key, index]),
  );
  const fallbackPositions = new globalThis.Map(state.documents.map((doc, index) => [doc.id, index]));
  state.documents.sort((left, right) => {
    const leftPosition = positions.get(documentSessionKey(left));
    const rightPosition = positions.get(documentSessionKey(right));
    return (leftPosition ?? positions.size + (fallbackPositions.get(left.id) ?? 0))
      - (rightPosition ?? positions.size + (fallbackPositions.get(right.id) ?? 0));
  });
}

function restoredDocumentOrigin(path: string, snapshot: Partial<SessionSnapshot>): DocumentOrigin {
  const stored = snapshot.documentOrigins?.[`file:${path}`];
  if (stored === "standalone" || stored === "workspace") return stored;
  if (
    snapshot.workspaceRoot
    && pathMatchesTarget(path, snapshot.workspaceRoot, true)
    && !state.recentFiles.includes(path)
  ) {
    return "workspace";
  }
  return "standalone";
}

function applyRestoredDocumentMetadata(doc: OpenDocument, snapshot: Partial<SessionSnapshot>, legacyMode: MarkdownEditMode) {
  const key = documentSessionKey(doc);
  const mode = snapshot.documentMarkdownModes?.[key];
  doc.markdownEditMode = isMarkdownEditMode(mode) ? mode : markdownLocations[key]?.mode ?? legacyMode;
  doc.viewState = snapshot.documentViews?.[key];
  const languageOverride = snapshot.documentLanguageOverrides?.[key];
  if (!languageOverride) return;
  doc.languageOverride = languageOverride;
  applyDetectedDocumentLanguage(doc, doc.language);
}

async function restoreWorkspaceFromSnapshot(snapshot: Partial<SessionSnapshot>) {
  if (!snapshot.workspaceRoot) return;
  const workspaceBeforeRestore = state.workspace;
  const modeBeforeRestore = state.mode;
  try {
    const workspace = await invoke<WorkspaceDto>("read_workspace", { path: snapshot.workspaceRoot });
    if (state.workspace !== workspaceBeforeRestore || state.mode !== modeBeforeRestore) return;
    state.workspace = workspace;
    state.showDirectory = state.mode === "workspace" ? snapshot.showDirectory ?? true : false;
    if (!state.recentWorkspaces.includes(workspace.root)) {
      state.recentWorkspaces.unshift(workspace.root);
      state.recentWorkspaces = state.recentWorkspaces.slice(0, 20);
    }
    ($("directoryInput") as HTMLInputElement).value = workspace.root;
  } catch (error) {
    log(`恢复工作目录失败：${String(error)}`);
    if (state.workspace !== workspaceBeforeRestore || state.mode !== modeBeforeRestore) return;
    state.mode = "single";
    state.showDirectory = false;
  }
}

function draftDocumentSnapshots() {
  return state.documents
    .filter((doc) => !doc.path && !doc.skipSessionRestore)
    .map((doc): DraftDocumentSnapshot => ({
      id: ensureDraftId(doc),
      creationIntent: doc.creationIntent,
      title: doc.title,
      text: documentText(doc),
      encoding: doc.encoding,
      lineEnding: doc.lineEnding || "LF",
      language: doc.language || "plaintext",
      languageOverride: doc.languageOverride,
      savedText: doc.savedText,
      dirty: doc.dirty,
    }));
}

let scrollSaveTimer = 0;
function scheduleScrollSessionSave() {
  window.clearTimeout(scrollSaveTimer);
  scrollSaveTimer = window.setTimeout(scheduleSessionSave, 1200);
}
function scheduleSessionSave() {
  if (state.restoring) return;
  window.clearTimeout(sessionTimer);
  sessionTimer = window.setTimeout(() => {
    void saveSession().then(() => clearPersistenceError("session"))
      .catch((error) => reportPersistenceError("session", "保存会话失败", error));
  }, sessionSaveDelayMs());
}

function sessionSaveDelayMs() {
  const largestDirtyDraft = state.documents.reduce((largest, doc) =>
    !doc.path && doc.dirty ? Math.max(largest, documentValueLength(doc)) : largest, 0);
  if (largestDirtyDraft >= 2 * 1024 * 1024) return 1_500;
  if (largestDirtyDraft >= 256 * 1024) return 800;
  return 400;
}

let serializedDrafts = new globalThis.Map<string, { value: DraftDocumentSnapshot; json: string }>();
function serializeSessionSnapshot(snapshot: SessionSnapshot) {
  const { draftDocuments, ...metadata } = snapshot;
  const retained = new globalThis.Map<string, { value: DraftDocumentSnapshot; json: string }>();
  const drafts = draftDocuments.map(draft => {
    let cached = serializedDrafts.get(draft.id);
    if (!cached || !(Object.keys(draft) as Array<keyof DraftDocumentSnapshot>).every(key => draft[key] === cached!.value[key])) {
      cached = { value: draft, json: JSON.stringify(draft) };
    }
    retained.set(draft.id, cached);
    return cached.json;
  });
  serializedDrafts = retained;
  // An idle scroll save only serializes the small view/settings payload.
  return JSON.stringify(metadata).slice(0, -1) + ',"draftDocuments":[' + drafts.join(",") + "]}";
}

async function saveSession() {
  if (state.restoring) return;
  const activeBeforeSave = activeDocument();
  if (activeBeforeSave) rememberMarkdownLocation(activeBeforeSave);
  if (activeBeforeSave) syncMarkdownModelFromEditor(activeBeforeSave);
  if (activeBeforeSave) syncActiveBookmarkLines(activeBeforeSave);
  const sideDoc = state.documents.find((doc) => doc.id === sideDocumentId);
  if (sideDoc) syncActiveBookmarkLines(sideDoc);
  if (activeBeforeSave) activeBeforeSave.viewState = editor.saveViewState() ?? undefined;
  const active = activeDocument();
  const snapshot: SessionSnapshot = {
    version: 13,
    markdownLocations: normalizeMarkdownLocations(markdownLocations),
    readingBookmarks,
    workbenchPreferences: state.workbench,
    openFiles: uniquePaths(state.documents.flatMap((doc) => (doc.path ? [doc.path] : []))),
    draftDocuments: draftDocumentSnapshots(),
    documentOrder: state.documents.map(documentSessionKey),
    documentOrigins: Object.fromEntries(
      state.documents.map((doc) => [documentSessionKey(doc), doc.origin]),
    ),
    documentLanguageOverrides: Object.fromEntries(
      state.documents.flatMap((doc) => doc.languageOverride
        ? [[documentSessionKey(doc), doc.languageOverride]]
        : []),
    ),
    documentViews: Object.fromEntries(
      state.documents.flatMap((doc) => doc.viewState ? [[documentSessionKey(doc), doc.viewState]] : []),
    ),
    recentFiles: uniquePaths(state.recentFiles).slice(0, 40),
    recentWorkspaces: uniquePaths(state.recentWorkspaces).slice(0, 20),
    analyseRecentProfiles: uniquePaths(state.analyseRecentProfiles).slice(0, 20),
    analyseSettings: state.analyseSettings,
    workspaceRoot: state.workspace?.root ?? null,
    workMode: state.mode,
    showDirectory: state.showDirectory,
    collapsedDirs: [...state.collapsedDirs],
    activePath: active?.path ?? null,
    activeDraftId: active && !active.path ? ensureDraftId(active) : null,
    darkMode: state.darkMode,
    themePreference: state.themePreference,
    themeOverrides: state.themeOverrides,
    contextMenuEnabled: state.contextMenuEnabled,
    defaultAppCandidateEnabled: state.defaultAppCandidateEnabled,
    rightSidebarOpen: !$("findPopover").classList.contains("hidden"),
    rightTool: state.rightTool,
    outlineOpen: state.outlineOpen,
    outlinePosition: state.outlinePosition,
    outlineDisplayMode: state.outlineDisplayMode,
    rightSidebarWidth: state.rightSidebarWidth,
    bottomResultsHeight: state.bottomResultsHeight,
    explorerWidth: state.explorerWidth,
    markdownPreviewWidth: state.markdownPreviewWidth,
    treeScrollTop: $("tree").scrollTop,
    markdownEditMode: state.defaultMarkdownEditMode,
    documentMarkdownModes: Object.fromEntries(state.documents.filter(doc => isMarkdownLikeDocument(doc))
      .map(doc => [documentSessionKey(doc), doc.markdownEditMode])),
    markdownContentWidth: state.markdownContentWidth,
    doubleClickDocumentType: state.doubleClickDocumentType,
    missingFileBehavior: state.missingFileBehavior,
    searchHistory: state.searchHistory.slice(0, 30),
    replaceHistory: state.replaceHistory.slice(0, 30),
    searchFavorites: state.searchFavorites.slice(0, 30),
    findView: state.findView,
    searchMode: getSearchMode(),
    wordWrap: state.wordWrap,
    minimap: state.minimap,
    smoothCaretAnimation: state.smoothCaretAnimation,
    renderWhitespace: state.renderWhitespace,
    autoSaveDelaySeconds: state.autoSaveDelaySeconds,
    fontSize: state.fontSize,
    shellFontMode: state.shellFontMode,
    shellFontPreset: state.shellFontPreset,
    shellFontCustom: state.shellFontCustom,
    shellFontSize: state.shellFontSize,
    editorFontMode: state.editorFontMode,
    editorFontPreset: state.editorFontPreset,
    editorFontCustom: state.editorFontCustom,
    keymapProfile: state.keymapProfile,
    keybindingOverrides: state.keybindingOverrides,
    bookmarks: state.bookmarks,
    matchCase: ($("matchCaseInput") as HTMLInputElement).checked,
    wholeWord: ($("wholeWordInput") as HTMLInputElement).checked,
    reverseSearch: ($("reverseSearchInput") as HTMLInputElement).checked,
    wrapSearch: ($("wrapSearchInput") as HTMLInputElement).checked,
    searchSelection: ($("searchSelectionInput") as HTMLInputElement).checked,
    searchAllOpenFiles: searchAllOpenFilesEnabled(),
    recursive: ($("recursiveInput") as HTMLInputElement).checked,
    includeHidden: ($("includeHiddenInput") as HTMLInputElement).checked,
    fileGlob: ($("fileGlobInput") as HTMLInputElement).value || "*.*",
    skipDirs: ($("skipDirsInput") as HTMLInputElement).value || DEFAULT_SKIP_DIRS,
  };
  const serialized = serializeSessionSnapshot(snapshot);
  const write = sessionWriteQueue.then(() => invoke<void>("save_session", { snapshot: serialized }));
  sessionWriteQueue = write.catch(() => undefined);
  await write;
}

function rememberRecentPath(path: string) {
  state.recentFiles = [path, ...state.recentFiles.filter((item) => item !== path)].slice(0, 40);
  renderRecentFiles();
  scheduleSessionSave();
}

function rememberRecentPaths(paths: string[]) {
  if (paths.length === 0) return;
  const requested = uniquePathsForOpen(paths);
  const requestedKeys = new Set(requested.map(normalizePathForCompare));
  state.recentFiles = [
    ...requested.slice().reverse(),
    ...state.recentFiles.filter((path) => !requestedKeys.has(normalizePathForCompare(path))),
  ].slice(0, 40);
  renderRecentFiles();
  scheduleSessionSave();
}

function rememberRecentWorkspace(path: string) {
  state.recentWorkspaces = [path, ...state.recentWorkspaces.filter((item) => item !== path)].slice(0, 20);
  renderRecentFiles();
  scheduleSessionSave();
}

function clearRecentFiles() {
  state.recentFiles = [];
  state.recentWorkspaces = [];
  renderRecentFiles();
  scheduleSessionSave();
}

function uniquePaths(paths: string[]) {
  return [...new Set(paths.filter(Boolean))];
}

function toggleTheme(button?: HTMLElement) {
  setThemePreference(state.darkMode ? "light" : "dark", button);
}

function setThemeButton() {
  if (state.themePreference === "system") {
    const resolved = state.darkMode ? "深色" : "亮色";
    setButtonLabel("themeButton", `系统·${resolved}`, `当前跟随系统（${resolved}），点击切换主题`);
    setIconSlot($("themeButton").querySelector<HTMLElement>(".icon-slot"), "MonitorCog");
    return;
  }
  setButtonLabel("themeButton", state.darkMode ? "亮色" : "深色", state.darkMode ? "切换到亮色" : "切换到深色");
  setIconSlot($("themeButton").querySelector<HTMLElement>(".icon-slot"), state.darkMode ? "Sun" : "Moon");
}

function registerToml() {
  if (!monaco.languages.getLanguages().some((language) => language.id === "toml")) {
    monaco.languages.register({ id: "toml", aliases: ["TOML"], extensions: [".toml"] });
  }
  monaco.languages.setMonarchTokensProvider("toml", {
    tokenizer: {
      root: [
        [/#.*$/, "comment"],
        [/\[[^\]]+\]/, "keyword"],
        [/".*?"/, "string"],
        [/\b(true|false)\b/, "keyword"],
        [/\b\d+(\.\d+)?\b/, "number"],
        [/^[\w.-]+(?=\s*=)/, "type.identifier"],
      ],
    },
  });
}

function registerMdx() {
  if (!monaco.languages.getLanguages().some((language) => language.id === "mdx")) {
    monaco.languages.register({
      id: "mdx",
      aliases: ["MDX"],
      extensions: [".mdx"],
    });
  }
  monaco.languages.setLanguageConfiguration("mdx", markdownConfiguration);
  monaco.languages.setMonarchTokensProvider("mdx", markdownTokens);
}

function registerCompletionProviders() {
  const genericKeywords = ["TODO", "NOTE", "true", "false", "null", "import", "export", "function", "class"];
  const keywords: Record<string, string[]> = {
    markdown: ["# ", "## ", "### ", "- ", "```", "[label](url)", "![alt](path)"],
    mdx: ["# ", "## ", "### ", "- ", "```", "[label](url)", "![alt](path)", "<Component />"],
    toml: ["[server]", "[database]", "name", "port", "enabled", "timeout_ms"],
    sql: ["select", "from", "where", "join", "group by", "order by", "limit"],
    json: ['"name"', '"version"', '"enabled"', '"items"'],
    yaml: ["name:", "version:", "enabled:", "items:"],
    powershell: ["Write-Host", "Get-ChildItem", "Where-Object", "Select-Object"],
    javascript: ["const", "function", "async", "await", "import"],
    typescript: ["interface", "type", "const", "async", "await"],
    python: ["def", "class", "import", "with", "async def"],
    rust: ["fn", "let", "struct", "enum", "impl", "Result"],
  };

  const languages = new Set([...languageOptions().map(([id]) => id), ...Object.keys(keywords)]);
  for (const language of languages) {
    const words = keywords[language] ?? genericKeywords;
    monaco.languages.registerCompletionItemProvider(language, {
      provideCompletionItems(model, position) {
        const range = model.getWordUntilPosition(position);
        const editRange = new monaco.Range(
          position.lineNumber,
          range.startColumn,
          position.lineNumber,
          range.endColumn,
        );
        return {
          suggestions: words.map((word) => ({
            label: word,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: word,
            range: editRange,
          })),
        };
      },
    });
  }
}

function registerFormattingProviders() {
  monaco.languages.registerDocumentFormattingEditProvider("sql", {
    displayName: "OtterDive SQL Formatter",
    async provideDocumentFormattingEdits(model, options, token) {
      const source = model.getValue();
      if (!source.trim()) return [];
      const version = model.getVersionId();
      const formatted = await withBusy(
        "正在格式化 SQL",
        () => formatSqlInWorker(source, options.tabSize, !options.insertSpaces),
        { lockEditor: false },
      );
      if (token.isCancellationRequested || model.isDisposed() || model.getVersionId() !== version) return [];
      const normalized = normalizeFormattedText(formatted, model, source);
      if (normalized === source) return [];
      return [{ range: model.getFullModelRange(), text: normalized }];
    },
  });

  for (const language of DPRINT_LANGUAGES) {
    monaco.languages.registerDocumentFormattingEditProvider(language, {
      displayName: "OtterDive dprint Formatter",
      async provideDocumentFormattingEdits(model, options, token) {
        const source = model.getValue();
        if (!source.trim()) return [];
        const version = model.getVersionId();
        const formatted = await withBusy(
          `正在格式化 ${languageLabel(language)}`,
          () => formatCodeInWorker(
            language,
            formatterFilePath(language, model.uri.path),
            source,
            options.tabSize,
            !options.insertSpaces,
          ),
          { lockEditor: false },
        );
        if (token.isCancellationRequested || model.isDisposed() || model.getVersionId() !== version) return [];
        const normalized = normalizeFormattedText(formatted, model, source);
        if (normalized === source) return [];
        return [{ range: model.getFullModelRange(), text: normalized }];
      },
    });
  }
}

function formatCodeInWorker(
  language: string,
  filePath: string,
  source: string,
  tabSize: number,
  useTabs: boolean,
) {
  const worker = ensureCodeFormatterWorker();
  const id = ++codeFormatterRequestId;
  return new Promise<string>((resolve, reject) => {
    pendingCodeFormats.set(id, { resolve, reject });
    try {
      worker.postMessage({ id, language, filePath, source, tabSize, useTabs });
    } catch (error) {
      pendingCodeFormats.delete(id);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

function ensureCodeFormatterWorker() {
  if (codeFormatterWorker) return codeFormatterWorker;
  const worker = new Worker(new URL("./codeFormatterWorker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", (event: MessageEvent<FormatWorkerResponse>) => {
    const pending = pendingCodeFormats.get(event.data.id);
    if (!pending) return;
    pendingCodeFormats.delete(event.data.id);
    if (event.data.error) pending.reject(new Error(event.data.error));
    else pending.resolve(event.data.text ?? "");
  });
  worker.addEventListener("error", (event) => {
    const error = new Error(event.message || "代码格式化 Worker 异常");
    pendingCodeFormats.forEach((pending) => pending.reject(error));
    pendingCodeFormats.clear();
    worker.terminate();
    if (codeFormatterWorker === worker) codeFormatterWorker = null;
  });
  codeFormatterWorker = worker;
  return worker;
}

function formatSqlInWorker(source: string, tabSize: number, useTabs: boolean) {
  const worker = ensureSqlFormatterWorker();
  const id = ++sqlFormatterRequestId;
  return new Promise<string>((resolve, reject) => {
    pendingSqlFormats.set(id, { resolve, reject });
    try {
      worker.postMessage({ id, source, tabSize, useTabs });
    } catch (error) {
      pendingSqlFormats.delete(id);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

function ensureSqlFormatterWorker() {
  if (sqlFormatterWorker) return sqlFormatterWorker;
  const worker = new Worker(new URL("./sqlFormatterWorker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", (event: MessageEvent<FormatWorkerResponse>) => {
    const pending = pendingSqlFormats.get(event.data.id);
    if (!pending) return;
    pendingSqlFormats.delete(event.data.id);
    if (event.data.error) pending.reject(new Error(event.data.error));
    else pending.resolve(event.data.text ?? "");
  });
  worker.addEventListener("error", (event) => {
    const error = new Error(event.message || "SQL 格式化 Worker 异常");
    pendingSqlFormats.forEach((pending) => pending.reject(error));
    pendingSqlFormats.clear();
    worker.terminate();
    if (sqlFormatterWorker === worker) sqlFormatterWorker = null;
  });
  sqlFormatterWorker = worker;
  return worker;
}

function defineThemes() {
  const light = resolvedThemePalette("light");
  const dark = resolvedThemePalette("dark");
  monaco.editor.defineTheme("otterdive-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "8390a3" },
      { token: "keyword", foreground: light.accent.slice(1), fontStyle: "bold" },
      { token: "identifier", foreground: light.text.slice(1) },
      { token: "string", foreground: "0f8a5f" },
      { token: "string.key.json", foreground: "1d4ed8" },
      { token: "string.value.json", foreground: "0f8a5f" },
      { token: "number", foreground: "b45309" },
      { token: "type.identifier", foreground: "0f766e" },
      { token: "function", foreground: "7c3aed" },
      { token: "variable", foreground: light.text.slice(1) },
      { token: "tag", foreground: "1d4ed8" },
      { token: "attribute.name", foreground: "7c3aed" },
      { token: "delimiter", foreground: "64748b" },
      { token: "delimiter.bracket.json", foreground: "3238d8" },
    ],
    colors: {
      "editor.background": light.editor,
      "editor.foreground": light.text,
      "editorGutter.background": light.surface,
      "editorLineNumber.foreground": "#8b97a8",
      "editorLineNumber.activeForeground": light.accent,
      "editorCursor.foreground": light.accent,
      "editor.selectionBackground": "#dfe4ff",
      "editor.inactiveSelectionBackground": "#e8edf5",
      "editor.selectionHighlightBackground": "#add6ff66",
      "editorBracketMatch.background": "#94a3b866",
      "editorBracketMatch.border": "#00000000",
      "editorBracketHighlight.foreground1": "#3238d8",
      "editorBracketHighlight.foreground2": "#0f8a5f",
      "editorBracketHighlight.foreground3": "#b45309",
      "editor.wordHighlightBackground": "#d9e4f280",
      "editor.wordHighlightStrongBackground": "#c8dcf099",
      "editor.wordHighlightTextBackground": "#d9e4f280",
      "editor.wordHighlightBorder": "#00000000",
      "editor.wordHighlightStrongBorder": "#00000000",
      "editor.lineHighlightBackground": "#f5f7fa",
      "editor.lineHighlightBorder": "#00000000",
      "editorIndentGuide.background1": "#dfe4ec",
      "editorIndentGuide.activeBackground1": "#aeb8c7",
      ...(Object.keys(state.themeOverrides.light).length ? customEditorThemeColors(light) : {}),
    },
  });
  monaco.editor.defineTheme("otterdive-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "93a0b4" },
      { token: "keyword", foreground: dark.accent.slice(1), fontStyle: "bold" },
      { token: "identifier", foreground: dark.text.slice(1) },
      { token: "string", foreground: "6ee7b7" },
      { token: "string.key.json", foreground: "93c5fd" },
      { token: "string.value.json", foreground: "6ee7b7" },
      { token: "number", foreground: "fbbf24" },
      { token: "type.identifier", foreground: "5eead4" },
      { token: "function", foreground: "c4b5fd" },
      { token: "variable", foreground: dark.text.slice(1) },
      { token: "tag", foreground: "93c5fd" },
      { token: "attribute.name", foreground: "c4b5fd" },
      { token: "delimiter", foreground: "94a3b8" },
      { token: "delimiter.bracket.json", foreground: "858bff" },
    ],
    colors: {
      "editor.background": dark.editor,
      "editor.foreground": dark.text,
      "editorGutter.background": dark.surface,
      "editorLineNumber.foreground": "#667085",
      "editorLineNumber.activeForeground": dark.accent,
      "editorCursor.foreground": dark.accent,
      "editor.selectionBackground": "#313766",
      "editor.inactiveSelectionBackground": "#2a3140",
      "editor.selectionHighlightBackground": "#264f7866",
      "editorBracketMatch.background": "#64748b80",
      "editorBracketMatch.border": "#00000000",
      "editorBracketHighlight.foreground1": "#858bff",
      "editorBracketHighlight.foreground2": "#6ee7b7",
      "editorBracketHighlight.foreground3": "#fbbf24",
      "editor.wordHighlightBackground": "#3a425580",
      "editor.wordHighlightStrongBackground": "#46546b99",
      "editor.wordHighlightTextBackground": "#3a425580",
      "editor.wordHighlightBorder": "#00000000",
      "editor.wordHighlightStrongBorder": "#00000000",
      "editor.lineHighlightBackground": "#1c2330",
      "editor.lineHighlightBorder": "#00000000",
      "editorIndentGuide.background1": "#2c3442",
      "editorIndentGuide.activeBackground1": "#596579",
      ...(Object.keys(state.themeOverrides.dark).length ? customEditorThemeColors(dark) : {}),
    },
  });
}

function languageLabel(language: string) {
  return languageOptions().find(([id]) => id === language)?.[1] ?? humanizeLanguageId(language);
}

function formatBytes(size: number) {
  if (size < 1024) return `${size} bytes`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

async function pickSavePath(doc: OpenDocument) {
  return invoke<string | null>("pick_save_path", {
    request: {
      defaultDir: preferredDialogDirectory(doc),
      fileName: doc.title || "Untitled.txt",
    },
  });
}

function preferredWorkspaceDialogDirectory() {
  const inputValue = ($("directoryInput") as HTMLInputElement).value.trim();
  return inputValue || state.workspace?.root || state.recentWorkspaces[0] || preferredDialogDirectory();
}

function preferredDialogDirectory(doc = activeDocument()) {
  if (doc?.path) return pathDirectory(doc.path);
  if (state.workspace?.root) return state.workspace.root;
  const inputValue = ($("directoryInput") as HTMLInputElement).value.trim();
  if (inputValue) return inputValue;
  const recent = state.recentFiles.find(Boolean);
  return recent ? pathDirectory(recent) : null;
}

function fileNameFromPath(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

function pathDirectory(path: string) {
  const index = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  if (index === 2 && path[1] === ":") return path.slice(0, 3);
  return index > 0 ? path.slice(0, index) : path;
}

async function pickMarkdownImagePath() {
  const path = await invoke<string | null>("pick_file_path", {
    request: { defaultDir: preferredDialogDirectory() },
  });
  if (!path) return "";
  const doc = activeDocument();
  return state.workbench.imageCopy ? storeMarkdownImage(doc, path) : doc.path ? relativeMarkdownPath(pathDirectory(doc.path), path) : path.replace(/\\/g, "/");
}

function currentMarkdownLocation(doc = activeDocument()): MarkdownDocumentLocation {
  if (pendingMarkdownLocation?.id === doc.id) return pendingMarkdownLocation.location;
  const mode = doc.markdownEditMode;
  let cursor = sourceSelectionToMarkdownCursor(editor.getSelection());
  let scroll: MarkdownScrollAnchor;
  if (mode === "wysiwyg" && markdownEditorDocumentId === doc.id && markdownEditor) {
    cursor = markdownEditor.getCursorOffset();
    scroll = markdownEditor.getScrollAnchor();
  } else if (mode === "reading") {
    scroll = captureReadingScroll($("markdownPreview"));
  } else {
    scroll = captureMarkdownScrollAnchor(editor.getScrollTop(), editor.getScrollHeight() - editor.getLayoutInfo().height,
      documentHeadings(doc).map(heading => editor.getTopForLineNumber(heading.line)));
  }
  const position = cursor?.focus;
  const line = position ? position.line + 1 : documentHeadings(doc)[scroll.headingIndex]?.line ?? 1;
  return { mode, line, column: position ? position.ch + 1 : 1, cursor, scroll };
}

function rememberMarkdownLocation(doc: OpenDocument) {
  if (state.activeId !== doc.id || !isMarkdownLikeDocument(doc)) return;
  const key = documentSessionKey(doc);
  const location = currentMarkdownLocation(doc);
  const collapsedHeadings = doc.collapsedMarkdownHeadings
    ? [...doc.collapsedMarkdownHeadings] : markdownLocations[key]?.collapsedHeadings;
  delete markdownLocations[key];
  markdownLocations[key] = { ...location, collapsedHeadings };
}

function currentMarkdownHistoryEntry(): MarkdownHistoryEntry {
  const doc = activeDocument();
  return { key: documentSessionKey(doc), path: doc.path, location: currentMarkdownLocation(doc) };
}

async function restoreMarkdownLocation(doc: OpenDocument, location: MarkdownDocumentLocation) {
  if (state.activeId !== doc.id || !isMarkdownLikeDocument(doc)) return;
  const mode = doc.markdownEditMode;
  const pending = { id: doc.id, location: { ...location, mode } };
  pendingMarkdownLocation = pending;
  try {
    if (mode === "wysiwyg") {
      const bridge = await ensureMarkdownEditor(doc);
      if (pendingMarkdownLocation !== pending) return;
      if (location.cursor) bridge?.setCursorOffset(location.cursor);
    } else {
      const selection = markdownCursorToSourceSelection(location.cursor);
      if (selection) editor.setSelection(new monaco.Selection(selection.selectionStartLineNumber, selection.selectionStartColumn, selection.positionLineNumber, selection.positionColumn));
      else editor.setPosition({ lineNumber: location.line, column: location.column });
      if (mode === "reading" || mode === "split") await renderMarkdownPreview();
    }

    await new Promise<void>(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())));
    if (pendingMarkdownLocation !== pending || state.activeId !== doc.id) return;
    if (mode === "wysiwyg") {
      markdownEditor?.revealScrollAnchor(location.scroll);
    } else if (mode === "reading") {
      restoreReadingScroll($("markdownPreview"), location.scroll);
    } else {
      editor.setScrollTop(restoreMarkdownScrollAnchor(location.scroll, editor.getScrollHeight() - editor.getLayoutInfo().height,
        documentHeadings(doc).map(heading => editor.getTopForLineNumber(heading.line))));
      if (mode === "split") syncMarkdownPreviewScroll();
    }
    scheduleOutlineActiveHeading();
  } catch (error) {
    log(`恢复 Markdown 阅读位置失败：${String(error)}`);
  } finally {
    if (pendingMarkdownLocation === pending) pendingMarkdownLocation = null;
  }
}

async function openMarkdownLink(href: string) {
  const target = href.trim();
  if (!target) return;
  if (/^(?:https?|mailto):/i.test(target)) {
    window.open(target, "_blank", "noopener,noreferrer");
    return;
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(target) && !/^file:/i.test(target) && !/^[a-z]:[\\/]/i.test(target)) return;
  if (markdownNavigating) return;
  markdownNavigating = true;
  const from = activeDocument();
  const origin = currentMarkdownHistoryEntry();
  rememberMarkdownLocation(from);
  const link = splitMarkdownLink(target);
  const path = link.path ? absoluteMarkdownResourcePath(link.path, from) : from.path;
  try {
    if (path && link.path) await openPath(path, true);
    if (link.anchor) {
      pendingMarkdownLocation = null;
      await revealMarkdownAnchor(link.anchor);
    }
    markdownNavigation.record(origin);
    renderChrome();
    scheduleSessionSave();
  } catch (error) { await showWorkbenchError(`无法打开链接 ${target}：${String(error)}`); }
  finally { markdownNavigating = false; renderChrome(); }
}

async function revealMarkdownAnchor(anchor: string) {
  const doc = activeDocument();
  if (isMarkdownPreviewEnabled(doc)) {
    const preview = $("markdownPreview");
    if (preview.dataset.documentId !== String(doc.id) || !preview.querySelector(".markdown-body")) {
      await renderMarkdownPreview(false);
    }
    if (state.activeId !== doc.id) return;
    const body = preview.querySelector<HTMLElement>(".markdown-body");
    if (!body) return;
    const target = findMarkdownAnchor(body, anchor);
    if (!target) { log(`未找到锚点：${anchor}`); return; }
    revealReadingSections(target);
    if (doc.markdownEditMode === "split") {
      const index = [...body.querySelectorAll(":scope > :is(h1,h2,h3,h4,h5,h6)")].indexOf(target);
      if (index >= 0) {
        const line = documentHeadings(doc)[index]?.line;
        if (line) editor.setPosition({ lineNumber: line, column: 1 });
      }
    }
    preview.scrollTop += target.getBoundingClientRect().top - preview.getBoundingClientRect().top - markdownPreviewHeadingOffset();
    triggerTransientClass(target, "jump-target-flash", 460);
    if (isReadingDocument(doc)) {
      const index = [...body.querySelectorAll("h1,h2,h3,h4,h5,h6")].indexOf(target);
      outlineNavigation = index >= 0 ? { index, scrollTop: preview.scrollTop } : null;
      scheduleOutlineActiveHeading();
    }
    return;
  }
  const renderer = await loadMarkdownModule();
  if (state.activeId !== doc.id) return;
  const parsed = new DOMParser().parseFromString(renderer.renderMarkdownPreviewHtml(documentText(doc), markdownPreviewOptions()), "text/html");
  const headings = [...parsed.querySelectorAll(".markdown-body > :is(h1,h2,h3,h4,h5,h6)")];
  const index = headings.findIndex((heading) => heading.id === anchor || heading.textContent === anchor);
  if (index < 0) { log(`未找到标题：${anchor}`); return; }
  const line = documentHeadings(doc)[index]?.line ?? 1;
  editor.setPosition({ lineNumber: line, column: 1 }); editor.revealLineInCenter(line);
  flashJumpLine(line);
  if (doc.markdownEditMode === "wysiwyg") (await ensureMarkdownEditor(doc))?.revealHeading(index);
}

async function navigateMarkdownHistory(direction: "back" | "forward") {
  if (markdownNavigating) return;
  const snapshot = markdownNavigation.snapshot();
  const target = markdownNavigation[direction](currentMarkdownHistoryEntry());
  if (!target) return;
  markdownNavigating = true;
  renderChrome();
  try {
    const doc = state.documents.find(item => documentSessionKey(item) === target.key);
    if (doc) activateDocument(doc.id);
    else if (target.path) await openPath(target.path, true);
    else throw new Error("该临时文档已关闭");
    setMarkdownEditMode(target.location.mode, false);
    await restoreMarkdownLocation(activeDocument(), target.location);
    renderChrome();
    scheduleSessionSave();
  } catch (error) {
    markdownNavigation.restore(snapshot);
    renderChrome();
    await showWorkbenchError(error);
  } finally { markdownNavigating = false; renderChrome(); }
}

async function navigateMarkdownBack() { await navigateMarkdownHistory("back"); }
async function navigateMarkdownForward() { await navigateMarkdownHistory("forward"); }

function absoluteMarkdownResourcePath(source: string, doc: OpenDocument) {
  return resolveMarkdownResource(source, doc.path, state.workspace?.root);
}

function relativeMarkdownPath(fromDirectory: string, targetPath: string) {
  return relativeMarkdownResource(fromDirectory, targetPath);
}

function normalizePathForCompare(path: string) {
  const value = path.replace(/\//g, "\\").replace(/\\+$/g, "");
  return /^(?:[a-z]:|\\\\)/i.test(value) ? value.toLowerCase() : value;
}

function pathSeparatorFor(path: string) {
  return path.includes("\\") ? "\\" : "/";
}

function pathMatchesTarget(path: string, target: string, isDir: boolean) {
  const value = normalizePathForCompare(path);
  const base = normalizePathForCompare(target);
  if (value === base) return true;
  return isDir && value.startsWith(`${base}\\`);
}

function replacePathPrefix(path: string, oldPrefix: string, newPrefix: string) {
  const base = normalizePathForCompare(oldPrefix);
  const value = normalizePathForCompare(path);
  if (value === base) return newPrefix;
  const separator = pathSeparatorFor(newPrefix);
  const rest = path.slice(oldPrefix.length).replace(/^[\\/]+/, "");
  return `${newPrefix.replace(/[\\/]+$/g, "")}${separator}${rest}`;
}

function languageFromFilePath(path: string) {
  return resolveLanguageFromFilePath(path, monaco.languages.getLanguages());
}

function applyDetectedDocumentLanguage(doc: OpenDocument, detectedLanguage: string | null | undefined) {
  const language = languageWithOverride(detectedLanguage, doc.languageOverride);
  doc.language = language;
  if (doc.model) monaco.editor.setModelLanguage(doc.model, language);
}

function markdownMatchesToDto(matches: MarkdownSearchMatch[]): TextMatchDto[] {
  return matches.map((match) => ({ ...match }));
}

function highlightMatchLine(match: TextMatchDto) {
  const start = Math.max(0, match.column - (match.previewStartColumn ?? 1));
  const before = match.lineText.slice(0, start);
  const matched = match.lineText.slice(start, start + match.matchedText.length);
  const after = match.lineText.slice(start + match.matchedText.length);
  return `${escapeHtml(before)}<span class="match-mark">${escapeHtml(matched || match.matchedText)}</span>${escapeHtml(after)}`;
}

function log(message: string) {
  state.logs.unshift(`${new Date().toLocaleTimeString()}  ${message}`);
  state.logs = state.logs.slice(0, 200);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(value: string) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

function updateWorkbenchPreferences(preferences: WorkbenchPreferences) {
  state.workbench = preferences;
  state.documents.forEach((doc) => {
    cancelAutoSave(doc.id);
    scheduleAutoSave(doc);
    if (preferences.recoveryEnabled) scheduleRecovery(doc);
  });
  applyWorkbenchAppearance();
  markdownEditor?.setWritingOptions(markdownWritingOptions());
  renderSettingsMenu();
  renderDocumentStatus();
  scheduleMarkdownPreviewRender();
  scheduleSessionSave();
}

function applyWorkbenchAppearance() {
  document.documentElement.classList.toggle("high-contrast", state.workbench.highContrast);
  document.documentElement.style.setProperty("--markdown-line-height", String(state.workbench.lineHeight));
  document.documentElement.style.setProperty("--markdown-paragraph-spacing", `${state.workbench.paragraphSpacing}em`);
  let style = document.getElementById("markdownCustomStyle") as HTMLStyleElement | null;
  if (!style) { style = document.createElement("style"); style.id = "markdownCustomStyle"; document.head.append(style); }
  style.textContent = state.workbench.customCss;
  editor?.updateOptions({ accessibilitySupport: state.workbench.screenReader, ariaLabel: "文本编辑器；Ctrl 或 Command 加 M 切换 Tab 焦点导航" });
  if (editor) monaco.editor.setTheme(state.workbench.highContrast ? (state.darkMode ? "hc-black" : "hc-light") : state.darkMode ? "otterdive-dark" : "otterdive-light");
  markdownEditorCache.forEach(({ bridge }) => bridge.setWritingOptions(markdownWritingOptions()));
}

function markdownWritingOptions() {
  return { ...state.workbench, extensions: markdownExtensionPreferences(state.workbench) };
}

function markdownPreviewOptions(darkMode = state.darkMode) {
  return { darkMode, plantumlServer: state.workbench.plantumlServer, extensions: markdownExtensionPreferences(state.workbench) };
}

function markdownPrintLayout() {
  const p = state.workbench;
  return { paperSize: p.paperSize, landscape: p.landscape, marginMm: p.marginMm, header: p.printHeader, footer: p.printFooter, pageNumbers: p.pageNumbers, customCss: p.customCss };
}

function isReadingDocument(doc = activeDocument()) {
  return doc.markdownEditMode === "reading" && isMarkdownLikeDocument(doc);
}

function writingStatisticsLabel(doc: OpenDocument) {
  if (!isMarkdownLikeDocument(doc) || doc.largeFile || documentValueLength(doc) > 1_000_000) return "";
  const version = documentVersion(doc);
  const includeCode = state.workbench.includeCodeInStats;
  let cache = writingStatsCache.get(doc.id);
  if (!cache || cache.version !== version || cache.includeCode !== includeCode) {
    const update = () => {
      cache = { version, includeCode, value: writingSummary(documentText(doc), true, includeCode) };
      writingStatsCache.set(doc.id, cache);
    };
    if (documentValueLength(doc) < 40_000) {
      update();
    } else if (pendingStats?.id !== doc.id || pendingStats.version !== version || pendingStats.includeCode !== includeCode) {
      window.clearTimeout(pendingStats?.timer);
      const timer = window.setTimeout(() => {
        pendingStats = undefined;
        if (commandDocument() !== doc || documentVersion(doc) !== version || state.workbench.includeCodeInStats !== includeCode) return;
        update();
        renderDocumentStatus(doc);
      }, 200);
      pendingStats = { id: doc.id, version, includeCode, timer };
    }
  }
  const nativeSelection = window.getSelection();
  const sideSelection = isSideEditorActive() ? commandEditor().getSelection() : null;
  const selection = isSideEditorActive()
    ? sideSelection ? doc.model?.getValueInRange(sideSelection) : ""
    : isReadingDocument(doc)
    ? nativeSelection?.anchorNode && $("markdownPreview").contains(nativeSelection.anchorNode) ? nativeSelection.toString() : ""
    : isMarkdownWysiwygActive(doc) ? markdownEditor?.getSelectionText() : editor.getSelection() && doc.model?.getValueInRange(editor.getSelection()!);
  const stats = selection ? writingSummary(selection, isSideEditorActive() || !isMarkdownWysiwygActive(doc), includeCode) : cache?.value;
  if (!stats) return "正在统计…";
  return `${selection ? "选区 " : ""}${stats.chinese} 汉字 · ${stats.words} 词 · 约 ${stats.readingMinutes} 分钟`;
}

interface SnapshotEntry {
  id: number;
  kind: "recovery" | "history";
  key: string;
  title: string;
  path?: string | null;
  encoding: EncodingLabel;
  createdAt: number;
  byteLength: number;
  metadata?: string | null;
  text: string;
}

function recoveryKey(doc: OpenDocument) { return doc.path ? `file:${normalizePathForCompare(doc.path)}` : `draft:${ensureDraftId(doc)}`; }

function migrateRenamedRecovery(doc: OpenDocument, previousKey: string) {
  const nextKey = recoveryKey(doc);
  if (nextKey === previousKey) { scheduleRecovery(doc); return; }
  window.clearTimeout(recoveryTimers.get(doc.id));
  recoveryTimers.delete(doc.id);
  recoveryQueue = recoveryQueue.then(async () => {
    // Keep the old backup if writing the new one fails.
    if (doc.dirty) {
      if (!state.workbench.recoveryEnabled) return;
      await persistRecovery(doc);
    }
    const previousId = recoveryIds.get(previousKey);
    if (previousId !== undefined) {
      await invoke("delete_snapshot", { request: { id: previousId } });
      recoveryIds.delete(previousKey);
    }
  }).catch((error) => log(`重命名后的恢复副本更新失败：${String(error)}`));
}

function scheduleRecovery(doc: OpenDocument) {
  window.clearTimeout(recoveryTimers.get(doc.id));
  if (!isTauriRuntime || state.restoring || restoringRecovery || !state.workbench.recoveryEnabled || !doc.dirty || doc.largeFile) return;
  recoveryTimers.set(doc.id, window.setTimeout(() => {
    recoveryTimers.delete(doc.id);
    recoveryQueue = recoveryQueue.then(() => persistRecovery(doc)).catch((error) => log(`恢复副本保存失败：${doc.title}：${String(error)}`));
  }, 800));
}

async function persistRecovery(doc: OpenDocument) {
  if (!state.documents.includes(doc) || !doc.dirty || !state.workbench.recoveryEnabled) return;
  syncMarkdownModelFromEditor(doc);
  try {
    const saved = await invoke<SnapshotEntry>("save_snapshot", { request: {
      kind: "recovery", key: recoveryKey(doc), title: doc.title, path: doc.path ?? null,
      text: documentText(doc), encoding: doc.encoding,
      metadata: JSON.stringify({ diskRevision: doc.diskRevision, lineEnding: doc.lineEnding, language: doc.language, languageOverride: doc.languageOverride, draftId: doc.draftId, sourceEncoding: doc.sourceEncoding }),
      retentionDays: state.workbench.retentionDays,
    } });
    recoveryIds.set(saved.key, saved.id);
    clearPersistenceError(`recovery:${doc.id}`);
  } catch (error) {
    reportPersistenceError(`recovery:${doc.id}`, `恢复副本保存失败：${doc.title}`, error);
    throw error;
  }
}

function discardRecovery(doc: OpenDocument, key = recoveryKey(doc)) {
  window.clearTimeout(recoveryTimers.get(doc.id));
  recoveryTimers.delete(doc.id);
  recoveryQueue = recoveryQueue.then(async () => {
    const id = recoveryIds.get(key);
    if (id !== undefined) { await invoke("delete_snapshot", { request: { id } }); recoveryIds.delete(key); }
  }).catch((error) => log(`清理恢复副本失败：${String(error)}`));
}

async function restoreRecoverySnapshots() {
  if (!isTauriRuntime || !state.workbench.recoveryEnabled) return;
  restoringRecovery = true;
  try {
    const items = await invoke<SnapshotEntry[]>("list_snapshots", { request: { kind: "recovery" } });
    let count = 0;
    for (const item of items) {
      recoveryIds.set(item.key, item.id);
      try {
        const snapshot = await invoke<SnapshotEntry | null>("read_snapshot", { request: { id: item.id } });
        if (snapshot) { await restoreSnapshotDocument(snapshot, false); count++; }
      } catch (error) { log(`恢复 ${item.title} 失败：${String(error)}`); }
    }
    if (count) { renderAll(); log(`已恢复 ${count} 份未保存内容，可从“文件 → 恢复副本”查看`); }
  } finally { restoringRecovery = false; }
}

async function restoreSnapshotDocument(snapshot: SnapshotEntry, asCopy: boolean) {
  const meta = (() => { try { return JSON.parse(snapshot.metadata || "{}"); } catch { return {}; } })();
  let existing = snapshot.path ? state.documents.find((doc) => doc.path && normalizePathForCompare(doc.path) === normalizePathForCompare(snapshot.path!))
    : state.documents.find((doc) => doc.draftId && doc.draftId === meta.draftId);
  if (!asCopy && existing && documentText(existing) === snapshot.text
    && existing.encoding === snapshot.encoding && (!meta.lineEnding || existing.lineEnding === meta.lineEnding)) return;
  if (existing?.dirty || asCopy) existing = undefined;
  const detached = asCopy || (snapshot.path && state.documents.some((doc) => doc.path === snapshot.path && doc.dirty));
  let disk: DocumentDto | null = null;
  if (snapshot.path && !detached) {
    try { disk = await invoke<DocumentDto>("open_path", { path: snapshot.path }); } catch { /* Deleted files recover from the snapshot. */ }
  }
  const doc = existing ?? createDocument({
    title: detached ? `恢复 - ${snapshot.title}` : snapshot.title,
    path: detached ? null : snapshot.path,
    text: snapshot.text, encoding: snapshot.encoding, lineEnding: meta.lineEnding || "LF",
    fileSize: new Blob([snapshot.text]).size, language: meta.language || "plaintext", readOnly: false, largeFile: false,
  }, { dirty: true, draftId: detached ? undefined : meta.draftId });
  if (existing) {
    if (documentText(doc) !== snapshot.text) {
      const model = ensureDocumentModel(doc);
      model.pushStackElement();
      replaceModelText(model, snapshot.text);
    }
  } else state.documents.push(doc);
  doc.encoding = snapshot.encoding;
  doc.lineEnding = meta.lineEnding || doc.lineEnding;
  doc.sourceEncoding = meta.sourceEncoding || disk?.encoding || snapshot.encoding;
  doc.diskRevision = meta.diskRevision ?? disk?.diskRevision;
  doc.externalRevision = doc.path ? (!disk ? "missing" : disk.diskRevision !== doc.diskRevision ? disk.diskRevision ?? "changed" : undefined) : undefined;
  doc.metadataDirty = true;
  doc.dirty = true;
  doc.savedAlternativeVersionId = 0;
  if (asCopy) activateDocument(doc.id);
  scheduleRecovery(doc);
}

async function preserveHistory(doc: OpenDocument, text = documentText(doc), label = doc.title, encoding = doc.encoding) {
  if (!isTauriRuntime || !state.workbench.historyEnabled || doc.largeFile || !text) return;
  await invoke("save_snapshot", { request: {
    kind: "history", key: recoveryKey(doc), title: label, path: doc.path ?? null, text, encoding,
    metadata: JSON.stringify({ language: doc.language, lineEnding: doc.lineEnding, diskRevision: doc.diskRevision }),
    retentionDays: state.workbench.retentionDays, maxEntries: state.workbench.historyEntries,
  } });
}

async function storeMarkdownImage(doc: OpenDocument, source: string, allowRemote = false): Promise<string> {
  if (/^https?:/i.test(source) && !allowRemote) return source;
  if (!state.workbench.imageCopy && !source.startsWith("data:") && !allowRemote) return source;
  const localSource = /^(data:|https?:)/i.test(source) ? source : absoluteMarkdownResourcePath(source, doc);
  const asset = await invoke<{ path: string; relativePath: string }>("store_markdown_asset", { request: {
    documentPath: doc.path ?? null, draftKey: ensureDraftId(doc), source: localSource,
    directory: state.workbench.imageDirectory || null, allowRemote,
  } });
  return doc.path ? asset.relativePath : asset.path.replace(/\\/g, "/").split("/").map((part, index) => index === 0 && /^[a-z]:$/i.test(part) ? part : encodeURIComponent(part)).join("/");
}

async function migrateDocumentImages(doc: OpenDocument, newPath: string): Promise<ImageMigration[]> {
  if (!isMarkdownLikeDocument(doc) || doc.path === newPath || !state.workbench.imageCopy) return [];
  const sources = markdownImageReferences(documentText(doc)).filter((source) => !/^(?:https?:|data:)/i.test(source));
  if (!sources.length) return [];
  const decodedSources = sources.map((source) => {
    try { return decodeURIComponent(source); } catch { return source; }
  });
  const moved = await invoke<Array<{ source: string; relativePath?: string | null; warning?: string | null }>>("migrate_markdown_assets", { request: {
    oldDocumentPath: doc.path || newPath, newDocumentPath: newPath, sources: decodedSources,
    directory: state.workbench.imageDirectory || null,
  } });
  for (const asset of moved) {
    if (asset.warning) log(`图片附件未迁移，保留原引用：${asset.source}：${asset.warning}`);
  }
  const bySource = new globalThis.Map(moved.map((asset) => [asset.source, asset]));
  // The model remains unchanged until the document write succeeds.
  return sources.flatMap((source, index) => {
    const asset = bySource.get(decodedSources[index]);
    return asset?.relativePath ? [{ source, relativePath: asset.relativePath }] : [];
  });
}

async function localizeMarkdownImages() {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc) || doc.readOnly || isReadingDocument(doc)) return;
  syncMarkdownModelFromEditor(doc);
  await preserveHistory(doc);
  const sources = markdownImageReferences(documentText(doc)).filter((source) => /^https?:/i.test(source));
  let count = 0;
  for (const source of sources) {
    try {
      const path = await storeMarkdownImage(doc, source, true);
      replaceModelText(ensureDocumentModel(doc), applyImageMigrations(documentText(doc), [{ source, relativePath: path }]));
      count++;
    } catch (error) { log(`图片本地化失败：${source}：${String(error)}`); }
  }
  syncMarkdownEditorFromModel(doc);
  log(`已保存 ${count}/${sources.length} 张远程图片到本地`);
}

async function exportActiveMarkdownHtml() {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc)) return;
  syncMarkdownModelFromEditor(doc);
  const path = await invoke<string | null>("pick_save_path", { request: { defaultDir: preferredDialogDirectory(doc), fileName: doc.title.replace(/\.[^.]+$/, "") + ".html" } });
  if (!path) return;
  await withBusy("导出 HTML", async () => {
    const renderer = await loadMarkdownModule();
    const prepared = await createMarkdownHtmlExport({ title: doc.title, markdown: documentText(doc), layout: markdownPrintLayout(),
      renderHtml: (source) => renderer.renderMarkdownPreviewHtml(source, markdownPreviewOptions(false)),
      renderDiagrams: (root) => renderer.renderMarkdownPreviewDiagrams(root, markdownPreviewOptions(false)),
      prepareResources: (root) => refreshMarkdownResources(root, doc), onResourceWarning: log,
    });
    await invoke("export_document_text", { request: { path, text: prepared.html } });
    log(`已导出 HTML：${path}`);
  }, { lockEditor: false });
}

function workbenchEditorOptions() {
  return { theme: state.workbench.highContrast ? state.darkMode ? "hc-black" : "hc-light" : state.darkMode ? "otterdive-dark" : "otterdive-light", fontSize: state.fontSize, fontFamily: resolveEditorFontStack() };
}

function saveOnFocusChange(doc: OpenDocument) {
  if (!workspaceMoveInProgress && state.workbench.autoSaveMode === "onFocusChange" && !state.restoring && !restoringRecovery && doc.dirty && !doc.readOnly && doc.path && doc.externalRevision === undefined) {
    void saveDocument(doc, false, true).catch((error) => log(`自动保存失败：${String(error)}`));
  }
}

function bindWorkbenchActions() {
  const entries: Array<[string, string, CommandCategory, () => void | Promise<void>, string]> = [
    ["file.recovery", "恢复未保存内容…", "文件", () => showSnapshotManager("recovery"), "fileMenu"],
    ["file.history", "当前文件的本地历史…", "文件", () => showSnapshotManager("history"), "fileMenu"],
    ["file.compareDisk", "与磁盘版本比较…", "文件", compareWithDisk, "fileMenu"],
    ["file.compareOther", "与另一个文件比较…", "文件", compareWithOtherFile, "fileMenu"],
    ["file.exportHtml", "导出 HTML…", "文件", exportActiveMarkdownHtml, "fileMenu"],
    ["file.exportDocx", "导出 Word（Pandoc）…", "文件", () => convertWithPandoc("export", "docx"), "fileMenu"],
    ["file.exportEpub", "导出 EPUB（Pandoc）…", "文件", () => convertWithPandoc("export", "epub"), "fileMenu"],
    ["file.exportBundle", "打包导出 Markdown 与附件…", "文件", exportActiveMarkdownBundle, "fileMenu"],
    ["file.newFromTemplate", "从模板新建…", "文件", newDocumentFromTemplate, "fileMenu"],
    ["markdown.insertTemplate", "插入模板片段…", "Markdown", insertDocumentTemplate, "editMenu"],
    ["markdown.saveTemplate", "将当前文档保存为模板…", "Markdown", saveActiveDocumentTemplate, "fileMenu"],
    ["markdown.manageTemplates", "管理模板与片段…", "Markdown", manageDocumentTemplates, "fileMenu"],
    ["file.importDocument", "导入文档（Pandoc）…", "文件", () => convertWithPandoc("import"), "fileMenu"],
    ["file.logViewer", "打开大文件 / 实时日志…", "文件", openLargeFileReader, "fileMenu"],
    ["view.sideEditor", "在右侧并排打开当前文档", "视图", openSideEditor, "viewMenu"],
    ["view.sideScrollSync", "切换并排视图同步滚动", "视图", () => { sideScrollSync = !sideScrollSync; sideEditor?.setSync(editor, sideScrollSync); log(`并排同步滚动${sideScrollSync ? "已开启" : "已关闭"}`); }, "viewMenu"],
    ["markdown.reading", "Markdown 阅读模式", "Markdown", () => setMarkdownEditMode("reading"), "viewMenu"],
    ["markdown.focus", "切换专注模式", "Markdown", () => updateWorkbenchPreferences({ ...state.workbench, focusMode: !state.workbench.focusMode }), "viewMenu"],
    ["markdown.typewriter", "切换打字机模式", "Markdown", () => updateWorkbenchPreferences({ ...state.workbench, typewriterMode: !state.workbench.typewriterMode }), "viewMenu"],
    ["markdown.checkLinks", "检查 Markdown 链接", "Markdown", checkActiveMarkdownLinks, "editMenu"],
    ["markdown.workspaceLinks", "检查工作区 Markdown 链接", "Markdown", () => referencePanel.show("issues"), "editMenu"],
    ["markdown.backlinks", "查看反向引用", "Markdown", () => referencePanel.show("backlinks"), "editMenu"],
    ["markdown.localizeImages", "将远程图片保存到本地", "Markdown", localizeMarkdownImages, "editMenu"],
    ["markdown.insertToc", "插入正文目录", "Markdown", () => insertMarkdownText("\n[TOC]\n"), "editMenu"],
    ["workspace.undoReplace", "撤销最近一次目录替换", "编辑", undoWorkspaceReplace, "editMenu"],
  ];
  for (const [id, title, category, action, menu] of entries) {
    const item = command(id, title, category, action, { allowInInput: true });
    appCommands.set(id, item);
    const button = document.createElement("button");
    button.type = "button"; button.className = "menu-row workbench-menu-row"; button.setAttribute("role", "menuitem");
    button.dataset.workbenchCommand = id;
    button.title = id === "markdown.backlinks" ? "查看当前 Markdown 文档的反向引用" : title;
    button.innerHTML = `<span class="icon-slot" aria-hidden="true"></span><strong>${escapeHtml(title)}</strong><small></small>`;
    button.addEventListener("click", () => void executeAppCommand(item).catch(showWorkbenchError));
    document.querySelector(`#${menu} .menu-list`)?.append(button);
  }
  window.addEventListener("blur", () => state.documents.forEach(saveOnFocusChange));
  editor.onDidBlurEditorWidget(() => saveOnFocusChange(activeDocument()));
  document.addEventListener("selectionchange", () => {
    if (isMarkdownWysiwygActive() || isReadingDocument()) {
      renderDocumentStatus();
      if (!pendingMarkdownLocation) scheduleSessionSave();
    }
  });
  $("markdownWysiwyg").addEventListener("focusout", () => window.setTimeout(() => {
    if (!$("markdownWysiwyg").contains(document.activeElement)) saveOnFocusChange(activeDocument());
  }, 0));
  $("markdownPreview").addEventListener("scroll", () => {
    syncMarkdownSourceScroll();
    if (!pendingMarkdownLocation && isReadingDocument()) scheduleScrollSessionSave();
  }, { passive: true });
}

function reportPersistenceError(key: string, label: string, error: unknown) {
  const message = `${label}：${error instanceof Error ? error.message : String(error)}`;
  persistenceErrors.set(key, message);
  log(message);
  renderPersistenceErrors();
}

function clearPersistenceError(key: string) {
  if (persistenceErrors.delete(key)) renderPersistenceErrors();
}

function renderPersistenceErrors() {
  const messages = [...persistenceErrors.values()];
  $("persistenceNotice").classList.toggle("hidden", messages.length === 0);
  $("persistenceErrorButton").textContent = messages.length > 1 ? `${messages.length} 项保存异常 · 查看详情` : messages[0] ?? "";
  $("persistenceErrorButton").title = messages.join("\n");
}

async function showWorkbenchError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  log(message);
  await showAlert({ title: "操作未完成", subtitle: "", body: message, okLabel: "知道了" });
}

async function showSnapshotManager(kind: "recovery" | "history") {
  await recoveryQueue;
  const doc = activeDocument();
  if (doc.paged) throw new Error("按需只读文档不能将当前窗口作为全文比较；请在普通文档中查看或恢复快照");
  const items = await invoke<SnapshotEntry[]>("list_snapshots", { request: { kind, key: kind === "history" ? recoveryKey(doc) : null } });
  const { showSnapshotPicker, showComparison } = await import("./workbenchPanels");
  await showSnapshotPicker(items, async (item) => {
    const snapshot = await invoke<SnapshotEntry | null>("read_snapshot", { request: { id: item.id } });
    if (!snapshot) throw new Error("此副本已被清理");
    await showComparison({ title: `${snapshot.title} · ${new Date(snapshot.createdAt).toLocaleString()}`, original: snapshot.text, modified: documentText(doc), language: doc.language, theme: workbenchEditorOptions().theme,
      actions: [
        { label: "作为新文档恢复", onClick: () => restoreSnapshotDocument(snapshot, true) },
        { label: "恢复到当前编辑器", onClick: async () => {
          if (doc.readOnly) throw new Error("当前文档只读，请作为新文档恢复");
          const signature = closingDocumentSignature(doc);
          await preserveHistory(doc);
          if (!state.documents.includes(doc) || doc.saving || closingDocumentSignature(doc) !== signature) throw new Error("当前文档已变化，请重新选择恢复版本");
          ensureDocumentModel(doc).pushStackElement(); replaceModelText(ensureDocumentModel(doc), snapshot.text); ensureDocumentModel(doc).pushStackElement();
          syncMarkdownEditorFromModel(doc); activateDocument(doc.id);
        } },
      ],
    });
  }, async (item) => {
    await invoke("delete_snapshot", { request: { id: item.id } });
    if (kind === "recovery") recoveryIds.delete(item.key);
  });
}

async function compareWithDisk() {
  const doc = activeDocument();
  if (doc.paged) throw new Error("此操作需要完整可编辑模型；按需只读文档不会将当前片段作为全文处理");
  if (!doc.path) throw new Error("当前文档尚未保存，没有磁盘版本");
  const disk = await invoke<DocumentDto>("open_path", { path: doc.path });
  const { showComparison } = await import("./workbenchPanels");
  syncMarkdownModelFromEditor(doc);
  await showComparison({ title: `${doc.title} · 磁盘与当前内容`, original: disk.text, modified: documentText(doc), language: doc.language, theme: workbenchEditorOptions().theme,
    actions: [
      { label: "将当前内容另存为", onClick: async () => { await saveDocument(doc, true); } },
      { label: "重新载入磁盘版本", onClick: async () => {
        const signature = closingDocumentSignature(doc);
        await preserveHistory(doc);
        const latest = await invoke<DocumentDto>("open_path", { path: doc.path });
        if (latest.diskRevision !== disk.diskRevision) throw new Error("磁盘版本再次变化，请重新比较");
        if (!state.documents.includes(doc) || doc.saving || closingDocumentSignature(doc) !== signature) throw new Error("当前文档已变化，请重新比较");
        applyDocumentDto(doc, disk, "编码已识别"); discardRecovery(doc); attachEditorModel(doc); renderAll();
      } },
    ],
  });
}

async function compareWithOtherFile() {
  const path = await invoke<string | null>("pick_file_path", { request: { defaultDir: preferredDialogDirectory(activeDocument()) } });
  if (!path) return;
  const other = await invoke<DocumentDto>("open_path", { path });
  const doc = activeDocument(); syncMarkdownModelFromEditor(doc);
  if (doc.paged || other.paged) throw new Error("按需文档不能以局部窗口作为全文比较");
  const { showComparison } = await import("./workbenchPanels");
  await showComparison({ title: `${other.title} ↔ ${doc.title}`, original: other.text, modified: documentText(doc), language: doc.language, theme: workbenchEditorOptions().theme });
}

async function openSideEditor() {
  const doc = activeDocument(); syncMarkdownModelFromEditor(doc);
  if (doc.paged) throw new Error("此操作需要完整可编辑模型；按需只读文档不会将当前片段作为全文处理");
  const { createSideEditor } = await import("./workbenchPanels");
  if (sideEditor) {
    const previous = state.documents.find((item) => item.id === sideDocumentId);
    if (previous) syncActiveBookmarkLines(previous);
    sideEditor.setModel(ensureDocumentModel(doc));
    sideDocumentId = doc.id;
    applyEditorPerformanceProfile(doc, sideEditor.editor);
    renderBookmarkDecorations();
    return;
  }
  const host = document.createElement("aside"); host.id = "workbenchSidePane";
  $("editorArea").append(host);
  $("editorArea").classList.add("side-editor-open");
  host.addEventListener("keydown", handleEditorKeybinding, true);
  sideEditor = createSideEditor(host, ensureDocumentModel(doc), {
    ...workbenchEditorOptions(), readOnly: doc.readOnly || isReadingDocument(doc), onClose: closeSideEditor,
  });
  sideDocumentId = doc.id;
  sideBookmarkDecorations = sideEditor.editor.createDecorationsCollection();
  sideEditor.editor.onDidChangeCursorPosition(scheduleCursorStatus);
  sideEditor.editor.onDidBlurEditorWidget(() => {
    const current = state.documents.find((item) => item.id === sideDocumentId);
    if (current) saveOnFocusChange(current);
  });
  sideEditor.editor.onDidChangeCursorSelection(scheduleCursorStatus);
  applyEditorPerformanceProfile(doc, sideEditor.editor);
  renderBookmarkDecorations();
  sideEditor.setSync(editor, sideScrollSync);
  requestEditorLayout();
}

function closeSideEditor() {
  const doc = state.documents.find((item) => item.id === sideDocumentId);
  if (doc) syncActiveBookmarkLines(doc);
  sideBookmarkDecorations?.clear(); sideBookmarkDecorations = null;
  sideEditor?.dispose(); sideEditor = null; sideDocumentId = 0; sideEditorFocused = false;
  $("workbenchSidePane")?.remove();
  $("editorArea").classList.remove("side-editor-open");
  renderChrome(); requestEditorLayout();
}

function closeSideEditorFor(doc: OpenDocument) {
  if (sideDocumentId === doc.id) closeSideEditor();
}

async function openLargeFileReader() {
  const path = await invoke<string | null>("pick_file_path", { request: { defaultDir: preferredDialogDirectory(activeDocument()) } });
  if (!path) return;
  const { openLogViewer } = await import("./logViewer");
  await openLogViewer(path, workbenchEditorOptions());
}

async function newDocumentFromTemplate() {
  closeMenus();
  const { showDocumentTemplates } = await import("./documentTemplates");
  await showDocumentTemplates({ mode: "new", onUse: (text, title) => {
    const base = title.replace(/[\\/:*?"<>|\0]/g, "-").trim().replace(/[ .]+$/, "") || "新建文档";
    const doc = createDocument({ title: `${base.replace(/\.(?:md|markdown|mdx)$/i, "")}.md`, path: null, text,
      encoding: "UTF-8", lineEnding: "LF", fileSize: new Blob([text]).size, language: "markdown", readOnly: false, largeFile: false },
    { dirty: true, creationIntent: "explicit" });
    state.documents.push(doc);
    activateDocument(doc.id);
    scheduleRecovery(doc);
  } });
}

async function insertDocumentTemplate() {
  const doc = activeDocument();
  if (isSideEditorActive()) throw new Error("请在左侧 Markdown 编辑器中插入模板片段");
  if (!isMarkdownLikeDocument(doc) || doc.readOnly || isReadingDocument(doc)) throw new Error("请先切换到可编辑的 Markdown 文档");
  syncMarkdownModelFromEditor(doc);
  const version = documentVersion(doc);
  const model = ensureDocumentModel(doc);
  const cursor = isMarkdownWysiwygActive(doc) ? markdownEditor?.getCursorOffset() : sourceSelectionToMarkdownCursor(editor.getSelection());
  const point = (value: { line: number; ch: number } | null | undefined) => value ? model.getOffsetAt({ lineNumber: value.line + 1, column: value.ch + 1 }) : 0;
  const start = Math.min(point(cursor?.anchor), point(cursor?.focus));
  const end = Math.max(point(cursor?.anchor), point(cursor?.focus));
  closeMenus();
  const { showDocumentTemplates } = await import("./documentTemplates");
  await showDocumentTemplates({ mode: "insert", title: doc.title.replace(/\.[^.]+$/, ""), onUse: (text) => {
    if (activeDocument() !== doc || doc.readOnly || isReadingDocument(doc) || documentVersion(doc) !== version) throw new Error("文档或编辑位置已变化，请重新插入模板");
    const from = model.getPositionAt(start), to = model.getPositionAt(end);
    const insertedText = text.replace(/\r\n|\r|\n/g, model.getEOL());
    model.pushStackElement();
    model.pushEditOperations([], [{ range: new monaco.Range(from.lineNumber, from.column, to.lineNumber, to.column), text: insertedText }], () => null);
    model.pushStackElement();
    syncMarkdownEditorFromModel(doc, true);
    const position = model.getPositionAt(start + insertedText.length);
    editor.setPosition(position);
    if (isMarkdownWysiwygActive(doc)) markdownEditor?.setCursorOffset({
      anchor: { line: position.lineNumber - 1, ch: position.column - 1 }, focus: { line: position.lineNumber - 1, ch: position.column - 1 },
    });
    scheduleRecovery(doc);
  } });
}

async function saveActiveDocumentTemplate() {
  const doc = activeDocument();
  if (doc.paged) throw new Error("此操作需要完整可编辑模型；按需只读文档不会将当前片段作为全文处理");
  if (!isMarkdownLikeDocument(doc)) throw new Error("请先打开 Markdown 文档");
  syncMarkdownModelFromEditor(doc);
  closeMenus();
  const { saveDocumentAsTemplate } = await import("./documentTemplates");
  await saveDocumentAsTemplate(documentText(doc), doc.title);
}

async function manageDocumentTemplates() {
  closeMenus();
  const { showDocumentTemplates } = await import("./documentTemplates");
  await showDocumentTemplates({ mode: "manage" });
}

async function exportActiveMarkdownBundle() {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc)) throw new Error("请先打开 Markdown 文档");
  syncMarkdownModelFromEditor(doc);
  const text = documentText(doc);
  const outputPath = await invoke<string | null>("pick_save_path", { request: { defaultDir: preferredDialogDirectory(doc), fileName: doc.title.replace(/\.[^.]+$/, "") + ".zip" } });
  if (!outputPath) return;
  const result = await withBusy("打包文档与附件", () => invoke<{ path: string; fileCount: number; warnings: string[] }>("export_markdown_bundle", {
    request: { text, documentPath: doc.path ?? null, workspaceRoot: state.workspace?.root ?? null, outputPath },
  }), { lockEditor: false });
  log(`已打包 ${result.fileCount} 个文件：${result.path}`);
  await showAlert({ title: "Markdown 打包完成", subtitle: result.path,
    body: `包含 ${result.fileCount} 个文件。${result.warnings.length ? `\n\n以下资源未完整打包：\n${result.warnings.slice(0, 20).join("\n")}` : ""}`, okLabel: "知道了" });
}

async function convertWithPandoc(direction: "import" | "export", format?: "docx" | "epub") {
  const status = await invoke<{ available: boolean; version?: string; error?: string }>("pandoc_status");
  if (!status.available) throw new Error(`未找到 Pandoc。请安装 Pandoc 并确保它在 PATH 中，然后重试。${status.error ? `\n${status.error}` : ""}`);
  const doc = activeDocument();
  if (direction === "import") {
    const sourcePath = await invoke<string | null>("pick_file_path", { request: { defaultDir: preferredDialogDirectory(doc) } });
    if (!sourcePath) return;
    const inputFormat = sourcePath.split(".").at(-1)?.toLowerCase() || "";
    if (!["docx", "epub", "html", "odt", "rst", "tex", "md"].includes(inputFormat)) throw new Error("可导入 DOCX、EPUB、HTML、ODT、RST、LaTeX 和 Markdown 文件");
    const result = await invoke<{ text?: string; warnings?: string }>("convert_document", { request: { direction, format: inputFormat === "tex" ? "latex" : inputFormat === "md" ? "markdown" : inputFormat, sourcePath } });
    const imported = createDocument({ title: fileNameFromPath(sourcePath).replace(/\.[^.]+$/, ".md"), path: null, text: result.text || "", encoding: "UTF-8", lineEnding: "LF", fileSize: new Blob([result.text || ""]).size, language: "markdown", readOnly: false, largeFile: false }, { dirty: true });
    state.documents.push(imported); activateDocument(imported.id); scheduleRecovery(imported); if (result.warnings) log(result.warnings);
  } else {
    if (!isMarkdownLikeDocument(doc)) throw new Error("请先打开 Markdown 文档");
    syncMarkdownModelFromEditor(doc);
    const outputPath = await invoke<string | null>("pick_save_path", { request: { defaultDir: preferredDialogDirectory(doc), fileName: doc.title.replace(/\.[^.]+$/, "") + `.${format}` } });
    if (!outputPath) return;
    const result = await withBusy(`通过 Pandoc 导出 ${format?.toUpperCase()}`, () => invoke<{ warnings?: string }>("convert_document", { request: { direction, format, text: documentText(doc), documentPath: doc.path ?? null, outputPath } }), { lockEditor: false });
    if (result.warnings) log(result.warnings); log(`已导出 ${outputPath}`);
  }
}

function insertMarkdownText(text: string) {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc) || doc.readOnly || isReadingDocument(doc)) return;
  syncMarkdownModelFromEditor(doc);
  const model = ensureDocumentModel(doc);
  const cursor = isMarkdownWysiwygActive(doc) ? markdownEditor?.getCursorOffset()?.focus : null;
  const offset = model.getOffsetAt(cursor ? { lineNumber: cursor.line + 1, column: cursor.ch + 1 } : editor.getPosition() ?? { lineNumber: 1, column: 1 });
  const position = model.getPositionAt(offset);
  model.pushStackElement();
  model.pushEditOperations([], [{ range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column), text }], () => null);
  model.pushStackElement(); syncMarkdownEditorFromModel(doc, true);
}

async function confirmDiskOverwrite(doc: OpenDocument) {
  const { showComparison } = await import("./workbenchPanels");
  const disk = await invoke<DocumentDto>("open_path", { path: doc.path });
  let overwrite = false;
  await showComparison({ title: `磁盘版本与当前内容：${doc.title}`, original: disk.text, modified: documentText(doc),
    language: doc.language, theme: state.darkMode ? "otterdive-dark" : "otterdive-light",
    actions: [{ label: "用当前内容覆盖磁盘版本", onClick: () => { overwrite = true; } }, { label: "保留两版，返回编辑", onClick: () => {} }],
  });
  return overwrite;
}

async function showExternalConflict(doc: OpenDocument) {
  const { showComparison } = await import("./workbenchPanels");
  const disk = await invoke<DocumentDto>("open_path", { path: doc.path });
  let reload = false;
  await showComparison({ title: `外部修改冲突：${doc.title}`, original: disk.text, modified: documentText(doc),
    language: doc.language, theme: state.darkMode ? "otterdive-dark" : "otterdive-light",
    actions: [
      { label: "保留当前内容", onClick: () => {} },
      { label: "重新载入磁盘版本", onClick: () => { reload = true; } },
      { label: "将当前内容另存为", onClick: async () => { if (!(await saveDocument(doc, true))) throw new Error("未完成另存为"); } },
    ],
  });
  return reload;
}

async function readMarkdownReferenceText(path: string): ReturnType<typeof readLinkTarget> {
  const key = comparablePath(path);
  const doc = state.documents.find(item => item.path && comparablePath(item.path) === key);
  if (!doc || doc.paged) return readLinkTarget(path);
  if (documentValueLength(doc) <= 1024 * 1024) {
    const text = documentText(doc);
    if (new TextEncoder().encode(text).length <= 1024 * 1024) return { text };
  }
  return { text: "", warning: "打开的文档超过 1 MiB，已跳过" };
}

async function checkActiveMarkdownLinks() {
  const doc = activeDocument();
  if (!isMarkdownLikeDocument(doc)) return;
  syncMarkdownModelFromEditor(doc);
  const renderer = await loadMarkdownModule();
  const issues = await withBusy("检查文档链接", () => checkMarkdownLinks({
    text: documentText(doc), path: doc.path, workspaceRoot: state.workspace?.root,
    renderHtml: (source) => renderer.renderMarkdownPreviewHtml(source, markdownPreviewOptions()),
  }), { lockEditor: false });
  const { createWorkbenchDialog } = await import("./workbenchPanels");
  const panel = createWorkbenchDialog(`链接检查：${doc.title}`);
  const summary = document.createElement("p");
  summary.textContent = issues.length ? `发现 ${issues.length} 项问题或未完成的检查` : "本地链接和标题锚点检查通过；未访问外部网址。";
  panel.body.append(summary);
  for (const issue of issues) {
    const row = document.createElement("p");
    row.textContent = `${issue.label || issue.href} → ${issue.href}：${issue.reason}`;
    panel.body.append(row);
  }
  await panel.closed;
}

bootstrap();
