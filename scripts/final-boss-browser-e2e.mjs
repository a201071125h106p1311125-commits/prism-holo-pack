import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire('/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.js');

let chromium = null;
try {
  ({ chromium } = require('playwright'));
} catch {
  chromium = null;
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

const bossIndex = Math.max(0, Number(process.env.BOSS_INDEX || 0));
const report = {
  mode: 'final-boss-browser-e2e',
  bossIndex,
  version: '',
  skipped: false,
  settled: false,
  realBossRoVerified: false,
  publicFlowExposed: false,
  adminExposed: false,
  outcome: 'pending',
  battleScope: 'final-boss',
  consoleErrors: [],
  pageErrors: [],
  messageSummary: { incomingTypes: [], outgoingTypes: [], incomingCount: 0, outgoingCount: 0 },
  bossSnapshot: null,
  combatStats: null,
  combatReport: null,
  caveat: '本驅動只經過 URL 旗標暴露的公開流程函式推進一般區域；最終 Boss 戰不呼叫 settleWorld 代表勝利，等待 RO iframe 真實橋接到 idle 結算。'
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
  await page.goto(`http://127.0.0.1:${port}/prototype/index.html?fresh=1&e2ePublic=1&bossIndex=${bossIndex}`, { waitUntil: 'load', timeout: 10000 });
  await page.waitForFunction(() => Boolean(window.__e2ePublicFlow), { timeout: 5000 });

  const adminKeys = await page.evaluate(() => Object.keys(window.__e2ePublicFlow).some(key => /admin|debug/i.test(key)));
  report.adminExposed = adminKeys;
  report.publicFlowExposed = !adminKeys;
  report.version = await page.evaluate(() => window.__e2ePublicFlow.APP_VERSION);

  const prepared = await page.evaluate(async () => {
    const g = window.__e2ePublicFlow;
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const healAmount = hero => Number(g.heroStats(hero).heal || 0);

    const applyLoadout = () => {
      const combatHeroes = g.state.roster.filter(hero => !hero.injured && (hero.isPlayer || hero.starter || ['world', 'defense'].includes(hero.assignment)));
      ['weapon', 'armor', 'shield'].forEach(slot => {
        const candidates = g.state.equipment
          .filter(eq => eq.slot === slot && !eq.boundHero && !eq.locked)
          .sort((a, b) => Number(b.refine || 0) - Number(a.refine || 0));
        for (const hero of combatHeroes) {
          if (g.state.equipment.some(eq => eq.boundHero === hero.uid && eq.slot === slot)) continue;
          const eq = candidates.shift();
          if (eq) g.equipItem(eq.uid, hero.uid);
        }
      });
      g.state.socketCards.forEach(card => {
        if (card.boundEquip) return;
        const eq = g.state.equipment.find(item => item.boundHero && item.slot === card.slot && item.slots.includes(null));
        if (eq) g.insertSocket(card.uid, eq.uid);
      });
    };

    const applyProgression = () => {
      g.state.roster.forEach(hero => {
        if (hero.injured && g.state.resources.food >= 10) g.healHero(hero.uid);
        const promo = g.promotionState(hero);
        if (!promo.ready) return;
        g.promoteHero(hero.uid);
        if (hero.isPlayer && hero.job === 'traveler') g.chooseBranch(hero.uid, g.PROTAGONIST_BRANCHES[0]);
      });
      g.state.equipment.filter(eq => eq.boundHero).forEach(eq => {
        for (let i = 0; i < 10; i += 1) g.refineEquipment(eq.uid);
      });
      g.state.socketCards.slice().forEach(card => {
        for (let i = 0; i < 10; i += 1) g.upgradeSocketCard(card.uid);
      });
    };

    if (!g.state.introDone) g.confirmIntroName();
    const player = g.state.roster.find(hero => hero.isPlayer);
    const starter = g.state.roster.find(hero => hero.starter);
    if (!player || !starter) throw new Error('公開開場流程缺少主角或保底同伴');
    document.querySelector('[data-action="switch-page"][data-page="world"]')?.click();

    const grindLog = [];
    g.setHomePlot('farm', 'plot-1');
    g.assignHero(starter.uid, 'defense');
    const productionWorker = g.state.roster.find(hero => !hero.isPlayer && g.state.buildings[hero.assignment]);
    if (!productionWorker) g.assignHero(player.uid, 'farm', 'farm');
    g.productionTick();

    const regularZones = g.WORLD_ZONES.filter(zone => !g.FINAL_ZONE_IDS.includes(zone.id));
    for (const zone of regularZones) {
      const loopProductionWorker = g.state.roster.find(hero => !hero.isPlayer && g.state.buildings[hero.assignment]);
      if (!loopProductionWorker) g.assignHero(player.uid, 'farm', 'farm');
      g.productionTick();
      g.MILESTONES.forEach(milestone => g.claimMilestone(milestone.id));
      if (g.state.roster.length < g.rosterCap() && g.state.resources.coin >= 80 && g.state.stamina >= 10) g.recruit(1);
      applyLoadout();
      applyProgression();

      g.assignHero(player.uid, 'world');
      const support = g.state.roster.filter(hero => !hero.isPlayer && !hero.injured && (g.defenderTaunting(hero) || healAmount(hero) > 0));
      support.forEach(hero => g.assignHero(hero.uid, 'world'));
      g.selectWorldZone(zone.id);
      let grindRounds = 0;
      while (g.state.stamina >= 15 && grindRounds < 2) {
        for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
        g.selectWorldZone(zone.id);
        g.startWorldSkirmish(false, false);
        if (g.state.world.mode === 'idle') break;
        g.settleWorld(true);
        applyProgression();
        grindRounds += 1;
      }
      grindLog.push({ zone: zone.id, rounds: grindRounds, stamina: g.state.stamina });
      g.settleNight(true);
      g.finalizeMorning();
      await sleep(0);
    }

    g.MILESTONES.forEach(milestone => g.claimMilestone(milestone.id));
    applyLoadout();
    applyProgression();
    g.settleNight(true);
    g.finalizeMorning();

    const bossZones = g.WORLD_ZONES.filter(zone => g.FINAL_ZONE_IDS.includes(zone.id));
    const bossZone = bossZones[Number(new URLSearchParams(location.search).get('bossIndex') || 0)] || bossZones[0];
    if (!bossZone) throw new Error('找不到最終 Boss 區域');
    const gate = g.finalBossGateState();
    const blockedByGate = !gate.passed;

    if (!blockedByGate) {
      g.assignHero(player.uid, 'world');
      const bossSupport = g.state.roster.filter(hero => !hero.isPlayer && !hero.injured && (g.defenderTaunting(hero) || healAmount(hero) > 0));
      bossSupport.forEach(hero => g.assignHero(hero.uid, 'world'));
      const fallbackCombat = g.state.roster.find(hero => !hero.isPlayer && !hero.injured && !['defense', 'outpost'].includes(hero.assignment) && !g.state.buildings[hero.assignment]);
      if (fallbackCombat) g.assignHero(fallbackCombat.uid, 'world');
      const defenseHero = g.state.roster.find(hero => !hero.isPlayer && !hero.injured && hero.assignment === 'defense') || starter;
      if (defenseHero) g.assignHero(defenseHero.uid, 'defense');

      for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
      g.selectWorldZone(bossZone.id);
      g.startWorldSkirmish(true, true);
    } else {
      g.selectWorldZone(bossZone.id);
    }

    const combatDefenders = blockedByGate ? [] : g.state.world.defenders.map(defender => ({
      uid: defender.uid,
      name: defender.name,
      hp: defender.hp,
      maxHp: defender.maxHp,
      heal: defender.heal,
      taunting: defender.taunting
    }));
    const combatEnemies = blockedByGate ? [] : g.state.world.enemies;

    return {
      zoneId: bossZone.id,
      zoneName: bossZone.name,
      day: g.state.day,
      clearedZones: Object.keys(g.state.stats.clearedZones).length,
      blockedByGate,
      gate,
      mode: blockedByGate ? 'idle' : g.state.world.mode,
      defenders: combatDefenders,
      enemyCount: combatEnemies.length,
      bossEnemy: blockedByGate ? null : (combatEnemies.find(enemy => enemy.boss) || null),
      playerBranch: player.job,
      advancement: JSON.parse(JSON.stringify(g.state.advancement || {})),
      claimedMilestones: JSON.parse(JSON.stringify(g.state.milestones?.claimed || {})),
      promotion: g.state.roster.map(hero => {
        const promo = g.promotionState(hero);
        const expToPromote = typeof promo.expToPromote === 'number' ? promo.expToPromote : 0;
        return { uid: hero.uid, name: hero.name, job: hero.job, assignment: hero.assignment, level: hero.level, exp: hero.exp || 0, expThreshold: promo.expThreshold ?? hero.level * 20, expToPromote, ready: Boolean(promo.ready), levelEnough: Boolean(promo.levelEnough), materialEnough: Boolean(promo.materialEnough), hint: promo.hint };
      }),
      squadSupport: (() => {
        const worldHeroes = g.state.roster.filter(hero => hero.assignment === 'world' && !hero.injured);
        const taunters = worldHeroes.filter(hero => g.defenderTaunting(hero)).length;
        const healers = worldHeroes.filter(hero => healAmount(hero) > 0).length;
        return { taunters, healers, missingTaunt: worldHeroes.length > 0 && taunters === 0, missingHealer: worldHeroes.length > 0 && healers === 0 };
      })(),
      grindLog
    };
  });

  report.bossSnapshot = prepared;
  report.grindLog = prepared.grindLog;
  report.promotion = prepared.promotion;
  report.squadSupport = prepared.squadSupport;

  if (prepared.blockedByGate) {
    report.outcome = 'stage-gate-blocked';
    report.blockedByGate = true;
    report.bridgeLog = [];
    report.combatStats = null;
    report.combatReport = null;
    report.messageSummary = { incomingTypes: [], outgoingTypes: [], incomingCount: 0, outgoingCount: 0 };
  } else {
    const candidateFrames = page.frames().filter(frame => frame.url().includes('ro-auto-hunt.html'));
    let worldFrame = null;
    for (const frame of candidateFrames) {
      const matchesWorldFrame = await frame.evaluate(() => window.top.document.getElementById('roBattleIframe').contentWindow === window).catch(() => false);
      if (matchesWorldFrame) worldFrame = frame;
    }
    worldFrame = worldFrame || candidateFrames[0];
    if (!worldFrame) throw new Error('找不到最終 Boss RO iframe');
    await worldFrame.waitForFunction(() => Boolean(document.getElementById('game')), { timeout: 10000 });
    await page.waitForFunction(() => (window.__roMessages || []).some(item => item.message?.type === 'ro:ready'), { timeout: 10000 });

    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) {
      await page.waitForTimeout(1000);
      const snapshot = await page.evaluate(() => {
        const g = window.__e2ePublicFlow;
        return {
          mode: g.state.world.mode,
          active: g.state.world.active,
          report: g.state.world.report || '',
          loot: g.state.world.lastLoot ? { win: Boolean(g.state.world.lastLoot.win), zoneId: g.state.world.lastLoot.zoneId, target: g.state.world.lastLoot.target } : null,
          combatReport: JSON.parse(JSON.stringify(g.state.world.combatReport || {})),
          enemies: g.state.world.enemies.map(enemy => ({ eid: enemy.eid, hp: enemy.hp, dead: enemy.hp <= 0 })),
          defenders: g.state.world.defenders.map(defender => ({ uid: defender.uid, hp: defender.hp, dead: Boolean(defender.dead) }))
        };
      });
      if (snapshot.mode === 'idle' && snapshot.loot) {
        report.settled = true;
        report.outcome = snapshot.loot.win ? 'victory' : 'defeat';
        report.combatReport = snapshot.combatReport;
        break;
      }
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

    const combatEvents = report.bridgeLog.filter(item => [
      'ro:enemyDamage', 'ro:enemyDead', 'ro:playerDamage', 'ro:potion', 'ro:playerSkill', 'ro:lootPickup', 'ro:lootDone'
    ].includes(item.type));
    const enemyDamageEvents = combatEvents.filter(item => item.type === 'ro:enemyDamage');
    const playerDamageEvents = combatEvents.filter(item => item.type === 'ro:playerDamage');
    const stateEvents = report.bridgeLog.filter(item => item.type === 'ro:combatState');

    report.combatStats = {
      enemyKills: new Set(combatEvents.filter(item => item.type === 'ro:enemyDead').map(item => String(item.eid))).size,
      enemyDamageEvents: enemyDamageEvents.length,
      enemyDamageTotal: enemyDamageEvents.filter(item => !item.miss).reduce((sum, item) => sum + item.amount, 0),
      playerDamageEvents: playerDamageEvents.length,
      playerDamageTotal: playerDamageEvents.reduce((sum, item) => sum + item.amount, 0),
      skillEvents: combatEvents.filter(item => item.type === 'ro:playerSkill').length,
      combatStateEvents: stateEvents.length,
      targetSwitches: stateEvents.reduce((switches, item, index, arr) => {
        if (!index || item.targetEid == null || arr[index - 1].targetEid == null) return switches;
        return switches + (String(item.targetEid) !== String(arr[index - 1].targetEid) ? 1 : 0);
      }, 0)
    };

    report.messageSummary = await page.evaluate(() => {
      const incoming = (window.__roMessages || []).map(item => item.message && item.message.type).filter(Boolean);
      const frame = document.getElementById('roBattleIframe')?.contentWindow;
      const outgoing = Array.isArray(frame?.__roMessages) ? frame.__roMessages.map(item => item.message && item.message.type).filter(Boolean) : [];
      return { incomingTypes: [...new Set(incoming)], outgoingTypes: [...new Set(outgoing)], incomingCount: incoming.length, outgoingCount: outgoing.length };
    });
  }

  const reportActive = Boolean(report.combatReport && (report.combatReport.attacks > 0 || report.combatReport.damage > 0 || report.combatReport.taken > 0));
  report.realBossRoVerified = !prepared.blockedByGate && report.settled && report.messageSummary.incomingTypes.includes('ro:ready') && reportActive;

  const knownConsoleError = entry => /favicon\.ico|identitytoolkit\.googleapis|ERR_TUNNEL_CONNECTION_FAILED|ERR_NETWORK/i.test(`${entry.text || ''} ${entry.location?.url || ''}`);
  const unexpectedConsoleErrors = report.consoleErrors.filter(entry => !knownConsoleError(entry));

  report.checks = prepared.blockedByGate
    ? {
      publicFlowExposed: report.publicFlowExposed,
      adminNotExposed: !report.adminExposed,
      stageGateBlockedRecorded: prepared.blockedByGate && report.outcome === 'stage-gate-blocked' && report.bossSnapshot?.enemyCount === 0 && report.bossSnapshot?.bossEnemy === null,
      noCombatStarted: !report.settled && report.bridgeLog.length === 0 && !report.realBossRoVerified,
      noPageErrors: report.pageErrors.length === 0,
      noUnexpectedConsoleErrors: unexpectedConsoleErrors.length === 0
    }
    : {
      publicFlowExposed: report.publicFlowExposed,
      adminNotExposed: !report.adminExposed,
      bossZoneReached: Boolean(report.bossSnapshot?.bossEnemy),
      iframeReady: report.messageSummary.incomingTypes.includes('ro:ready'),
      damageBridgeSeen: report.messageSummary.incomingTypes.some(type => ['ro:enemyDamage', 'ro:playerDamage'].includes(type)),
      settled: report.settled,
      outcomeRecorded: ['victory', 'defeat'].includes(report.outcome),
      combatReportActive: reportActive,
      realBossRoVerified: report.realBossRoVerified,
      noPageErrors: report.pageErrors.length === 0,
      noUnexpectedConsoleErrors: unexpectedConsoleErrors.length === 0
    };

  if (!Object.values(report.checks).every(Boolean)) {
    throw new Error(`最終 Boss 瀏覽器 E2E 檢查失敗：${JSON.stringify(report.checks)}`);
  }
} catch (error) {
  report.fatal = String(error && error.stack || error);
  console.log(JSON.stringify(report, null, 2));
  try { server.close(); } catch { /* server already closed */ }
  process.exit(1);
}

await browser.close();
server.close();
console.log(JSON.stringify(report, null, 2));
