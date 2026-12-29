import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
const source = fs.readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const ast = ts.createSourceFile("main.ts", source, ts.ScriptTarget.Latest, true);
function harness(names, globals) {
  const functions = ast.statements.filter(node => ts.isFunctionDeclaration(node) && names.includes(node.name?.text)).map(node => node.getText(ast)).join("\n")
    .replace('await import("./workbenchPanels")', 'await Promise.resolve({ createSideEditor: globalThis.createSideEditor })');
  const context = vm.createContext({ Blob, editorBusyDepth: 0, closingEditorsLocked: false, ...globals });
  vm.runInContext(ts.transpileModule(functions, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context);
  return context;
}
const noop = () => {};
test("large document statistics coalesce edits and ignore stale versions and inactive tabs", () => {
  const doc = { id: 9, version: 1 }, timers = new Map(), scanned = [];
  let active = doc, refreshes = 0, nextId = 0;
  const context = harness(["writingStatisticsLabel"], {
    state: { workbench: { includeCodeInStats: false } },
    writingStatsCache: new Map(), pendingStats: undefined,
    isMarkdownLikeDocument: () => true, documentValueLength: () => 900000,
    documentVersion: d => d.version, documentText: d => String(d.version), commandDocument: () => active,
    writingSummary: (value, _, code) => {
      scanned.push([value, code]);
      return { chinese: Number(value), words: 0, readingMinutes: 1 };
    },
    window: {
      getSelection: () => null, clearTimeout: id => timers.delete(id),
      setTimeout: cb => { timers.set(++nextId, cb); return nextId; },
    },
    isSideEditorActive: () => false, isReadingDocument: () => false, isMarkdownWysiwygActive: () => false,
    editor: { getSelection: () => null }, renderDocumentStatus: () => refreshes++,
  });
  const run = () => { const pending = [...timers.values()]; timers.clear(); pending.forEach(cb => cb()); };
  for (; doc.version <= 4; doc.version++) context.writingStatisticsLabel(doc);
  assert.equal(timers.size, 1);
  run();
  assert.deepEqual(scanned, []); // Version 4 has already been superseded.
  context.writingStatisticsLabel(doc);
  run();
  doc.version++;
  assert.match(context.writingStatisticsLabel(doc), /5 汉字/);
  active = { id: 10 };
  run();
  assert.deepEqual(scanned, [["5", false]]);
  active = doc;
  context.state.workbench.includeCodeInStats = true;
  context.writingStatisticsLabel(doc);
  run();
  assert.deepEqual(scanned, [["5", false], ["6", true]]);
  assert.equal(refreshes, 2);
});

test("closing the sidebar cancels only a pending read and waits for the final channel message", async () => {
  const cancelled = [];
  const state = { workspaceSearchStatus: "searching", workspaceSearchRequestId: 3 };
  const context = harness(["closeRightSidebar", "cancelWorkspaceSearch", "discardWorkspacePreview"], {
    state, workspaceSearchRunId: 42, workspaceSearchCancelRequested: false, replaceSelections: new Map(),
    invoke: async (_, args) => cancelled.push(args.runId), $: () => ({ classList: { add: noop, remove: noop } }),
    closeSearchHistory: noop, renderSearchSidebarResults: noop, renderRightSidebarToggle: noop,
    requestEditorLayout: noop, focusActiveEditor: noop, scheduleSessionSave: noop,
  });
  context.closeRightSidebar();
  context.closeRightSidebar();
  assert.deepEqual(cancelled, [42]);
  assert.equal(context.workspaceSearchCancelRequested, true);
  assert.equal(state.workspaceSearchRequestId, 3);
  assert.equal(state.workspaceSearchStatus, "searching");
  state.workspaceSearchStatus = "previewing";
  context.closeRightSidebar();
  assert.equal(state.workspaceSearchRequestId, 4);
  assert.equal(state.workspaceSearchStatus, "idle");
});

test("a committed replacement survives closing the sidebar and undo stays bound to the written files", async () => {
  const item = { path: "/log", fileId: 2, matches: [{ matchId: 1, replacementText: "" }, { matchId: 2, replacementText: "" }] };
  const preview = { previewId: "p", skipped: ["skipped"], items: [item], hasAmbiguousGroup: true };
  const state = { workspaceSearchStatus: "idle", workspaceSearchRequestId: 0, documents: [], replacePreview: preview, workbench: {} };
  const updates = [], calls = [];
  let resolveWrite, markDispatched, confirmBody;
  const dispatched = new Promise(resolve => { markDispatched = resolve; });
  const context = harness(["applyWorkspaceReplace", "undoWorkspaceReplace", "workspaceSearchIsBusy", "finishWorkspaceSearch",
    "closeRightSidebar", "discardWorkspacePreview"], {
    state, lastReplaceBatchId: null, lastReplacePreview: null, replaceSelections: new Map([[2, new Set([1])]]),
    groupWarning: "warning", askConfirm: async options => { confirmBody = options.body; return true; },
    beginWorkspaceSearch: (_, status) => { state.workspaceSearchStatus = status; return ++state.workspaceSearchRequestId; },
    invoke: async (cmd, args) => {
      calls.push(cmd);
      if (cmd === "apply_workspace_replace") return new Promise(resolve => { resolveWrite = resolve; markDispatched(); });
      assert.equal(args.batchId, "b");
      return { failures: [], undoneFiles: 1 };
    },
    refreshOpenDocumentsAfterReplace: async written => updates.push(written.items.map(file => file.path).join()),
    $: () => ({ classList: { add: noop, remove: noop } }), renderBusyStatus: noop, closeSearchHistory: noop,
    renderSearchSidebarResults: noop, renderRightSidebarToggle: noop, requestEditorLayout: noop, focusActiveEditor: noop,
    scheduleSessionSave: noop, log: noop, failWorkspaceSearch: (_, error) => { throw error; },
  });
  const write = context.applyWorkspaceReplace();
  await dispatched;
  assert.match(confirmBody, /跳过 1 项/);
  assert.match(confirmBody, /warning/);
  assert.match(confirmBody, /1 处将删除/);
  context.closeRightSidebar();
  assert.equal(state.workspaceSearchStatus, "applying");
  assert.equal(state.workspaceSearchRequestId, 1);
  await assert.rejects(context.undoWorkspaceReplace(), /正在写入/);
  await context.applyWorkspaceReplace();
  resolveWrite({ appliedFiles: 1, appliedMatches: 1, batchId: "b", failures: [] });
  await write;
  assert.equal(state.replacePreviewApplied, true);
  assert.equal(state.workspaceSearchStatus, "idle");
  await context.undoWorkspaceReplace();
  assert.deepEqual(updates, ["/log", "/log"]);
  assert.deepEqual(calls, ["apply_workspace_replace", "undo_workspace_replace"]);
  assert.equal(context.lastReplaceBatchId, null);
  assert.equal(item.writeStatus, "已撤销");
});
test("keeping a deleted clean document schedules recovery after marking it dirty", async () => {
  const doc = { id: 1, title: "deleted.txt", dirty: false, readOnly: false };
  let persisted;
  const context = harness(["handleMissingDocument"], {
    state: { documents: [doc], missingFileBehavior: "keep" }, syncMarkdownModelFromEditor: noop, cancelAutoSave: noop, renderChrome: noop, scheduleSessionSave: noop, log: noop,
    scheduleRecovery(value) { persisted = { dirty: value.dirty, missing: value.externalRevision }; },
  });
  await context.handleMissingDocument(doc);
  assert.deepEqual(persisted, { dirty: true, missing: "missing" });
});
test("a successfully closed missing document does not recreate recovery", async () => {
  const doc = { id: 1 };
  const context = harness(["handleMissingDocument"], {
    state: { documents: [doc], missingFileBehavior: "close" }, syncMarkdownModelFromEditor: noop, cancelAutoSave: noop,
    closeDocument: async () => true, scheduleRecovery() { assert.fail("closed document scheduled recovery"); },
  });
  await context.handleMissingDocument(doc);
});
test("reading mode rejects current replacement before touching its model", () => {
  const context = harness(["currentReplaceContext"], {
    $: id => ({ value: id === "findInput" ? "source" : "replacement" }), activeDocument: () => ({ readOnly: false }), isReadingDocument: () => true, log: noop,
    ensureDocumentModel() { assert.fail("readonly model was reached"); },
  });
  assert.equal(context.currentReplaceContext(), null);
});
test("replace-all skips reading Markdown while editing eligible source and plain text tabs", () => {
  const markdown = { id: 1, language: "markdown", markdownEditMode: "reading" };
  const source = { id: 2, language: "markdown", markdownEditMode: "source" };
  const readOnly = { id: 3, readOnly: true }, plain = { id: 4, language: "plaintext" };
  const edited = [];
  const context = harness(["replaceOpenDocuments", "isReadingDocument", "isMarkdownLikeDocument", "hasMarkdownFormat", "isMarkdownLikeLanguage"], {
    monaco: { editor: { EndOfLinePreference: { LF: 1 } } },
    state: { documents: [markdown, source, readOnly, plain] }, $: id => ({ value: id === "findInput" ? "source" : "replacement", checked: false }),
    currentSearchPatternError: () => "", setCurrentFindError: noop, commitSearchHistory: noop, commitReplaceHistory: noop,
    activeDocument: () => source, syncMarkdownModelFromEditor: noop,
    getSearchMode: () => "literal", editorSearchQuery: value => value, matchAllowed: () => true, replacementForMatch: () => "replacement", findOpenDocuments: noop, log: noop,
    ensureDocumentModel(doc) {
      assert.ok(doc === source || doc === plain);
      return { findMatches: () => [{ range: {}, matches: ["source"] }], getValue: () => "source", getLineContent: () => "source", getEOL: () => "\n", getValueInRange: () => "source", getOffsetAt: () => 0, pushStackElement: noop, pushEditOperations: () => edited.push(doc.id) };
    },
  });
  context.replaceOpenDocuments();
  assert.deepEqual(edited, [2, 4]);
});
test("global find leaves modal and side-editor keyboard events to their own Monaco", () => {
  class Element { constructor(nested) { this.nested = nested; } closest() { return this.nested; } }
  let opened = 0, prevented = 0;
  const context = harness(["handleGlobalFindKeybinding"], {
    Element, recordingKeybindingCommandId: "", keyboardEventStroke: () => "Ctrl+F", activeCommandBindings: () => ["Ctrl+F"],
    clearPendingKeybindingChord: noop, closeMenus: noop, openCurrentFind: () => opened++,
  });
  for (const nested of ["dialog", "side"]) context.handleGlobalFindKeybinding({ target: new Element(nested), preventDefault: () => prevented++, stopPropagation: noop });
  assert.equal(opened, 0); assert.equal(prevented, 0);
  context.handleGlobalFindKeybinding({ target: new Element(null), preventDefault: () => prevented++, stopPropagation: noop });
  assert.equal(opened, 1); assert.equal(prevented, 1);
});
test("workspace close clears recovery, parallel views and sessions only for its files", async () => {
  const calls = [];
  const workspace = { id: 1, origin: "workspace", model: { dispose: () => calls.push("dispose") } };
  const standalone = { id: 2, origin: "standalone" };
  const state = { workspace: { name: "test" }, documents: [workspace, standalone], activeId: 1, collapsedDirs: new Set() };
  const sessions = new Map([[1, {}], [2, {}]]), stats = new Map([[1, {}], [2, {}]]);
  const pagedDocuments = new Map([[1, { close: () => calls.push("close:1") }], [2, { close: () => assert.fail("closed unrelated tab") }]]);
  const context = harness(["closeWorkspace", "activeDocument", "releaseDocumentResources", "discardWorkspacePreview"], {
    pagedDocuments, replaceSelections: new Map([[1, new Set([0])]]),
    referencePanel: { reset: () => calls.push("reset references") },
    state, confirmDocumentCanClose: async () => true, editor: { saveViewState: () => ({}) },
    rememberMarkdownLocation: noop,
    discardRecovery: doc => calls.push(`discard:${doc.id}`), closeSideEditorFor: doc => calls.push(`side:${doc.id}`),
    writingStatsCache: stats, markdownSessions: sessions, cancelAutoSave: noop, disposeMarkdownEditor: noop, cancelDocumentSizeUpdate: noop,
    $: () => ({ value: "" }), resetSearchResults: noop, isWorkspaceFindView: () => false, activateDocument: id => { state.activeId = id; },
    renderAll: noop, renderSettingsMenu: noop, scheduleSessionSave: noop, log: noop,
  });
  await context.closeWorkspace();
  assert.deepEqual(calls, ["close:1", "discard:1", "side:1", "dispose", "reset references"]);
  assert.deepEqual([...pagedDocuments.keys()], [2]);
  assert.equal(context.replaceSelections.size, 0);
  assert.equal(state.documents.length, 1); assert.equal(state.documents[0], standalone);
  assert.equal(state.activeId, standalone.id);
  assert.equal(sessions.has(1), false); assert.equal(stats.has(1), false); assert.equal(sessions.has(2), true); assert.equal(stats.has(2), true);
});
test("rebinding a side editor applies reading protection and shared display preferences", async () => {
  for (const reading of [true, false]) {
    const doc = { id: 8, readOnly: false };
    let options;
    const context = harness(["openSideEditor", "applyEditorPerformanceProfile"], {
      activeDocument: () => doc, syncMarkdownModelFromEditor: noop, createSideEditor: noop,
      state: { documents: [doc], wordWrap: true, fontSize: 19, minimap: true, renderWhitespace: "all" },
      sideDocumentId: 0, syncActiveBookmarkLines: noop, renderBookmarkDecorations: noop,
      sideEditor: { setModel: noop, editor: { updateOptions: value => { options = value; } } },
      editor: { updateOptions() { assert.fail("side settings changed primary editor"); } },
      document: { documentElement: { style: { setProperty: noop } } },
      resolveEditorFontStack: () => "monospace", editorLineHeight: () => 24,
      ensureDocumentModel: () => ({}), isReadingDocument: () => reading,
    });
    await context.openSideEditor();
    assert.equal(options.readOnly, reading);
    assert.equal(options.wordWrap, "on");
    assert.equal(options.fontSize, 19);
    assert.equal(options.renderWhitespace, "all");
  }
});

test("metadata conversions respect reading mode and schedule recovery when editable", () => {
  for (const reading of [true, false]) {
    const doc = { id: 1, encoding: "UTF-8", lineEnding: "LF", readOnly: false };
    let recovery = 0, edits = 0;
    const context = harness(["convertEncoding", "setLineEnding"], {
      activeDocument: () => doc, commandDocument: () => doc, isReadingDocument: () => reading, closeMenus: noop, renderAll: noop,
      scheduleAutoSave: noop, scheduleSessionSave: noop, log: noop, syncMarkdownModelFromEditor: noop, syncMarkdownEditorFromModel: noop,
      scheduleRecovery: () => recovery++, ensureDocumentModel: () => ({ getValue: () => "one\ntwo", pushStackElement: noop }),
      normalizeLineEndings: () => "one\r\ntwo", replaceModelText: () => edits++,
    });
    context.convertEncoding("GBK"); context.setLineEnding("CRLF");
    assert.equal(recovery, reading ? 0 : 2); assert.equal(edits, reading ? 0 : 1);
    assert.equal(doc.encoding, reading ? "UTF-8" : "GBK"); assert.equal(doc.lineEnding, reading ? "LF" : "CRLF");
    if (!reading) assert.equal(doc.metadataDirty, true);
  }
});

test("replacement reload retains edits made while native disk I/O was pending", async () => {
  const doc = { id: 1, path: "/a", version: 1, dirty: false, diskRevision: "r1", encoding: "UTF-8", lineEnding: "LF" };
  let scheduled = 0;
  const context = harness(["refreshOpenDocumentsAfterReplace"], {
    state: { documents: [doc] }, normalizePathForCompare: value => value, syncMarkdownModelFromEditor: noop,
    documentVersion: doc => doc.version, withBusy: (_, action) => action(),
    invoke: async () => { doc.version = 2; doc.dirty = true; return { text: "disk replacement", diskRevision: "r2" }; },
    applyDocumentDto() { assert.fail("new local edits were overwritten"); }, cancelAutoSave: noop,
    scheduleRecovery: () => scheduled++, log: noop, renderAll: noop,
  });
  await context.refreshOpenDocumentsAfterReplace({ items: [{ path: "/a" }] });
  assert.equal(scheduled, 1); assert.equal(doc.externalRevision, "r2");
});

test("rename persists the new recovery before deleting the old path backup", async () => {
  const doc = { id: 1, path: "new", dirty: true };
  const calls = [], ids = new Map([["old", 42]]);
  const context = harness(["migrateRenamedRecovery"], {
    state: { workbench: { recoveryEnabled: true } }, recoveryKey: doc => doc.path,
    window: { clearTimeout: noop }, recoveryTimers: new Map(), recoveryQueue: Promise.resolve(), recoveryIds: ids,
    persistRecovery: async () => { calls.push("save:new"); ids.set("new", 43); }, invoke: async (_, { request }) => calls.push(`delete:${request.id}`), log: noop,
  });
  context.migrateRenamedRecovery(doc, "old"); await context.recoveryQueue;
  assert.deepEqual(calls, ["save:new", "delete:42"]); assert.equal(ids.has("old"), false); assert.equal(ids.get("new"), 43);
});

test("failed new recovery write retains the only existing renamed-document backup", async () => {
  const ids = new Map([["old", 42]]);
  const context = harness(["migrateRenamedRecovery"], {
    state: { workbench: { recoveryEnabled: true } }, recoveryKey: doc => doc.path,
    window: { clearTimeout: noop }, recoveryTimers: new Map(), recoveryQueue: Promise.resolve(), recoveryIds: ids,
    persistRecovery: async () => { throw new Error("disk full"); }, invoke: async () => assert.fail("old backup deleted"), log: noop,
  });
  context.migrateRenamedRecovery({ id: 1, path: "new", dirty: true }, "old"); await context.recoveryQueue;
  assert.equal(ids.get("old"), 42);
});

test("restoring as a new document still creates a copy when current text matches", async () => {
  const existing = { id: 1, path: "/a", dirty: false, text: "same" };
  const state = { documents: [existing] };
  let activated;
  const context = harness(["restoreSnapshotDocument"], {
    state, normalizePathForCompare: value => value, documentText: doc => doc.text,
    createDocument: dto => ({ ...dto, id: 2 }), scheduleRecovery: noop, activateDocument: id => { activated = id; },
  });
  await context.restoreSnapshotDocument({ path: "/a", title: "a", text: "same", encoding: "UTF-8" }, true);
  assert.equal(state.documents.length, 2); assert.equal(state.documents[1].path, null); assert.equal(activated, 2);
});

test("a missing history source does not abort safe replacement of the remaining preview", async () => {
  const items = [{ fileId: 0, path: "/missing", fileName: "missing" }, { fileId: 1, path: "/good", fileName: "good" }, {fileId: 2, path: "/skip", fileName: "skip"}];
  for (const item of items) item.matches = [{ matchId: 0, replacementText: "after" }];
  const preview = { previewId: "p1", items, skipped: [] };
  const state = { replacePreview: preview, documents: [], workbench: { historyEnabled: true } };
  let applied = false;
  const context = harness(["applyWorkspaceReplace", "workspaceSearchIsBusy"], {
    state, replaceSelections: new Map([[0, new Set([0])], [1, new Set([0])]]), normalizePathForCompare: value => value,
    askConfirm: async () => true, beginWorkspaceSearch: () => 1, finishWorkspaceSearch: () => true,
    invoke: async (command, args) => {
      if (command === "open_path") { if (args.path === "/missing") throw new Error("missing"); return { text: "before", encoding: "UTF-8", language: "plaintext", lineEnding: "LF" }; }
      if (command === "apply_workspace_replace") { applied = true; return { appliedFiles: 1, appliedMatches: 1, batchId: "b1", failures: [{ path: "/missing", error: "gone" }] }; }
    },
    refreshOpenDocumentsAfterReplace: async () => {}, renderSearchSidebarResults: noop, showWorkbenchError: async () => {}, log: noop,
    failWorkspaceSearch: (_, error) => { throw error; }, lastReplaceBatchId: null, lastReplacePreview: null,
  });
  await context.applyWorkspaceReplace();
  assert.equal(applied, true); assert.equal(context.lastReplaceBatchId, "b1");
  assert.equal(items[2].writeStatus, "未选择");
  assert.equal(items[0].writeStatus, "写入失败：gone");
  assert.equal(items[1].writeStatus, "已写入 1 处");
  assert.equal(context.lastReplacePreview.items.length, 1); assert.equal(context.lastReplacePreview.items[0].path, "/good");
});
