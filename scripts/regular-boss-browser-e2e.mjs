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

    const preBossGrindLog = [];
    for (let round = 0; round < 2 && g.state.stamina >= 15; round += 1) {
      for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
      g.selectWorldZone(selectedZone.id);
      g.startWorldSkirmish(false, false);
      if (g.state.world.mode === 'idle') break;
      g.settleWorld(true);
      applyProgression();
      preBossGrindLog.push({
        round: round + 1,
        stamina: g.state.stamina,
        squad: g.state.roster.filter(hero => hero.assignment === 'world' && !hero.injured).map(hero => ({
          uid: hero.uid,
          name: hero.name,
          level: hero.level,
          exp: hero.exp,
          threshold: g.expNextThreshold(hero)
        }))
      });
    }

    for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
    g.selectWorldZone(selectedZone.id);
    g.startWorldSkirmish(true, true);
    const started = g.state.world.isBoss === true
      && g.state.world.enemies.some(enemy => enemy.boss)
      && g.state.world.mode !== 'idle';

    const combatDefenders = g.state.world.defenders.map(defender => {
      const linkedHero = g.state.roster.find(hero => hero.uid === defender.uid);
      const linkedStats = linkedHero ? g.heroStats(linkedHero) : null;
      const linkedEquipment = g.state.equipment.filter(eq => Number(eq.boundHero) === Number(linkedHero?.uid));
      const linkedCards = linkedEquipment.flatMap(eq => (eq.slots || []).filter(Boolean)
        .map(cardUid => g.state.socketCards.find(card => Number(card.uid) === Number(cardUid)))
        .filter(Boolean));
      const cardLevelTotal = linkedCards.reduce((sum, card) => sum + Number(card.level || 1), 0);
      return {
        uid: defender.uid,
        name: defender.name,
        level: linkedHero?.level ?? null,
        advanceStage: linkedHero?.advanceStage ?? null,
        hp: defender.hp,
        maxHp: defender.maxHp,
        atk: linkedStats?.atk ?? null,
        def: linkedStats?.def ?? null,
        power: linkedHero ? g.combatPower(linkedHero) : null,
        heal: defender.heal,
        taunting: defender.taunting,
        skill: defender.skill?.id || g.heroSkill(defender)?.id || null,
        skillProfile: linkedHero ? g.heroSkillProfile(linkedHero) : null,
        equipment: linkedEquipment.map(eq => ({
          slot: eq.slot,
          quality: eq.quality,
          refine: Number(eq.refine || 0),
          cardCount: (eq.slots || []).filter(Boolean).length
        })),
        equipmentCount: linkedEquipment.length,
        equipmentRefineTotal: linkedEquipment.reduce((sum, eq) => sum + Number(eq.refine || 0), 0),
        cardCount: linkedCards.length,
        cardLevelTotal,
        averageCardLevel: linkedCards.length ? Math.round((cardLevelTotal / linkedCards.length) * 10) / 10 : null,
        dead: Boolean(defender.dead)
      };
    });
    const combatEnemies = g.state.world.enemies;
    const enemyForce = combatEnemies.map(enemy => ({
      eid: enemy.eid,
      name: enemy.name,
      level: enemy.level ?? null,
      boss: Boolean(enemy.boss),
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      atk: enemy.atk ?? null,
      power: enemy.power ?? null,
      race: enemy.race ?? null,
      weakness: enemy.weakness ?? null
    }));
    const enemyForceSummary = {
      count: enemyForce.length,
      bossCount: enemyForce.filter(enemy => enemy.boss).length,
      minionCount: enemyForce.filter(enemy => !enemy.boss).length,
      totalHp: enemyForce.reduce((sum, enemy) => sum + Math.max(0, enemy.hp || 0), 0),
      totalMaxHp: enemyForce.reduce((sum, enemy) => sum + Math.max(0, enemy.maxHp || 0), 0),
      totalPower: enemyForce.reduce((sum, enemy) => sum + Math.max(0, enemy.power || 0), 0)
    };
    const partyPower = combatDefenders.reduce((sum, defender) => sum + Math.max(0, defender.power || 0), 0);
    const unboundEquipment = g.state.equipment.filter(eq => eq.boundHero == null);
    const unboundCards = g.state.socketCards.filter(card => card.boundEquip == null);
    const inventoryBefore = {
      equipmentCount: g.state.equipment.length,
      unboundEquipmentCount: unboundEquipment.length,
      equipmentRefineTotal: g.state.equipment.reduce((sum, eq) => sum + Number(eq.refine || 0), 0),
      unboundEquipmentRefineTotal: unboundEquipment.reduce((sum, eq) => sum + Number(eq.refine || 0), 0),
      cardCount: g.state.socketCards.length,
      unboundCardCount: unboundCards.length,
      cardLevelTotal: g.state.socketCards.reduce((sum, card) => sum + Number(card.level || 1), 0),
      unboundCardLevelTotal: unboundCards.reduce((sum, card) => sum + Number(card.level || 1), 0)
    };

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
      partyPower,
      inventoryBefore,
      enemyCount: combatEnemies.length,
      enemyForce,
      enemyForceSummary,
      bossEnemy: combatEnemies.find(enemy => enemy.boss) || null,
      playerBranch: player.job,
      advancement: JSON.parse(JSON.stringify(g.state.advancement || {})),
      claimedMilestones: JSON.parse(JSON.stringify(g.state.milestones?.claimed || {})),
      promotion: g.state.roster.map(hero => {
        const promo = g.promotionState(hero);
        const expToPromote = typeof promo.expToPromote === 'number' ? promo.expToPromote : 0;
        const boundEquipment = g.state.equipment.filter(eq => Number(eq.boundHero) === Number(hero.uid));
        const boundCards = boundEquipment.flatMap(eq => (eq.slots || []).filter(Boolean)
          .map(cardUid => g.state.socketCards.find(card => Number(card.uid) === Number(cardUid)))
          .filter(Boolean));
        return { uid: hero.uid, name: hero.name, job: hero.job, assignment: hero.assignment, injured: Boolean(hero.injured), level: hero.level, exp: hero.exp || 0, expThreshold: promo.expThreshold ?? hero.level * 20, expToPromote, ready: Boolean(promo.ready), levelEnough: Boolean(promo.levelEnough), materialEnough: Boolean(promo.materialEnough), hint: promo.hint, equipmentCount: boundEquipment.length, cardCount: boundCards.length };
      }),
      squadSupport: (() => {
        const worldHeroes = g.state.roster.filter(hero => hero.assignment === 'world' && !hero.injured);
        const taunters = worldHeroes.filter(hero => g.defenderTaunting(hero)).length;
        const healers = worldHeroes.filter(hero => healAmount(hero) > 0).length;
        const healSkillCount = worldHeroes.filter(hero => g.heroSkillProfile(hero) === 'heal').length;
        const healStatOnlyCount = worldHeroes.filter(hero => healAmount(hero) > 0 && g.heroSkillProfile(hero) !== 'heal').length;
        const dpsCount = worldHeroes.filter(hero => Number(g.heroStats(hero).atk || 0) > 0 || hasSkill(hero)).length;
        return {
          taunters,
          healers,
          healSkillCount,
          healStatOnlyCount,
          dpsCount,
          missingTaunt: worldHeroes.length > 0 && taunters === 0,
          missingHealer: worldHeroes.length > 0 && healers === 0,
          missingHealSkill: worldHeroes.length > 0 && healSkillCount === 0,
          missingDps: worldHeroes.length > 0 && dpsCount === 0
        };
      })(),
      readinessPreview: {
        growth: g.growthGapPreview(),
        squad: g.squadLoadoutPreview(),
        expedition: g.worldExpeditionPreview(g.currentZone(), true),
        recovery: g.recoveryReadinessPreview()
      },
      lineupPolicy: bossSupport.length ? 'player-home-support-world' : 'starter-home-player-world',
      grindLog,
      preBossGrindLog,
      progressionContext: {
        day: g.state.day,
        clearedZoneCount: Object.keys(g.state.stats.clearedZones || {}).length,
        priorGrindRounds: grindLog.reduce((sum, row) => sum + Number(row.rounds || 0), 0),
        preBossGrindRounds: preBossGrindLog.length,
        stamina: g.state.stamina,
        heroes: g.state.roster.map(hero => ({
          uid: hero.uid,
          name: hero.name,
          job: hero.job,
          assignment: hero.assignment,
          level: hero.level,
          exp: hero.exp || 0,
          threshold: g.expNextThreshold(hero),
          equipmentCount: g.state.equipment.filter(eq => Number(eq.boundHero) === Number(hero.uid)).length
        })),
        expNote: 'EXP 只結算當下編入遠征、守城或生產的角色；Boss 前若未刷野外或完成守城輪次，保底同伴會保留初始等級。'
      }
    };
  });

  report.bossSnapshot = prepared;
  report.bossPreBattle = prepared.bossEnemy ? JSON.parse(JSON.stringify(prepared.bossEnemy)) : null;
  report.grindLog = prepared.grindLog;
  report.promotion = prepared.promotion;
  report.squadSupport = prepared.squadSupport;
  report.preBossGrindLog = prepared.preBossGrindLog;
  report.progressionContext = prepared.progressionContext;
  report.readinessPreview = prepared.readinessPreview;
  report.resourcesBefore = prepared.resourcesBefore;
  report.staminaBefore = prepared.staminaBefore;
  report.resourcesAfter = null;
  report.staminaAfter = null;
  report.clearedZonesAfter = null;
  report.resourceDelta = null;
  report.inventoryAfter = null;
  report.inventoryDelta = null;
  report.lootSummary = null;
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
        report.reportText = snapshot.report || '';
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
      targetUid: item.message?.targetUid ?? null,
      state: item.message?.state ?? null,
      skill: item.message?.skill ?? null,
      amount: Number(item.message?.amount || 0),
      hp: Number(item.message?.hp || 0),
      heal: Number(item.message?.heal || 0),
      sp: Number(item.message?.sp || 0),
      spSpent: Number.isFinite(Number(item.message?.spSpent)) ? Number(item.message.spSpent) : null,
      skillCooldown: Number(item.message?.skillCooldown || 0),
      miss: Boolean(item.message?.miss),
      crit: Boolean(item.message?.crit),
      statuses: Array.isArray(item.message?.statuses) ? item.message.statuses.length : 0,
      healBeforeHp: item.message?.healBeforeHp ?? null,
      healAfterHp: item.message?.healAfterHp ?? null,
      healOver: Number(item.message?.healOver || 0),
      skillName: item.message?.skillName ?? item.message?.skill ?? null
    })));
    report.frameBridgeLog = await worldFrame.evaluate(() => (window.__roMessages || []).map(item => ({
      at: item.at,
      type: item.message?.type,
      uid: item.message?.uid ?? null,
      targetEid: item.message?.eid ?? item.message?.targetEid ?? null,
      targetUid: item.message?.targetUid ?? null,
      skill: item.message?.skill ?? null,
      heal: Number(item.message?.heal || 0)
    }))).catch(() => []);

    const afterState = await page.evaluate(() => {
      const g = window.__e2ePublicFlow;
      const unboundEquipment = g.state.equipment.filter(eq => eq.boundHero == null);
      const unboundCards = g.state.socketCards.filter(card => card.boundEquip == null);
      const loot = g.state.world.lastLoot;
      return {
        resourcesAfter: JSON.parse(JSON.stringify(g.state.resources)),
        staminaAfter: g.state.stamina,
        clearedZonesAfter: Object.keys(g.state.stats.clearedZones).length,
        inventoryAfter: {
          equipmentCount: g.state.equipment.length,
          unboundEquipmentCount: unboundEquipment.length,
          cardCount: g.state.socketCards.length,
          unboundCardCount: unboundCards.length
        },
        lastLoot: loot ? {
          win: Boolean(loot.win),
          zoneId: loot.zoneId,
          target: loot.target
        } : null,
        lootSummary: loot ? {
          win: Boolean(loot.win),
          zoneId: loot.zoneId,
          target: loot.target,
          expGain: Number(loot.expGain || 0),
          firstClear: Boolean(loot.firstClear),
          bossKill: Boolean(loot.bossKill),
          resources: JSON.parse(JSON.stringify(loot.resources || {})),
          equipment: [...(loot.equipment || [])],
          cards: [...(loot.cards || [])],
          crystals: [...(loot.crystals || [])],
          bonuses: [...(loot.bonuses || [])]
        } : null
      };
    });
    report.resourcesAfter = afterState.resourcesAfter;
    report.staminaAfter = afterState.staminaAfter;
    report.clearedZonesAfter = afterState.clearedZonesAfter;
    report.inventoryAfter = afterState.inventoryAfter;
    report.lastLoot = report.lastLoot || afterState.lastLoot;
    report.lootSummary = afterState.lootSummary;
    report.inventoryDelta = {
      equipmentCount: afterState.inventoryAfter.equipmentCount - prepared.inventoryBefore.equipmentCount,
      unboundEquipmentCount: afterState.inventoryAfter.unboundEquipmentCount - prepared.inventoryBefore.unboundEquipmentCount,
      cardCount: afterState.inventoryAfter.cardCount - prepared.inventoryBefore.cardCount,
      unboundCardCount: afterState.inventoryAfter.unboundCardCount - prepared.inventoryBefore.unboundCardCount
    };
    report.resourceDelta = Object.fromEntries(
      Object.keys(afterState.resourcesAfter).map(key => [
        key,
        Number(afterState.resourcesAfter[key] || 0) - Number(prepared.resourcesBefore[key] || 0)
      ])
    );

    const combatEvents = report.bridgeLog.filter(item => [
      'ro:enemyDamage', 'ro:enemyDead', 'ro:playerDamage', 'ro:potion', 'ro:playerStatus', 'ro:playerSkill', 'ro:lootPickup', 'ro:lootDone'
    ].includes(item.type));
    const enemyDamageEvents = combatEvents.filter(item => item.type === 'ro:enemyDamage');
    const playerDamageEvents = combatEvents.filter(item => item.type === 'ro:playerDamage');
    const statusHealEvents = report.bridgeLog.filter(item => item.type === 'ro:playerStatus' && Number(item.heal) > 0);
    const skillHealEvents = report.bridgeLog.filter(item => item.type === 'ro:playerSkill' && Number(item.heal) > 0);
    const potionHealEvents = report.bridgeLog.filter(item => item.type === 'ro:potion' && Number(item.heal) > 0);
    const stateEvents = report.bridgeLog.filter(item => item.type === 'ro:combatState');
    const requestSkillEvents = report.frameBridgeLog.filter(item => item.type === 'ro:requestSkill');
    const firstCombatAt = combatEvents[0]?.at || null;
    const lastCombatAt = combatEvents[combatEvents.length - 1]?.at || null;
    const latestBoss = latestBattleSnapshot?.enemies?.find(enemy => enemy.boss) || null;
    const bossEid = prepared.bossEnemy?.eid ?? null;
    const bossDamageEvents = enemyDamageEvents.filter(item => String(item.eid) === String(bossEid));
    const partyDeathEvents = playerDamageEvents.filter(item => Number(item.hp || 0) <= 0);
    const partyDeathUids = new Set(partyDeathEvents.map(item => String(item.uid)));
    const partyDeaths = partyDeathUids.size;
    const partySurvivors = Math.max(0, (prepared.defenders?.length || 0) - partyDeaths);
    const enemyDamageTakenTotal = enemyDamageEvents.filter(item => !item.miss).reduce((sum, item) => sum + item.amount, 0);
    const partyDamageTakenTotal = playerDamageEvents.reduce((sum, item) => sum + item.amount, 0);
    const durationMs = firstCombatAt && lastCombatAt ? Math.max(0, lastCombatAt - firstCombatAt) : 0;
    const durationSec = durationMs / 1000;
    const partyHpBefore = prepared.defenders.reduce((sum, defender) => sum + Math.max(0, Number(defender.hp || 0)), 0);
    const partyMaxHpBefore = prepared.defenders.reduce((sum, defender) => sum + Math.max(0, Number(defender.maxHp || 0)), 0);
    const partyHpAfter = latestBattleSnapshot?.defenders.reduce((sum, defender) => sum + Math.max(0, Number(defender.hp || 0)), 0) ?? partyHpBefore;
    const partyMaxHpAfter = latestBattleSnapshot?.defenders.reduce((sum, defender) => sum + Math.max(0, Number(defender.maxHp || 0)), 0) ?? partyMaxHpBefore;
    const enemyHpAfter = latestBattleSnapshot?.enemies.reduce((sum, enemy) => sum + Math.max(0, Number(enemy.hp || 0)), 0) ?? 0;
    const enemyMaxHpAfter = latestBattleSnapshot?.enemies.reduce((sum, enemy) => sum + Math.max(0, Number(enemy.maxHp || 0)), 0) ?? 0;
    const bossPreBattleHp = Number(prepared.bossEnemy?.maxHp || prepared.bossEnemy?.hp || 0) || null;
    const healTotal = Number(report.combatReport?.heal || 0);
    const healTimeline = [...statusHealEvents, ...potionHealEvents]
      .sort((a, b) => a.at - b.at)
      .map(item => ({
        uid: item.uid,
        targetUid: item.targetUid,
        source: item.type === 'ro:potion' ? 'potion' : 'skill-or-status',
        heal: Number(item.heal || 0),
        healBeforeHp: item.healBeforeHp ?? null,
        healAfterHp: item.healAfterHp ?? null,
        healOver: Number(item.healOver || 0),
        skillName: item.skillName || null,
        timingMs: Number(firstCombatAt ? item.at - firstCombatAt : item.at)
      }));
    const healTimingMs = healTimeline.map(item => item.timingMs);
    const healIntervals = healTimingMs.slice(1).map((time, index) => Math.max(0, time - healTimingMs[index]));
    const healOverTotal = statusHealEvents.reduce((sum, item) => sum + Number(item.healOver || 0), 0);
    const skillSpentTotal = combatEvents.filter(item => item.type === 'ro:playerSkill').reduce((sum, item) => sum + Number(item.spSpent || 0), 0);
    const defenderNameByUid = new Map((prepared.defenders || []).map(defender => [String(defender.uid), defender.name]));
    const defenderHpAfterByUid = new Map((latestBattleSnapshot?.defenders || []).map(defender => [String(defender.uid), Number(defender.hp || 0)]));
    const defenderDamageMap = new Map();
    (prepared.defenders || []).forEach(defender => {
      const uid = String(defender.uid);
      defenderDamageMap.set(uid, { uid, name: defender.name || defenderNameByUid.get(uid) || null, damageTaken: 0, events: 0, deaths: 0, deathTimingMs: [], hpAfter: defenderHpAfterByUid.has(uid) ? defenderHpAfterByUid.get(uid) : null });
    });
    playerDamageEvents.forEach(item => {
      const uid = String(item.uid);
      if (!defenderDamageMap.has(uid)) defenderDamageMap.set(uid, { uid, name: defenderNameByUid.get(uid) || null, damageTaken: 0, events: 0, deaths: 0, deathTimingMs: [], hpAfter: defenderHpAfterByUid.has(uid) ? defenderHpAfterByUid.get(uid) : null });
      const entry = defenderDamageMap.get(uid);
      entry.damageTaken += Number(item.amount || 0);
      entry.events += 1;
      if (Number(item.hp || 0) <= 0) {
        entry.deaths += 1;
        entry.deathTimingMs.push(Number(firstCombatAt ? item.at - firstCombatAt : item.at));
      }
    });
    const defenderDamageTaken = [...defenderDamageMap.values()].sort((a, b) => b.damageTaken - a.damageTaken);

    const enemyHpAfterByEid = new Map((latestBattleSnapshot?.enemies || []).map(enemy => [String(enemy.eid), Number(enemy.hp || 0)]));
    const enemyDeadEids = new Set(combatEvents.filter(item => item.type === 'ro:enemyDead').map(item => String(item.eid)));
    const enemyDamageMap = new Map();
    (prepared.enemyForce || []).forEach(enemy => {
      const eid = String(enemy.eid);
      enemyDamageMap.set(eid, { eid, name: enemy.name || null, boss: Boolean(enemy.boss), damageTaken: 0, events: 0, misses: 0, deaths: enemyDeadEids.has(eid) ? 1 : 0, hpAfter: enemyHpAfterByEid.has(eid) ? enemyHpAfterByEid.get(eid) : null });
    });
    enemyDamageEvents.forEach(item => {
      const eid = String(item.eid);
      if (!enemyDamageMap.has(eid)) enemyDamageMap.set(eid, { eid, name: null, boss: false, damageTaken: 0, events: 0, misses: 0, deaths: enemyDeadEids.has(eid) ? 1 : 0, hpAfter: enemyHpAfterByEid.has(eid) ? enemyHpAfterByEid.get(eid) : null });
      const entry = enemyDamageMap.get(eid);
      entry.events += 1;
      if (item.miss) entry.misses += 1;
      else entry.damageTaken += Number(item.amount || 0);
    });
    const enemyDamageTakenByUnit = [...enemyDamageMap.values()].sort((a, b) => Number(b.boss) - Number(a.boss) || b.damageTaken - a.damageTaken);

    report.combatStats = {
      durationMs,
      durationSec: Math.round(durationSec * 10) / 10,
      enemyKills: new Set(combatEvents.filter(item => item.type === 'ro:enemyDead').map(item => String(item.eid))).size,
      enemyDamageTakenEvents: enemyDamageEvents.length,
      enemyDamageTakenTotal,
      partyDamageDealtTotal: enemyDamageTakenTotal,
      enemyDamagePerSec: durationSec > 0 ? Math.round((enemyDamageTakenTotal / durationSec) * 10) / 10 : 0,
      enemyCrits: enemyDamageEvents.filter(item => item.crit).length,
      enemyMisses: enemyDamageEvents.filter(item => item.miss).length,
      partyDamageTakenEvents: playerDamageEvents.length,
      partyDamageTakenTotal,
      enemyDamageDealtTotal: partyDamageTakenTotal,
      damageExchangeRatio: partyDamageTakenTotal > 0 ? Math.round((enemyDamageTakenTotal / partyDamageTakenTotal) * 100) / 100 : null,
      partyDamageTakenPerSec: durationSec > 0 ? Math.round((partyDamageTakenTotal / durationSec) * 10) / 10 : 0,
      partyHpBefore,
      partyMaxHpBefore,
      partyHpAfter,
      partyMaxHpAfter,
      partyHpPercentAfter: partyMaxHpAfter > 0 ? Math.round((partyHpAfter / partyMaxHpAfter) * 100) / 100 : null,
      enemyHpAfter,
      enemyMaxHpAfter,
      enemyHpPercentAfter: enemyMaxHpAfter > 0 ? Math.round((enemyHpAfter / enemyMaxHpAfter) * 100) / 100 : null,
      healTotal,
      healToDamageTakenRatio: partyDamageTakenTotal > 0 ? Math.round((healTotal / partyDamageTakenTotal) * 100) / 100 : null,
      defenderDamageTaken,
      enemyDamageTakenByUnit,
      healEvents: statusHealEvents.length + potionHealEvents.length,
      skillHealEvents: skillHealEvents.length,
      skillHealTotal: skillHealEvents.reduce((sum, item) => sum + Number(item.heal || 0), 0),
      potionHealEvents: potionHealEvents.length,
      potionHealTotal: potionHealEvents.reduce((sum, item) => sum + Number(item.heal || 0), 0),
      tauntCount: Number(report.combatReport?.taunted || 0),
      statusCount: Number(report.combatReport?.statuses || 0),
      reportMoves: Number(report.combatReport?.moves || 0),
      reportTargetSwitches: Number(report.combatReport?.targetSwitches || 0),
      partyDeaths,
      partySurvivors,
      partyDeathTimingMs: partyDeathEvents.map(item => Number(firstCombatAt ? item.at - firstCombatAt : item.at)),
      bossKilled: Boolean(latestBoss?.dead),
      bossFinalHp: latestBoss ? Number(latestBoss.hp) : null,
      bossPreBattleHp,
      bossHpPercent: bossPreBattleHp && latestBoss ? Math.round((Number(latestBoss.hp) / bossPreBattleHp) * 100) / 100 : null,
      bossDamageTakenEvents: bossDamageEvents.length,
      bossDamageTakenTotal: bossDamageEvents.filter(item => !item.miss).reduce((sum, item) => sum + item.amount, 0),
      potionEvents: combatEvents.filter(item => item.type === 'ro:potion').length,
      lootPickups: combatEvents.filter(item => item.type === 'ro:lootPickup').length,
      lootDone: combatEvents.filter(item => item.type === 'ro:lootDone').length,
      skillEvents: combatEvents.filter(item => item.type === 'ro:playerSkill').length,
      requestSkillEvents: requestSkillEvents.length,
      skillTimingMs: combatEvents.filter(item => item.type === 'ro:playerSkill').map(item => Number(firstCombatAt ? item.at - firstCombatAt : item.at)),
      skillTargetEvents: combatEvents.filter(item => item.type === 'ro:playerSkill').map(item => ({
        uid: item.uid,
        skill: item.skill,
        targetEid: item.targetEid,
        targetUid: item.targetUid,
        heal: Number(item.heal || 0),
        timingMs: Number(firstCombatAt ? item.at - firstCombatAt : item.at)
      })),
      enemySkillTargets: combatEvents.filter(item => item.type === 'ro:playerSkill' && item.targetEid != null).length,
      allySkillTargets: combatEvents.filter(item => item.type === 'ro:playerSkill' && item.targetUid != null).length,
      healTargetEvents: healTimeline,
      healTimeline,
      healOverTotal,
      skillSpentTotal,
      healFirstTimingMs: healTimingMs[0] ?? null,
      healLastTimingMs: healTimingMs[healTimingMs.length - 1] ?? null,
      healAverageIntervalMs: healIntervals.length ? Math.round(healIntervals.reduce((sum, interval) => sum + interval, 0) / healIntervals.length) : null,
      healMaxIntervalMs: healIntervals.length ? Math.max(...healIntervals) : null,
      healTargetedSelf: statusHealEvents.filter(item => String(item.targetUid) === String(item.uid)).length,
      healTargetedAlly: statusHealEvents.filter(item => item.targetUid != null && String(item.targetUid) !== String(item.uid)).length,
      healTargetMissing: statusHealEvents.filter(item => item.targetUid == null).length,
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
      bossReportWording: report.settled
        ? (report.outcome === 'victory' ? /首領討伐成功/.test(report.reportText || '') : /首領戰失利/.test(report.reportText || ''))
        : true,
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
