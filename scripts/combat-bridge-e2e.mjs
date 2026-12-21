import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const homeCode = fs.readFileSync(path.join(root, 'prototype', 'home.js'), 'utf8');
const iframeHtml = fs.readFileSync(path.join(root, 'prototype', 'ro-auto-hunt.html'), 'utf8');
const iframeScript = iframeHtml.match(/<script>([\s\S]*)<\/script>/)?.[1] || '';

const elements = new Map();
function getElement(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      value: '',
      textContent: '',
      innerHTML: '',
      style: {},
      dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      addEventListener() {},
      querySelectorAll: () => [],
      contentWindow: null
    });
  }
  return elements.get(id);
}

const context = {
  console, Date, Math, JSON, Number, Object, Array, String, Boolean,
  parseInt, parseFloat, isNaN, isFinite, URLSearchParams
};
context.globalThis = context;
context.window = context;
context.location = { search: '', pathname: '/prototype/index.html', href: '' };
context.document = {
  body: { classList: { add() {}, remove() {}, toggle() {} } },
  activeElement: null,
  getElementById: getElement,
  querySelectorAll: () => [],
  addEventListener() {}
};
context.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
context.setInterval = () => 0;
context.clearInterval = () => {};
context.requestAnimationFrame = () => 0;
context.cancelAnimationFrame = () => {};
context.performance = { now: () => 0 };
context.confirm = () => true;
context.setTimeout = () => 0;
context.clearTimeout = () => {};

const expose = `
;globalThis.__bridge = {
  get state() { return state; },
  APP_VERSION,
  confirmIntroName,
  assignHero,
  startWorldSkirmish,
  handleRoBridgeMessage,
  worldDefenders,
  defenders,
  currentZone,
  zoneUnlocked,
  zoneLockReasonText,
  finalBossDefeatCount,
  FINAL_ZONE_IDS,
  WORLD_ZONES,
  BOSS_PROFILES
};
`;
vm.runInNewContext(`${homeCode}${expose}`, context, { filename: 'home.js' });
const g = context.__bridge;

function sendBridge(data) {
  g.handleRoBridgeMessage({ data, source: null });
}

const before = {
  clearedZones: JSON.stringify(g.state.stats.clearedZones || {}),
  finalBosses: JSON.stringify(g.state.stats.finalBosses || {}),
  endingDone: g.state.endingDone,
  equipment: g.state.equipment.length,
  cards: g.state.socketCards.length
};

getElement('playerNameInput').value = 'Bridge旅人';
g.confirmIntroName();
const player = g.state.roster.find(hero => hero.isPlayer);
if (!player) throw new Error('公開開場流程沒有建立主角');

g.assignHero(player.uid, 'world');
const started = g.startWorldSkirmish(false);
if (started === false || g.state.world.mode === 'idle') throw new Error('公開遠征流程未建立大世界遭遇戰');

const w = g.state.world;
const enemy = w.enemies[0];
const defender = w.defenders[0];
if (!enemy || !defender) throw new Error('橋接測試缺少敵人或防守者快照');

const enemyHpBefore = enemy.hp;
const defenderHpBefore = defender.hp;
const defenderSpBefore = defender.sp;
const potionHpBefore = g.state.potions.hp;
const heroExpBefore = player.exp;
const reportBefore = { ...w.combatReport };

sendBridge({ type: 'ro:ready', battle: 'world' });
sendBridge({ type: 'ro:bossPhase', battle: 'world', eid: enemy.eid, phase: 2, hp: enemy.hp, maxHp: enemy.maxHp });
sendBridge({
  type: 'ro:enemyDamage',
  battle: 'world',
  eid: enemy.eid,
  amount: 12,
  crit: true,
  statuses: [{ type: 'poison', turns: 2, power: 5 }]
});
sendBridge({
  type: 'ro:playerStatus',
  battle: 'world',
  uid: defender.uid,
  hp: 30,
  sp: 80,
  shieldTurns: 2,
  skillCooldown: 1,
  statuses: [],
  heal: 6
});
sendBridge({
  type: 'ro:playerDamage',
  battle: 'world',
  uid: defender.uid,
  amount: 4,
  heal: 0,
  taunted: true,
  hp: 26,
  sp: 80
});
sendBridge({
  type: 'ro:potion',
  battle: 'world',
  kind: 'hp',
  uid: defender.uid,
  hp: 34,
  sp: 80,
  heal: 8
});
sendBridge({ type: 'ro:lootPickup', battle: 'world', drop: { type: 'exp', amount: 8 } });

const report = w.combatReport;
const after = {
  clearedZones: JSON.stringify(g.state.stats.clearedZones || {}),
  finalBosses: JSON.stringify(g.state.stats.finalBosses || {}),
  endingDone: g.state.endingDone,
  equipment: g.state.equipment.length,
  cards: g.state.socketCards.length
};

