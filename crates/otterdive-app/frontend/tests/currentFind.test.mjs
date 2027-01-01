import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

// Execute the production handlers with controlled time and editor boundaries.
const source = fs.readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const ast = ts.createSourceFile("main.ts", source, ts.ScriptTarget.Latest, true);
const names = new Set([
  "handleCurrentFindInput", "cancelScheduledCurrentFind", "scheduleCurrentFind",
  "findSelectedDocuments", "findCurrent", "findNextResult", "findPreviousResult",
  "setCurrentFindDockOpen", "currentSearchPatternError", "searchPagedDocuments",
  "beginWorkspaceSearch", "finishWorkspaceSearch", "cancelWorkspaceSearch", "resetSearchResults",
  "renderCurrentFindCount", "validatePagedSearchPattern", "hasCurrentSearchResults",
]);
const handlers = ts.transpileModule(
  ast.statements.filter(node => ts.isFunctionDeclaration(node) && names.has(node.name?.text))
    .map(node => node.getText(ast)).join("\n"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
).outputText;

function setup() {
  let now = 0;
  let timerId = 0;
  const timers = new Map();
  const calls = { searches: [], jumps: [], reveals: [] };
  const input = { value: "", focus() { context.document.activeElement = input; } };
  let hidden = false;
  const dock = { classList: {
    contains: () => hidden,
    toggle: (_, value) => { hidden = value; },
  } };
  const context = vm.createContext({
    currentFindTimer: 0,
    window: {
      clearTimeout: id => timers.delete(id),
      setTimeout: (callback, delay) => {
        timers.set(++timerId, { callback, at: now + delay });
        return timerId;
      },
    },
    document: { activeElement: input, body: { classList: { toggle() {} } } },
    $: id => id === "currentFindDock" ? dock : input,
    isInputMethodComposing: event => Boolean(event.isComposing),
    syncCurrentFindControls() {},
    searchAllOpenFilesEnabled: () => false,
    getSearchMode: () => "literal",
    setCurrentFindError(message) { input.error = message; },
    commitSearchHistory() {},
    activeDocument: () => ({ title: "sample.txt", encoding: "UTF-8" }),
    isMarkdownWysiwygActive: () => false,
    isReadingDocument: () => false,
    isSideEditorActive: () => false,
    modelMatches() {
      calls.searches.push(input.value);
      return [{ line: 105, column: 3 }];
    },
    initialSearchResultIndex: () => 0,
    setSearchResults() {},
    openSearchResult(index) {
      calls.jumps.push(index);
      // Reproduce focus stolen after the synchronous input.focus() restoration.
      return Promise.resolve().then(() => { context.document.activeElement = "editor"; });
    },
    editor: { revealPositionInCenter: position => calls.reveals.push({ ...position }) },
    state: { results: null, workspaceSearchRequestId: 0, workspaceSearchStatus: "idle" },
    searchDecorations: null,
    activeSearchDecoration: null,
    renderSearchSidebarResults() {},
    rerunSearchForNavigation() { calls.jumps.push("explicit"); },
    markdownEditor: null,
    log() {},
  });
  vm.runInContext(handlers, context);
  function tick(ms) {
    now += ms;
    for (const [id, timer] of timers) {
      if (timer.at <= now) { timers.delete(id); timer.callback(); }
    }
  }
  function type(value, isComposing = false) {
    input.value = value;
    context.handleCurrentFindInput({ isComposing });
  }
  return { context, input, calls, tick, type };
}

test("English typing waits for a pause, reveals the result and retains input focus", async () => {
  const h = setup();
  for (const value of ["h", "he", "hel", "hell", "hello"]) {
    h.type(value);
    h.tick(150);
    assert.deepEqual(h.calls.searches, []);
  }
  h.tick(250);
  await Promise.resolve();
  assert.deepEqual(h.calls.searches, ["hello"]);
  assert.deepEqual(h.calls.jumps, []);
  assert.deepEqual(h.calls.reveals, [{ lineNumber: 105, column: 3 }]);
  assert.equal(h.context.document.activeElement, h.input);
  h.type("hello world");
  h.tick(400);
  assert.deepEqual(h.calls.searches, ["hello", "hello world"]);
});

test("IME composition cancels pending search and waits after committing Chinese text", () => {
  const h = setup();
  h.type("z");
  h.context.cancelScheduledCurrentFind();
  h.type("zhong", true);
  h.tick(1000);
  assert.deepEqual(h.calls.searches, []);
  h.input.value = "中文";
  h.context.scheduleCurrentFind();
  h.type("中文");
  h.tick(399);
  assert.deepEqual(h.calls.searches, []);
  h.tick(1);
  assert.deepEqual(h.calls.searches, ["中文"]);
});

test("explicit navigation cancels pending live search", async () => {
  for (const command of ["findNextResult", "findPreviousResult"]) {
    const h = setup();
    h.type("hello");
    await h.context[command]();
    h.tick(1000);
    assert.deepEqual(h.calls.jumps, ["explicit"]);
    assert.deepEqual(h.calls.searches, []);
  }
});

test("closing the dock cancels pending search even when reopened immediately", () => {
  const h = setup();
  h.type("hello");
  h.context.setCurrentFindDockOpen(false);
  h.context.setCurrentFindDockOpen(true);
  h.tick(1000);
  assert.deepEqual(h.calls.searches, []);
});

test("clearing the query removes results without navigation", () => {
  const h = setup();
  h.context.state.results = { total: 1 };
  h.type("hello");
  h.type("");
  h.tick(400);
  assert.equal(h.context.state.results, null);
  assert.deepEqual(h.calls.jumps, []);
});

test("explicit find-all still navigates and cancels the pending live search", () => {
  const h = setup();
  h.type("hello");
  h.context.findSelectedDocuments(true);
  h.tick(1000);
  assert.deepEqual(h.calls.jumps, [0]);
  assert.deepEqual(h.calls.searches, ["hello"]);
});

function pagedFind(scope) {
  const h = setup();
  const doc = { path: "/large.txt", paged: true, encoding: "UTF-8", diskRevision: "1" };
  const requests = [], cancelled = [];
  h.context.state.documents = [doc];
  Object.assign(h.context, {
    activeDocument: () => doc,
    searchAllOpenFilesEnabled: () => scope === "open",
    getSearchMode: () => "regex",
    currentSearchSignature: () => h.input.value,
    workspaceSearchCancelRequested: false, workspaceSearchRunId: null,
    resetResultAnalysis() {}, openBottomResults() {}, renderBusyStatus() {},
    Channel: class {},
    invoke(command, args) {
      if (command === "cancel_workspace_search") return cancelled.push(args.runId);
      assert.equal(command, "start_document_search");
      return requests.push(args.onEvent);
    },
  });
  function emit(channel, done) {
    const hit = { path: doc.path, matches: [{ line: 9000, column: 1 }] };
    channel.onmessage({ done, report: { total: 1, hits: [hit] } });
  }
  return { ...h, requests, cancelled, emit };
}

test("invalid paged regex clears completed hits and corrected input finds again", async () => {
  const h = pagedFind("current");
  h.input.value = "abc";
  await h.context.searchPagedDocuments("current", false, true, false);
  h.emit(h.requests[0], true);
  assert.equal(h.input.textContent, "1 个结果");
  h.input.value = "[";
  await h.context.searchPagedDocuments("current", false, true, true);
  assert.equal(h.context.state.results, null);
  assert.equal(h.input.textContent, "0 个结果");
  assert.equal(h.input.error, "正则表达式无效");
  assert.equal(h.requests.length, 1);
  h.type("[a]");
  h.tick(400);
  h.emit(h.requests[1], true);
  assert.equal(h.input.error, "");
  assert.equal(h.input.textContent, "1 个结果");
  assert.deepEqual(h.calls.jumps, []);
});

test("invalid regex invalidates in-flight paged hits before debounce, even with a late run ID", async () => {
  for (const scope of ["current", "open"]) {
    const h = pagedFind(scope);
    h.input.value = "abc";
    const pending = h.context.searchPagedDocuments(scope, false, true, true);
    if (scope === "current") await pending;
    h.emit(h.requests[0], false);
    h.type("(");
    assert.equal(h.input.error, "正则表达式无效");
    h.emit(h.requests[0], true);
    await pending;
    assert.deepEqual(h.calls.jumps, []);
    assert.deepEqual(h.cancelled, [1]);
    assert.equal(h.context.state.workspaceSearchStatus, "idle");
    assert.equal(h.context.state.results, null);
    h.tick(400);
    assert.equal(h.input.error, "正则表达式无效");
    assert.equal(h.input.textContent, "0 个结果");
    assert.equal(h.requests.length, 1);
  }
});

test("invalid paged input leaves an unrelated workspace search running", () => {
  const h = pagedFind("current");
  const report = { total: 2 };
  Object.assign(h.context.state, { searchScope: "workspace", workspaceSearchStatus: "searching", results: report });
  h.type("[");
  h.tick(400);
  assert.equal(h.input.error, "正则表达式无效");
  assert.equal(h.context.state.results, report);
  assert.equal(h.context.state.workspaceSearchStatus, "searching");
});
