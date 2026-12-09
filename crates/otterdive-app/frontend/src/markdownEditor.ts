import { revealOutlineHeading } from "./documentOutline";
import { githubHeadingSlug, markdownAlertNames, markdownAlertType, markdownTocHtml } from "./markdownDecorations";
import { captureMarkdownScrollAnchor, restoreMarkdownScrollAnchor, type MarkdownScrollAnchor } from "./markdownNavigation";
import { collectEquationLabels } from "../vendor/marktext-muya/src/utils/equationReferences";
import {
  CodeBlockLanguageSelector,
  EmojiSelector,
  FootnoteTool,
  ImageEditTool,
  ImagePathPicker,
  ImageResizeBar,
  ImageToolBar,
  InlineFormatToolbar,
  LinkTools,
  Muya,
  ParagraphFrontButton,
  ParagraphFrontMenu,
  ParagraphQuickInsertMenu,
  PreviewToolBar,
  renderToStaticHTML,
  TableChessboard,
  TableColumnToolbar,
  TableDragBar,
  zhCN,
} from "@muyajs/core";
import { Link2, createElement as createLucideElement } from "lucide";
import type Format from "../vendor/marktext-muya/src/block/base/format";
import type TableBodyCell from "../vendor/marktext-muya/src/block/gfm/table/cell";
import { cancelPendingDiagramRenders } from "../vendor/marktext-muya/src/block/extra/diagram/diagramPreview";
import { BLOCK_DOM_PROPERTY, EXPORT_DOMPURIFY_CONFIG } from "../vendor/marktext-muya/src/config";
import purify from "../vendor/marktext-muya/src/utils/dompurify";
import { escapeInBlockHtml } from "../vendor/marktext-muya/src/utils";
import { getCursorReference } from "../vendor/marktext-muya/src/selection";
import { injectStateSentinels, resolveStateSentinelCursor } from "../vendor/marktext-muya/src/selection/offsetCursor";
import { SelectionCaretType, SelectionDirection } from "../vendor/marktext-muya/src/selection/types";
import { encodeImageSrc, getImageInfo, type IImageInfo } from "../vendor/marktext-muya/src/utils/image";
import {
  classifyMermaidDiagramSize,
  createMermaidRenderConfig,
  repairDisconnectedMermaidClusterEdges,
  runMermaidWithCompatibility,
} from "../vendor/marktext-muya/src/utils/diagram/mermaidCompat";

export const MARKDOWN_ENGINE_VERSION = "MarkText v0.21.2 / @muyajs/core 0.2.0";

export type MarkdownSearchOptions = {
  matchCase: boolean;
  wholeWord: boolean;
  regex: boolean;
  selectionOnly?: boolean;
  highlightIndex?: number;
};

export type MarkdownSearchState = {
  total: number;
  index: number;
};

export type MarkdownSearchMatch = {
  start: number;
  end: number;
  line: number;
  column: number;
  lineText: string;
  matchedText: string;
};

export type MarkdownOutlineItem = {
  level: number;
  text: string;
};

export type MarkdownPreviewOptions = {
  darkMode: boolean;
  /** Empty disables PlantUML network requests. Set an explicit trusted server to enable. */
  plantumlServer?: string;
  extensions?: MarkdownExtensionOptions;
};

export type MarkdownExtensionOptions = {
  footnote?: boolean;
  math?: boolean;
  superSubScript?: boolean;
  frontMatter?: boolean;
  highlight?: boolean;
  alerts?: boolean;
  toc?: boolean;
};

export type MarkdownWritingOptions = {
  focusMode?: boolean;
  typewriterMode?: boolean;
  lineHeight?: number;
  paragraphSpacing?: number;
  spellcheckEnabled?: boolean;
  spellcheckLanguage?: string;
  plantumlServer?: string;
  extensions?: MarkdownExtensionOptions;
};

export type MarkdownEditorSessionState = {
  markdown: string;
  history: ReturnType<Muya["getHistory"]>;
  cursor: ReturnType<Muya["getCursorOffset"]>;
  scrollTop: number;
};

let mermaidRenderQueue = Promise.resolve();

async function waitForDiagramRenderOpportunity() {
  if (document.readyState !== "complete") {
    await new Promise<void>((resolve) => {
      window.addEventListener("load", () => resolve(), { once: true });
    });
  }
  if (document.fonts) await document.fonts.ready;
  await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
  await new Promise<void>((resolve) => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => resolve(), { timeout: 80 });
    } else {
      window.requestAnimationFrame(() => resolve());
    }
  });
}