g.state.battle = {
  defenders: [{
    uid: player.uid,
    name: player.name,
    hp: 30,
    maxHp: player.maxHp || player.hp,
    sp: 80,
    maxSp: player.maxSp || player.sp || 100,
    dead: false,
    statuses: []
  }]
};
sendBridge({
  type: 'ro:playerStatus',
  battle: 'defense',
  uid: player.uid,
  hp: 38,
  sp: 90,
  shieldTurns: 1,
  skillCooldown: 2,
  statuses: [{ type: 'poison', turns: 1, power: 2 }],
  heal: 8,
  taunted: true
});
const defenseReport = g.state.battle.combatReport;
const defenseDefender = g.state.battle.defenders[0];
const defenseChecks = {
  // v563 起「狀態觸發（statuses）」只記我方施加的狀態；我方被上狀態改記在 defenderStatused，
  // 否則一晚被圍毆上百次會被算成「觸發 354 次」。
  defenseStatusRecorded: defenseReport.defenderStatused === 1 && defenseReport.statuses === 0,
  defenseHealRecorded: defenseReport.heal === 8,
  defenseTauntRecorded: defenseReport.taunted === 1,
  defenseHpRecorded: defenseDefender.hp === 38,
  defenseSpRecorded: defenseDefender.sp === 90,
  defenseShieldRecorded: defenseDefender.shieldTurns === 1,
  defenseCooldownRecorded: defenseDefender.skillCooldown === 2,
  defenseStatusesSynced: Array.isArray(defenseDefender.statuses) && defenseDefender.statuses.some(status => status.type === 'poison')
};

const checks = {
  ...defenseChecks,
  enemyHpReduced: enemy.hp === Math.max(0, enemyHpBefore - 12),
  enemyPhaseRecorded: enemy.phase === 2,
  enemyStatusRecorded: Array.isArray(enemy.statuses) && enemy.statuses.some(status => status.type === 'poison'),
  defenderHpRecorded: defender.hp === 34,
  defenderSpRecorded: defender.sp === 80,
  defenderShieldRecorded: defender.shieldTurns === 2,
  defenderCooldownRecorded: defender.skillCooldown === 1,
  defenderDamageRecorded: defender.lastDamage === 4,
  potionConsumed: g.state.potions.hp === Math.max(0, potionHpBefore - 1),
  heroExpIncreased: player.exp >= heroExpBefore + 8,
  reportAttacks: report.attacks === (reportBefore.attacks || 0) + 1,
  reportDamage: report.damage === (reportBefore.damage || 0) + 12,
  reportCrit: report.crits === (reportBefore.crits || 0) + 1,
  reportStatus: report.statuses === (reportBefore.statuses || 0) + 1,
  reportTaken: report.taken === (reportBefore.taken || 0) + 4,
  reportTaunt: report.taunted === (reportBefore.taunted || 0) + 1,
  reportHeal: report.heal === (reportBefore.heal || 0) + 14,
  archiveBoundary: after.clearedZones === before.clearedZones
    && after.finalBosses === before.finalBosses
    && after.endingDone === before.endingDone
    && after.equipment === before.equipment
    && after.cards === before.cards
};

const iframeMessageTypes = [...new Set([...iframeScript.matchAll(/type:\s*'(ro:[^']+)'/g)].map(match => match[1]))].sort();
const homeHandledTypes = [...new Set([...homeCode.matchAll(/data\.type === '(ro:[^']+)'/g)].map(match => match[1]))].sort();
const unsupportedByHome = iframeMessageTypes.filter(type => !homeHandledTypes.includes(type));
const notEmittedByIframe = homeHandledTypes.filter(type => !iframeMessageTypes.includes(type));

if (!Object.values(checks).every(Boolean)) {
  throw new Error(`戰鬥橋接狀態錯誤：${JSON.stringify(checks)}`);
}
if (unsupportedByHome.length) {
  throw new Error(`iframe 發出但主程式未處理：${unsupportedByHome.join(', ')}`);
}

const finalBosses = g.WORLD_ZONES
  .filter(zone => g.FINAL_ZONE_IDS.includes(zone.id))
  .map(zone => ({
    id: zone.id,
    unlocked: g.zoneUnlocked(zone),
    lockReason: g.zoneUnlocked(zone) ? '' : g.zoneLockReasonText(zone),
    baseWorld: zone.boss?.profile ? g.BOSS_PROFILES[zone.boss.profile]?.world : null
  }));

const output = {
  version: g.APP_VERSION,
  mode: 'combat-bridge-e2e',
  checks,
  bridgeMessages: {
    iframeEmitted: iframeMessageTypes,
    homeHandled: homeHandledTypes,
    unsupportedByHome,
    notEmittedByIframe
  },
  combatSnapshot: {
    zone: { id: g.currentZone().id, name: g.currentZone().name },
    defender: { uid: defender.uid, job: defender.job, hp: defender.hp, maxHp: defender.maxHp, atk: defender.atk, def: defender.def, heal: defender.heal, shieldTurns: defender.shieldTurns, skillCooldown: defender.skillCooldown, dead: Boolean(defender.dead) },
    enemy: { id: enemy.id, name: enemy.name, level: enemy.level, hp: enemy.hp, maxHp: enemy.maxHp, phase: enemy.phase, weakness: enemy.weakness, statuses: enemy.statuses },
    report,
    defense: { defender: defenseDefender, report: defenseReport }
  },
  finalBosses,
  caveat: '此驅動驗證 iframe 與主程式之間的訊息欄位、HP/SP/狀態/戰報/藥水/經驗與存檔邊界；畫面動畫、requestAnimationFrame 循環、即時 RNG 與掉落仍需真實瀏覽器 iframe E2E 驗證。'
};

console.log(JSON.stringify(output, null, 2));
