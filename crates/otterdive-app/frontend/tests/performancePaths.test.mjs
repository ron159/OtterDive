import assert from "node:assert/strict";
import test from "node:test";
import { utf16ColumnAtByte, utf8Size } from "../src/utf8Offsets.ts";
import { mountVirtualRows } from "../src/virtualRows.ts";

test("UTF-8 offsets give the original UTF-16 columns at every partial boundary", () => {
  const encoder = new TextEncoder();
  for (const text of ["", "ascii", "ab😀é中文한", "\udc10x\ud808", "a\n\r\t😀"]) {
    const bytes = encoder.encode(text).length;
    assert.equal(utf8Size(text), bytes);
    for (let offset = -1; offset <= bytes + 1; offset++) {
      let width = 0, units = 0;
      for (const ch of text) {
        width += encoder.encode(ch).length;
        if (width > offset) break;
        units += ch.length;
      }
      assert.equal(utf16ColumnAtByte(text, offset), units + 1);
    }
  }
});

class Element {
  children = [];
  style = {};
  get scrollTop() { return this._scrollTop ?? 0; }
  set scrollTop(value) { this._scrollTop = value; }
  clientHeight = 405;
  listeners = new Set();
  replaceChildren(...children) {
    this.children = children;
    for (const child of children) child.parent = this;
  }
  insertBefore(node, next) {
    const index = this.children.indexOf(next);
    assert.notEqual(index, -1);
    this.children.splice(index, 0, node);
    node.parent = this;
  }
  remove() {
    this.parent.children.splice(this.parent.children.indexOf(this), 1);
  }
  contains(node) {
    return this.children.includes(node);
  }
  addEventListener(type, callback) {
    this.listeners.add(callback);
  }
  removeEventListener(type, callback) {
    this.listeners.delete(callback);
  }
  getBoundingClientRect() {
    return { top: 0 };
  }
}

test("large tree and grouped search windows retain overlapping rows, selection and final navigation", () => {
  const state = { isCollapsed: true };
  globalThis.window = { getSelection: () => state };
  globalThis.document = { createElement: () => new Element() };
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  globalThis.cancelAnimationFrame = () => {};
  try {
    for (const height of [i => 27 * i, i => 30 * i + 2 * Math.ceil(i / 251)]) {
      const list = new Element();
      let count = 100000;
      const view = mountVirtualRows(list, list, () => count, height, index => Object.assign(new Element(), { index }));
      const first = list.children[1];
      assert.equal(first.index, 0);
      assert.ok(list.children.length < 80);
      count += 512;
      view.update();
      assert.equal(list.children[1], first);
      Object.assign(state, { isCollapsed: false, anchorNode: first });
      view.reveal(80);
      assert.ok(list.contains(first));
      state.isCollapsed = true;
      view.reveal(count - 1);
      assert.equal(list.children.at(-2).index, count - 1);
      assert.ok(list.children.length < 80);
      assert.equal(list.children.at(-1).style.height, "0px");
      assert.equal(list.children[0].style.height, height(list.children[1].index) + "px");
      view.dispose();
      assert.equal(list.listeners.size, 0);
    }
  } finally {
    for (const key of ["window", "document", "ResizeObserver", "cancelAnimationFrame"]) delete globalThis[key];
  }
});

import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { plainMarkdownHeadings } from "../src/markdownLinkSuggestions.ts";

const mainSource = fs.readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const main = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
function functions(names) {
  return main.statements.filter(node => ts.isFunctionDeclaration(node) && names.includes(node.name?.text))
    .map(node => node.getText(main)).join("\n");
}
function run(source, context) {
  return vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context);
}

const virtualSource = fs.readFileSync(new URL("../src/virtualRows.ts", import.meta.url), "utf8").replace("export function", "function");

test("virtual tree remount preserves scroll through synchronous layout clamping", () => {
  class ClampedViewport extends Element {
    get scrollTop() {
      this.scrollTop = super.scrollTop;
      return super.scrollTop;
    }
    set scrollTop(value) {
      const height = this.children.reduce((sum, node) => sum + (parseFloat(node.style.height) || 0), 0);
      super.scrollTop = Math.max(0, Math.min(value, height - this.clientHeight));
    }
    replaceChildren(...children) {
      super.replaceChildren(...children);
      this.scrollTop = super.scrollTop;
    }
  }
  const mount = run(virtualSource + "\nmountVirtualRows", {
    document: { createElement: () => new Element() }, window: { getSelection: () => null },
    ResizeObserver: class { observe() {} disconnect() {} }, cancelAnimationFrame() {},
  });
  const tree = new ClampedViewport();
  const render = count => mount(tree, tree, () => count, index => index * 27, index => {
    const row = new Element();
    row.index = index;
    row.style.height = "27px";
    return row;
  });
  let view = render(2000);
  view.reveal(1000);
  const original = tree.scrollTop;
  assert.ok(original > 20000);
  for (const count of [1900, 1900, 20]) {
    view.dispose();
    view = render(count);
    assert.equal(tree.scrollTop, Math.min(original, count * 27 - tree.clientHeight));
    const index = Math.floor(tree.scrollTop / 27);
    assert.ok(tree.children.some(row => row.index === index));
  }
  view.dispose();
});

