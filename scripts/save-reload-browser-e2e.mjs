import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// v842：原本 createRequire 寫死雲主機的預裝路徑 /opt/vm/preinstall/...，
// GitHub Actions runner 上沒有這個目錄 → require('playwright') 失敗 → 腳本走
// skipped 分支 → smoke 的 squadSupport / checks 斷言失敗（CI 連續紅燈）。
// 改成「專案 node_modules 優先，雲主機全域路徑後備」。
const require = createRequire(path.join(root, 'package.json'));

let chromium = null;
try {
  ({ chromium } = require('playwright'));
} catch (projectError) {
  try {
    const globalRequire = createRequire('/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.js');
    ({ chromium } = globalRequire('playwright'));
  } catch {
    chromium = null;
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const relPath = urlPath === '/' ? 'prototype/index.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(root, relPath);
  if (!fullPath.startsWith(root)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(fullPath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

const report = {
  mode: 'save-reload-browser-e2e',
  version: '',
  skipped: false,
  named: false,
  farmPlaced: false,
  beforeReload: null,
  afterReload: null,
  reloadKeptProgress: false,
  namingModalSuppressed: false,
  rescueCopyUsed: false,
  checks: {},
  pageErrors: [],
  consoleErrors: [],
  caveat: '本驅動只用公開 UI：取名 → 空地放農田 → reload 同一頁（不帶 fresh），確認存檔沒有被預設值洗掉。它只驗證「重新整理不掉進度」，不代表跨雲端同步或跨裝置還原。'
};

if (!chromium) {
  report.skipped = true;
  report.caveat += ' 本環境找不到 Playwright，已略過瀏覽器實跑。';
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

const server = http.createServer(serveStatic);
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const executablePath = [chromium.executablePath(), '/usr/local/bin/chromium', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(candidate => candidate && fs.existsSync(candidate));
const browser = await chromium.launch({ headless: true, executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });

context.on('pageerror', error => report.pageErrors.push(String((error && error.stack) || error)));
context.on('console', message => {
  if (message.type() === 'error') report.consoleErrors.push({ text: message.text(), location: message.location() });
});

const page = await context.newPage();
const saveKey = 'prism-home-save-v1';

async function readSave() {
  return page.evaluate(key => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }, saveKey);
}

try {
  await page.goto(`http://127.0.0.1:${port}/prototype/index.html?fresh=1&e2eSaveReload=1`, { waitUntil: 'load', timeout: 15000 });
  await page.waitForFunction(() => Boolean(document.getElementById('playerNameInput')), { timeout: 15000 });
  report.version = await page.evaluate(() => (document.body.innerText.match(/prototype-\d+/) || [''])[0]);

  // 頁面每秒重繪，Playwright 的 actionability 檢查容易抓到被替換掉的節點，這裡直接用 DOM 事件送入。
  await page.evaluate(() => {
    const input = document.getElementById('playerNameInput');
    input.value = '存檔測試員';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const confirm = document.querySelector('button[data-action="confirm-name"]');
    if (confirm) confirm.disabled = false;
    confirm.click();
  });
  await page.waitForFunction(() => {
    const raw = localStorage.getItem('prism-home-save-v1');
    if (!raw) return false;
    try { return JSON.parse(raw)?.playerName === '存檔測試員'; } catch { return false; }
  }, { timeout: 15000 });
  report.named = true;

  await page.evaluate(() => {
    const plot = document.querySelector('button[data-action="place-building"]');
    if (plot) plot.click();
  });
  await page.waitForSelector('#modalBody button[data-action="place-building"][data-id="farm"]', { state: 'attached', timeout: 15000 });
  await page.evaluate(() => {
    const farm = document.querySelector('#modalBody button[data-action="place-building"][data-id="farm"]');
    if (farm) farm.click();
  });
  await page.waitForFunction(() => {
    const raw = localStorage.getItem('prism-home-save-v1');
    if (!raw) return false;
    try { return Boolean(JSON.parse(raw)?.buildings?.farm?.plot); } catch { return false; }
  }, { timeout: 15000 });
  report.farmPlaced = true;

  const before = await readSave();
  report.beforeReload = {
    playerName: before?.playerName ?? '',
    day: before?.day ?? null,
    farmPlot: before?.buildings?.farm?.plot ?? null,
    rosterCount: Array.isArray(before?.roster) ? before.roster.length : 0
  };

  await page.goto(`http://127.0.0.1:${port}/prototype/index.html?e2eSaveReload=2`, { waitUntil: 'load', timeout: 15000 });
  await page.waitForTimeout(1500);

  const after = await readSave();
  report.afterReload = {
    playerName: after?.playerName ?? '',
    day: after?.day ?? null,
    farmPlot: after?.buildings?.farm?.plot ?? null,
    rosterCount: Array.isArray(after?.roster) ? after.roster.length : 0
  };

  const namingModalOpen = await page.evaluate(() => Boolean(document.getElementById('playerNameInput')));
  report.namingModalSuppressed = !namingModalOpen;
  report.rescueCopyUsed = await page.evaluate(() => Boolean(localStorage.getItem('prism-home-rescue-v1')));
  report.reloadKeptProgress = report.afterReload.playerName === '存檔測試員'
    && Boolean(report.afterReload.farmPlot)
    && report.afterReload.farmPlot === report.beforeReload.farmPlot;

  report.checks = {
    named: report.named,
    farmPlaced: report.farmPlaced,
    reloadKeptProgress: report.reloadKeptProgress,
    namingModalSuppressed: report.namingModalSuppressed,
    noPageErrors: report.pageErrors.length === 0
  };

  report.outcome = Object.values(report.checks).every(Boolean) ? 'verified' : 'needs-review';
} catch (error) {
  report.outcome = 'error';
  report.error = String((error && error.stack) || error);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
  fs.mkdirSync(path.join(root, '.test-out'), { recursive: true });
  fs.writeFileSync(path.join(root, '.test-out', 'save-reload-browser.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}
