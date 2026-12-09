// node scripts/benchmark-frontend-hotpaths.mjs [path/to/another/frontend/src]
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = process.argv[2] ?? fileURLToPath(new URL("../src", import.meta.url));
const read = file => fs.readFileSync(path.join(root, file + ".ts"), "utf8");
const panel = ts.createSourceFile("analysePanel.ts", read("analysePanel"), ts.ScriptTarget.Latest, true);
const functions = new Map();
function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name) functions.set(node.name.text, node.getText(panel));
  ts.forEachChild(node, visit);
}
visit(panel);
const load = (source, scope = {}) => {
  const context = vm.createContext({ TextEncoder, Intl, exports: {}, ...scope });
  const code =
    ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } })
      .outputText;
  vm.runInContext(code, context);
  return context;
};
function time(label, fn) {
  const start = performance.now(), result = fn();
  console.log(label + "_ms=" + (performance.now() - start).toFixed(3));
  return result;
}
const utf16 = functions.has("utf16ColumnAtByte")
  ? load(functions.get("utf16ColumnAtByte")).utf16ColumnAtByte
  : load(read("utf8Offsets")).exports.utf16ColumnAtByte;
const sample = "日志😀 " + "info abc".repeat(8);
const width = new TextEncoder().encode(sample).length;
assert.equal(
  time("analyse_50000_columns", () => {
    let sum = 0;
    for (let i = 0; i < 50000; i++) sum += utf16(sample, width);
    return sum;
  }),
  50000 * (sample.length + 1),
);
const lines = Array.from(
  { length: 50000 },
  (_, i) => ({ sourceLine: i + 1, sourceDocumentTitle: "logs", sourceDocumentId: 1, text: "error record" }),
);
const prefix = load(functions.get("resultPrefixLength") + "\n" + functions.get("resultLinePrefix"), {
  latestResult: { lines, documentCount: 1 },
  input: () => ({ checked: true }),
  prefixLengths: [],
});
assert.equal(
  time("analyse_2000_prefixes", () => {
    // Current renderer retains prefix widths while building the result model.
    if (functions.get("resultPrefixLength").includes("prefixLengths")) {
      for (const line of lines) prefix.prefixLengths.push(prefix.resultLinePrefix(line, true, 1, 5).length);
    }
    let n = 0;
    for (let i = 0; i < 2000; i++) n += prefix.resultPrefixLength(1 + 23 * i);
    return n;
  }),
  14000,
);
const stats = load(read("writingStats")).exports.writingStats;
const prose = "日志 test words.\n".repeat(6400);
assert.equal(time("writing_stats", () => stats(prose, true)).chinese, 12800);
const replace = load(read("searchReplacement")).exports.regexReplacementAt;
assert.equal(
  time("replace_100000", () => {
    let out;
    for (let i = 0; i < 100000; i++) out = replace("key=123", 4, "123", "(\\d+)", "[$1]", true, "key=123", 5);
    return out;
  }),
  "[123]",
);
const analyse = load(read("resultAnalysis")).exports.analyseResults;
const rows = Array.from(
  { length: 100000 },
  (_, i) => ({ path: "logs.txt", line: i + 1, column: 1, text: i % 2 ? "INFO" : "ERROR" }),
);
assert.equal(
  time("filter_100000_results", () => analyse(rows, { action: "include", query: "error", regex: false, matchCase: false }))
    .length,
  50000,
);