function normalizeMermaidViewBox(target: HTMLElement) {
  const svg = target.querySelector<SVGSVGElement>("svg");
  const root = svg?.querySelector<SVGGElement>("g.root");
  if (!svg || !root) return false;
  let bounds: DOMRect | SVGRect;
  try {
    bounds = root.getBBox();
  } catch {
    return false;
  }
  if (
    ![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
    || bounds.width <= 0
    || bounds.height <= 0
  ) return false;
  const padding = 8;
  svg.setAttribute(
    "viewBox",
    `${bounds.x - padding} ${bounds.y - padding} ${bounds.width + padding * 2} ${bounds.height + padding * 2}`,
  );
  finalizePreviewDiagramSvg(target);
  return true;
}

function normalizeMarkdownForEngine(markdown: string) {
  return markdown.replace(/\r\n?/g, "\n");
}

function escapeHtmlAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

type MarkdownEditorOptions = {
  element: HTMLElement;
  markdown: string;
  darkMode: boolean;
  fontSize: number;
  fontFamily: string;
  readOnly: boolean;
  pickImagePath: () => Promise<string>;
  resolveImageSrc: (src: string) => string;
  openLink: (href: string) => void;
  onHeadingAnchorCopied: (anchor: string) => void;
  onChange: (markdown: string) => void;
  writingOptions?: MarkdownWritingOptions;
  imageAction?: (image: { src: string; alt: string; title: string }) => Promise<string>;
  clipboardFilePath?: () => Promise<string>;
};

type MarkdownEngineMatch = {
  start: number;
  end: number;
  match: string;
  subMatches: (string | undefined)[];
};

type MarkdownPlugin = Parameters<typeof Muya.use>[0];
type MarkdownContentBlock = ReturnType<Muya["search"]>["matches"][number]["block"];

type MarkdownSelectionRange = {
  anchorBlock: MarkdownContentBlock;
  anchorOffset: number;
  focusBlock: MarkdownContentBlock;
  focusOffset: number;
};

function registerPlugin(plugin: unknown, options: Record<string, unknown> = {}) {
  const registered = Muya.plugins.some((item) => item.plugin === plugin);
  if (!registered) Muya.use(plugin as MarkdownPlugin, options);
}

function registerPlugins(options: Pick<MarkdownEditorOptions, "pickImagePath" | "openLink">) {
  registerPlugin(EmojiSelector);
  registerPlugin(FootnoteTool);
  registerPlugin(InlineFormatToolbar);
  registerPlugin(ImagePathPicker);
  registerPlugin(ImageEditTool, { imagePathPicker: options.pickImagePath });
  registerPlugin(ImageToolBar);
  registerPlugin(ImageResizeBar);
  registerPlugin(CodeBlockLanguageSelector);
  registerPlugin(LinkTools, {
    jumpClick: (linkInfo: { href?: string | null } | null) => {
      if (linkInfo?.href) options.openLink(linkInfo.href);
    },
  });
  registerPlugin(ParagraphFrontButton);
  registerPlugin(ParagraphFrontMenu);
  registerPlugin(ParagraphQuickInsertMenu);
  registerPlugin(TableChessboard);
  registerPlugin(TableColumnToolbar);
  registerPlugin(TableDragBar);
  registerPlugin(PreviewToolBar);
}

function staticMarkdownBody(markdown: string, options: MarkdownPreviewOptions, sanitize = true) {
  const extensions = options.extensions ?? {};
  return renderToStaticHTML(normalizeMarkdownForEngine(markdown), {
    sanitize,
    footnote: extensions.footnote ?? true,
    texMathDollars: extensions.math ?? true,
    texMathGfm: extensions.math ?? true,
    texMathSingleBackslash: false,
    texMathDoubleBackslash: false,
    superSubScript: extensions.superSubScript ?? true,
    frontMatter: extensions.frontMatter ?? true,
    highlightSyntax: extensions.highlight ?? true,
    toc: extensions.toc ?? true,
    alerts: extensions.alerts ?? true,
  });
}

/** Keep every resource in the template's inert document, including during sanitization. */
export function renderMarkdownPopoverDocument(markdown: string, options: MarkdownPreviewOptions) {
  const inertDocument = document.createElement("template").content.ownerDocument;
  const root = inertDocument.createElement("article");
  root.innerHTML = escapeInBlockHtml(staticMarkdownBody(markdown, options, false));
  purify(root, { ...EXPORT_DOMPURIFY_CONFIG, IN_PLACE: true });
  assignHeadingIds(root);
  return root;
}

export function renderMarkdownPreviewHtml(markdown: string, options: MarkdownPreviewOptions) {
  const extensions = options.extensions ?? {};
  const body = staticMarkdownBody(markdown, options);
  const template = document.createElement("template");
  template.innerHTML = body;
  const container = template.content;
  assignHeadingIds(container);
  if (extensions.toc !== false) {
    const headings = [...container.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")];
    const toc = markdownTocHtml(headings.map((heading) => ({ level: Number(heading.tagName[1]), text: heading.textContent ?? "", id: heading.id })));
    container.querySelectorAll("p.otterdive-toc-marker").forEach((paragraph) => {
      paragraph.outerHTML = toc;
    });
  }
  if (extensions.alerts !== false) {
    container.querySelectorAll("blockquote.otterdive-alert-marker").forEach((quote) => {
      const paragraph = quote.querySelector(":scope > p");
      const type = markdownAlertType(paragraph?.textContent ?? "");
      if (!type || !paragraph) return;
      quote.classList.add("markdown-alert", `markdown-alert-${type.toLowerCase()}`);
      const first = paragraph.firstChild;
      if (first?.nodeType === Node.TEXT_NODE) first.textContent = first.textContent?.replace(/^\s*\[![A-Z]+\]\s*/i, "") ?? "";
      const title = document.createElement("p");
      title.className = "markdown-alert-title";
      title.textContent = markdownAlertNames[type];
      quote.prepend(title);
    });
  }
  const imageSafeBody = template.innerHTML
    .replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy"')
    .replace(/<img\b(?![^>]*\bdecoding=)/gi, '<img decoding="async"')
    .replace(/<img\b(?![^>]*\breferrerpolicy=)/gi, '<img referrerpolicy="no-referrer"');
  return `<article class="markdown-body" data-theme="${options.darkMode ? "dark" : "light"}">${imageSafeBody}</article>`;
}

export async function renderMarkdownPreviewDiagrams(root: HTMLElement, options: MarkdownPreviewOptions) {
  assignHeadingIds(root);
  const diagrams = [...root.querySelectorAll<HTMLElement>(
    [
      "pre > code.language-mermaid",
      "pre > code.language-vega-lite",
      "pre > code.language-plantuml",
      "pre > code.language-flowchart",
      "pre > code.language-sequence",
    ].join(", "),
  )];
  await Promise.all(diagrams.map((code) => renderDiagram(code, options)));
}

function assignHeadingIds(root: ParentNode) {
  const headings = [...root.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")];
  const headingSet = new Set(headings);
  const used = new Set(
    [...root.querySelectorAll<HTMLElement>("[id]")]
      .filter((element) => !headingSet.has(element))
      .map((element) => element.id),
  );
  const preservedHeadingIds = new Set<string>();
  for (const heading of headings) {
    const existingId = heading.id;
    if (!existingId || used.has(existingId) || preservedHeadingIds.has(existingId)) continue;
    preservedHeadingIds.add(existingId);
    used.add(existingId);
  }
  const emittedHeadingIds = new Set<string>();
  const nextSuffix = new Map<string, number>();
  headings.forEach((heading) => {
    const existingId = heading.id;
    if (existingId && preservedHeadingIds.has(existingId) && !emittedHeadingIds.has(existingId)) {
      emittedHeadingIds.add(existingId);
      return;
    }
    const base = githubHeadingSlug(heading.textContent ?? "") || "heading";
    let suffix = nextSuffix.get(base) ?? 0;
    let id = suffix === 0 ? base : `${base}-${suffix}`;
    while (used.has(id)) {
      suffix += 1;
      id = `${base}-${suffix}`;
    }
    nextSuffix.set(base, suffix + 1);
    used.add(id);
    heading.id = id;
  });
}

async function renderDiagram(code: HTMLElement, options: MarkdownPreviewOptions) {
  const source = code.textContent ?? "";
  const pre = code.closest("pre");
  if (!pre || !source.trim()) return;
  try {
    if (code.classList.contains("language-mermaid")) {
      await renderMermaidDiagram(pre, source, options.darkMode);
    } else if (code.classList.contains("language-vega-lite")) {
      await renderVegaDiagram(pre, source, options.darkMode);
    } else if (code.classList.contains("language-plantuml")) {
      await renderPlantUmlDiagram(pre, source, options.plantumlServer);
    } else {
      await renderLegacyDiagram(
        pre,
        source,
        code.classList.contains("language-flowchart") ? "flowchart" : "sequence",
      );
    }
  } catch (error) {
    pre.classList.add("markdown-diagram-error");
    pre.dataset.diagramError = error instanceof Error ? error.message : String(error);
  }
}

async function renderMermaidDiagram(pre: HTMLPreElement, source: string, darkMode: boolean) {
  const task = mermaidRenderQueue.then(async () => {
    if (!pre.isConnected) return;
    const { default: mermaid } = await import("mermaid");
    const container = diagramContainer("mermaid");
    container.textContent = source;
    pre.replaceWith(container);
    try {
      await waitForDiagramRenderOpportunity();
      if (!container.isConnected) return;
      container.removeAttribute("data-processed");
      await runMermaidWithCompatibility(async () => {
        mermaid.initialize(createMermaidRenderConfig(darkMode ? "dark" : "default", source));
        await mermaid.run({ nodes: [container] });
      });
      repairDisconnectedMermaidClusterEdges(container, source);
      normalizeMermaidViewBox(container);
    } catch (error) {
      container.replaceWith(pre);
      throw error;
    }
  });
  mermaidRenderQueue = task.catch(() => undefined);
  await task;
}

async function renderVegaDiagram(pre: HTMLPreElement, source: string, darkMode: boolean) {
  const { default: embed } = await import("vega-embed");
  const container = diagramContainer("vega-lite");
  await embed(container, JSON.parse(source) as Record<string, unknown>, {
    actions: false,
    renderer: "svg",
    theme: darkMode ? "dark" : "latimes",
    ast: true,
  });
  pre.replaceWith(container);
  finalizePreviewDiagramSvg(container);
}

async function renderPlantUmlDiagram(pre: HTMLPreElement, source: string, server?: string) {
  if (!server?.trim()) {
    pre.dataset.diagramError = "PlantUML 网络渲染已关闭，请在 Markdown 设置中配置服务器";
    return;
  }
  const endpoint = new URL(server);
  if (!["https:", "http:"].includes(endpoint.protocol)) throw new Error("PlantUML 服务器必须使用 HTTP 或 HTTPS");
  const { encode } = await import("plantuml-encoder");
  const container = diagramContainer("plantuml");
  const image = document.createElement("img");
  image.alt = "PlantUML 图表";
  image.loading = "lazy";
  image.referrerPolicy = "no-referrer";
  image.src = `${endpoint.href.replace(/\/+$/, "")}/svg/${encode(source)}`;
  container.appendChild(image);
  pre.replaceWith(container);
}

async function renderLegacyDiagram(
  pre: HTMLPreElement,
  source: string,
  type: "flowchart" | "sequence",
) {
  const { default: loadRenderer } = await import(
    "../vendor/marktext-muya/src/utils/diagram"
  );
  const renderer = await loadRenderer(type);
  const diagram = renderer.parse(source);
  const container = diagramContainer(type);
  pre.replaceWith(container);
  try {
    diagram.drawSVG(container, type === "sequence" ? { theme: "hand" } : {});
    ensureDiagramViewBox(container);
  } catch (error) {
    container.replaceWith(pre);
    throw error;
  }
}

function ensureDiagramViewBox(container: HTMLElement) {
  if (finalizePreviewDiagramSvg(container)) return;
  const observer = new MutationObserver(() => {
    if (finalizePreviewDiagramSvg(container)) observer.disconnect();
  });
  observer.observe(container, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["width", "height"],
  });
  window.setTimeout(() => observer.disconnect(), 5000);
}

function finalizePreviewDiagramSvg(container: HTMLElement) {
  const svg = container.querySelector("svg");
  if (!svg) return false;
  const viewBox = svg.viewBox.baseVal;
  const width = viewBox.width || Number.parseFloat(svg.getAttribute("width") ?? "");
  const height = viewBox.height || Number.parseFloat(svg.getAttribute("height") ?? "");
  if (width <= 0 || height <= 0) return false;
  if (!svg.hasAttribute("viewBox")) svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.classList.remove(
    "markdown-diagram-wide",
    "markdown-diagram-balanced",
    "markdown-diagram-portrait",
    "markdown-diagram-class",
  );
  svg.classList.add(`markdown-diagram-${classifyMermaidDiagramSize(svg, width, height)}`);
  return true;
}

function diagramContainer(type: string) {
  const container = document.createElement("div");
  container.className = `markdown-diagram ${type}`;
  return container;
}

export class MarkdownEditorBridge {
  private readonly muya: Muya;
  private lastCursor: MarkdownEditorSessionState["cursor"] = null;
  private readonly changeListener: () => void;
  private readonly headingCopyLinkObserver: MutationObserver;
  private readonly headingCopyListener: (payload: { key?: string }) => void;
  private readonly onChange: (markdown: string) => void;
  private readonly onHeadingAnchorCopied: (anchor: string) => void;
  private markdown: string;
  private applyingMarkdown = false;
  private changeRevision = 0;
  private synchronizedRevision = 0;
  private lastSearch: { value: string; options: MarkdownSearchOptions } | null = null;
  private searchSelection: MarkdownSelectionRange | null = null;
  private searchSelectionMarkdown: string | null = null;
  private readonly searchRefreshListener = () => {
    this.restoreSearchSelection();
    if (this.lastSearch?.options.selectionOnly) {
      const result = this.muya.editor.searchModule;
      this.filterSearchToSelection(result, result.index);
    }
  };
  private tableContextCell: TableBodyCell | null = null;
  private imageContext: {
    wrapper: HTMLElement;
    block: Format;
    imageInfo: IImageInfo;
  } | null = null;
  private appearanceSignature: string;
  private writingOptions: MarkdownWritingOptions = {};
  private decorationFrame = 0;
  private equationLabelSignature = "";
  private readOnly = false;
  private typewriterFrame = 0;
  private readonly typewriterListener = () => {
    if (!this.writingOptions.typewriterMode || this.typewriterFrame) return;
    this.typewriterFrame = window.requestAnimationFrame(() => {
      this.typewriterFrame = 0;
      const selection = document.getSelection();
      if (!selection?.rangeCount || !selection.isCollapsed || !this.root.contains(selection.anchorNode)) return;
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      const scroller = this.scrollContainer();
      const viewport = scroller.getBoundingClientRect();
      if (rect.height > 0) scroller.scrollTop += rect.top - viewport.top - viewport.height * 0.45;
    });
  };

  constructor(options: MarkdownEditorOptions) {
    registerPlugins(options);
    this.onChange = options.onChange;
    this.onHeadingAnchorCopied = options.onHeadingAnchorCopied;
    this.appearanceSignature = markdownAppearanceSignature(
      options.darkMode,
      options.fontSize,
      options.fontFamily,
    );
    const initialMarkdown = normalizeMarkdownForEngine(options.markdown);
    this.markdown = initialMarkdown;
    this.equationLabelSignature = JSON.stringify(collectEquationLabels(initialMarkdown));
    const initialExtensions = options.writingOptions?.extensions ?? {};
    this.muya = new Muya(options.element, {
      markdown: initialMarkdown,
      locale: zhCN,
      frontMatter: initialExtensions.frontMatter ?? true,
      highlightSyntax: initialExtensions.highlight ?? true,
      mathEquationLabels: collectEquationLabels(initialMarkdown),
      footnote: initialExtensions.footnote ?? true,
      texMathDollars: initialExtensions.math ?? true,
      texMathGfm: initialExtensions.math ?? true,
      texMathSingleBackslash: false,
      texMathDoubleBackslash: false,
      superSubScript: initialExtensions.superSubScript ?? true,
      codeBlockLineNumbers: true,
      autoPairBracket: true,
      autoPairMarkdownSyntax: true,
      autoPairQuote: true,
      preferLooseListItem: true,
      hideQuickInsertHint: false,
      hideLinkPopup: false,
      disableHtml: false,
      autoCheck: true,
      spellcheckEnabled: true,
      autoMoveCheckedToEnd: false,
      trimUnnecessaryCodeBlockEmptyLines: false,
      bulletListMarker: "-",
      orderListDelimiter: ".",
      frontmatterType: "-",
      mermaidTheme: options.darkMode ? "dark" : "default",
      vegaTheme: options.darkMode ? "dark" : "latimes",
      fontSize: options.fontSize,
      editorFontFamily: options.fontFamily,
      lineHeight: 1.7,
      tabSize: 4,
      listIndentation: 1,
      wrapCodeBlocks: true,
      resolveImageSrc: options.resolveImageSrc,
      imageAction: options.imageAction,
      clipboardFilePath: options.clipboardFilePath,
      plantumlServer: options.writingOptions?.plantumlServer ?? "",
    });
    this.changeListener = () => {
      const markdown = normalizeMarkdownForEngine(this.muya.getMarkdown());
      this.markdown = markdown;
      if (this.applyingMarkdown) return;
      this.changeRevision += 1;
      this.onChange(markdown);
      this.refreshEquationLabels(markdown);
      this.scheduleDecorations();
      if (this.readOnly) this.setReadOnly(true);
    };
    this.headingCopyListener = ({ key }) => {
      if (key) {
        void this.copyHeadingAnchor(key).catch((error) => {
          console.error("复制标题锚点失败", error);
        });
      }
    };
    this.muya.on("json-change", this.changeListener);
    this.muya.on("heading-copy-link", this.headingCopyListener);
    this.muya.on("search-refreshed", this.searchRefreshListener);
    this.muya.locale(zhCN);
    this.applyingMarkdown = true;
    try {
      this.muya.init();
    } finally {
      this.applyingMarkdown = false;
      this.synchronizedRevision = this.changeRevision;
    }
    this.decorateHeadingCopyLinks(this.root);
    this.headingCopyLinkObserver = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => this.decorateHeadingCopyLinks(node));
      });
      this.scheduleDecorations();
      if (this.readOnly) this.setReadOnly(true);
    });
    this.headingCopyLinkObserver.observe(this.root, { childList: true, subtree: true });
    this.updateAppearance(options.darkMode, options.fontSize, options.fontFamily);
    this.setReadOnly(options.readOnly);
    this.setWritingOptions(options.writingOptions ?? {});
    this.scheduleDecorations();
    this.root.addEventListener("focusout", () => this.getCursorOffset());
    document.addEventListener("selectionchange", this.typewriterListener);
  }

  get root() {
    return this.muya.domNode;
  }

  getMarkdown() {
    this.muya.flush();
    const markdown = normalizeMarkdownForEngine(this.muya.getMarkdown());
    this.markdown = markdown;
    return markdown;
  }

  getUnsynchronizedMarkdown() {
    // Muya batches edits until the next frame. Flush while the outgoing tab still owns the editor.
    this.muya.flush();
    return this.changeRevision === this.synchronizedRevision ? null : this.getMarkdown();
  }

  markSynchronized(markdown: string) {
    if (normalizeMarkdownForEngine(markdown) === this.markdown) {
      this.synchronizedRevision = this.changeRevision;
    }
  }

  getOutline(): MarkdownOutlineItem[] {
    this.muya.flush();
    return this.muya.getTOC().map((item) => ({
      level: item.lvl,
      text: item.content,
    }));
  }

  setMarkdown(markdown: string, focus = false, preserveHistory = false) {
    const normalizedMarkdown = normalizeMarkdownForEngine(markdown);
    if (normalizedMarkdown === this.markdown) {
      if (focus) this.focus();
      return;
    }
    this.markdown = normalizedMarkdown;
    this.lastCursor = null;
    this.applyingMarkdown = true;
    try {
      cancelPendingDiagramRenders(this.root);
      if (preserveHistory) {
        this.muya.replaceContent(normalizedMarkdown);
        if (focus) this.focus();
      } else {
        this.muya.setContent(normalizedMarkdown, focus);
        this.muya.clearHistory();
      }
    } finally {
      this.applyingMarkdown = false;
      this.synchronizedRevision = this.changeRevision;
    }
    this.refreshEquationLabels(normalizedMarkdown);
    this.scheduleDecorations();
  }

  updateAppearance(darkMode: boolean, fontSize: number, fontFamily: string) {
    const signature = markdownAppearanceSignature(darkMode, fontSize, fontFamily);
    if (signature === this.appearanceSignature) return;
    this.appearanceSignature = signature;
    this.muya.setOptions({
      fontSize,
      editorFontFamily: fontFamily,
      mermaidTheme: darkMode ? "dark" : "default",
      vegaTheme: darkMode ? "dark" : "latimes",
    });
  }

  setReadOnly(readOnly: boolean) {
    this.readOnly = readOnly;
    const contentEditable = readOnly ? "false" : "true";
    if (this.root.contentEditable !== contentEditable) this.root.contentEditable = contentEditable;
    if (this.root.getAttribute("aria-readonly") !== String(readOnly)) {
      this.root.setAttribute("aria-readonly", String(readOnly));
    }
    // Muya content leaves explicitly opt into editing, overriding the root.
    // Preserve their original state so switching back only restores those leaves.
    if (readOnly) {
      this.root.querySelectorAll<HTMLElement>('[contenteditable="true"]').forEach((element) => {
        element.dataset.markdownEditable = "true";
        element.contentEditable = "false";
      });
    } else {
      this.root.querySelectorAll<HTMLElement>('[data-markdown-editable="true"]').forEach((element) => {
        element.contentEditable = "true";
        delete element.dataset.markdownEditable;
      });
    }
  }

  setWritingOptions(options: MarkdownWritingOptions) {
    const previousServer = this.writingOptions.plantumlServer ?? "";
    const previousExtensions = JSON.stringify(this.writingOptions.extensions ?? {});
    this.writingOptions = { ...this.writingOptions, ...options };
    const value = this.writingOptions;
    const lineHeight = Math.min(3, Math.max(1.2, value.lineHeight ?? 1.7));
    const paragraphSpacing = Math.min(3, Math.max(0, value.paragraphSpacing ?? 1));
    this.muya.setFocusMode(value.focusMode ?? false);
    this.updateMuyaOptions({
      lineHeight,
      spellcheckEnabled: value.spellcheckEnabled ?? true,
      plantumlServer: value.plantumlServer ?? "",
      highlightSyntax: value.extensions?.highlight ?? true,
      footnote: value.extensions?.footnote ?? true,
      texMathDollars: value.extensions?.math ?? true,
      texMathGfm: value.extensions?.math ?? true,
      texMathSingleBackslash: false,
      texMathDoubleBackslash: false,
      superSubScript: value.extensions?.superSubScript ?? true,
      frontMatter: value.extensions?.frontMatter ?? true,
    }, previousServer !== (value.plantumlServer ?? "") || previousExtensions !== JSON.stringify(value.extensions ?? {}));
    this.root.lang = value.spellcheckLanguage || navigator.languages[0] || navigator.language || "";
    this.root.style.setProperty("--markdown-paragraph-spacing", `${paragraphSpacing}em`);
    this.root.classList.toggle("markdown-typewriter-mode", value.typewriterMode ?? false);
    this.scheduleDecorations();
  }

  /** Save only JSON state, never DOM or image caches, before disposing an inactive tab. */
  captureSessionState(): MarkdownEditorSessionState {
    const markdown = this.getMarkdown();
    this.muya.editor.history.cutoff();
    return {
      markdown,
      history: this.muya.getHistory(),
      cursor: this.getCursorOffset(),
      scrollTop: this.scrollContainer().scrollTop,
    };
  }

  /** The caller's latest text always wins; source edits become an undoable boundary. */
  restoreSessionState(state: MarkdownEditorSessionState, currentMarkdown = this.markdown, focus = false) {
    this.setMarkdown(state.markdown);
    this.muya.setHistory(state.history);
    if (state.cursor) this.setCursorOffset(state.cursor);
    this.setMarkdown(currentMarkdown, false, true);
    this.scrollContainer().scrollTop = state.scrollTop;
    if (focus) this.focus();
  }

  getSelectionText() {
    const selection = document.getSelection();
    return selection?.anchorNode && this.root.contains(selection.anchorNode) ? selection.toString() : "";
  }

  getCursorOffset() {
    this.muya.flush();
    this.lastCursor = this.muya.getCursorOffset() ?? this.lastCursor;
    return this.lastCursor;
  }

  setCursorOffset(cursor: NonNullable<ReturnType<Muya["getCursorOffset"]>>) {
    const restored = this.muya.setCursorByOffset(cursor);
    if (restored) this.lastCursor = cursor;
    return restored;
  }

  getScrollAnchor() {
    const scroller = this.scrollContainer();
    const top = scroller.getBoundingClientRect().top;
    const headings = [...this.root.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")];
    return captureMarkdownScrollAnchor(scroller.scrollTop, scroller.scrollHeight - scroller.clientHeight,
      headings.map((heading) => heading.getBoundingClientRect().top - top + scroller.scrollTop));
  }

  revealScrollAnchor(anchor: MarkdownScrollAnchor) {
    const scroller = this.scrollContainer();
    const top = scroller.getBoundingClientRect().top;
    const headings = [...this.root.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")];
    scroller.scrollTop = restoreMarkdownScrollAnchor(anchor, scroller.scrollHeight - scroller.clientHeight,
      headings.map((heading) => heading.getBoundingClientRect().top - top + scroller.scrollTop));
  }

  async pasteImage(src: string) {
    await this.muya.pasteImage(src);
  }

  private scrollContainer() {
    let element = this.root.parentElement;
    while (element) {
      if (/(?:auto|scroll)/.test(getComputedStyle(element).overflowY)) return element;
      element = element.parentElement;
    }
    return this.root;
  }

  private refreshEquationLabels(markdown: string) {
    const labels = collectEquationLabels(markdown);
    const signature = JSON.stringify(labels);
    if (signature === this.equationLabelSignature) return;
    this.equationLabelSignature = signature;
    this.muya.editor.inlineRenderer.renderer.loadMathMap.clear();
    this.updateMuyaOptions({ mathEquationLabels: labels }, true);
  }

  private scheduleDecorations() {
    if (this.decorationFrame) return;
    this.decorationFrame = window.requestAnimationFrame(() => {
      this.decorationFrame = 0;
      const extensions = this.writingOptions.extensions ?? {};
      const headings = this.muya.getTOC();
      const tocHtml = markdownTocHtml(headings.map((heading) => ({ level: heading.lvl, text: heading.content, id: heading.githubSlug })));
      this.root.querySelectorAll<HTMLElement>(".mu-paragraph").forEach((paragraph) => {
        const content = paragraph.querySelector<HTMLElement>(":scope > .mu-content");
        const block = content ? (content as unknown as Record<string, { text?: string }>)[BLOCK_DOM_PROPERTY] : null;
        const isToc = extensions.toc !== false && /^\[toc\]$/i.test(block?.text?.trim() ?? "");
        const existing = paragraph.querySelector<HTMLElement>(":scope > .markdown-live-toc");
        if (!isToc) { existing?.remove(); return; }
        if (existing?.dataset.tocHtml === tocHtml) return;
        const decoration = existing ?? document.createElement("span");
        decoration.className = "markdown-live-toc";
        decoration.contentEditable = "false";
        decoration.dataset.tocHtml = tocHtml;
        decoration.innerHTML = tocHtml;
        decoration.onclick = (event) => {
          const target = (event.target as Element).closest<HTMLAnchorElement>("a[data-heading-index]");
          if (!target) return;
          event.preventDefault();
          event.stopPropagation();
          this.revealHeading(Number(target.dataset.headingIndex));
        };
        if (!existing) paragraph.appendChild(decoration);
      });
      this.root.querySelectorAll<HTMLElement>(".mu-block-quote").forEach((quote) => {
        const content = quote.querySelector(":scope > .mu-paragraph > .mu-content");
        const block = content ? (content as unknown as Record<string, { text?: string }>)[BLOCK_DOM_PROPERTY] : null;
        const type = extensions.alerts === false ? null : markdownAlertType(block?.text ?? "");
        quote.classList.toggle("markdown-alert", Boolean(type));
        for (const candidate of Object.keys(markdownAlertNames)) quote.classList.toggle(`markdown-alert-${candidate.toLowerCase()}`, candidate === type);
      });
    });
  }

  focus() {
    this.muya.focus();
  }

  blur() {
    this.muya.blur();
  }

  undo() {
    this.muya.undo();
  }

  redo() {
    this.muya.redo();
  }

  selectAll() {
    this.muya.selectAll();
  }

  format(type: string) {
    this.muya.format(type);
    this.focus();
  }

  updateParagraph(type: string) {
    this.muya.updateParagraph(type);
    this.focus();
  }

  insertParagraph(location: "before" | "after") {
    this.muya.insertParagraph(location);
    this.focus();
  }

  showTablePicker() {
    this.focus();
    window.requestAnimationFrame(() => {
      const activeBlock = this.muya.editor.activeContentBlock ?? this.muya.editor.selection.anchorBlock;
      const reference = getCursorReference() ?? activeBlock?.domNode ?? this.root;
      this.muya.eventCenter.emit(
        "muya-table-picker",
        { row: -1, column: -1 },
        reference,
        (row: number, column: number) => {
          this.muya.createTable({ rows: row + 1, columns: column + 1 });
          this.focus();
        },
      );
    });
  }

  captureTableContext(target: Element) {
    const cellElement = target.closest<HTMLElement>(".mu-table-cell");
    const block = cellElement
      ? (cellElement as unknown as Record<string, unknown>)[BLOCK_DOM_PROPERTY]
      : null;
    this.tableContextCell = block && typeof block === "object" && "blockName" in block
      && block.blockName === "table.cell"
      ? block as TableBodyCell
      : null;
    return this.tableContextCell !== null;
  }

  captureImageContext(target: Element) {
    const wrapper = target.closest<HTMLElement>(".mu-inline-image");
    const content = wrapper?.closest<HTMLElement>(".mu-content");
    const block = content
      ? (content as unknown as Record<string, unknown>)[BLOCK_DOM_PROPERTY]
      : null;
    if (
      !wrapper
      || !wrapper.hasAttribute("data-raw")
      || !block
      || typeof block !== "object"
      || !("updateImage" in block)
      || !("replaceImage" in block)
      || !("deleteImage" in block)
    ) {
      this.imageContext = null;
      return false;
    }
    try {
      this.imageContext = {
        wrapper,
        block: block as Format,
        imageInfo: getImageInfo(wrapper),
      };
      return true;
    } catch {
      this.imageContext = null;
      return false;
    }
  }

  imageContextState() {
    const context = this.imageContext;
    if (!context) return null;
    const { attrs } = context.imageInfo.token;
    const image = context.wrapper.querySelector<HTMLImageElement>("img");
    const src = attrs.src ?? "";
    const width = Number.parseInt(attrs.width ?? "", 10);
    return {
      src,
      alt: attrs.alt ?? "",
      title: attrs.title ?? "",
      align: attrs["data-align"] || "inline",
      width: Number.isFinite(width) ? width : null,
      naturalWidth: image?.naturalWidth || 0,
      renderedWidth: Math.round(image?.getBoundingClientRect().width || 0),
      isRemote: /^https?:\/\//i.test(src),
      isLocal: Boolean(src) && !/^(?:https?:|data:|blob:)/i.test(src),
      syntax: String(context.imageInfo.token.type) === "html_tag" ? "html" : "markdown",
      markdown: context.imageInfo.token.raw,
    };
  }

  replaceContextImage(src: string) {
    const context = this.imageContext;
    if (!context || !src) return;
    const { attrs } = context.imageInfo.token;
    context.block.replaceImage(context.imageInfo, {
      alt: attrs.alt ?? "",
      src,
      title: attrs.title ?? "",
    });
    this.imageContext = null;
    this.focus();
  }

  async runImageContextAction(action: string) {
    const context = this.imageContext;
    if (!context) return;
    const state = this.imageContextState();
    if (!state) return;
    const { block, imageInfo, wrapper } = context;

    if (action === "edit") {
      const rect = wrapper.getBoundingClientRect();
      this.muya.eventCenter.emit("muya-image-selector", {
        block,
        imageInfo,
        reference: {
          getBoundingClientRect: () => new DOMRect(rect.x, rect.y, rect.width, 0),
        },
      });
      this.imageContext = null;
      return;
    }

    if (action.startsWith("align-")) {
      block.updateImage(imageInfo, "data-align", action.slice("align-".length));
    } else if (action.startsWith("scale-")) {
      const scale = action.slice("scale-".length);
      const availableWidth = Math.max(80, this.root.clientWidth - 48);
      const naturalWidth = state.naturalWidth || state.renderedWidth || availableWidth;
      const width = scale === "fit"
        ? Math.min(naturalWidth, availableWidth)
        : scale === "original"
          ? naturalWidth
          : Math.max(1, Math.round(naturalWidth * Number.parseInt(scale, 10) / 100));
      block.updateImage(imageInfo, "width", String(width));
    } else if (action === "copy-markdown") {
      await navigator.clipboard.writeText(state.markdown);
    } else if (action === "delete") {
      block.deleteImage(imageInfo);
    } else if (action === "syntax-markdown" || action === "syntax-html") {
      this.replaceImageSyntax(action.endsWith("markdown") ? "markdown" : "html");
    } else {
      return;
    }

    this.imageContext = null;
    this.focus();
  }

  private replaceImageSyntax(syntax: "markdown" | "html") {
    const context = this.imageContext;
    if (!context) return;
    const { block, imageInfo } = context;
    const { token } = imageInfo;
    const attrs = token.attrs;
    let replacement: string;
    if (syntax === "markdown") {
      const alt = (attrs.alt ?? "").replace(/]/g, "\\]");
      const title = (attrs.title ?? "").replace(/"/g, "\\\"");
      replacement = `![${alt}](${encodeImageSrc(attrs.src ?? "")}${title ? ` "${title}"` : ""})`;
    } else {
      const htmlAttrs = Object.entries(attrs)
        .filter(([name, value]) => value !== "" || name === "alt")
        .map(([name, value]) => `${name}="${escapeHtmlAttribute(value)}"`)
        .join(" ");
      replacement = `<img ${htmlAttrs} />`;
    }
    block.text = `${block.text.slice(0, token.range.start)}${replacement}${block.text.slice(token.range.end)}`;
    block.update();
  }

  tableContextState() {
    const cell = this.tableContextCell;
    if (!cell?.parent || !cell.table.parent) return null;
    return {
      row: cell.rowOffset,
      column: cell.columnOffset,
      rows: cell.table.rowCount,
      columns: cell.table.columnCount,
      align: cell.align,
    };
  }

  async runTableContextAction(action: string) {
    const cell = this.tableContextCell;
    if (!cell?.parent || !cell.table.parent) return;
    const table = cell.table;
    const row = cell.rowOffset;
    const column = cell.columnOffset;
    let cursorBlock = null;

    switch (action) {
      case "insert-row-above":
        cursorBlock = table.insertRow(row);
        break;
      case "insert-row-below":
        cursorBlock = table.insertRow(row + 1);
        break;
      case "insert-column-left":
        cursorBlock = table.insertColumn(column);
        break;
      case "insert-column-right":
        cursorBlock = table.insertColumn(column + 1);
        break;
      case "move-row-up":
        cursorBlock = table.moveRow(row, row - 1, column);
        break;
      case "move-row-down":
        cursorBlock = table.moveRow(row, row + 1, column);
        break;
      case "move-column-left":
        cursorBlock = table.moveColumn(column, column - 1, row);
        break;
      case "move-column-right":
        cursorBlock = table.moveColumn(column, column + 1, row);
        break;
      case "align-left":
      case "align-center":
      case "align-right":
        table.alignColumn(column, action.slice("align-".length));
        cursorBlock = cell.firstContentInDescendant();
        break;
      case "remove-row":
        cursorBlock = table.removeRow(row);
        break;
      case "remove-column":
        cursorBlock = table.removeColumn(column);
        break;
      case "copy": {
        const markdown = this.muya.editor.jsonState.getMarkdownFromState([table.getState()]).trimEnd();
        await navigator.clipboard.writeText(markdown);
        cursorBlock = cell.firstContentInDescendant();
        break;
      }
      case "remove-table":
        cursorBlock = table.removeTable();
        break;
      default:
        return;
    }

    this.tableContextCell = null;
    cursorBlock?.setCursor(0, 0, true);
    this.focus();
  }

  insertImage(src: string) {
    this.muya.insertImage({ src });
    this.focus();
  }

  copyAsMarkdown() {
    this.focus();
    this.muya.copyAsMarkdown();
  }

  copyAsHtml() {
    this.focus();
    this.muya.copyAsHtml();
  }

  copyAsRich() {
    this.focus();
    this.muya.copyAsRich();
  }

  async pasteAsPlainText() {
    this.focus();
    await this.muya.pasteAsPlainText();
  }

  selectedText() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return "";
    const range = selection.getRangeAt(0);
    if (!this.root.contains(range.commonAncestorContainer)) return "";
    return selection.toString();
  }

  captureSearchSelection() {
    const selection = this.muya.editor.selection;
    const live = selection.getSelection();
    const anchorBlock = live?.anchor.block ?? selection.anchorBlock;
    const focusBlock = live?.focus.block ?? selection.focusBlock;
    const anchorOffset = live?.anchor.offset ?? selection.anchor?.offset;
    const focusOffset = live?.focus.offset ?? selection.focus?.offset;
    if (
      !anchorBlock ||
      !focusBlock ||
      anchorOffset === undefined ||
      focusOffset === undefined ||
      (anchorBlock === focusBlock && anchorOffset === focusOffset)
    ) {
      this.searchSelection = null;
      this.searchSelectionMarkdown = null;
      return false;
    }
    this.searchSelection = { anchorBlock, anchorOffset, focusBlock, focusOffset };
    this.rememberSearchSelection();
    return true;
  }

  private rememberSearchSelection() {
    const range = this.searchSelection;
    this.searchSelectionMarkdown = null;
    if (!range?.anchorBlock.outMostBlock || !range.focusBlock.outMostBlock) return;
    const { anchorBlock, anchorOffset, focusBlock, focusOffset } = range;
    const state = injectStateSentinels(structuredClone(this.muya.editor.jsonState.getState()), {
      anchor: { block: anchorBlock, path: anchorBlock.path, offset: anchorOffset },
      focus: { block: focusBlock, path: focusBlock.path, offset: focusOffset },
      isCollapsed: false,
      isSelectionInSameBlock: anchorBlock === focusBlock,
      direction: SelectionDirection.FORWARD,
      type: SelectionCaretType.RANGE,
    });
    if (state) this.searchSelectionMarkdown = this.muya.editor.jsonState.getMarkdownFromState(state);
  }

  private restoreSearchSelection() {
    if (!this.searchSelection) return;
    const markdown = this.searchSelectionMarkdown;
    const cursor = markdown ? resolveStateSentinelCursor(
      this.muya.editor.jsonState.markdownToState(markdown), this.muya.editor.jsonState.getState(),
    ) : null;
    const anchor = cursor && this.muya.editor.scrollPage?.queryBlock(cursor.anchorPath);
    const focus = cursor && this.muya.editor.scrollPage?.queryBlock(cursor.focusPath);
    // Parsing can remove a selected syntax marker. An unresolved range must
    // yield no matches, never silently expand into a different block.
    this.searchSelection = cursor && anchor?.isContent() && focus?.isContent()
      ? { anchorBlock: anchor, anchorOffset: cursor.anchor.offset, focusBlock: focus, focusOffset: cursor.focus.offset }
      : null;
  }

  private updateMuyaOptions(options: Parameters<Muya["setOptions"]>[0], forceRender = false) {
    if (forceRender) this.rememberSearchSelection();
    this.muya.setOptions(options, forceRender);
    // Muya emits search-refreshed only while a nonempty query is active.
    if (forceRender && !this.muya.editor.searchModule.value) this.restoreSearchSelection();
  }

  searchSelectionSignature() {
    if (!this.searchSelection) return "empty-selection";
    const { anchorBlock, anchorOffset, focusBlock, focusOffset } = this.searchSelection;
    return `${anchorBlock.path.join(".")}:${anchorOffset}-${focusBlock.path.join(".")}:${focusOffset}`;
  }

  search(value: string, options: MarkdownSearchOptions): MarkdownSearchState {
    this.lastSearch = { value, options: { ...options } };
    const searchOptions: Record<string, boolean | number> = {
      isCaseSensitive: options.matchCase,
      isWholeWord: options.wholeWord,
      isRegexp: options.regex,
    };
    if (typeof options.highlightIndex === "number") searchOptions.highlightIndex = options.highlightIndex;
    const result = this.muya.search(value, searchOptions);
    if (options.selectionOnly) this.filterSearchToSelection(result, options.highlightIndex);
    this.revealActiveSearchMatch();
    return { total: result.matches.length, index: result.index };
  }

  private filterSearchToSelection(result: ReturnType<Muya["search"]>, highlightIndex?: number) {
    const updateMatches = (result as unknown as {
      _updateMatches: (clear?: boolean) => void;
    })._updateMatches.bind(result);
    updateMatches(true);
    const range = this.searchSelection;
    if (!range) {
      result.matches = [];
      result.index = -1;
      return;
    }

    const order = new Map<MarkdownContentBlock, number>();
    let block = this.muya.editor.scrollPage?.firstContentInDescendant() ?? null;
    while (block) {
      order.set(block, order.size);
      block = block.nextContentInContext() ?? null;
    }
    const anchorIndex = order.get(range.anchorBlock);
    const focusIndex = order.get(range.focusBlock);
    if (anchorIndex === undefined || focusIndex === undefined) {
      result.matches = [];
      result.index = -1;
      return;
    }

    const forward = anchorIndex < focusIndex || (anchorIndex === focusIndex && range.anchorOffset <= range.focusOffset);
    const firstBlock = forward ? range.anchorBlock : range.focusBlock;
    const lastBlock = forward ? range.focusBlock : range.anchorBlock;
    const firstOffset = forward ? range.anchorOffset : range.focusOffset;
    const lastOffset = forward ? range.focusOffset : range.anchorOffset;
    const firstIndex = order.get(firstBlock)!;
    const lastIndex = order.get(lastBlock)!;
    result.matches = result.matches.filter((match) => {
      const index = order.get(match.block);
      if (index === undefined || index < firstIndex || index > lastIndex) return false;
      if (firstBlock === lastBlock) return match.start >= firstOffset && match.end <= lastOffset;
      if (match.block === firstBlock) return match.start >= firstOffset;
      if (match.block === lastBlock) return match.end <= lastOffset;
      return true;
    });
    const requestedIndex = highlightIndex === undefined || highlightIndex === -1 ? 0 : highlightIndex;
    result.index = result.matches.length > 0
      ? Math.min(result.matches.length - 1, Math.max(0, requestedIndex))
      : -1;
    updateMatches();
  }

  find(direction: "previous" | "next"): MarkdownSearchState {
    const result = this.muya.find(direction);
    this.revealActiveSearchMatch();
    return { total: result.matches.length, index: result.index };
  }

  searchMatches(): MarkdownSearchMatch[] {
    const matches = this.muya.editor.searchModule.matches;
    if (matches.length === 0) return [];

    this.muya.flush();
    const cleanMarkdown = normalizeMarkdownForEngine(this.muya.getMarkdown());
    let markerPrefix = "nOtRaSeArChMaTcH";
    while (cleanMarkdown.includes(markerPrefix)) markerPrefix += "X";

    const state = structuredClone(this.muya.editor.jsonState.getState());
    const markers = matches.map((match, index) => ({
      marker: `${markerPrefix}${index.toString(36).padStart(7, "0")}Qx`,
      match,
      cleanIndex: -1,
    }));

    const blocks = new Map<string, typeof markers>();
    for (const item of markers) {
      const key = JSON.stringify(item.match.block.path);
      const group = blocks.get(key);
      if (group) group.push(item);
      else blocks.set(key, [item]);
    }
    for (const group of blocks.values()) {
      const ordered = group.map(item => ({ at: item.match.start, marker: item.marker }));
      if (!injectSearchMarkers(state, group[0].match.block.path, ordered)) {
        throw new Error("无法映射 Markdown 搜索结果位置");
      }
    }

    const markedMarkdown = this.muya.editor.jsonState.getMarkdownFromState(state);
    const pieces: string[] = [];
    let last = 0;
    let removed = 0;
    let count = 0;
    for (let at = markedMarkdown.indexOf(markerPrefix); at >= 0; at = markedMarkdown.indexOf(markerPrefix, last)) {
      const index = parseInt(markedMarkdown.slice(at + markerPrefix.length, at + markerPrefix.length + 7), 36);
      const item = markers[index];
      if (!item || item.cleanIndex >= 0 || !markedMarkdown.startsWith(item.marker, at)) throw new Error("无法定位 Markdown 搜索结果标记");
      item.cleanIndex = at - removed;
      pieces.push(markedMarkdown.slice(last, at));
      last = at + item.marker.length;
      removed += item.marker.length;
      count++;
    }
    if (count !== markers.length) throw new Error("无法定位 Markdown 搜索结果标记");
    pieces.push(markedMarkdown.slice(last));
    const source = pieces.join("");
    const sourceLines = source.split("\n");
    const lineStarts = markdownLineStarts(source);

    return markers.map((item) => {
      const position = markdownPositionAt(lineStarts, item.cleanIndex);
      return {
        start: item.cleanIndex,
        end: item.cleanIndex + item.match.match.length,
        line: position.line + 1,
        column: position.column + 1,
        lineText: sourceLines[position.line] ?? "",
        matchedText: item.match.match.split("\n", 1)[0] ?? item.match.match,
      };
    });
  }

  private revealActiveSearchMatch() {
    window.requestAnimationFrame(() => {
      this.root.querySelector<HTMLElement>(".mu-highlight")?.scrollIntoView({
        block: "center",
        inline: "nearest",
      });
    });
  }

  replace(replacement: string, replaceAll: boolean, regex: boolean): MarkdownSearchState {
    if (this.lastSearch && (regex || this.lastSearch.options.selectionOnly)) {
      return this.replaceSearchMatches(replacement, replaceAll, regex);
    }
    const result = this.muya.replace(replacement, { isSingle: !replaceAll, isRegexp: regex });
    return { total: result.matches.length, index: result.index };
  }

  private replaceSearchMatches(replacement: string, replaceAll: boolean, regex: boolean): MarkdownSearchState {
    const search = this.muya.editor.searchModule;
    const lastSearch = this.lastSearch;
    if (lastSearch?.options.selectionOnly) this.filterSearchToSelection(search, search.index);
    const active = search.matches[search.index];
    const targets = replaceAll ? [...search.matches] : active ? [active] : [];
    if (targets.length === 0 || !lastSearch) {
      return { total: search.matches.length, index: search.index };
    }

    const matchesByBlock = new Map<(typeof targets)[number]["block"], typeof targets>();
    for (const match of targets) {
      const matches = matchesByBlock.get(match.block) ?? [];
      matches.push(match);
      matchesByBlock.set(match.block, matches);
    }

    for (const [block, matches] of matchesByBlock) {
      const source = block.text;
      const replacements = matches.map((match) => ({
        ...match,
        text: regex ? expandRegexReplacement(replacement, match, source, lastSearch) : replacement,
      }));
      let cursor = 0;
      let next = "";
      for (const match of replacements) {
        next += source.slice(cursor, match.start) + match.text;
        cursor = match.end;
      }
      // Keep the captured range around the replacement text, including when
      // replacing with a shorter string before its end boundary.
      const range = this.searchSelection;
      if (range) {
        const shift = (offset: number) => replacements.reduce((delta, match) => {
          if (match.end > offset) return delta;
          return delta + match.text.length - (match.end - match.start);
        }, 0);
        if (range.anchorBlock === block) range.anchorOffset += shift(range.anchorOffset);
        if (range.focusBlock === block) range.focusOffset += shift(range.focusOffset);
      }
      block.text = next + source.slice(cursor);
    }

    const previousIndex = search.index;
    return this.search(lastSearch.value, {
      ...lastSearch.options,
      highlightIndex: replaceAll ? -1 : Math.max(0, Math.min(previousIndex, search.matches.length - 1)),
    });
  }

  clearSearch(preserveSelection = false) {
    this.muya.search("", { selectHighlight: true });
    this.lastSearch = null;
    if (!preserveSelection) {
      this.searchSelection = null;
      this.searchSelectionMarkdown = null;
    }
  }

  hideFloatTools() {
    this.muya.hideAllFloatTools();
  }

  revealHeading(index: number) {
    return revealOutlineHeading(this.root, index);
  }

  private decorateHeadingCopyLinks(node: Node) {
    const links: HTMLElement[] = [];
    if (node instanceof HTMLElement && node.matches(".mu-copy-header-link")) links.push(node);
    if (node instanceof Element || node instanceof DocumentFragment) {
      links.push(...node.querySelectorAll<HTMLElement>(".mu-copy-header-link"));
    }
    links.forEach((link) => {
      if (link.dataset.otterdiveIcon === "link-2") return;
      const icon = createLucideElement(Link2, {
        class: "mu-icon-inner markdown-heading-link-icon",
        "aria-hidden": "true",
        focusable: "false",
        width: "14",
        height: "14",
        "stroke-width": "1.9",
      });
      link.dataset.otterdiveIcon = "link-2";
      link.replaceChildren(icon);
    });
  }

  private async copyHeadingAnchor(key: string) {
    const heading = this.muya.getTOC().find((item) => item.slug === key);
    if (!heading) return;
    const anchor = `#${heading.githubSlug}`;
    await navigator.clipboard.writeText(anchor);
    this.onHeadingAnchorCopied(anchor);
  }

  destroy() {
    document.removeEventListener("selectionchange", this.typewriterListener);
    window.cancelAnimationFrame(this.typewriterFrame);
    window.cancelAnimationFrame(this.decorationFrame);
    this.headingCopyLinkObserver.disconnect();
    cancelPendingDiagramRenders(this.root);
    this.muya.off("json-change", this.changeListener);
    this.muya.off("heading-copy-link", this.headingCopyListener);
    this.muya.off("search-refreshed", this.searchRefreshListener);
    this.root.querySelectorAll<HTMLImageElement>("img").forEach((image) => {
      image.removeAttribute("src");
      image.removeAttribute("srcset");
    });
    this.muya.clearHistory();
    const renderer = this.muya.editor.inlineRenderer.renderer;
    renderer.loadImageMap.clear();
    renderer.urlMap.clear();
    renderer.loadMathMap.clear();
    this.muya.destroy();
  }
}