test("analysis hides Continue after the last row, including the initial 400-row boundary", () => {
  class AnalysisElement extends Element {
    classes = new Set();
    classList = { toggle: (name, active) => active ? this.classes.add(name) : this.classes.delete(name) };
    rendered = 0;
    insertAdjacentHTML(_, html) { this.rendered += (html.match(/data-analysis-row=/g) || []).length; }
  }
  for (const count of [0, 1, 400, 401, 801]) {
    const body = new AnalysisElement();
    const render = run(functions(["renderResultAnalysis"]) + "\nrenderResultAnalysis", {
      analysisVisibleRows: 400, analysedRows: Array(count).fill({path: "log", line: 1, column: 1, text: "hit"}),
      document: { createElement: () => new AnalysisElement() }, searchResultPinButton: () => "", escapeHtml: String,
    });
    render(body, new AnalysisElement());
    const [list, more] = body.children;
    for (let limit = 400; ; limit += 400) {
      assert.equal(list.rendered, Math.min(limit, count));
      assert.equal(more.classes.has("hidden"), limit >= count);
      if (limit >= count) break;
      more.onclick();
    }
  }
});

test("analysis releases handlers on timeout, completion and reset and ignores queued events", async () => {
  const workers = [], timers = new Map(), status = {};
  let id = 0;
  const context = {
    Worker: class {
      constructor() { workers.push(this); }
      postMessage() {}
      terminate() { this.terminated = true; }
    },
    window: {
      setTimeout(callback) { timers.set(++id, callback); return id; },
      clearTimeout(key) { timers.delete(key); },
    },
    URL, $: () => status, workspaceSearchIsBusy: () => false,
    resultAnalysisRows: () => [{ text: "hit" }], renderSearchSidebarResults() {},
  };
  const source = functions(["runResultAnalysis", "resetResultAnalysis"]).replace("import.meta.url", '"file:///app/main.js"');
  const api = run("let idleAnalysisWorker, cancelActiveAnalysis, analysedRows, analysisVisibleRows, analysisUndo = [];\n" +
    source + "\n({ runResultAnalysis, resetResultAnalysis })", context);
  await api.runResultAnalysis("include");
  const first = workers[0], staleMessage = first.onmessage;
  timers.get(id)();
  assert.ok(first.terminated);
  assert.equal(first.onmessage, null);
  assert.equal(first.onerror, null);
  staleMessage({ data: { rows: [] } });
  assert.equal(status.textContent, "分析超时，请简化正则表达式");
  await api.runResultAnalysis("include");
  const second = workers[1], success = second.onmessage;
  success({ data: { rows: [] } });
  assert.equal(second.onmessage, null);
  assert.equal(second.onerror, null);
  await api.runResultAnalysis("include");
  assert.equal(workers.length, 2);
  success({ data: { error: "old error" } });
  assert.equal(status.textContent, "正在分析…");
  const queuedError = second.onerror;
  api.resetResultAnalysis();
  queuedError({ message: "late error" });
  assert.ok(second.terminated);
  assert.equal(second.onmessage, null);
  assert.equal(second.onerror, null);
  assert.equal(status.textContent, "");
  assert.equal(timers.size, 0);
});

test("scroll snapshot serialization preserves changed drafts, escapes and deleted drafts", () => {
  const serialize = run("let serializedDrafts = new Map();\n" + functions(["serializeSessionSnapshot"])+"\nserializeSessionSnapshot", {});
  const first = { id:"a", text:'a"\\\n', dirty:true }, second = { id:"b", text:"😀" };
  for (const drafts of [[first,second],[first,second],[{...first, text:"updated"},second],[second],[]]) {
    const snapshot = { version:13, draftDocuments:drafts, markdownLocations:{ test:'a","draftDocuments":[]' } };
    assert.deepEqual(JSON.parse(serialize(snapshot)),snapshot);
  }
});

test("plain heading completion follows duplicate-anchor suffix rules and defers rich syntax",()=>{
  assert.deepEqual(plainMarkdownHeadings("# Hello\r\n## Hello\r# Hello-1\n[link](#he"),[
    {id:"hello",text:"Hello"},{id:"hello-1",text:"Hello"},{id:"hello-1-1",text:"Hello-1"},
  ]);
  for (const text of ["```\n# fenced\n```", "title\n===", "# *italic*","<span id=x></span>\n# x"])
    assert.equal(plainMarkdownHeadings(text),undefined);
});

