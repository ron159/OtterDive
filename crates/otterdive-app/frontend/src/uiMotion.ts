export type UiPlatform = "macos" | "windows" | "other";

export function resolveUiPlatform(options: {
  isTauriRuntime: boolean;
  userAgent: string;
  search?: string;
}): UiPlatform {
  const { isTauriRuntime, userAgent, search } = options;
  if (isTauriRuntime) {
    if (/Macintosh|Mac OS X/i.test(userAgent)) return "macos";
  } else {
    const preview = new URLSearchParams(search).get("platform");
    if (preview === "macos" || preview === "windows" || preview === "other") return preview;
  }
  return /Windows/i.test(userAgent) ? "windows" : "other";
}

export function applyPlatformClasses(root: HTMLElement, platform: UiPlatform): void {
  root.classList.toggle("platform-macos", platform === "macos");
  root.classList.toggle("platform-windows", platform === "windows");
}

export function prefersReducedMotion(win: Window | null = globalThis.window): boolean {
  return win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
}

function extraSvgClass(className?: string): string {
  const value = className?.trim();
  return value ? " " + value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;") : "";
}

export function semanticScanBarsSvg(className?: string): string {
  return `<svg class="semantic-loader-svg${extraSvgClass(className)}" width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
    <rect class="scan-bar" x="0" y="4" width="2" height="6" rx="1"/>
    <rect class="scan-bar" x="4" y="1" width="2" height="12" rx="1"/>
    <rect class="scan-bar" x="8" y="3" width="2" height="8" rx="1"/>
    <rect class="scan-bar" x="12" y="5" width="2" height="4" rx="1"/>
  </svg>`;
}

export function semanticCheckmarkSvg(className?: string): string {
  return `<svg class="semantic-check-svg${extraSvgClass(className)}" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path class="check-path" d="M2 7.5 5.5 11 12 3.5"/>
  </svg>`;
}

export function bootCursorGlyphSvg(): string {
  return `<svg class="boot-cursor-svg" width="24" height="20" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path d="M3 6V4H15V6M9 4V16M6 16H12"/>
    <path class="boot-cursor" d="M20 2V18"/>
  </svg>`;
}

