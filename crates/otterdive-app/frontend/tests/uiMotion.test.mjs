import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = fs.readFileSync(new URL('../src/uiMotion.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const {
  resolveUiPlatform, applyPlatformClasses, prefersReducedMotion, semanticScanBarsSvg,
  semanticCheckmarkSvg, bootCursorGlyphSvg, syncSlidingIndicator, observeSlidingIndicator,
  updateOdometerText, triggerNoMatchNudge, captureTabRects, playTabFlip,
  triggerTransientClass, runThemeViewTransition,
} = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

function element(props = {}) {
  const classes = new Set();
  return Object.assign(new EventTarget(), {
    classList: {
      add: name => classes.add(name),
      remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
    },
    dataset: {},
    style: { setProperty(name, value) { this[name] = value; } },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 30, height: 20 }),
    ...props,
  });
}

function stubGlobal(t, key, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis, key);
  globalThis[key] = value;
  t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
}

test('Tauri trusts only the native user agent', () => {
  const native = userAgent => resolveUiPlatform({ isTauriRuntime: true, userAgent, search: '?platform=windows' });
  assert.equal(native('Macintosh'), 'macos');
  assert.equal(native('Intel Mac OS X 14_4'), 'macos');
  assert.equal(native('windows NT 10.0'), 'windows');
  assert.equal(native('Linux'), 'other');
});

test('preview accepts explicit platform choices and otherwise only detects Windows', () => {
  const preview = (userAgent, search) => resolveUiPlatform({ isTauriRuntime: false, userAgent, search });
  assert.equal(preview('Macintosh'), 'other');
  assert.equal(preview('Windows NT 10.0'), 'windows');
  assert.equal(preview('Windows', '?platform=invalid'), 'windows');
  assert.equal(preview('Windows', '?q=a&platform=macos'), 'macos');
  assert.equal(preview('Mac OS X', '?platform=windows'), 'windows');
  assert.equal(preview('Windows', '?platform=other'), 'other');
});

test('changing platforms clears stale classes and preserves unrelated ones', () => {
  const root = element();
  root.classList.add('dark');
  for (const platform of ['windows', 'macos', 'other']) {
    applyPlatformClasses(root, platform);
    assert.equal(root.classList.contains('platform-macos'), platform === 'macos');
    assert.equal(root.classList.contains('platform-windows'), platform === 'windows');
    assert.ok(root.classList.contains('dark'));
  }
});

test('motion preference and theme fallback are safe without browser globals', () => {
  assert.equal(prefersReducedMotion(), false);
  assert.equal(prefersReducedMotion(null), false);
  assert.equal(prefersReducedMotion({}), false);
  assert.equal(prefersReducedMotion({ matchMedia: q => ({ matches: q === '(prefers-reduced-motion: reduce)' }) }), true);
  let count = 0;
  runThemeViewTransition(() => count++);
  assert.equal(count, 1);
  updateOdometerText(null, '0');
  triggerNoMatchNudge(null);
  triggerTransientClass(null, 'save-pulse', 200);
});

test('monochrome decorative glyphs retain their CSS hooks and escape extra classes', () => {
  const bars = semanticScanBarsSvg();
  const check = semanticCheckmarkSvg();
  const cursor = bootCursorGlyphSvg();
  for (const svg of [bars, check, cursor]) {
    assert.match(svg, /^<svg .*aria-hidden="true"/);
    assert.match(svg, /currentColor/);
  }
  for (const svg of [bars, check]) assert.match(svg, /viewBox="0 0 14 14"/);
  assert.match(bars, /class="semantic-loader-svg"/);
  assert.equal(bars.match(/class="scan-bar"/g).length, 4);
  assert.match(check, /class="semantic-check-svg"/);
  assert.match(check, /<path class="check-path"/);
  assert.match(cursor, /boot-cursor/);
  assert.match(semanticScanBarsSvg('compact'), /class="semantic-loader-svg compact"/);
  assert.doesNotMatch(semanticCheckmarkSvg('icon" onload="bad'), /" onload="/);
});

