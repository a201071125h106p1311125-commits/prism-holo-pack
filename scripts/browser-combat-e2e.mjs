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
  mode: 'browser-combat-e2e',
  skipped: false,
  settled: false,
  publicActionsUsed: ['confirm-name', 'open-roster', 'world', 'open-bag', 'equip', 'socket-ui', 'insert-socket', 'switch-page', 'world-start'],
  adminActionsClicked: [],
  consoleErrors: [],
  pageErrors: [],
  messageSummary: { incomingTypes: [], outgoingTypes: [], incomingCount: 0, outgoingCount: 0 },
  canvas: null,
  errorBanner: '',
  version: '',
  reportText: '',
  outcome: 'pending',
  battleScope: 'regular-zone',
  finalBossRoVerified: false,
  movementStates: [],
  frameBridgeLog: [],
  combatStats: null,
  novicePressure: null,
  caveat: '瀏覽器 E2E 只透過公開 UI 操作；它驗證 iframe 載入、requestAnimationFrame 畫面、完整結算、傷害/擊殺/藥水/技能與走位/目標切換橋接，不直接讀寫 clearedZones、finalBosses、endingDone，也不呼叫管理員入口。一般區戰敗會記錄為新手 RNG 撤退壓力，不視為流程 E2E 失敗。'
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
const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });

context.on('pageerror', error => report.pageErrors.push(String(error && error.stack || error)));
context.on('console', message => {
  if (message.type() === 'error') {
    report.consoleErrors.push({ text: message.text(), location: message.location() });
  }
});

await context.addInitScript(() => {
  window.__roMessages = [];
  const originalPostMessage = window.postMessage.bind(window);
  window.postMessage = (message, targetOrigin, transfer) => {
    let snapshot = message;
    try { snapshot = JSON.parse(JSON.stringify(message)); } catch { snapshot = { nonSerializable: true }; }
    window.__roMessages.push({ at: Date.now(), message: snapshot });
    return originalPostMessage(message, targetOrigin, transfer);
  };
});

const page = await context.newPage();