test("workspace tree and grouped hit renderers locate offscreen rows and append to the last file", () => {
  class RenderElement extends Element {
    style = {setProperty() {}};
    dataset = {};
    classList = {add: name => this.className += " " + name, remove() {}};
    get isConnected() { return !!this.parent; }
    closest() { return null; }
    querySelector(selector) { return this.children.find(child=>child.className === selector.slice(1)) ?? null; }
  }
  const list=new RenderElement(),tree=new RenderElement(), mounted=new Map();
  const state={collapsedDirs:new Set(),workspace:{items:Array.from({length:100000},(_,i)=>({path:i+".txt",name:i+".txt",depth:0,isDir:false}))},activeResultIndex:-1};
  const local={
    document:{createElement:()=>new RenderElement()},window:{getSelection:()=>null},CSS:{escape:x=>x},ResizeObserver:class{observe(){} disconnect(){}},cancelAnimationFrame() {},
    $:()=>tree,activeDocument:()=>({path:"99999.txt"}),escapeAttr:String,escapeHtml:String,iconSvg:()=>"",treeEntryIcon:()=>"",treeChevron:()=>"",
    highlightMatchLine:()=>"hit",searchResultPinButton:()=>"pin",virtualSearchLists:mounted,state,treeRowIndices:new Map(),
  };
  const api=run(virtualSource+"\nlet treeWindow,treeActive,renderedWorkspace,renderedCollapsedDirsSignature;\n"+
    functions(["renderWorkspaceTree","visibleTreeItems","mountSearchList"])+"\n({renderWorkspaceTree,mountSearchList,getTree:()=>treeWindow})",local);
  api.renderWorkspaceTree();
  api.getTree().reveal(99999);
  assert.ok(tree.children.length<80);
  assert.ok(tree.children.some(row=>row.dataset.path==="99999.txt"&&row.className.endsWith("active")));
  state.workspace = {items: []};
  api.renderWorkspaceTree();
  assert.equal(api.getTree(), undefined);
  assert.match(tree.innerHTML, /这个文件夹空空的/);
  const file={path:"log",fileName:"log",matches:Array.from({length:100000},(_,i)=>({line:i+1,column:1}))};
  const report={total:file.matches.length,hits:[file]};
  state.results=report;
  api.mountSearchList(list,report,5);
  const view=mounted.get(list);
  view.reveal(99999);
  const last=list.children.find(row=>row.innerHTML?.includes('data-result-index="99999"'));
  assert.match(last.innerHTML,/data-search-batch-id="5"/);
  file.matches.push({line:100001,column:1});
  report.total++;
  view.refresh();
  assert.ok(list.contains(last));
  assert.ok(list.children.some(row=>row.innerHTML?.includes('data-result-index="100000"')));
  assert.ok(list.children.length<80);
});

test("an initially empty search measures zoomed rows on the first nonempty streaming refresh", () => {
  const mounted = new Map();
  const measured = [];
  class ZoomedElement extends Element {
    closest() { return null; }
    querySelector(selector) { return this.children.find(row => row.className === selector.slice(1)); }
    getBoundingClientRect() {
      measured.push(this.className);
      return { top: 0, height: this.className === "find-result-item" ? 50 : 55 };
    }
  }
  const report = { total: 0, hits: [] }, list = new ZoomedElement();
  const mount = run(virtualSource + "\n" + functions(["mountSearchList"]) + "\nmountSearchList", {
    document: { createElement: () => new ZoomedElement() }, window: { getSelection: () => null },
    ResizeObserver: class { observe() {} disconnect() {} }, virtualSearchLists: mounted,
    state: { results: report }, iconSvg: () => "", escapeAttr: String, escapeHtml: String,
    searchResultPinButton: () => "", highlightMatchLine: () => "",
  });
  mount(list, report);
  const view = mounted.get(list);
  view.refresh();
  assert.deepEqual(measured, []);
  const file = { path: "log", fileName: "log", matches: Array.from({length: 1000}, (_, i) => ({line: i+1, column: 1})) };
  report.hits.push(file);
  report.total = file.matches.length;
  view.refresh();
  assert.deepEqual(measured, ["find-result-item", "find-result-group"]);
  const renderedHits = list.children.filter(row => row.className === "find-result-item").length;
  assert.equal(list.children.at(-1).style.height, (report.total - renderedHits) * 50 + "px");
  file.matches.push({line: 1001, column: 1});
  report.total++;
  view.refresh();
  assert.equal(measured.length, 2);
});
