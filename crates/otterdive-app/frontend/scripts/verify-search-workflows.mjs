// Run against the built workbench with isolated, in-memory native commands.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const playwright = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const engine = process.env.SEARCH_QA_ENGINE ?? "chromium";
const browser = await playwright[engine].launch({
  headless: true,
  ...(engine === "chromium" && process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}),
});
const url = process.env.SEARCH_QA_URL ?? "http://127.0.0.1:1420";
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, locale: "zh-CN" });
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    // Use the web menus even when running the tests on a Mac.
    Object.defineProperty(navigator, "platform", { value: "Win32" });
    Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" });
    const root = "/test";
    const file = { path: "/test/job.txt", title: "job.txt", encoding: "UTF-8", lineEnding: "LF", language: "plaintext",
      fileSize: 6, readOnly: false, largeFile: false, text: "id=123", diskRevision: "1" };
    const dense = new URL(location.href).searchParams.has("dense");
    if (dense) {
      file.text = "entry ok\r\n".repeat(15000);
      file.lineEnding = "CRLF";
      file.fileSize = file.text.length;
    }
    const paged = { ...file, path: "/test/large.txt", title: "large.txt", fileSize: 50000000, paged: true, largeFile: true, readOnly: true, text: "" };
    const match = { line: 1, column: 4, start: 3, end: 6, matchedText: "123", lineText: "id=123" };
    const qa = window.searchQA = { cancels: [], writes: 0, undos: [], ready: false };
    let callbackId = 0, channel;
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
      transformCallback: () => ++callbackId, unregisterCallback() {}, convertFileSrc: path => path,
      async invoke(command, args = {}) {
        switch (command) {
          case "load_session": return JSON.stringify({
            version: 13, workMode: "workspace", workspaceRoot: root, showDirectory: true,
            openFiles: dense ? [file.path] : [file.path, paged.path], activePath: file.path, draftDocuments: [],
            workbenchPreferences: { historyEnabled: false, recoveryEnabled: false, autoSaveMode: "off" },
          });
          case "read_workspace": return { root, name: "test", items: [file, paged].map(doc => ({ path: doc.path, name: doc.title, isDir: false, depth: 0 })) };
          case "startup_args": return { files: [], directories: [] };
          case "open_path": return { ...(args.path === file.path ? file : paged) };
          case "file_revisions": return [file, paged].map(doc => ({ path: doc.path, revision: doc.diskRevision }));
          case "take_open_requests": case "list_snapshots": return [];
          case "shell_integration_status": case "default_app_candidate_status":
          case "set_shell_integration": case "set_default_app_candidate":
            return { supported: true, enabled: false, detail: "" };
          case "plugin:window|inner_size": return { width: 1024, height: 640 };
          case "plugin:window|scale_factor": case "plugin:event|listen": return 1;
          case "start_document_search": {
            const hit = { path: paged.path, fileName: paged.title, encoding: paged.encoding, matches: [match] };
            setTimeout(() => args.onEvent.onmessage({ done: true, report: { hits: [hit], total: 1, skipped: [] } }), 0);
            return 11;
          }
          case "start_workspace_search": channel = args.onEvent; return 42;
          case "cancel_workspace_search":
            qa.cancels.push(args.runId);
            channel.onmessage({ done: true, cancelled: true, report: { hits: [], total: 0, skipped: [] } });
            return null;
          case "preview_workspace_replace": {
            const item = { path: file.path, fileName: file.title, fileId: 0, count: 1,
              matches: [{ ...match, matchId: 0, replacementText: args.request.replacement }] };
            const items = args.request.query === "123" ? [item] : [];
            return { previewId: "preview", items, skipped: ["large.txt exceeds 20 MiB"], total: items.length };
          }
          case "apply_workspace_replace":
            qa.writes++;
            await new Promise(resolve => { qa.commit = resolve; qa.ready = true; });
            Object.assign(file, { text: "id=456", diskRevision: "2" });
            return { batchId: "written", appliedFiles: 1, appliedMatches: 1, failures: [] };
          case "undo_workspace_replace":
            qa.undos.push(args.batchId);
            Object.assign(file, { text: "id=123", diskRevision: "3" });
            return { undoneFiles: 1, failures: [] };
        }
        return null;
      },
    };
  });
  await page.goto(url);
  await page.waitForFunction(() => document.querySelectorAll("#tabs [role=tab]").length === 2);
  const click = id => page.locator("#" + id).click();
  const flag = id => page.locator("#" + id).locator("..").click();
  await click("replaceButton");
  const hidden = await page.locator(".current-find-bar").evaluate(bar => [...bar.querySelectorAll("button:not(.hidden)")].filter(button => {
    const rect = button.getBoundingClientRect();
    return !button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  }).map(button => button.id));
  assert.deepEqual(hidden, [], "all replace controls must be reachable with the file tree open");
  await flag("currentSelectionInput");
  await flag("currentAllOpenFilesInput");
  await page.locator("#currentFindInput").fill("123");
  await click("currentFindAllButton");
  await page.locator("#currentFindCount").filter({ hasText: "1/2" }).waitFor();
  assert.equal(await page.locator("#currentSelectionInput").isDisabled(), true);
  await click("searchMenuButton");
  await click("menuFindWorkspaceButton");
  await page.locator("#findInput").fill("123");
  await click("findWorkspaceButton");
  await page.locator("#cancelWorkspaceSearchButton").waitFor();
  await click("rightSidebarToggleButton");
  await page.locator("#findResultsSummary").filter({ hasText: "部分结果" }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.searchQA.cancels), [42]);

  await click("searchMenuButton");
  await click("menuReplaceWorkspaceButton");
  await page.locator("#findInput").fill("missing");
  await click("previewWorkspaceReplaceButton");
  await page.locator("#findResultsSummary").filter({ hasText: "预览不完整" }).waitFor();
  await page.locator(".search-skipped summary").click();
  assert.match(await page.locator(".search-skipped pre").innerText(), /large\.txt/);
  assert.equal(await page.locator("#applyReplaceButton").count(), 0);

  await page.locator("#findInput").fill("123");
  await page.locator("#replaceInput").fill("");
  await click("previewWorkspaceReplaceButton");
  await page.locator(".replace-deletion").waitFor();
  const header = page.locator("#replacePreviewResultList .find-result-group header");
  assert.ok(await header.evaluate(el => el.clientHeight < 48 && el.querySelector("strong").clientWidth > 80));
  await page.locator("#replaceInput").fill("456");
  await click("previewWorkspaceReplaceButton");
  await page.locator(".workbench-replace-choice").filter({ hasText: "456" }).waitFor();
  await click("applyReplaceButton");
  await page.getByText(/预览不完整，已跳过 1 项/).first().waitFor();
  await click("confirmOkButton");
  await page.waitForFunction(() => window.searchQA.ready);
  await click("rightSidebarToggleButton");
  await page.evaluate(() => window.searchQA.commit());
  await page.locator("#editor .view-lines").filter({ hasText: "456" }).first().waitFor();
  await click("commandButton");
  await page.locator("#commandInput").fill("workspace.undoReplace");
  await page.locator("#commandList .command-row").first().click();
  await page.locator("#editor .view-lines").filter({ hasText: "123" }).first().waitFor();
  assert.deepEqual(await page.evaluate(() => [window.searchQA.writes, ...window.searchQA.undos]), [1, "written"]);

  const denseUrl = new URL(url);
  denseUrl.searchParams.set("dense", "1");
  await page.goto(denseUrl.href);
  await page.waitForFunction(() => document.querySelectorAll("#tabs [role=tab]").length === 1);
  await click("replaceButton");
  await page.locator("#currentFindInput").fill("entry");
  const count = page.locator("#currentFindCount");
  await count.filter({ hasText: "1/15000" }).waitFor();
  await click("currentFindPreviousButton");
  await count.filter({ hasText: "15000/15000" }).waitFor();
  await page.locator("#editor .active-search-highlight").first().waitFor();
  await click("currentFindNextButton");
  await count.filter({ hasText: "1/15000" }).waitFor();
  await page.locator("#currentReplaceInput").fill("value");
  await click("currentReplaceAllButton");
  await page.locator("#editor .view-lines").filter({ hasText: "value" }).first().waitFor();
  await click("undoButton");
  await page.locator("#editor .view-lines").filter({ hasText: "entry" }).first().waitFor();
  const diagrams = await page.evaluate(() => performance.getEntriesByType("resource")
    .map(entry => new URL(entry.name).pathname).filter(path => /\/(?:mermaid|vega)-.*\.js$/.test(path)));
  assert.deepEqual(diagrams, [], "text-only documents should not load diagram renderers");
  assert.deepEqual(errors, []);
  console.log(`Search workflow checks passed (${engine}): narrow layout, mixed tabs, cancellation, skipped files, deletion, apply, undo and dense results.`);
} finally {
  await browser.close();
}