export function syncSlidingIndicator(
  container: HTMLElement | null,
  activeEl: HTMLElement | null,
  options?: { axis?: "x" | "y" | "both" },
): boolean {
  if (!container) return false;
  const rect = activeEl?.getBoundingClientRect();
  if (container.hidden || !activeEl || activeEl.hidden || !rect?.width || !rect.height ||
      activeEl.checkVisibility?.({ visibilityProperty: true }) === false) {
    container.dataset.indicatorActive = "false";
    container.dataset.indicatorReady = "false";
    return false;
  }

  const bounds = container.getBoundingClientRect();
  const x = rect.left - bounds.left + (container.scrollLeft || 0) - (container.clientLeft || 0);
  const y = rect.top - bounds.top + (container.scrollTop || 0) - (container.clientTop || 0);
  const { style, dataset } = container;
  // Keep the complete box so CSS can anchor a pill or a single-axis accent.
  if (options?.axis) dataset.indicatorAxis = options.axis;
  style.setProperty("--indicator-x", `${x}px`);
  style.setProperty("--indicator-y", `${y}px`);
  style.setProperty("--indicator-w", `${rect.width}px`);
  style.setProperty("--indicator-h", `${rect.height}px`);
  if (dataset.indicatorActive !== "true") {
    container.classList.add("has-sliding-indicator");
    dataset.indicatorActive = "true";
    dataset.indicatorReady = "false";
    const ready = () => {
      if (dataset.indicatorActive === "true") dataset.indicatorReady = "true";
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(ready);
    else queueMicrotask(ready);
  }
  return true;
}

export function observeSlidingIndicator(container: HTMLElement, getActive: () => HTMLElement | null): () => void {
  const sync = () => syncSlidingIndicator(container, getActive());
  sync();
  if (typeof ResizeObserver === "undefined") return () => {};
  const observer = new ResizeObserver(sync);
  observer.observe(container);
  return () => observer.disconnect();
}

const transientClasses = new WeakMap<HTMLElement, Map<string, () => void>>();

function startFeedback(el: HTMLElement | null, className: string, durationMs: number, animationName?: string): void {
  if (!el) return;
  const pending = transientClasses.get(el) ?? new Map<string, () => void>();
  const previous = pending.get(className);
  previous?.();
  if (className !== "is-done" && prefersReducedMotion()) return;
  if (previous) void el.offsetWidth; // Commit removal before restarting the same keyframes.
  el.classList.add(className);

  const finish = (event?: AnimationEvent) => {
    if (event && (event.target !== el || (event.animationName && event.animationName !== animationName))) return;
    clearTimeout(timer);
    if (animationName) el.removeEventListener("animationend", finish);
    el.classList.remove(className);
    pending.delete(className);
  };
  const timer = setTimeout(finish, durationMs);
  if (animationName) el.addEventListener("animationend", finish);
  pending.set(className, finish);
  transientClasses.set(el, pending);
}

export function updateOdometerText(
  el: HTMLElement | null,
  nextText: string,
  direction: "up" | "down" | "none" = "up",
): void {
  if (!el || el.textContent === nextText) return;
  el.textContent = nextText;
  const pending = transientClasses.get(el);
  if (direction !== "up") pending?.get("odometer-up")?.();
  if (direction !== "down") pending?.get("odometer-down")?.();
  if (direction !== "none") startFeedback(el, `odometer-${direction}`, 360, `odometer-roll-${direction}`);
}

export function triggerNoMatchNudge(el: HTMLElement | null): void {
  startFeedback(el, "no-match-nudge", 500, "no-match-nudge");
}

function tabKey(tab: HTMLElement): string | undefined {
  return tab.dataset.tabId || tab.dataset.docId || tab.id || tab.dataset.documentId;
}

export function captureTabRects(container: HTMLElement): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>();
  for (const tab of container.querySelectorAll<HTMLElement>(":scope > *")) {
    const key = tabKey(tab);
    if (key) rects.set(key, tab.getBoundingClientRect());
  }
  return rects;
}

export function playTabFlip(container: HTMLElement, before: Map<string, DOMRect>): void {
  if (!before.size || prefersReducedMotion()) return;
  const moves: [HTMLElement, number][] = [];
  for (const tab of container.querySelectorAll<HTMLElement>(":scope > *")) {
    const key = tabKey(tab);
    const previous = key && before.get(key);
    if (!previous) continue;
    const dx = previous.left - tab.getBoundingClientRect().left;
    if (Math.abs(dx) >= 1) moves.push([tab, dx]);
  }
  for (const [tab, dx] of moves) {
    tab.animate?.(
      [{ transform: `translateX(${dx}px)` }, { transform: "translateX(0px)" }],
      { duration: 180, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }
}

export function triggerTransientClass(el: HTMLElement | null, className: string, durationMs: number): void {
  startFeedback(el, className, durationMs);
}

export function runThemeViewTransition(applyTheme: () => void, origin?: { x: number; y: number } | null): void {
  if (prefersReducedMotion() || typeof globalThis.document?.startViewTransition !== "function") {
    applyTheme();
    return;
  }
  const { style } = document.documentElement;
  style.setProperty("--theme-reveal-x", origin ? `${origin.x}px` : "50%");
  style.setProperty("--theme-reveal-y", origin ? `${origin.y}px` : "50%");
  let applied = false;
  const applyOnce = () => {
    if (applied) return;
    applied = true;
    applyTheme();
  };
  try {
    const transition = document.startViewTransition(applyOnce);
    void transition?.ready?.catch(applyOnce);
  } catch (error) {
    if (applied) throw error;
    applyOnce();
  }
}
