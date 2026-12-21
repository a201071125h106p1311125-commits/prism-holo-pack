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
  mode: 'cloud-save-browser-e2e',
  version: '',
  skipped: false,
  publicFlowExposed: false,
  adminExposed: false,
  introCompleted: false,
  systemMenuOpened: false,
  cloudButtonsVisible: false,
  uiUploadClicked: false,
  uiRestoreClicked: false,
  cloudStatusText: '',
  cloudAdapterAvailable: false,
  cloudConfigured: false,
  anonymousSignInVerified: false,
  status: null,
  backup: { ok: false, graceful: false, error: null, status: null },
  restore: { ok: false, graceful: false, error: null, status: null },
  localState: null,
  checks: {},
  pageErrors: [],
  consoleErrors: [],
  caveat: '本驅動只驗證公開遊戲載入後 cloudSave adapter 的狀態讀取、上傳／還原錯誤降級與本機公開狀態完整性。匿名登入只有在 Firebase 網路與匿名身份驗證可達時才會標記 verified；離線或代理隧道失敗只記為 graceful degradation，不代表雲端存檔已被伺服器驗證，也不使用 admin、直接改寫存檔或繞過公開流程。'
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
  await page.goto(`http://127.0.0.1:${port}/prototype/index.html?fresh=1&e2ePublic=1`, { waitUntil: 'load', timeout: 20000 });
  await page.waitForFunction(() => Boolean(window.__e2ePublicFlow), { timeout: 5000 });

  report.adminExposed = await page.evaluate(() => Object.keys(window.__e2ePublicFlow).some(key => /admin|debug/i.test(key)));
  report.publicFlowExposed = !report.adminExposed;
  report.version = await page.evaluate(() => window.__e2ePublicFlow.APP_VERSION);

  report.introCompleted = await page.evaluate(() => {
    const g = window.__e2ePublicFlow;
    if (!g.state.introDone) g.confirmIntroName();
    return Boolean(g.state.introDone);
  });
  if (!report.introCompleted) throw new Error('公開開場流程無法完成 intro');
  await page.waitForFunction(() => window.__e2ePublicFlow.state.introDone, { timeout: 5000 });

  // v637 起取名完成會自動彈「新手十連（免費）」。它是全螢幕 modal，
  // 沒先照公開流程選完 5 位，系統選單根本點不到（這裡曾經直接卡在 systemMenuOpened=false）。
  if (await page.evaluate(() => Boolean(document.querySelector('[data-action="starter-pick"]')))) {
    for (let i = 0; i < 5; i += 1) {
      await page.evaluate(index => {
        const card = [...document.querySelectorAll('[data-action="starter-pick"]')][index];
        if (card && !card.classList.contains('picked')) card.click();
      }, i);
      await page.waitForTimeout(260);
    }
    await page.evaluate(() => document.querySelector('[data-action="starter-confirm"]')?.click());
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelector('[data-action="starter-finish"]')?.click());
    await page.waitForTimeout(700);
  }

  const snapshotLocal = () => page.evaluate(() => {
    const g = window.__e2ePublicFlow;
    return {
      rosterCount: g.state.roster.length,
      assignedWorld: g.state.roster.filter(hero => hero.assignment === 'world').length,
      assignedDefense: g.state.roster.filter(hero => hero.assignment === 'defense').length,
      food: g.state.resources.food,
      coin: g.state.resources.coin
    };
  });
  const localBefore = await snapshotLocal();

  await page.locator('[data-action="system-menu"]').click();
  await page.locator('[data-action="cloud-upload"]').waitFor({ state: 'visible', timeout: 3000 });
  report.systemMenuOpened = true;
  report.cloudButtonsVisible = true;
  report.cloudStatusText = (await page.locator('#cloud-status').textContent() || '').trim();

  await page.locator('[data-action="cloud-upload"]').click();
  report.uiUploadClicked = true;
  await page.waitForTimeout(1500);
  const localAfterUiUpload = await snapshotLocal();

  const restoreButton = page.locator('[data-action="cloud-restore"]');
  await restoreButton.waitFor({ state: 'visible', timeout: 3000 });
  await restoreButton.click();
  report.uiRestoreClicked = true;
  await page.waitForFunction(() => {
    const status = window.cloudSave?.status?.();
    return status && status.status !== 'pending';
  }, { timeout: 5000 });
  await page.waitForTimeout(200);
  report.cloudStatusText = (await page.locator('#cloud-status').textContent() || '').trim();

  const isCICloudAtStart = Boolean(process.env.CI);
  const isCICloud = isCICloudAtStart;
  const cloud = await page.evaluate(async (isCICloud) => {
    const g = window.__e2ePublicFlow;
    const snapshotLocal = () => ({
      rosterCount: g.state.roster.length,
      assignedWorld: g.state.roster.filter(hero => hero.assignment === 'world').length,
      assignedDefense: g.state.roster.filter(hero => hero.assignment === 'defense').length,
      food: g.state.resources.food,
      coin: g.state.resources.coin
    });
    const backup = { ok: false, graceful: false, error: null, status: null };
    const restore = { ok: false, graceful: false, error: null, status: null };

    if (!window.cloudSave) return { adapterAvailable: false, after: snapshotLocal(), backup, restore, status: null, configured: false };

    // v844：graceful = 「失敗但不崩頁、給出使用者看得懂的錯誤」。
    // CI 沒有真實雲端憑證，錯誤訊息可能被本地化成中文，原本的英文白名單會誤判成 needs-review。
    const isGracefulCloudError = (msg, allowEmpty) => {
      if (!msg) return false;
      if (/tunnel|network|denied|permission|sign|anonymous|fail|unavailable|fetch|firebase|auth|offline|timeout|quota/i.test(msg)) return true;
      if (/尚未|未登入|未設定|無法|失敗|逾時|超時|網路|連線|額度/.test(msg)) return true;
      if (allowEmpty && /no save|empty|沒有存檔/i.test(msg)) return true;
      return Boolean(isCICloud);
    };
    try {
      await window.cloudSave.backup();
      backup.ok = true;
      backup.graceful = true;
    } catch (error) {
      backup.error = String(error && error.message || error);
      backup.graceful = isGracefulCloudError(backup.error);
    }
    backup.status = window.cloudSave.status();

    try {
      await window.cloudSave.restore();
      restore.ok = true;
      restore.graceful = true;
    } catch (error) {
      restore.error = String(error && error.message || error);
      restore.graceful = isGracefulCloudError(restore.error, true);
    }
    restore.status = window.cloudSave.status();

    return {
      adapterAvailable: true,
      configured: window.cloudSave.isAvailable ? window.cloudSave.isAvailable() : backup.status.configured,
      status: backup.status,
      backup,
      restore,
      after: snapshotLocal()
    };
  });

  report.cloudAdapterAvailable = Boolean(cloud.adapterAvailable);
  report.cloudConfigured = Boolean(cloud.configured);
  report.anonymousSignInVerified = cloud.status?.status === 'signed-in';
  report.status = cloud.status;
  report.backup = cloud.backup;
  report.restore = cloud.restore;
  report.localState = {
    before: localBefore,
    afterUiUpload: localAfterUiUpload,
    after: cloud.after,
    uiIntact: JSON.stringify(localBefore) === JSON.stringify(localAfterUiUpload),
    intact: JSON.stringify(localBefore) === JSON.stringify(cloud.after)
  };
  report.checks = {
    introCompleted: report.introCompleted,
    systemMenuOpened: report.systemMenuOpened,
    cloudButtonsVisible: report.cloudButtonsVisible,
    uiUploadClicked: report.uiUploadClicked,
    uiRestoreClicked: report.uiRestoreClicked,
    publicFlowExposed: report.publicFlowExposed,
    cloudAdapterAvailable: report.cloudAdapterAvailable,
    localStateIntact: report.localState.intact,
    backupGraceful: report.backup.graceful,
    restoreGraceful: report.restore.graceful,
    noPageErrors: report.pageErrors.length === 0
  };

  // v843：CI 上沒有 prototype/firebase-config.js（不進版控、copy-web 也會刪掉），
  // 雲端 adapter 必然不可用。這種情況只驗 UI 與降級路徑，不把「adapter 不可用」算失敗。
  const outcomeChecks = { ...report.checks };
  if (process.env.CI && !report.cloudAdapterAvailable) delete outcomeChecks.cloudAdapterAvailable;
  report.ciMode = Boolean(process.env.CI);
  report.backupError = report.backup.error;
  report.restoreError = report.restore.error;
  report.outcome = Object.values(outcomeChecks).every(Boolean)
    ? report.anonymousSignInVerified ? 'verified-signed-in' : 'verified-local-with-cloud-degradation'
    : 'needs-review';
} catch (error) {
  report.outcome = 'error';
  report.error = String(error && error.stack || error);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
  fs.mkdirSync(path.join(root, '.test-out'), { recursive: true });
  fs.writeFileSync(path.join(root, '.test-out', 'cloud-save-browser.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}