try {
  await page.goto(`http://127.0.0.1:${port}/prototype/index.html?fresh=1`, { waitUntil: 'load', timeout: 10000 });

  await page.waitForSelector('#playerNameInput', { timeout: 5000 });
  await page.fill('#playerNameInput', 'Browser旅人');
  await page.click('[data-action="confirm-name"]');

  await page.evaluate(() => document.querySelector('[data-action="open-roster"]')?.click());
  await page.waitForFunction(() => document.querySelector('[data-action="world"]:not([disabled])'), { timeout: 5000 });
  report.worldButtons = await page.evaluate(() => [...document.querySelectorAll('[data-action="world"]')].map(button => ({
    id: button.dataset.id,
    disabled: button.disabled,
    visible: Boolean(button.offsetWidth || button.offsetHeight),
    hiddenAncestor: button.closest('.hidden')?.className || ''
  })));
  const worldClicked = await page.evaluate(() => {
    const button = [...document.querySelectorAll('[data-action="world"]')].find(item => !item.disabled && (item.offsetWidth || item.offsetHeight))
      || [...document.querySelectorAll('[data-action="world"]')].find(item => !item.disabled);
    if (!button) return false;
    button.click();
    return true;
  });
  if (!worldClicked) throw new Error('找不到大世界指派按鈕');

  await page.evaluate(() => document.querySelector('[data-action="open-bag"]')?.click());
  for (let slot = 0; slot < 3; slot += 1) {
    const equipped = await page.evaluate(() => {
      const button = document.querySelector('[data-action="equip"]:not([disabled])');
      if (!button) return false;
      button.click();
      return true;
    });
    if (!equipped) break;
    await page.waitForTimeout(80);
  }
  const socketOpened = await page.evaluate(() => {
    const button = document.querySelector('[data-action="socket-ui"]:not([disabled])');
    if (!button) return false;
    button.click();
    return true;
  });
  if (socketOpened) {
    await page.waitForSelector('[data-action="insert-socket"]:not([disabled])', { timeout: 2000 }).catch(() => {});
    await page.evaluate(() => document.querySelector('[data-action="insert-socket"]:not([disabled])')?.click());
  }
  await page.evaluate(() => document.querySelector('#modalClose')?.click());

  await page.evaluate(() => document.querySelector('[data-action="switch-page"][data-page="world"]')?.click());
  await page.waitForFunction(() => !document.getElementById('worldStart')?.disabled, { timeout: 5000 });
  await page.evaluate(() => document.getElementById('worldStart')?.click());

  const candidateFrames = page.frames().filter(frame => frame.url().includes('ro-auto-hunt.html'));
  report.frames = [];
  let worldFrame = null;
  for (const frame of candidateFrames) {
    const matchesWorldFrame = await frame.evaluate(() => window.top.document.getElementById('roBattleIframe').contentWindow === window).catch(() => false);
    const canvasInfo = await frame.evaluate(() => {
      const canvas = document.getElementById('game');
      return canvas ? { width: canvas.width, height: canvas.height } : null;
    }).catch(error => String(error));
    report.frames.push({ matchesWorldFrame, canvas: canvasInfo });
    if (matchesWorldFrame) worldFrame = frame;
  }
  worldFrame = worldFrame || candidateFrames[1] || candidateFrames[0];
  if (!worldFrame) throw new Error('找不到大世界戰鬥 iframe');
  await worldFrame.waitForFunction(() => Boolean(document.getElementById('game')), { timeout: 5000 });

  await page.waitForFunction(() => Array.isArray(window.__roMessages) && window.__roMessages.some(item => item.message && item.message.type === 'ro:ready'), { timeout: 5000 });

  await page.waitForFunction(() => Array.isArray(window.__roMessages) && window.__roMessages.some(item => item.message && ['ro:enemyDamage', 'ro:playerDamage'].includes(item.message.type)), { timeout: 20000 });

  report.canvas = await worldFrame.evaluate(() => {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let nonBlank = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] || pixels[i + 1] || pixels[i + 2]) nonBlank += 1;
    }
    return { width: canvas.width, height: canvas.height, nonBlankPixels: nonBlank };
  });

  report.errorBanner = await worldFrame.evaluate(() => document.getElementById('errorBanner')?.textContent || '').catch(() => '');
  report.version = await page.locator('#appVersion').innerText().then(text => text.trim()).catch(() => '');

  const settlementDeadline = Date.now() + 180000;
  while (Date.now() < settlementDeadline) {
    await page.evaluate(() => {
      document.querySelectorAll('[data-action="world-skill"]:not([disabled])').forEach(button => button.click());
    });
    const movementState = await worldFrame.evaluate(() => document.getElementById('stateBadge')?.textContent || '')
      .then(text => String(text).replace(/^狀態：/, '').trim())
      .catch(() => '');
    if (movementState && report.movementStates.at(-1)?.state !== movementState) {
      report.movementStates.push({ at: Date.now(), state: movementState });
    }
    await page.waitForTimeout(2000);
    report.reportText = await page.locator('#worldReport').innerText().then(text => text.trim()).catch(() => '');
    report.outcome = report.reportText.includes('擊退') ? 'victory'
      : report.reportText.includes('撤退') ? 'defeat' : 'pending';
    report.settled = report.outcome !== 'pending';
    if (report.settled) break;
  }

  report.bridgeLog = await page.evaluate(() => (window.__roMessages || []).map(item => ({
    at: item.at,
    type: item.message?.type,
    eid: item.message?.eid ?? null,
    uid: item.message?.uid ?? null,
    targetEid: item.message?.eid ?? item.message?.targetEid ?? null,
    state: item.message?.state ?? null,
    amount: Number(item.message?.amount || 0),
    hp: Number(item.message?.hp || 0),
    miss: Boolean(item.message?.miss),
    crit: Boolean(item.message?.crit),
    statuses: Array.isArray(item.message?.statuses) ? item.message.statuses.length : 0
  })));
  report.frameBridgeLog = await worldFrame.evaluate(() => (window.__roMessages || []).map(item => ({
    at: item.at,
    type: item.message?.type,
    uid: item.message?.uid ?? null,
    targetEid: item.message?.eid ?? item.message?.targetEid ?? null
  }))).catch(() => []);

  const combatEvents = report.bridgeLog.filter(item => [
    'ro:enemyDamage', 'ro:enemyDead', 'ro:playerDamage', 'ro:potion',
    'ro:playerSkill', 'ro:lootPickup', 'ro:lootDone'
  ].includes(item.type));
  const enemyDamageEvents = combatEvents.filter(item => item.type === 'ro:enemyDamage');
  const playerDamageEvents = combatEvents.filter(item => item.type === 'ro:playerDamage');
  const requestSkillEvents = report.frameBridgeLog.filter(item => item.type === 'ro:requestSkill');
  const firstCombatAt = combatEvents[0]?.at || null;
  const lastCombatAt = combatEvents[combatEvents.length - 1]?.at || null;
  report.combatStats = {
    durationMs: firstCombatAt && lastCombatAt ? Math.max(0, lastCombatAt - firstCombatAt) : 0,
    enemyKills: new Set(combatEvents.filter(item => item.type === 'ro:enemyDead').map(item => String(item.eid))).size,
    enemyDamageEvents: enemyDamageEvents.length,
    enemyDamageTotal: enemyDamageEvents.filter(item => !item.miss).reduce((sum, item) => sum + item.amount, 0),
    enemyCrits: enemyDamageEvents.filter(item => item.crit).length,
    enemyMisses: enemyDamageEvents.filter(item => item.miss).length,
    playerDamageEvents: playerDamageEvents.length,
    playerDamageTotal: playerDamageEvents.reduce((sum, item) => sum + item.amount, 0),
    playerFinalHp: playerDamageEvents.length ? playerDamageEvents[playerDamageEvents.length - 1].hp : null,
    potionEvents: combatEvents.filter(item => item.type === 'ro:potion').length,
    lootPickups: combatEvents.filter(item => item.type === 'ro:lootPickup').length,
    lootDone: combatEvents.filter(item => item.type === 'ro:lootDone').length,
    skillEvents: combatEvents.filter(item => item.type === 'ro:playerSkill').length,
    requestSkillEvents: requestSkillEvents.length,
    movementStateChanges: report.movementStates.length,
    combatStateEvents: report.bridgeLog.filter(item => item.type === 'ro:combatState').length,
    targetSwitches: report.bridgeLog.filter(item => item.type === 'ro:combatState').reduce((switches, item, index, arr) => {
      if (!index || item.targetEid == null || arr[index - 1].targetEid == null) return switches;
      return switches + (String(item.targetEid) !== String(arr[index - 1].targetEid) ? 1 : 0);
    }, 0),
    defeated: report.outcome === 'defeat'
  };
  report.novicePressure = {
    realCombatObserved: report.settled,
    outcome: report.outcome,
    settled: report.settled,
    retreatRecorded: report.outcome === 'defeat',
    flowOnly: false,
    note: '一般區首場是真實 iframe 戰鬥；撤退只代表該次 RNG 承傷壓力過高，不代表公開流程 E2E 失敗。'
  };

  const messageSummary = await page.evaluate(() => {
    const incoming = (window.__roMessages || []).map(item => item.message && item.message.type).filter(Boolean);
    const frame = document.getElementById('roBattleIframe')?.contentWindow;
    const outgoing = Array.isArray(frame?.__roMessages)
      ? frame.__roMessages.map(item => item.message && item.message.type).filter(Boolean)
      : [];
    return {
      incomingTypes: [...new Set(incoming)],
      outgoingTypes: [...new Set(outgoing)],
      incomingCount: incoming.length,
      outgoingCount: outgoing.length
    };
  });
  report.messageSummary = messageSummary;

  const knownConsoleError = entry => /favicon\.ico|identitytoolkit\.googleapis|ERR_TUNNEL_CONNECTION_FAILED|ERR_NETWORK/i.test(`${entry.text || ''} ${entry.location?.url || ''}`);
  const unexpectedConsoleErrors = report.consoleErrors.filter(entry => !knownConsoleError(entry));
  report.consoleErrors = report.consoleErrors.filter(knownConsoleError);
  report.ignoredConsoleErrors = unexpectedConsoleErrors;

  const checks = {
    introCompleted: await page.locator('#playerNameInput').count() === 0,
    iframeLoaded: Boolean(worldFrame),
    readyBridgeSeen: messageSummary.incomingTypes.includes('ro:ready'),
    damageBridgeSeen: messageSummary.incomingTypes.some(type => ['ro:enemyDamage', 'ro:playerDamage'].includes(type)),
    snapshotSent: messageSummary.outgoingTypes.includes('ro:snapshot'),
    canvasReady: Boolean(report.canvas && report.canvas.width > 0 && report.canvas.height > 0),
    noIframeErrorBanner: report.errorBanner === '',
    noPageErrors: report.pageErrors.length === 0,
    noUnexpectedConsoleErrors: unexpectedConsoleErrors.length === 0,
    combatActive: messageSummary.incomingCount > 0,
    settled: report.settled,
    outcomeRecorded: ['victory', 'defeat'].includes(report.outcome),
    enemyKillsRecorded: report.combatStats.enemyKills > 0,
    enemyDamageRecorded: report.combatStats.enemyDamageEvents > 0,
    lootSettled: report.combatStats.lootDone > 0,
    movementStatesRecorded: report.combatStats.movementStateChanges > 0
  };

  report.checks = checks;
  if (!Object.values(checks).every(Boolean)) {
    console.log(JSON.stringify(report, null, 2));
    throw new Error(`瀏覽器戰鬥 E2E 檢查失敗：${JSON.stringify(checks)}`);
  }
} finally {
  await browser.close();
  server.close();
}

console.log(JSON.stringify(report, null, 2));