test('sliding indicator accounts for scroll and borders and becomes ready after placement', async () => {
  const root = element({
    scrollLeft: 13, scrollTop: 22, clientLeft: 1, clientTop: 2,
    getBoundingClientRect: () => ({ left: 40, top: 50 }),
  });
  const tab = element({ getBoundingClientRect: () => ({ left: 55.5, top: 66, width: 60, height: 24 }) });
  assert.equal(syncSlidingIndicator(null, tab), false);
  assert.equal(syncSlidingIndicator(root, tab, { axis: 'x' }), true);
  assert.ok(root.classList.contains('has-sliding-indicator'));
  assert.deepEqual(['x', 'y', 'w', 'h'].map(key => root.style['--indicator-' + key]), ['27.5px', '36px', '60px', '24px']);
  assert.equal(root.dataset.indicatorActive, 'true');
  assert.notEqual(root.dataset.indicatorReady, 'true');
  await Promise.resolve();
  assert.equal(root.dataset.indicatorReady, 'true');
  assert.equal(syncSlidingIndicator(root, element(), { axis: 'y' }), true);
  assert.equal(root.dataset.indicatorReady, 'true');
  assert.equal(root.style['--indicator-y'], '-30px');
});

test('hidden or missing selections cannot arm a pending indicator', async () => {
  const root = element();
  syncSlidingIndicator(root, element());
  for (const active of [null, element({ hidden: true }), element({ getBoundingClientRect: () => ({ width: 0, height: 20 }) })]) {
    assert.equal(syncSlidingIndicator(root, active), false);
    assert.equal(root.dataset.indicatorActive, 'false');
  }
  await Promise.resolve();
  assert.notEqual(root.dataset.indicatorReady, 'true');
});

test('observation places immediately, follows the latest selection on resize and disconnects', t => {
  const root = element();
  let active = element();
  observeSlidingIndicator(root, () => active)();
  assert.equal(root.dataset.indicatorActive, 'true');
  let resize;
  const observed = new Set();
  stubGlobal(t, 'ResizeObserver', class {
    constructor(callback) { resize = callback; }
    observe(el) { observed.add(el); }
    disconnect() { observed.clear(); }
  });
  const cleanup = observeSlidingIndicator(root, () => active);
  assert.ok(observed.has(root));
  active = null;
  resize();
  assert.equal(root.dataset.indicatorActive, 'false');
  cleanup();
  assert.equal(observed.size, 0);
});

test('odometer rolls only changed text, switches direction and cleans up on animation end', () => {
  const el = element({ textContent: '1' });
  updateOdometerText(el, '1', 'down');
  assert.equal(el.classList.contains('odometer-down'), false);
  updateOdometerText(el, '2', 'up');
  assert.equal(el.textContent, '2');
  assert.ok(el.classList.contains('odometer-up'));
  updateOdometerText(el, '1', 'down');
  assert.equal(el.classList.contains('odometer-up'), false);
  assert.ok(el.classList.contains('odometer-down'));
  el.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'odometer-roll-up' }));
  assert.ok(el.classList.contains('odometer-down'));
  el.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'odometer-roll-down' }));
  assert.equal(el.classList.contains('odometer-down'), false);
  updateOdometerText(el, '0', 'none');
  assert.equal(el.textContent, '0');
  assert.equal(el.classList.contains('odometer-up'), false);
  assert.equal(el.classList.contains('odometer-down'), false);
});

test('nudge and odometer restart cleanly and expire even without animation events', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const el = element();
  triggerNoMatchNudge(el);
  triggerNoMatchNudge(el);
  assert.ok(el.classList.contains('no-match-nudge'));
  el.dispatchEvent(new Event('animationend'));
  assert.equal(el.classList.contains('no-match-nudge'), false);
  triggerNoMatchNudge(el);
  updateOdometerText(el, '2', 'up');
  t.mock.timers.tick(1000);
  assert.equal(el.classList.contains('no-match-nudge'), false);
  assert.equal(el.classList.contains('odometer-up'), false);
});

