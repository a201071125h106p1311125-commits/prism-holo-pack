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
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fullPath).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

const report = {
  mode: 'browser-gacha-e2e',
  skipped: false,
  publicActionsUsed: ['confirm-name', 'switch-page', 'preview-ten', 'gacha-skip', 'reveal-all-result-cards', 'close-gacha-focus', 'data-close', 'recruit'],
  adminActionsClicked: [],
  consoleErrors: [],
  pageErrors: [],
  version: '',
  cardCount: 0,
  flippedCount: 0,
  focusVisible: false,
  recruitTenDisabled: false,
  realSingleOpened: false,
  realSingleResultCards: 0,
  caveat: '瀏覽器 E2E 只透過公開 UI 操作：先驗證十連特效預覽，再用初始資源走一次單次公開召喚；它不直接讀寫召喚結果、存檔或管理員狀態。'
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

context.on('pageerror', error => report.pageErrors.push(String(error && error.stack || error)));
context.on('console', message => {
  if (message.type() === 'error') report.consoleErrors.push({ text: message.text(), location: message.location() });
});

const page = await context.newPage();

try {
  await page.goto(`http://127.0.0.1:${port}/prototype/index.html?fresh=1&e2ePublic=1`, { waitUntil: 'load', timeout: 10000 });
  await page.waitForSelector('#playerNameInput', { timeout: 5000 });
  await page.fill('#playerNameInput', 'Gacha旅人');
  await page.click('[data-action="confirm-name"]');
  report.version = await page.evaluate(() => window.__e2ePublicFlow?.APP_VERSION || '');

  await page.evaluate(() => document.querySelector('[data-action="switch-page"][data-page="gacha"]')?.click());
  await page.waitForSelector('[data-action="preview-ten"]', { timeout: 5000 });

  report.recruitTenDisabled = await page.evaluate(() => {
    const button = document.querySelector('[data-action="recruit-ten"]');
    return Boolean(button && button.disabled);
  });

  await page.evaluate(() => document.querySelector('[data-action="preview-ten"]')?.click());
  await page.waitForFunction(() => !document.getElementById('gachaFxOverlay').classList.contains('hidden'), { timeout: 5000 });

  await page.evaluate(() => document.querySelector('[data-action="gacha-skip"]')?.click());
  await page.waitForFunction(() => document.getElementById('modalBackdrop') && !document.getElementById('modalBackdrop').classList.contains('hidden'), { timeout: 8000 });

  await page.waitForFunction(() => document.querySelectorAll('.recruit-result-card[data-index]').length === 10, { timeout: 5000 });
  await page.evaluate(() => document.querySelector('[data-action="reveal-all-result-cards"]')?.click());
  await page.waitForFunction(() => document.querySelectorAll('.recruit-result-card.flipped').length === 10, { timeout: 5000 });

  report.cardCount = await page.evaluate(() => document.querySelectorAll('.recruit-result-card[data-index]').length);
  report.flippedCount = await page.evaluate(() => document.querySelectorAll('.recruit-result-card.flipped').length);

  await page.waitForFunction(() => !document.getElementById('gachaFocusOverlay').classList.contains('hidden'), { timeout: 5000 });
  report.focusVisible = true;
  await page.evaluate(() => document.querySelector('[data-action="close-gacha-focus"]')?.click());
  await page.waitForFunction(() => document.getElementById('gachaFocusOverlay').classList.contains('hidden'), { timeout: 3000 });

  await page.evaluate(() => document.querySelector('.recruit-result-modal [data-close], [data-close]')?.click());
  await page.waitForFunction(() => document.getElementById('modalBackdrop').classList.contains('hidden'), { timeout: 3000 });

  await page.evaluate(() => document.querySelector('[data-action="recruit"]')?.click());
  await page.waitForFunction(() => !document.getElementById('gachaFxOverlay').classList.contains('hidden'), { timeout: 5000 });
  await page.evaluate(() => document.querySelector('[data-action="gacha-skip"]')?.click());
  await page.waitForFunction(() => document.getElementById('modalBackdrop') && !document.getElementById('modalBackdrop').classList.contains('hidden'), { timeout: 8000 });
  report.realSingleOpened = true;
  report.realSingleResultCards = await page.evaluate(() => document.querySelectorAll('.recruit-result-card[data-index]').length);

  const knownConsoleError = entry => /favicon\.ico|identitytoolkit\.googleapis|ERR_TUNNEL_CONNECTION_FAILED|ERR_NETWORK/i.test(`${entry.text || ''} ${entry.location?.url || ''}`);
  const unexpectedConsoleErrors = report.consoleErrors.filter(entry => !knownConsoleError(entry));
  report.consoleErrors = report.consoleErrors.filter(knownConsoleError);
  report.ignoredConsoleErrors = unexpectedConsoleErrors;

  const checks = {
    introCompleted: await page.locator('#playerNameInput').count() === 0,
    gachaPreviewClicked: report.cardCount === 10,
    tenCardsFlipped: report.flippedCount === 10,
    highFocusOpenedAndClosed: report.focusVisible,
    recruitTenAffordanceLocked: report.recruitTenDisabled,
    realSinglePublicSummon: report.realSingleOpened,
    noPageErrors: report.pageErrors.length === 0,
    noUnexpectedConsoleErrors: unexpectedConsoleErrors.length === 0
  };

  report.checks = checks;
  if (!Object.values(checks).every(Boolean)) {
    console.log(JSON.stringify(report, null, 2));
    throw new Error(`瀏覽器召喚 E2E 檢查失敗：${JSON.stringify(checks)}`);
  }
} finally {
  await browser.close();
  server.close();
}

console.log(JSON.stringify(report, null, 2));
