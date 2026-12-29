import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { generateLatestJson } from "./generate-latest-json.mjs";

const otterDiveReleaseRepository = "ron159/OtterDive";
const otterDiveUpdaterEndpoint =
  `https://github.com/${otterDiveReleaseRepository}/releases/latest/download/latest.json`;

test("应用更新源固定为 OtterDive 自有 Release", async () => {
  const config = JSON.parse(
    await readFile(new URL("../crates/otterdive-app/tauri.conf.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(config.plugins.updater.endpoints, [otterDiveUpdaterEndpoint]);
});

const packages = {
  "windows-x86_64": "OtterDive_0.1.3_x64-setup-windows-x64.exe",
  "windows-x86_64-msi": "OtterDive_0.1.3_x64_en-US-windows-x64.msi",
  "darwin-aarch64": "OtterDive-macos-arm64.app.tar.gz",
  "linux-x86_64": "OtterDive_0.1.3_amd64-linux-x64.AppImage",
  "linux-x86_64-deb": "OtterDive_0.1.3_amd64-linux-x64.deb",
  "linux-x86_64-rpm": "OtterDive-0.1.3-1.x86_64-linux-x64.rpm",
};

test("按安装格式选择更新包与签名，保留三个平台的默认入口", async () => {
  const assetsDir = await mkdtemp(path.join(os.tmpdir(), "otterdive-latest-json-"));

  try {
    await writeFile(path.join(assetsDir, "BuildTool-linux-x64.AppImage"), "helper");
    for (const artifact of Object.values(packages)) {
      await writeFile(path.join(assetsDir, artifact), "bundle");
      await writeFile(path.join(assetsDir, `${artifact}.sig`), `signature-${artifact}\n`);
    }

    const publishedAt = new Date("2026-07-17T08:00:00.000Z");
    const { manifest } = await generateLatestJson({
      assetsDir,
      repository: otterDiveReleaseRepository,
      releaseTag: "v0.1.3",
      version: "0.1.3",
      publishedAt,
    });

    assert.equal(manifest.version, "0.1.3");
    assert.equal(manifest.pub_date, publishedAt.toISOString());
    assert.deepEqual(Object.keys(manifest.platforms).sort(), Object.keys(packages).sort());
    for (const [target, file] of Object.entries(packages)) {
      assert.deepEqual(manifest.platforms[target], {
        url: `https://github.com/ron159/OtterDive/releases/download/v0.1.3/${file}`,
        signature: `signature-${file}`,
      });
    }
    const fileManifest = JSON.parse(await readFile(path.join(assetsDir, "latest.json"), "utf8"));
    assert.deepEqual(fileManifest, manifest);
    await writeFile(path.join(assetsDir, "OtterDive_old-linux-x64.AppImage"), "stale");
    await assert.rejects(generateLatestJson({
      assetsDir, repository: otterDiveReleaseRepository, releaseTag: "v0.1.3", version: "0.1.3",
    }), /更新产物不唯一/);
  } finally {
    await rm(assetsDir, { recursive: true, force: true });
  }
});

test("缺少特定格式或签名为空时禁止退回到其他安装格式", async () => {
  const assetsDir = await mkdtemp(path.join(os.tmpdir(), "otterdive-latest-formats-"));
  const generate = () => generateLatestJson({
    assetsDir, repository: otterDiveReleaseRepository, releaseTag: "v0.1.3", version: "0.1.3",
  });
  try {
    for (const file of Object.values(packages)) {
      await writeFile(path.join(assetsDir, file), "bundle");
      await writeFile(path.join(assetsDir, `${file}.sig`), "signature");
    }
    for (const target of ["linux-x86_64-deb", "linux-x86_64-rpm", "windows-x86_64-msi"]) {
      const file = path.join(assetsDir, packages[target]);
      await rm(file);
      await assert.rejects(generate, new RegExp(`缺少 ${target} 更新产物`));
      await writeFile(file, "bundle");
      await writeFile(`${file}.sig`, " \n");
      await assert.rejects(generate, /更新签名为空/);
      await writeFile(`${file}.sig`, "signature");
    }
    await assert.rejects(readFile(path.join(assetsDir, "latest.json")), { code: "ENOENT" });
  } finally {
    await rm(assetsDir, { recursive: true, force: true });
  }
});

test("缺少签名时拒绝生成更新清单", async () => {
  const assetsDir = await mkdtemp(path.join(os.tmpdir(), "otterdive-latest-json-missing-"));
  try {
    await writeFile(path.join(assetsDir, "OtterDive_0.1.3_x64-setup-windows-x64.exe"), "bundle");
    await assert.rejects(
      generateLatestJson({
        assetsDir,
        repository: otterDiveReleaseRepository,
        releaseTag: "v0.1.3",
        version: "0.1.3",
      }),
      /缺少更新签名/,
    );
  } finally {
    await rm(assetsDir, { recursive: true, force: true });
  }
});
