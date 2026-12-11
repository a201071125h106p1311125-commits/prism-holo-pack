import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(root, 'prototype', 'home.js'), 'utf8');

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
      querySelectorAll: () => []
    });
  }
  return elements.get(id);
}

const context = {
  console,
  Date,
  Math,
  JSON,
  Number,
  Object,
  Array,
  String,
  Boolean,
  parseInt,
  parseFloat,
  isNaN,
  isFinite,
  URLSearchParams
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
context.setTimeout = (fn) => { fn?.(); return 0; };
context.clearTimeout = () => {};

const expose = `
;globalThis.__e2e = {
  get state() { return state; },
  APP_VERSION,
  confirmIntroName,
  setHomePlot,
  assignHero,
  claimMilestone,
  productionTick,
  equipItem,
  insertSocket,
  materialSourcePreview,
  zoneRecommendationPreview,
  defenseReadinessPreview,
  worldExpeditionPreview,
  currentZone,
  zoneUnlocked,
  zoneLockReasonText,
  promotionState,
  worldDefenders,
  defenders,
  worldCompanionCap,
  startWorldSkirmish,
  startEventBossBattle,
  settleWorld,
  settleNight,
  finalizeMorning,
  promoteHero,
  checkMainEnding,
  finalBossDefeatCount,
  STARTER_COMBAT_JOB_IDS,
  WORLD_ZONES,
  FINAL_ZONE_IDS,
  BOSS_PROFILES,
  RESOURCE_LABELS
};
`;

vm.runInNewContext(`${code}${expose}`, context, { filename: 'home.js' });
const g = context.__e2e;

const forbiddenExports = [
  'adminLogin', 'adminFill', 'adminUnlock', 'adminLevelDown', 'adminFreeJob',
  'adminChooseJob', 'adminLogout', 'adminDebug', 'debug'
];
const exportedKeys = new Set(Object.keys(g));
const forbiddenExposed = forbiddenExports.filter(key => exportedKeys.has(key));
if (forbiddenExposed.length) {
  throw new Error(`E2E 不應暴露管理員/除錯入口：${forbiddenExposed.join(', ')}`);
}

const before = {
  clearedZones: JSON.stringify(g.state.stats.clearedZones || {}),
  finalBosses: JSON.stringify(g.state.stats.finalBosses || {}),
  endingDone: g.state.endingDone,
  resources: JSON.stringify(g.state.resources)
};

// 只走公開 UI 對應流程：取名 → 放置生產建築 → 指派工人 → 生產 → 領取新手里程碑。
getElement('playerNameInput').value = 'E2E旅人';
g.confirmIntroName();
const player = g.state.roster.find(hero => hero.isPlayer);
if (!player) throw new Error('公開開場流程沒有建立主角');
const starter = g.state.roster.find(hero => hero.starter);
if (!starter) throw new Error('新手保底稀有戰鬥同伴沒有加入隊伍');
if (starter.rarity !== 'rare') throw new Error(`新手保底同伴稀有度應為 rare，實際為 ${starter.rarity}`);
if (!g.STARTER_COMBAT_JOB_IDS.includes(starter.job)) throw new Error(`新手保底同伴 ${starter.job} 不在戰鬥保底池`);
if (!starter.jobBase?.skill) throw new Error('新手保底同伴缺少戰鬥技能');
if (g.worldCompanionCap() < 1) throw new Error('新手保底同伴開場應可佔用一個大世界隨隊名額');
g.assignHero(starter.uid, 'world');
if (starter.assignment !== 'world') throw new Error('公開指派新手保底同伴加入大世界失敗');
const playerPromotion = g.promotionState(player);

const plotPlaced = g.setHomePlot('farm', 'plot-1');
if (!plotPlaced) throw new Error('公開放置農田失敗');
g.assignHero(player.uid, 'farm', 'farm');
g.productionTick();
g.claimMilestone('first-produce');

// 公開背包/同伴詳情流程：把初始武器、護甲與相容卡片配置給主角，避免 E2E 用未裝備的裸裝戰力估算。
['weapon', 'armor', 'shield'].forEach(slot => {
  const eq = g.state.equipment.find(item => item.slot === slot && !item.boundHero);
  if (eq) g.equipItem(eq.uid, player.uid);
});
g.state.socketCards.forEach(card => {
  if (card.boundEquip) return;
  const eq = g.state.equipment.find(item => item.boundHero === player.uid && item.slot === card.slot && item.slots.includes(null));
  if (eq) g.insertSocket(card.uid, eq.uid);
});
const loadout = {
  equipped: g.state.equipment.filter(eq => eq.boundHero === player.uid).map(eq => ({ uid: eq.uid, slot: eq.slot, name: eq.name, refine: eq.refine })),
  socketed: g.state.socketCards.filter(card => card.boundEquip).length
};

const material = g.materialSourcePreview();
const lockedSourceOnly = material.items?.find(item => !item.sources.some(source => source.available) && item.zoneSources.length);
const lockedSourceRecommendation = material.recommendations.find(text => text.includes('尚未解鎖'));
const lockedZoneSourceMisguided = material.items?.some(item => item.bestSource?.kind === 'zone' && item.bestSource.unlocked === false);

const defensePreview = g.defenseReadinessPreview();
g.assignHero(player.uid, 'defense');
const defenseAfterAssignment = g.defenseReadinessPreview();

// 大世界一般探索：只使用公開遠征入口與快照；iframe 即時戰鬥不在 Node E2E 中模擬。
g.assignHero(player.uid, 'world');
const expeditionZone = g.currentZone();
const expeditionStarted = g.startWorldSkirmish(false);
const w = g.state.world;
const defenders = (w.defenders || []).map(defender => ({
  uid: defender.uid,
  name: defender.name,
  job: defender.job,
  hp: defender.hp,
  maxHp: defender.maxHp,
  atk: defender.atk,
  def: defender.def,
  heal: defender.heal,
  role: defender.role,
  taunting: Boolean(defender.taunting),
  dead: Boolean(defender.dead)
}));
const enemies = (w.enemies || []).map(enemy => ({
  id: enemy.id,
  name: enemy.name,
  race: enemy.race,
  level: enemy.level,
  hp: enemy.hp,
  maxHp: enemy.maxHp,
  atk: enemy.atk,
  power: enemy.power,
  weakness: enemy.weakness,
  elite: Boolean(enemy.elite),
  miniBoss: Boolean(enemy.miniBoss),
  boss: Boolean(enemy.boss),
  apocalypse: Boolean(enemy.apocalypse)
}));

const defenderHp = defenders.reduce((sum, unit) => sum + Math.max(0, unit.hp), 0);
const defenderAtk = defenders.reduce((sum, unit) => sum + Math.max(0, unit.atk), 0);
const defenderHeal = defenders.reduce((sum, unit) => sum + Math.max(0, unit.heal || 0), 0);
const enemyHp = enemies.reduce((sum, unit) => sum + Math.max(0, unit.hp), 0);
const enemyAtk = enemies.reduce((sum, unit) => sum + Math.max(0, unit.atk), 0);
const projectedRoundsToClear = Math.ceil(enemyHp / Math.max(1, defenderAtk));
const projectedRoundsToFall = Math.ceil(defenderHp / Math.max(1, enemyAtk - defenderHeal));
const projectedOutcome = defenders.length === 0
  ? 'no-squad'
  : projectedRoundsToClear <= projectedRoundsToFall
    ? 'projected-win'
    : 'projected-loss';

const campaignSummary = {
  rosterCount: g.state.roster.length,
  worldCompanionCap: g.worldCompanionCap(),
  starter: { uid: starter.uid, job: starter.job, rarity: starter.rarity, assignment: starter.assignment, skill: starter.jobBase?.skill?.name || null },
  protagonistJob: player.job,
  protagonistLevel: player.level,
  promotionReady: playerPromotion.ready,
  blockers: [
    g.worldCompanionCap() >= 1 ? '新手保底戰鬥同伴已可加入大世界遠征；額外同伴數量仍隨主角晉升階段增加。' : '主角尚未晉升前，非玩家同伴無法加入大世界遠征，首趟遠征只能由主角擔任。',
    'Node 投影把敵方總攻擊力視為同輪壓力，未模擬 iframe 的逐目標鎖定、仇恨上限、走位與技能時機；projected-loss 是保守風險提示，不是真實戰敗結論。'
  ]
};

const rewardProjection = {
  firstClear: { essence: 1, shard: 2 },
  zoneLoot: expeditionZone.loot || {},
  coinEstimate: 12 + g.state.day * 2,
  normalRandomDrop: {
    equipment: 'zone-scaled chance, capped 22%–35%',
    card: 'zone-scaled chance, capped 18%–30%'
  },
  finalBossClear: g.FINAL_ZONE_IDS.includes(expeditionZone.id)
    ? { essence: 2, ore: 1, promotionCrystalChance: 0.55, cardChance: 0.5, equipmentChance: 0.5 }
    : null,
  note: '未實際取勝前不結算隨機掉落；此投影只檢查素材類別、靜保底與下一關可用資源類型。'
};

const finalBossReport = g.WORLD_ZONES
  .filter(zone => g.FINAL_ZONE_IDS.includes(zone.id))
  .map(zone => {
    const unlocked = g.zoneUnlocked(zone);
    const lockReason = unlocked ? '' : g.zoneLockReasonText(zone);
    const profile = zone.boss?.profile ? g.BOSS_PROFILES[zone.boss.profile] : null;
    return {
      id: zone.id,
      name: zone.name,
      unlocked,
      lockReason,
      requiresCleared: zone.requiresCleared || 0,
      unlockDay: zone.unlockDay,
      boss: {
        id: zone.boss?.profile || null,
        name: zone.boss?.name || '',
        weakness: zone.boss?.weakness || [],
        baseWorld: profile?.world || null
      },
      loot: zone.loot || {}
    };
  });

const after = {
  clearedZones: JSON.stringify(g.state.stats.clearedZones || {}),
  finalBosses: JSON.stringify(g.state.stats.finalBosses || {}),
  endingDone: g.state.endingDone,
  resources: JSON.stringify(g.state.resources)
};

if (before.clearedZones !== after.clearedZones) throw new Error('E2E 不應直接寫入 clearedZones');
if (before.finalBosses !== after.finalBosses) throw new Error('E2E 不應直接寫入 finalBosses');
if (before.endingDone !== after.endingDone) throw new Error('E2E 不應直接觸發 endingDone');

const report = {
  version: g.APP_VERSION,
  mode: 'public-flow-e2e',
  forbiddenExposed,
  publicActionsUsed: ['confirmIntroName', 'setHomePlot', 'assignHero', 'productionTick', 'claimMilestone', 'equipItem', 'insertSocket', 'materialSourcePreview', 'defenseReadinessPreview', 'startWorldSkirmish'],
  campaignSummary,
  freshIntro: {
    player: { uid: player.uid, name: player.name, job: player.job, level: player.level, assignment: player.assignment },
    starter: { uid: starter.uid, name: starter.name, job: starter.job, rarity: starter.rarity, assignment: starter.assignment, skill: starter.jobBase?.skill?.name || null },
    milestoneClaimed: Boolean(g.state.milestones.claimed['first-produce']),
    resources: g.state.resources,
    promotion: {
      ready: playerPromotion.ready,
      hint: playerPromotion.hint,
      nextLevel: playerPromotion.info?.nextLevel,
      material: playerPromotion.material,
      canPromote: playerPromotion.info?.canPromote
    },
    loadout
  },
  guide: {
    materialSource: material.text,
    materialRecommendations: material.recommendations,
    lockedSourceOnly: lockedSourceOnly || null,
    lockedSourceRecommendation: lockedSourceRecommendation || null,
    lockedZoneSourceMisguided: Boolean(lockedZoneSourceMisguided),
    defensePreviewBefore: defensePreview.text,
    defensePreviewAfter: defenseAfterAssignment.text
  },
  expedition: {
    zone: { id: expeditionZone.id, name: expeditionZone.name, level: expeditionZone.level },
    started: Boolean(expeditionStarted !== false && w.mode !== 'idle'),
    mode: w.mode,
    report: w.report,
    stamina: g.state.stamina,
    squadPower: w.power,
    enemyPower: w.enemyPower,
    homeSupport: w.homeSupport,
    defenders,
    enemies,
    rewardProjection,
    projected: {
      defenderHp,
      defenderAtk,
      defenderHeal,
      enemyHp,
      enemyAtk,
      roundsToClear: projectedRoundsToClear,
      roundsToFall: projectedRoundsToFall,
      outcome: projectedOutcome,
      conservative: true,
      note: 'Node E2E 只記錄公開戰鬥快照與保守投影；投影未模擬 iframe 的逐目標鎖定、仇恨上限、走位、技能時機、即時普攻、暴擊、閃避、狀態與掉落，真實結果仍需瀏覽器 iframe E2E 驗證。'
    }
  },
  finalBosses: finalBossReport,
  ending: {
    done: Boolean(g.state.endingDone),
    defeated: g.finalBossDefeatCount(),
    target: g.FINAL_ZONE_IDS.length,
    blocker: finalBossReport.filter(boss => !boss.unlocked).map(boss => `${boss.name}：${boss.lockReason}`)
  },
  archiveBoundary: {
    clearedZonesUnchanged: before.clearedZones === after.clearedZones,
    finalBossesUnchanged: before.finalBosses === after.finalBosses,
    endingDoneUnchanged: before.endingDone === after.endingDone
  }
};

console.log(JSON.stringify(report, null, 2));

if (lockedZoneSourceMisguided) throw new Error('素材來源把未解鎖區域誤導成目前可前往目標');
if (forbiddenExposed.length) throw new Error('管理員入口不應出現在 E2E 公開介面');