function markdownAppearanceSignature(darkMode: boolean, fontSize: number, fontFamily: string) {
  return JSON.stringify([darkMode, fontSize, fontFamily]);
}

function injectSearchMarkers(
  state: unknown,
  path: Array<string | number>,
  markers: Array<{ at: number; marker: string }>,
) {
  if (path.length === 0) return false;
  let node = state;
  for (let index = 0; index < path.length - 1; index += 1) {
    if (node === null || typeof node !== "object") return false;
    node = (node as Record<string | number, unknown>)[path[index]];
  }
  if (node === null || typeof node !== "object") return false;
  const key = path[path.length - 1];
  const holder = node as Record<string | number, unknown>;
  const text = holder[key];
  if (typeof text !== "string") return false;
  const pieces: string[] = [];
  let from = 0;
  // Equal offsets were inserted in reverse order by the descending splice.
  markers.reverse().sort((a, b) => a.at - b.at);
  for (const { at, marker } of markers) {
    const to = Math.min(text.length, Math.max(0, at));
    pieces.push(text.slice(from, to), marker);
    from = to;
  }
  pieces.push(text.slice(from));
  holder[key] = pieces.join("");
  return true;
}

function markdownLineStarts(markdown: string) {
  const starts = [0];
  for (let index = 0; index < markdown.length; index += 1) {
    if (markdown.charCodeAt(index) === 10) starts.push(index + 1);
  }
  return starts;
}

