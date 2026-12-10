// Run with the path to a desktop VS Code executable. Only the isolated workbench is captured.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { setTimeout: pause } = require("node:timers/promises");

async function capture(executable) {
  if (!executable) throw new Error("usage: node scripts/capture-vscode.cjs <Code executable>");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "svg-workbench-"));
  const examples = path.resolve("extension/examples");
  const images = path.resolve("doc/images");
  fs.mkdirSync(images, { recursive: true });
  fs.mkdirSync(path.join(profile, "User"), { recursive: true });
  fs.writeFileSync(path.join(profile, "User/settings.json"), JSON.stringify({
    "workbench.startupEditor": "none", "workbench.tips.enabled": false,
    "workbench.editorAssociations": { "*.svg": "default" }, "chat.disableAIFeatures": true,
    "telemetry.telemetryLevel": "off", "git.enabled": false, "extensions.autoCheckUpdates": false,
    "window.restoreWindows": "none", "update.mode": "none", "outline.collapseItems": "alwaysExpand",
  }));
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  env.VSCODE_PORTABLE = path.dirname(profile) === os.tmpdir() ? path.join(profile, "portable") : undefined;
  fs.mkdirSync(env.VSCODE_PORTABLE, { recursive: true });
  const portableData = path.join(env.VSCODE_PORTABLE, "user-data");
  fs.mkdirSync(portableData, { recursive: true });
  fs.cpSync(path.join(profile, "User"), path.join(portableData, "User"), { recursive: true });
  const child = spawn(executable, ["--user-data-dir=" + profile, "--extensions-dir=" + path.join(profile, "extensions"),
    "--extensionDevelopmentPath=" + path.resolve("extension"), "--remote-debugging-address=127.0.0.1",
    "--remote-debugging-port=0", "--disable-workspace-trust", "--skip-welcome", "--skip-release-notes",
    "--locale=en", "--new-window", examples], { env, windowsHide: true, stdio: "ignore" });
  let browser;
  try {
    const candidates = [profile, portableData].map(dir => path.join(dir, "DevToolsActivePort"));
    let portFile;
    for (let i = 0; i < 120 && !portFile; i++) {
      portFile = candidates.find(file => fs.existsSync(file));
      if (!portFile) await pause(250);
    }
    if (!portFile) throw new Error("No test workbench endpoint in " + profile);
    browser = await chromium.connectOverCDP("http://127.0.0.1:" + fs.readFileSync(portFile, "utf8").split("\n")[0]);
    const context = browser.contexts()[0];
    let page;
    for (let i = 0; i < 100 && !page; i++) {
      page = context.pages().find(p => p.url().includes("workbench"));
      if (!page) await pause(250);
    }
    assert.ok(page, "workbench opened");
    page.setDefaultTimeout(12000);
    const header = page.locator(".pane-header").filter({ hasText: /^Outline$/i }).first();
    const open = async filename => {
      await page.keyboard.press("Control+p");
      await page.locator(".quick-input-widget input").fill(filename);
      await page.locator(".quick-input-list .monaco-list-row").filter({ hasText: path.basename(filename) }).first().waitFor();
      await page.keyboard.press("Enter");
    };
    await page.locator(".monaco-workbench").waitFor();
    await page.keyboard.press("Control+Shift+e");
    await open("outline.json");
    if ((await header.getAttribute("aria-expanded")) !== "true") await header.click();
    const outline = page.locator(".outline-tree");
    await outline.getByText("flow", { exact: true }).first().waitFor();
    console.log("Observed built-in JSON Outline for outline.json.");
    await open("example.svg");
    const rectangle = outline.getByText("rect#start", { exact: true }).first();
    await rectangle.waitFor();
    const file = page.locator(".explorer-folders-view .monaco-list-row").filter({ hasText: "example.svg" }).first();
    await file.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll(".explorer-folders-view .monaco-list-row")].some(row =>
      row.textContent.includes("example.svg") && [...row.querySelectorAll("*")].some(element =>
        ["::before", "::after"].some(pseudo => getComputedStyle(element, pseudo).content.includes("[]")))));
    await page.screenshot({ path: path.join(images, "vscode-svg-badge.png") });
    await rectangle.click();
    await page.getByText(/Ln 3, Col/).first().waitFor();
    await page.screenshot({ path: path.join(images, "vscode-svg-outline.png") });
    console.log("Captured native decoration, hierarchy and line 3 navigation.");
  } finally {
    if (browser) await browser.close();
    child.kill();
  }
}
capture(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