test('transient classes reset their own deadlines independently across elements and classes', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = element();
  const b = element();
  triggerTransientClass(a, 'save-pulse', 100);
  triggerTransientClass(b, 'save-pulse', 100);
  triggerTransientClass(a, 'is-done', 100);
  t.mock.timers.tick(50);
  triggerTransientClass(a, 'save-pulse', 100);
  t.mock.timers.tick(50);
  assert.ok(a.classList.contains('save-pulse'));
  assert.equal(b.classList.contains('save-pulse'), false);
  assert.equal(a.classList.contains('is-done'), false);
  t.mock.timers.tick(50);
  assert.equal(a.classList.contains('save-pulse'), false);
});

test('tab FLIP matches recreated tabs by stable key and skips tiny deltas and new tabs', () => {
  const animations = [];
  const tab = (dataset, left, id = '') => element({
    dataset, id, getBoundingClientRect: () => ({ left }),
    animate: (frames, options) => animations.push({ frames, options }),
  });
  let tabs = [tab({ tabId: 'a', docId: 'b' }, 0), tab({ docId: 'b' }, 40), tab({}, 80, 'c'), tab({ documentId: 'd' }, 120), tab({}, 200)];
  const container = { querySelectorAll: () => tabs };
  const before = captureTabRects(container);
  assert.deepEqual([...before.keys()], ['a', 'b', 'c', 'd']);
  tabs = [tab({ docId: 'b' }, 0), tab({ tabId: 'a' }, 40), tab({}, 80.5, 'c'), tab({}, 120, 'new')];
  playTabFlip(container, before);
  assert.deepEqual(animations.map(a => a.frames[0].transform), ['translateX(40px)', 'translateX(-40px)']);
  assert.deepEqual(animations[0].options, { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
});

test('reduced motion keeps text and completion state without rolling, nudging, sliding or revealing', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  stubGlobal(t, 'window', { matchMedia: () => ({ matches: true }) });
  stubGlobal(t, 'document', { startViewTransition: assert.fail });
  const el = element({ id: 'tab', animate: assert.fail });
  updateOdometerText(el, '0', 'up');
  triggerNoMatchNudge(el);
  triggerTransientClass(el, 'theme-morphing', 300);
  triggerTransientClass(el, 'is-done', 300);
  assert.equal(el.textContent, '0');
  for (const name of ['odometer-up', 'no-match-nudge', 'theme-morphing']) assert.equal(el.classList.contains(name), false);
  assert.ok(el.classList.contains('is-done'));
  t.mock.timers.tick(300);
  assert.equal(el.classList.contains('is-done'), false);
  playTabFlip({ querySelectorAll: () => [el] }, new Map([['tab', { left: 20 }]]));
  let count = 0;
  runThemeViewTransition(() => count++);
  assert.equal(count, 1);
});

test('theme transition uses its origin, resets to center and falls back once on failure', t => {
  const root = element();
  let pending;
  stubGlobal(t, 'document', { documentElement: root, startViewTransition: callback => { pending = callback; } });
  let count = 0;
  const apply = () => count++;
  runThemeViewTransition(apply, { x: 0, y: 86 });
  assert.equal(count, 0);
  assert.equal(root.style['--theme-reveal-x'], '0px');
  assert.equal(root.style['--theme-reveal-y'], '86px');
  pending();
  assert.equal(count, 1);
  document.startViewTransition = () => { throw new Error('unsupported'); };
  runThemeViewTransition(apply);
  assert.equal(root.style['--theme-reveal-x'], '50%');
  assert.equal(root.style['--theme-reveal-y'], '50%');
  assert.equal(count, 2);
  delete document.startViewTransition;
  runThemeViewTransition(apply);
  assert.equal(count, 3);
});

test('skipped theme transitions apply once even when the browser calls back late', async t => {
  let pending;
  stubGlobal(t, 'document', {
    documentElement: element(),
    startViewTransition(callback) {
      pending = callback;
      return { ready: Promise.reject(new Error('skipped')) };
    },
  });
  let count = 0;
  runThemeViewTransition(() => count++);
  await Promise.resolve();
  assert.equal(count, 1);
  pending();
  assert.equal(count, 1);
});