function markdownPositionAt(lineStarts: number[], offset: number) {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lineStarts[middle] <= offset) low = middle + 1;
    else high = middle - 1;
  }
  const line = Math.max(0, high);
  return { line, column: offset - lineStarts[line] };
}

function expandRegexReplacement(
  replacement: string,
  match: MarkdownEngineMatch,
  source: string,
  search: { value: string; options: MarkdownSearchOptions },
) {
  const namedGroups = replacement.includes("$<")
    ? regexNamedGroupsAt(source, search.value, search.options, match.start)
    : undefined;
  return replacement.replace(/\$(\$|&|0|`|'|<([^>]+)>|(\d{1,2}))/g, (token, marker: string, name?: string, digits?: string) => {
    if (marker === "$") return "$";
    if (marker === "&" || marker === "0") return match.match;
    if (marker === "`") return source.slice(0, match.start);
    if (marker === "'") return source.slice(match.end);
    if (marker.startsWith("<")) {
      return namedGroups && name && Object.prototype.hasOwnProperty.call(namedGroups, name)
        ? namedGroups[name] ?? ""
        : token;
    }
    if (!digits) return token;
    const index = Number(digits);
    if (index > 0 && index <= match.subMatches.length) return match.subMatches[index - 1] ?? "";
    if (digits.length === 2) {
      const first = Number(digits[0]);
      if (first > 0 && first <= match.subMatches.length) return `${match.subMatches[first - 1] ?? ""}${digits[1]}`;
    }
    return token;
  });
}

function regexNamedGroupsAt(
  source: string,
  pattern: string,
  options: MarkdownSearchOptions,
  expectedIndex: number,
) {
  // Muya searches in Unicode mode, with a fallback for legacy expressions.
  // The selected match has already passed its Unicode whole-word filter.
  for (const flags of ["uy", "y"]) {
    try {
      const expression = new RegExp(pattern, `${options.matchCase ? "" : "i"}${flags}`);
      expression.lastIndex = expectedIndex;
      return expression.exec(source)?.groups;
    } catch { /* Retry patterns which are only valid without Unicode mode. */ }
  }
  return undefined;
}
