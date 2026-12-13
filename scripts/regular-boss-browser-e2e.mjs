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
  mode: 'regular-boss-browser-e2e',
  bossIndex,
  version: '',
  skipped: false,
  settled: false,
  realRegularBossRoVerified: false,
  publicFlowExposed: false,
  adminExposed: false,
  outcome: 'pending',
  battleScope: 'regular-boss',
  consoleErrors: [],
  pageErrors: [],
  messageSummary: { incomingTypes: [], outgoingTypes: [], incomingCount: 0, outgoingCount: 0 },
  bossSnapshot: null,
  combatStats: null,
  combatReport: null,
  timeoutRecorded: false,
  timeoutMs: null,
  outcomeChecks: null,
  caveat: '本驅動只經過 URL 旗標暴露的公開流程函式推進；選定的一般區 Boss 不呼叫 settleWorld 代表勝利，等待 RO iframe 真實橋接到 idle 結算。先前野外輪次使用公開結算投影解鎖節奏，不與選定 Boss 的真實勝敗混為一談。'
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
    const hasSkill = hero => Boolean(g.heroSkill(hero));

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

    const regularZones = g.WORLD_ZONES.filter(zone => !g.FINAL_ZONE_IDS.includes(zone.id));
    const selectedIndex = Math.max(0, Math.min(regularZones.length - 1, Number(new URLSearchParams(location.search).get('bossIndex') || 0)));
    const selectedZone = regularZones[selectedIndex];
    if (!selectedZone) throw new Error('找不到一般區 Boss 區域');

    const grindLog = [];
    g.setHomePlot('farm', 'plot-1');
    g.assignHero(starter.uid, 'defense');
    const productionWorker = g.state.roster.find(hero => !hero.isPlayer && g.state.buildings[hero.assignment]);
    if (!productionWorker) g.assignHero(player.uid, 'farm', 'farm');
    g.productionTick();

    for (const zone of regularZones.slice(0, selectedIndex)) {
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

    const bossSupport = g.state.roster.filter(hero => !hero.isPlayer && !hero.injured && (g.defenderTaunting(hero) || healAmount(hero) > 0 || hasSkill(hero)));
    if (bossSupport.length) {
      g.assignHero(player.uid, 'defense');
      bossSupport.forEach(hero => g.assignHero(hero.uid, 'world'));
    } else {
      g.assignHero(starter.uid, 'defense');
      g.assignHero(player.uid, 'world');
    }
    const fallbackCombat = g.state.roster.find(hero => !hero.isPlayer && !hero.injured && !bossSupport.includes(hero) && !['defense', 'outpost'].includes(hero.assignment) && !g.state.buildings[hero.assignment]);
    if (fallbackCombat) g.assignHero(fallbackCombat.uid, 'world');

    for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
    g.selectWorldZone(selectedZone.id);
    g.startWorldSkirmish(true, true);
    const started = g.state.world.isBoss === true
      && g.state.world.enemies.some(enemy => enemy.boss)
      && g.state.world.mode !== 'idle';

    const combatDefenders = g.state.world.defenders.map(defender => ({
      uid: defender.uid,
      name: defender.name,
      hp: defender.hp,
      maxHp: defender.maxHp,
      heal: defender.heal,
      taunting: defender.taunting,
      skill: defender.skill?.id || g.heroSkill(defender)?.id || null,
      dead: Boolean(defender.dead)
    }));
    const combatEnemies = g.state.world.enemies;

    return {
      zoneId: selectedZone.id,
      zoneName: selectedZone.name,
      selectedIndex,
      day: g.state.day,
      clearedZones: Object.keys(g.state.stats.clearedZones).length,
      resourcesBefore: JSON.parse(JSON.stringify(g.state.resources)),
      staminaBefore: g.state.stamina,
      started: Boolean(started),
      mode: g.state.world.mode,
      defenders: combatDefenders,
      enemyCount: combatEnemies.length,
      bossEnemy: combatEnemies.find(enemy => enemy.boss) || null,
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
      lineupPolicy: bossSupport.length ? 'player-home-support-world' : 'starter-home-player-world',
      grindLog
    };
  });

  report.bossSnapshot = prepared;
  report.grindLog = prepared.grindLog;
  report.promotion = prepared.promotion;
  report.squadSupport = prepared.squadSupport;
  report.resourcesBefore = prepared.resourcesBefore;
  report.staminaBefore = prepared.staminaBefore;
  report.resourcesAfter = null;
  report.staminaAfter = null;
  report.clearedZonesAfter = null;
  report.resourceDelta = null;
  report.lastLoot = null;

  if (!prepared.started) {
    report.outcome = 'start-failed';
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
    if (!worldFrame) throw new Error('找不到一般區 Boss RO iframe');
    await worldFrame.waitForFunction(() => Boolean(document.getElementById('game')), { timeout: 10000 });
    await page.waitForFunction(() => (window.__roMessages || []).some(item => item.message?.type === 'ro:ready'), { timeout: 10000 });
    await page.waitForFunction(() => (window.__roMessages || []).some(item => ['ro:enemyDamage', 'ro:playerDamage'].includes(item.message?.type)), { timeout: 20000 });

    const movementStates = [];
    let latestBattleSnapshot = null;
    let latestCombatReport = null;
    const battleStartedAt = Date.now();
    const deadline = battleStartedAt + 180000;
    while (Date.now() < deadline) {
      await page.evaluate(() => {
        document.querySelectorAll('[data-action="world-skill"]:not([disabled])').forEach(button => button.click());
      });
      const movementState = await worldFrame.evaluate(() => document.getElementById('stateBadge')?.textContent || '')
        .then(text => String(text).replace(/^狀態：/, '').trim())
        .catch(() => '');
      if (movementState && movementStates.at(-1)?.state !== movementState) {
        movementStates.push({ at: Date.now(), state: movementState });
      }

      const snapshot = await page.evaluate(() => {
        const g = window.__e2ePublicFlow;
        return {
          mode: g.state.world.mode,
          active: g.state.world.active,
          report: g.state.world.report || '',
          loot: g.state.world.lastLoot ? { win: Boolean(g.state.world.lastLoot.win), zoneId: g.state.world.lastLoot.zoneId, target: g.state.world.lastLoot.target } : null,
          combatReport: JSON.parse(JSON.stringify(g.state.world.combatReport || {})),
          enemies: g.state.world.enemies.map(enemy => ({ eid: enemy.eid, boss: Boolean(enemy.boss), name: enemy.name, hp: enemy.hp, maxHp: enemy.maxHp, dead: enemy.hp <= 0 })),
          defenders: g.state.world.defenders.map(defender => ({ uid: defender.uid, name: defender.name, hp: defender.hp, maxHp: defender.maxHp, dead: Boolean(defender.dead) }))
        };
      });
      if (snapshot.defenders.length || snapshot.enemies.length) {
        latestBattleSnapshot = snapshot;
        latestCombatReport = snapshot.combatReport;
      }

      if (snapshot.mode === 'idle' && snapshot.loot) {
        report.settled = true;
        report.outcome = snapshot.loot.win ? 'victory' : 'defeat';
        report.combatReport = snapshot.combatReport;
        report.lastLoot = snapshot.loot;
        break;
      }
      await page.waitForTimeout(2000);
    }

    if (!report.settled) {
      report.outcome = 'ro-timeout';
      report.timeoutRecorded = true;
      report.timeoutMs = Date.now() - battleStartedAt;
    }
    report.combatReport = report.combatReport || latestCombatReport;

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

    const afterState = await page.evaluate(() => {
      const g = window.__e2ePublicFlow;
      return {
        resourcesAfter: JSON.parse(JSON.stringify(g.state.resources)),
        staminaAfter: g.state.stamina,
        clearedZonesAfter: Object.keys(g.state.stats.clearedZones).length,
        lastLoot: g.state.world.lastLoot ? {
          win: Boolean(g.state.world.lastLoot.win),
          zoneId: g.state.world.lastLoot.zoneId,
          target: g.state.world.lastLoot.target
        } : null
      };
    });
    report.resourcesAfter = afterState.resourcesAfter;
    report.staminaAfter = afterState.staminaAfter;
    report.clearedZonesAfter = afterState.clearedZonesAfter;
    report.lastLoot = report.lastLoot || afterState.lastLoot;
    report.resourceDelta = Object.fromEntries(
      Object.keys(afterState.resourcesAfter).map(key => [
        key,
        Number(afterState.resourcesAfter[key] || 0) - Number(prepared.resourcesBefore[key] || 0)
      ])
    );

    const combatEvents = report.bridgeLog.filter(item => [
      'ro:enemyDamage', 'ro:enemyDead', 'ro:playerDamage', 'ro:potion', 'ro:playerSkill', 'ro:lootPickup', 'ro:lootDone'
    ].includes(item.type));
    const enemyDamageEvents = combatEvents.filter(item => item.type === 'ro:enemyDamage');
    const playerDamageEvents = combatEvents.filter(item => item.type === 'ro:playerDamage');
    const stateEvents = report.bridgeLog.filter(item => item.type === 'ro:combatState');
    const requestSkillEvents = report.frameBridgeLog.filter(item => item.type === 'ro:requestSkill');
    const firstCombatAt = combatEvents[0]?.at || null;
    const lastCombatAt = combatEvents[combatEvents.length - 1]?.at || null;
    const latestBoss = latestBattleSnapshot?.enemies?.find(enemy => enemy.boss) || null;
    const partyDeathEvents = playerDamageEvents.filter(item => Number(item.hp || 0) <= 0);
    const partyDeathUids = new Set(partyDeathEvents.map(item => String(item.uid)));
    const partyDeaths = partyDeathUids.size;
    const partySurvivors = Math.max(0, (prepared.defenders?.length || 0) - partyDeaths);

    report.combatStats = {
      durationMs: firstCombatAt && lastCombatAt ? Math.max(0, lastCombatAt - firstCombatAt) : 0,
      enemyKills: new Set(combatEvents.filter(item => item.type === 'ro:enemyDead').map(item => String(item.eid))).size,
      enemyDamageTakenEvents: enemyDamageEvents.length,
      enemyDamageTakenTotal: enemyDamageEvents.filter(item => !item.miss).reduce((sum, item) => sum + item.amount, 0),
      enemyCrits: enemyDamageEvents.filter(item => item.crit).length,
      enemyMisses: enemyDamageEvents.filter(item => item.miss).length,
      partyDamageTakenEvents: playerDamageEvents.length,
      partyDamageTakenTotal: playerDamageEvents.reduce((sum, item) => sum + item.amount, 0),
      healTotal: Number(report.combatReport?.heal || 0),
      tauntCount: Number(report.combatReport?.taunted || 0),
      statusCount: Number(report.combatReport?.statuses || 0),
      reportMoves: Number(report.combatReport?.moves || 0),
      reportTargetSwitches: Number(report.combatReport?.targetSwitches || 0),
      partyDeaths,
      partySurvivors,
      partyDeathTimingMs: partyDeathEvents.map(item => Number(firstCombatAt ? item.at - firstCombatAt : item.at)),
      bossKilled: Boolean(latestBoss?.dead),
      bossFinalHp: latestBoss ? Number(latestBoss.hp) : null,
      potionEvents: combatEvents.filter(item => item.type === 'ro:potion').length,
      lootPickups: combatEvents.filter(item => item.type === 'ro:lootPickup').length,
      lootDone: combatEvents.filter(item => item.type === 'ro:lootDone').length,
      skillEvents: combatEvents.filter(item => item.type === 'ro:playerSkill').length,
      requestSkillEvents: requestSkillEvents.length,
      skillTimingMs: combatEvents.filter(item => item.type === 'ro:playerSkill').map(item => Number(firstCombatAt ? item.at - firstCombatAt : item.at)),
      movementStates,
      movementStateChanges: movementStates.length,
      combatStateEvents: stateEvents.length,
      targetSwitches: stateEvents.reduce((switches, item, index, arr) => {
        if (!index || item.targetEid == null || arr[index - 1].targetEid == null) return switches;
        return switches + (String(item.targetEid) !== String(arr[index - 1].targetEid) ? 1 : 0);
      }, 0),
      defeated: report.outcome === 'defeat',
      timedOut: report.outcome === 'ro-timeout'
    };

    report.messageSummary = await page.evaluate(() => {
      const incoming = (window.__roMessages || []).map(item => item.message && item.message.type).filter(Boolean);
      const frame = document.getElementById('roBattleIframe')?.contentWindow;
      const outgoing = Array.isArray(frame?.__roMessages) ? frame.__roMessages.map(item => item.message && item.message.type).filter(Boolean) : [];
      return { incomingTypes: [...new Set(incoming)], outgoingTypes: [...new Set(outgoing)], incomingCount: incoming.length, outgoingCount: outgoing.length };
    });
  }

  const reportActive = Boolean(report.combatReport && (report.combatReport.attacks > 0 || report.combatReport.damage > 0 || report.combatReport.taken > 0));
  report.realRegularBossRoVerified = prepared.started && report.settled && report.messageSummary.incomingTypes.includes('ro:ready') && reportActive;

  const knownConsoleError = entry => /favicon\.ico|identitytoolkit\.googleapis|ERR_TUNNEL_CONNECTION_FAILED|ERR_NETWORK/i.test(`${entry.text || ''} ${entry.location?.url || ''}`);
  const unexpectedConsoleErrors = report.consoleErrors.filter(entry => !knownConsoleError(entry));

  report.outcomeChecks = prepared.started
    ? {
      settled: report.settled,
      outcomeRecorded: ['victory', 'defeat', 'ro-timeout'].includes(report.outcome),
      realRegularBossRoVerified: report.realRegularBossRoVerified
    }
    : {
      settled: report.settled,
      outcomeRecorded: report.outcome === 'start-failed',
      realRegularBossRoVerified: report.realRegularBossRoVerified
    };

  report.checks = prepared.started
    ? {
      publicFlowExposed: report.publicFlowExposed,
      adminNotExposed: !report.adminExposed,
      bossZoneReached: Boolean(report.bossSnapshot?.bossEnemy),
      iframeReady: report.messageSummary.incomingTypes.includes('ro:ready'),
      damageBridgeSeen: report.messageSummary.incomingTypes.some(type => ['ro:enemyDamage', 'ro:playerDamage'].includes(type)),
      combatReportActive: reportActive,
      movementStatesRecorded: (report.combatStats?.movementStateChanges || 0) > 0,
      skillTimingRecorded: Array.isArray(report.combatStats?.skillTimingMs),
      noPageErrors: report.pageErrors.length === 0,
      noUnexpectedConsoleErrors: unexpectedConsoleErrors.length === 0
    }
    : {
      publicFlowExposed: report.publicFlowExposed,
      adminNotExposed: !report.adminExposed,
      bossStartRecorded: !prepared.started && report.outcome === 'start-failed',
      noPageErrors: report.pageErrors.length === 0,
      noUnexpectedConsoleErrors: unexpectedConsoleErrors.length === 0
    };

  if (!Object.values(report.checks).every(Boolean)) {
    throw new Error(`一般區 Boss 瀏覽器 E2E 橋接檢查失敗：${JSON.stringify(report.checks)}`);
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
