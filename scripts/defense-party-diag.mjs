// 夜晚守城「到底幾個人真的上場」診斷：把玩家現有存檔載入測試瀏覽器，
// 只用公開 UI（提早入夜）開一場，逐秒讀父頁 __defenseDiag 與 RO iframe 的 __roDebug。
import { createRequire } from 'node:module';
// v842：原本 createRequire 寫死雲主機的預裝路徑 /opt/vm/preinstall/...，
// GitHub Actions runner 上沒有這個目錄 → require('playwright') 失敗 → 腳本走
// skipped 分支 → smoke 的 squadSupport / checks 斷言失敗（CI 連續紅燈）。
// 改成「專案 node_modules 優先，雲主機全域路徑後備」。
const require = createRequire(path.join(root, 'package.json'));
const { chromium } = require('playwright');
import fs from 'node:fs';

const save = fs.readFileSync('/tmp/player_save.json', 'utf8');
const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(([s]) => {
  try { localStorage.setItem('prism-home-save-v1', s); localStorage.removeItem('prism-home-backup-v1'); } catch (e) {}
}, [save]);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('page:' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console:' + m.text().slice(0, 160)); });
await page.goto('http://127.0.0.1:4180/prototype/index.html?e2ePublic=1&cb=' + Date.now(), { waitUntil: 'load' });
await page.waitForTimeout(4000);

const day = await page.evaluate(() => (document.body.innerText.match(/第 \d+ 天/) || ['?'])[0]);
const hint = await page.evaluate(() => (document.getElementById('earlyNightHint')?.innerText || '').replace(/\n/g, ' ').slice(0, 160));
console.log('DAY', day, '| HINT', hint);

const ok = await page.evaluate(() => {
  const b = document.getElementById('earlyNight');
  if (!b || b.disabled) return 'no-night-btn';
  b.click();
  return 'night-started';
});
console.log('START', ok);

for (let i = 0; i < 12; i += 1) {
  await page.waitForTimeout(1200);
  const snap = await page.evaluate(() => {
    const diag = typeof window.__defenseDiag === 'function' ? window.__defenseDiag() : null;
    let child = null;
    const f = document.getElementById('defenseBattleIframe');
    try { child = f && f.contentWindow && typeof f.contentWindow.__roDebug === 'function' ? f.contentWindow.__roDebug() : 'no-debug'; } catch (e) { child = 'err:' + e.message; }
    return { diag, child };
  });
  const d = snap.diag || {};
  const c = snap.child && typeof snap.child === 'object' ? snap.child : { raw: snap.child };
  console.log(i,
    'active', d.snapshotActive, 'enemy', d.enemyUnits,
    '| player', d.snapshotPlayer,
    '| party', JSON.stringify(d.snapshotParty || []),
    '| battle', JSON.stringify(d.battleDefenders || []),
    '| iframe', c.raw || `p hp ${c.player?.hp}/${c.player?.maxHp} party ${(c.party || []).map(p => `${p.uid}:${p.hp}/${p.maxHp}`).join(',')} mobs ${c.monstersAlive}`);
}
console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
await browser.close();
