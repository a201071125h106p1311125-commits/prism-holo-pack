import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(root, 'prototype', 'home.js'), 'utf8');
const scriptCode = fs.readFileSync(path.join(root, 'scripts', 'final-campaign-e2e.mjs'), 'utf8');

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
  productionTick,
  claimMilestone,
  equipItem,
  insertSocket,
  materialSourcePreview,
  zoneRecommendationPreview,
  defenseReadinessPreview,
  currentZone,
  zoneUnlocked,
  zoneLockReasonText,
  finalBossGateState,
  finalBossGateProgression,
  bossAdvancementCrystalExpected,
  FINAL_BOSS_REQUIRED_STAGE,
  FINAL_BOSS_REQUIRED_LEVEL,
  BOSS_ADVANCEMENT_CRYSTAL_CHANCE,
  BOSS_GENERAL_CRYSTAL_FALLBACK_CHANCE,
  promotionState,
  worldDefenders,
  defenders,
  worldCompanions,
  worldCompanionCap,
  rosterCap,
  heroStats,
  heroSkill,
  defenderTaunting,
  defenderRole,
  combatPower,
  startWorldSkirmish,
  settleWorld,
  settleNight,
  finalizeMorning,
  tickWorldCooldown,
  promoteHero,
  chooseBranch,
  refineEquipment,
  upgradeSocketCard,
  healHero,
  worldExpeditionPreview,
  defenseReadinessPreview,
  growthGapPreview,
  squadLoadoutPreview,
  recoveryReadinessPreview,
  checkMainEnding,
  finalBossDefeatCount,
  selectWorldZone,
  recruit,
  craft,
  upgradeEquipment,
  upgradeDefense,
  upgradeFacility,
  assignOutpost,
  upgradeOutpost,
  outpostState,
  outpostUpgradeState,
  availableRecruitJobs,
  recruitJobWeight,
  offlinePreview,
  MILESTONES,
  RECIPES,
  WORLD_ZONES,
  FINAL_ZONE_IDS,
  BOSS_PROFILES,
  EQUIP_QUALITY,
  PROTAGONIST_BRANCHES,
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

const report = {
  mode: 'final-campaign-e2e',
  version: g.APP_VERSION,
  skipped: false,
  publicActionsUsed: [
    'confirmIntroName', 'setHomePlot', 'assignHero', 'productionTick', 'claimMilestone',
    'equipItem', 'insertSocket', 'craft', 'upgradeEquipment', 'promoteHero', 'chooseBranch',
    'refineEquipment', 'upgradeSocketCard', 'healHero', 'recruit', 'upgradeDefense', 'upgradeFacility',
    'assignOutpost', 'upgradeOutpost', 'offlinePreview',
    'selectWorldZone', 'startWorldSkirmish', 'settleWorld', 'settleNight', 'finalizeMorning',
    'checkMainEnding'
  ],
  adminActionsClicked: [],
  forbiddenExposed,
  days: [],
  finalBosses: [],
  regularBosses: [],
  regularBossIframeVerified: false,
  regularBossCoverage: 'scripts/regular-boss-browser-e2e.mjs 可獨立驅動一般區 Boss 真實 RO iframe 長戰；本 Node Campaign 的 regularBosses[] 只驗證公開 Boss 結算路徑、Boss 防守者/敵人快照、Node 保守戰力投影與掉落，不記錄即時回合、走位、技能時機、死亡時機或真實勝敗。',
  ending: {},
  gaps: [],
  caveat: 'Node E2E 只呼叫公開流程函式；它推進生產、製作、裝備配置與升階、同伴晉升、公開召喚、區域選擇、遠征結算與結局檢查。settleWorld(true) 用來代表 RO iframe 已回報勝利，以驗證公開結算、解鎖、掉落與結局路徑；Node 本身沒有模擬即時戰鬥，也不能證明最終 Boss 實際可勝。戰鬥傷害由 RO iframe 即時橋接處理，這裡依據公開快照做保守回合數與戰力投影，不直接寫入 clearedZones、finalBosses 或 endingDone。',
  browserFinalBossCombatVerified: false,
  settlementBasis: 'Public settleWorld(true) represents an RO iframe victory for settlement/reward-path testing; combat viability is estimated only by the conservative snapshot projection.',
  combatVerification: {
    publicFlowReachedBoss: false,
    publicSettlementRecorded: false,
    stageGateEnforced: true,
    nodeProjectionOnly: true,
    realIframeCombatVerified: false,
    browserHarnessBlocker: 'A non-admin Playwright driver exists in scripts/final-boss-browser-e2e.mjs: it advances regular zones through public flow, reaches a final Boss, and waits for the RO iframe to settle without calling settleWorld for the Boss fight. This Node report still records only the settlement/projection path and does not observe that live Boss battle.',
    outcomeSemantics: '最終 Boss 需主角完成 Stage 4（四轉、Lv.36）才會解鎖；未達門檻時 reportSource=stage-gate、戰鬥未開始且沒有 Boss 結算或掉落。finalBosses[].defeated 與 regularBosses[].bossKillsAfter 增加都只代表公開結算/掉落路徑完成；它們不代表真實 RO iframe Boss 勝利。projection.outcome 是保守 Node 快照估算，reportSource=settlement-default 表示沒有記錄到即時 RO 戰報。'
  },
  verificationMatrix: {
    source: 'node-campaign-projection',
    projectionOnly: true,
    realRoBattleOpened: false,
    realCombatStatsRecorded: false,
    realDurationRecorded: false,
    realDeathTurnRecorded: false,
    realDpsCheckRecorded: false,
    realHealingTimelineRecorded: false,
    realPostBattleLootVerified: false,
    bossPhasePressureRecorded: false,
    verified: false,
    requiredChecks: [
      'RO iframe 開戰與即時傷害橋接',
      '戰鬥時長、死亡時機與存活人數',
      'Boss 階段切換與反擊壓力',
      '我方 DPS、治療時序與 SP 消耗',
      '戰後掉落是否支撐下一關'
    ],
    unverifiedReasons: [
      'Node Campaign 只走公開結算、保守快照投影與掉落路徑，沒有 RO iframe 即時回合、走位或技能時機',
      '投影勝敗、settlement-default 戰報與結算獎勵不能替代真實長戰勝敗或戰後掉落驗證'
    ]
  }
};

const clone = (value) => JSON.parse(JSON.stringify(value ?? null));
const resources = () => clone(g.state.resources);
const emptyCombatReport = () => ({ attacks: 0, damage: 0, taken: 0, heal: 0, crits: 0, misses: 0, statuses: 0, taunted: 0, skills: 0, moves: 0, targetSwitches: 0 });
const equipmentScore = (eq) => {
  const rank = Object.keys(g.EQUIP_QUALITY).indexOf(eq.quality);
  const base = Object.entries(eq.baseStats || {}).reduce((sum, [, value]) => sum + (typeof value === 'number' ? value : 0), 0);
  return rank * 1000 + Number(eq.refine || 0) * 50 + base;
};
const claimAvailableMilestones = () => {
  const claimed = [];
  g.MILESTONES.forEach(milestone => {
    const before = Boolean(g.state.milestones.claimed[milestone.id]);
    g.claimMilestone(milestone.id);
    if (!before && g.state.milestones.claimed[milestone.id]) claimed.push(milestone.id);
  });
  return claimed;
};
const applyPublicLoadout = () => {
  const combatHeroes = g.state.roster
    .filter(hero => !hero.injured && (hero.isPlayer || hero.starter || hero.assignment === 'world' || hero.assignment === 'defense'));
  ['weapon', 'armor', 'shield'].forEach(slot => {
    const candidates = g.state.equipment
      .filter(eq => eq.slot === slot && !eq.boundHero && !eq.locked)
      .sort((a, b) => equipmentScore(b) - equipmentScore(a));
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
const applyPublicProgression = () => {
  g.state.roster.forEach(hero => {
    if (hero.injured && g.state.resources.food >= 10) g.healHero(hero.uid);
    const promo = g.promotionState(hero);
    if (!promo.ready) return;
    g.promoteHero(hero.uid);
    if (hero.isPlayer && hero.job === 'traveler') g.chooseBranch(hero.uid, g.PROTAGONIST_BRANCHES[0]);
  });
  g.state.equipment.filter(eq => eq.boundHero).forEach(eq => {
    for (let refine = 0; refine < 10; refine += 1) g.refineEquipment(eq.uid);
  });
  g.state.socketCards.slice().forEach(card => {
    for (let level = 0; level < 10; level += 1) g.upgradeSocketCard(card.uid);
  });
};
const setupPublicHomeDefense = () => {
  [['wall', 'plot-2'], ['tower', 'plot-3'], ['barracks', 'plot-4']].forEach(([id, plot]) => {
    g.setHomePlot(id, plot);
  });
  ['wall', 'tower', 'barracks'].forEach(type => {
    for (let level = 0; level < 3; level += 1) g.upgradeDefense(type);
  });
  g.upgradeFacility('warehouse');
};
const setupPublicOutposts = () => {
  const unlockedZones = g.WORLD_ZONES.filter(zone => !g.FINAL_ZONE_IDS.includes(zone.id) && g.state.stats.clearedZones[zone.id]);
  for (const zone of unlockedZones) {
    const preview = g.outpostState(zone);
    if (!preview.unlocked || !preview.resource) continue;
    const hero = g.state.roster.find(candidate => !candidate.isPlayer && !candidate.starter && !candidate.injured && candidate.assignment === 'idle')
      || g.state.roster.find(candidate => !candidate.isPlayer && !candidate.starter && !candidate.injured && !['world', 'defense', 'outpost'].includes(candidate.assignment));
    if (!hero) continue;
    g.assignOutpost(zone.id, hero.uid);
    g.upgradeOutpost(zone.id);
  }
};
const outpostSnapshot = () => g.WORLD_ZONES
  .filter(zone => !g.FINAL_ZONE_IDS.includes(zone.id))
  .map(zone => {
    const base = g.outpostState(zone);
    const upgrade = g.outpostUpgradeState(zone);
    const record = g.state.outposts[zone.id];
    const hero = base.hero;
    return {
      zoneId: zone.id,
      zoneName: zone.name,
      unlocked: Boolean(base.unlocked),
      resource: base.resource,
      assigned: Boolean(base.worker),
      worker: record?.worker ?? null,
      hero: hero ? { uid: hero.uid, name: hero.name, job: hero.job } : null,
      level: record?.level || 1,
      production: Number(base.amount || 0),
      nextProduction: Number(base.nextAmount || 0),
      maxed: Boolean(base.maxed),
      upgradeCost: clone(upgrade.cost || {}),
      resourceCost: clone(upgrade.resource || {}),
      upgradeDisabled: Boolean(upgrade.disabled),
      upgradeHint: upgrade.hint || ''
    };
  })
  .filter(item => item.unlocked || item.assigned);
const loadoutSnapshot = () => {
  const equipped = g.state.equipment.filter(eq => eq.boundHero);
  return {
    equipped: equipped.length,
    boundCards: g.state.socketCards.filter(card => card.boundEquip).length,
    refineTotal: equipped.reduce((sum, eq) => sum + Number(eq.refine || 0), 0),
    averageEquipmentScore: Math.round(equipped.reduce((sum, eq) => sum + equipmentScore(eq), 0) / Math.max(1, equipped.length)),
    cardLevelTotal: g.state.socketCards.reduce((sum, card) => sum + Number(card.level || 1), 0)
  };
};
const expToReachLevel = (hero, targetLevel) => {
  if (!targetLevel || hero.level >= targetLevel) return 0;
  let needed = 0;
  for (let level = hero.level; level < targetLevel; level += 1) needed += level * 20;
  return Math.max(0, needed - (hero.exp || 0));
};
const heroSnapshot = (hero) => {
  const promo = g.promotionState(hero);
  const expToPromote = typeof promo.expToPromote === 'number' ? promo.expToPromote : expToReachLevel(hero, promo.info?.nextLevel || 0);
  return {
    uid: hero.uid,
    name: hero.name,
    job: hero.job,
    rarity: hero.rarity,
    level: hero.level,
    exp: hero.exp,
    expThreshold: hero.level * 20,
    expNeeded: Math.max(0, hero.level * 20 - hero.exp),
    expToPromote,
    assignment: hero.assignment,
    injured: Boolean(hero.injured),
    advanceStage: hero.advanceStage,
    power: g.combatPower(hero),
    promotion: {
      ready: Boolean(promo.ready),
      canPromote: Boolean(promo.info?.canPromote),
      nextLevel: promo.info?.nextLevel || null,
      material: promo.material || 0,
      cost: promo.cost ? clone(promo.cost) : {},
      missingTexts: Array.isArray(promo.resource?.missing) ? clone(promo.resource.missing) : [],
      hint: promo.hint || ''
    }
  };
};
const lightUnit = (unit) => ({
  id: unit.id,
  name: unit.name,
  race: unit.race,
  level: unit.level,
  hp: unit.hp,
  maxHp: unit.maxHp,
  atk: unit.atk,
  def: unit.def || 0,
  heal: unit.heal || 0,
  power: unit.power,
  dodge: unit.dodge,
  crit: unit.crit,
  taunting: Boolean(unit.taunting),
  healer: Boolean(unit.healer),
  boss: Boolean(unit.boss),
  elite: Boolean(unit.elite),
  miniBoss: Boolean(unit.miniBoss),
  apocalypse: Boolean(unit.apocalypse),
  weakness: [...(unit.weakness || [])],
  trait: unit.trait || ''
});
const zoneSnapshot = (zone) => ({
  id: zone.id,
  name: zone.name,
  level: zone.level,
  unlocked: g.zoneUnlocked(zone),
  lockReason: g.zoneUnlocked(zone) ? '' : g.zoneLockReasonText(zone),
  requiresCleared: zone.requiresCleared || 0,
  unlockDay: zone.unlockDay,
  boss: zone.boss ? { profile: zone.boss.profile || null, name: zone.boss.name, race: zone.boss.race, weakness: [...(zone.boss.weakness || [])] } : null,
  loot: clone(zone.loot || {})
});
const buildProjection = (defenders, enemies, squadPower, enemyPower) => {
  const defenderHp = defenders.reduce((sum, unit) => sum + Math.max(0, unit.hp), 0);
  const defenderAtk = defenders.reduce((sum, unit) => sum + Math.max(0, unit.atk), 0);
  const defenderDef = defenders.reduce((sum, unit) => sum + Math.max(0, unit.def), 0);
  const defenderHeal = defenders.reduce((sum, unit) => sum + Math.max(0, unit.heal), 0);
  const enemyHp = enemies.reduce((sum, unit) => sum + Math.max(0, unit.hp), 0);
  const enemyAtk = enemies.reduce((sum, unit) => sum + Math.max(0, unit.atk), 0);
  const enemyDef = enemies.reduce((sum, unit) => sum + Math.max(0, unit.def), 0);
  const defenderCount = Math.max(1, defenders.length);
  const enemyCount = Math.max(1, enemies.length);
  const estimatedDefenderAtk = Math.max(1, defenderAtk - Math.floor(enemyDef / enemyCount));
  const estimatedEnemyAtk = Math.max(1, enemyAtk - Math.floor(defenderDef / defenderCount) - defenderHeal);
  const roundsToClear = Math.ceil(enemyHp / Math.max(1, defenderAtk));
  const roundsToFall = Math.ceil(defenderHp / Math.max(1, enemyAtk - defenderHeal));
  const estimatedRoundsToClear = Math.ceil(enemyHp / estimatedDefenderAtk);
  const estimatedRoundsToFall = Math.ceil(defenderHp / estimatedEnemyAtk);
  const survivalMargin = roundsToFall - roundsToClear;
  const damageRoundGap = defenderAtk - enemyAtk;
  const projectedOutcome = defenders.length === 0
    ? 'no-squad'
    : roundsToClear <= roundsToFall
      ? 'projected-win'
      : 'projected-loss';
  const powerRatio = enemyPower > 0 ? Number((squadPower / Math.max(1, enemyPower)).toFixed(3)) : null;
  const squadSupport = {
    taunters: defenders.filter(defender => Boolean(defender.taunting)).length,
    healers: defenders.filter(defender => Boolean(defender.healer) || Number(defender.heal || 0) > 0).length,
    missingTaunt: defenders.filter(defender => Boolean(defender.taunting)).length === 0,
    missingHealer: defenders.filter(defender => Boolean(defender.healer) || Number(defender.heal || 0) > 0).length === 0
  };
  return {
    defenderHp,
    defenderAtk,
    defenderDef,
    defenderHeal,
    enemyHp,
    enemyAtk,
    enemyDef,
    roundsToClear,
    roundsToFall,
    estimatedRoundsToClear,
    estimatedRoundsToFall,
    survivalMargin,
    damageRoundGap,
    collapseRound: roundsToFall,
    projectedOutcome,
    powerRatio,
    powerGap: Math.max(0, enemyPower - squadPower),
    requiredSquadPower: enemyPower,
    squadSupport,
    conservative: true,
    note: '投影未模擬 iframe 逐目標鎖定、走位、技能時機、暴擊、閃避、狀態與即時傷害；projected-loss 是保守風險，不是真實戰敗結論。'
  };
};

getElement('playerNameInput').value = 'Campaign旅人';
g.confirmIntroName();
const player = g.state.roster.find(hero => hero.isPlayer);
const starter = g.state.roster.find(hero => hero.starter);
if (!player) throw new Error('公開開場流程沒有建立主角');
if (!starter) throw new Error('新手保底稀有戰鬥同伴沒有加入隊伍');

g.setHomePlot('farm', 'plot-1');
g.assignHero(starter.uid, 'defense');

const plannedZones = [...g.WORLD_ZONES.filter(zone => !g.FINAL_ZONE_IDS.includes(zone.id)), ...g.WORLD_ZONES.filter(zone => g.FINAL_ZONE_IDS.includes(zone.id))];

for (const zone of plannedZones) {
  const day = g.state.day;
  const isFinal = g.FINAL_ZONE_IDS.includes(zone.id);

  const existingProductionWorker = g.state.roster.find(hero => !hero.isPlayer && g.state.buildings[hero.assignment]);
  if (!existingProductionWorker) g.assignHero(player.uid, 'farm', 'farm');
  g.productionTick();
  const productionMilestones = claimAvailableMilestones();
  applyPublicProgression();
  g.assignHero(player.uid, 'world');
  const healAmount = hero => Number(g.heroStats(hero).heal || 0);
  const supportHeroes = g.state.roster.filter(hero => !hero.isPlayer && !hero.injured && (g.defenderTaunting(hero) || healAmount(hero) > 0));
  const tauntHero = supportHeroes.find(g.defenderTaunting);
  const healerHero = supportHeroes.find(hero => healAmount(hero) > 0);
  if (tauntHero) g.assignHero(tauntHero.uid, 'world');
  if (healerHero) g.assignHero(healerHero.uid, 'world');
  const defenderAlready = g.state.roster.find(hero => !hero.isPlayer && !hero.injured && hero.assignment === 'defense');
  if (!defenderAlready) {
    const filler = g.state.roster.find(hero => !hero.isPlayer && !hero.injured && !supportHeroes.includes(hero)) || starter;
    if (filler) g.assignHero(filler.uid, 'defense');
  }
  const fallbackCombat = g.state.roster.find(hero => !hero.isPlayer && !hero.injured && !['defense', 'outpost'].includes(hero.assignment) && !g.state.buildings[hero.assignment]);
  if (fallbackCombat) g.assignHero(fallbackCombat.uid, 'world');
  g.state.roster.forEach(hero => {
    const isProduction = Boolean(g.state.buildings[hero.assignment]);
    if (!hero.isPlayer && !hero.injured && !['defense', 'outpost'].includes(hero.assignment) && !isProduction) {
      g.assignHero(hero.uid, 'world');
    }
  });
  setupPublicOutposts();
  const emptyProductionBuilding = Object.entries(g.state.buildings || {}).find(([, building]) => building.plot && !building.worker)
    || Object.entries(g.state.buildings || {}).find(([, building]) => !building.worker);
  const productionReserve = g.state.roster.find(hero => !hero.isPlayer && !hero.starter && !hero.injured && hero.assignment === 'idle')
    || g.state.roster.find(hero => !hero.isPlayer && !hero.starter && !hero.injured && hero.assignment === 'world')
    || g.state.roster.find(hero => !hero.isPlayer && !hero.starter && !hero.injured && hero.assignment === 'outpost');
  if (emptyProductionBuilding && productionReserve) {
    const [buildingId] = emptyProductionBuilding;
    g.assignHero(productionReserve.uid, buildingId, buildingId);
  }

  const craftAttempts = [];
  for (const recipe of g.RECIPES) {
    const beforeResources = resources();
    const beforeEquipment = g.state.equipment.length;
    const beforeCards = g.state.socketCards.length;
    g.craft(recipe.id);
    const afterResources = resources();
    const changed = JSON.stringify(beforeResources) !== JSON.stringify(afterResources)
      || g.state.equipment.length !== beforeEquipment
      || g.state.socketCards.length !== beforeCards;
    craftAttempts.push({ id: recipe.id, attempted: true, changed });
  }

  g.state.equipment.filter(equip => !equip.boundHero).slice().forEach(equip => g.upgradeEquipment(equip.uid));

  if (g.state.roster.length < g.rosterCap() && g.state.resources.coin >= 80 && g.state.stamina >= 10) {
    g.recruit(1);
  }

  applyPublicLoadout();
  applyPublicProgression();
  setupPublicHomeDefense();

  const selected = g.selectWorldZone(zone.id);
  for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
  const beforeResources = resources();
  const beforeEquipment = g.state.equipment.length;
  const beforeCards = g.state.socketCards.length;
  const squadBefore = g.state.roster.filter(hero => hero.assignment === 'world' && !hero.injured).map(heroSnapshot);
  const loadout = loadoutSnapshot();

  const grindRounds = isFinal ? 0 : Number.POSITIVE_INFINITY;
  let started = false;
  let modeAfterStart = 'idle';
  let cooldownAfterStart = 0;
  let defenders = [];
  let enemies = [];
  let boss = null;
  let squadPower = 0;
  let enemyPower = 0;
  let homeSupport = 0;
  let farmingRounds = 0;
  let w = g.state.world;
  let bossChallenge = null;
  const gate = g.finalBossGateState();
  const blockedFinal = Boolean(isFinal && !gate.passed);

  if (blockedFinal) g.selectWorldZone(zone.id);

  for (let round = 0; round <= grindRounds && !blockedFinal; round += 1) {
    if (round > 0) {
      g.selectWorldZone(zone.id);
      for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
    }
    const bossReserve = isFinal ? 0 : 25;
    const staminaNeeded = isFinal ? 25 : 15;
    if (g.state.stamina < staminaNeeded + bossReserve) break;
    const attempt = g.startWorldSkirmish(false, isFinal);
    w = g.state.world;
    if (w.mode === 'idle') break;
    farmingRounds = round + 1;
    if (round === 0) {
      started = attempt !== false;
      modeAfterStart = w.mode;
      cooldownAfterStart = w.cooldown;
      defenders = (w.defenders || []).map(lightUnit);
      enemies = (w.enemies || []).map(lightUnit);
      boss = enemies.find(unit => unit.boss) || null;
      squadPower = w.power;
      enemyPower = w.enemyPower;
      homeSupport = w.homeSupport;
    }
    g.settleWorld(true);
  }

  if (blockedFinal) {
    defenders = [];
    enemies = [];
    boss = null;
    squadPower = 0;
    enemyPower = 0;
    homeSupport = 0;
    farmingRounds = 0;
    modeAfterStart = 'idle';
  }

  if (!isFinal) {
    const bossKillsBefore = g.state.stats.bossKills;
    bossChallenge = {
      action: 'world-boss',
      publicFlowOnly: true,
      settlementBasis: '公開 settleWorld(true) 結算路徑；Node 投影與掉落快照，未觀察 RO iframe 即時勝負。',
      attempted: false,
      started: false,
      squadPower: 0,
      enemyPower: 0,
      boss: null,
      defenders: [],
      enemies: [],
      projection: null,
      loot: null,
      reportSource: 'not-started',
      bossKillsBefore,
      bossKillsAfter: bossKillsBefore,
      reason: ''
    };
    if (g.state.stamina >= 25) {
      g.selectWorldZone(zone.id);
      for (let tick = 0; tick < 10; tick += 1) g.tickWorldCooldown();
      const bossAttempt = g.startWorldSkirmish(false, true);
      w = g.state.world;
      if (w.mode !== 'idle') {
        const bossDefenders = (w.defenders || []).map(lightUnit);
        const bossEnemies = (w.enemies || []).map(lightUnit);
        const bossEnemy = bossEnemies.find(unit => unit.boss) || null;
        const bossSquadPower = w.power;
        const bossEnemyPower = w.enemyPower;
        bossChallenge.attempted = true;
        bossChallenge.started = bossAttempt !== false;
        bossChallenge.squadPower = bossSquadPower;
        bossChallenge.enemyPower = bossEnemyPower;
        bossChallenge.boss = bossEnemy;
        bossChallenge.defenders = bossDefenders;
        bossChallenge.enemies = bossEnemies;
        g.settleWorld(true);
        const bossLoot = w.lastLoot ? clone(w.lastLoot) : null;
        const bossCombatReport = bossLoot?.report ? clone(bossLoot.report) : emptyCombatReport();
        const bossReportActive = Boolean(w.combatReport && (w.combatReport.attacks > 0 || w.combatReport.damage > 0 || w.combatReport.taken > 0));
        bossChallenge.loot = bossLoot;
        bossChallenge.combatReport = bossCombatReport;
        bossChallenge.reportSource = bossReportActive ? 'ro-bridge' : 'settlement-default';
        bossChallenge.bossKillsAfter = g.state.stats.bossKills;
        bossChallenge.projection = buildProjection(bossDefenders, bossEnemies, bossSquadPower, bossEnemyPower);
      } else {
        bossChallenge.reason = 'world remains idle after public Boss start';
      }
    } else {
      bossChallenge.reason = `stamina ${g.state.stamina} below Boss cost 25`;
    }
  }

  const projection = buildProjection(defenders, enemies, squadPower, enemyPower);
  const {
    defenderHp,
    defenderAtk,
    defenderDef,
    defenderHeal,
    enemyHp,
    enemyAtk,
    enemyDef,
    roundsToClear,
    roundsToFall,
    estimatedRoundsToClear,
    estimatedRoundsToFall,
    survivalMargin,
    damageRoundGap,
    projectedOutcome,
    powerRatio,
    powerGap,
    requiredSquadPower,
    squadSupport
  } = projection;

  const loot = blockedFinal ? null : (w.lastLoot ? clone(w.lastLoot) : null);
  const combatReport = blockedFinal ? emptyCombatReport() : (loot?.report ? clone(loot.report) : emptyCombatReport());
  const combatReportActive = !blockedFinal && Boolean(w.combatReport && (w.combatReport.attacks > 0 || w.combatReport.damage > 0 || w.combatReport.taken > 0));
  const reportSource = (!isFinal || gate.passed)
    ? (combatReportActive ? 'ro-bridge' : 'settlement-default')
    : 'stage-gate';
  const casualties = defenders.filter(unit => Boolean(unit.dead)).length;
  const combatMembers = loot?.members ? clone(loot.members) : [];
  const afterResources = resources();
  const resourceDelta = Object.fromEntries(Object.keys(afterResources).map(key => [key, afterResources[key] - (beforeResources[key] || 0)]));

  const postCombatMilestones = claimAvailableMilestones();

  const dayReport = {
    day,
    zone: zoneSnapshot(zone),
    selected,
    farmingRounds,
    started: Boolean(started && modeAfterStart !== 'idle'),
    modeAfterStart,
    cooldownAfterStart,
    squadCount: defenders.length,
    squadPower,
    enemyPower,
    homeSupport,
    squadBefore,
    loadout,
    defenders,
    enemies,
    boss,
    combatReport,
    reportSource,
    casualties,
    combatMembers,
    expGain: loot?.expGain || 0,
    enemyCount: enemies.length,
    homeSupport,
    projection,
    gate,
    blockedByGate: Boolean(isFinal && !gate.passed),
    bossChallenge,
    craftAttempts,
    loot,
    resourceDelta,
    equipmentGained: g.state.equipment.length - beforeEquipment,
    cardsGained: g.state.socketCards.length - beforeCards,
    milestonesClaimed: [...productionMilestones, ...postCombatMilestones],
    cleared: Boolean(g.state.stats.clearedZones[zone.id]),
    finalBoss: Boolean(g.state.stats.finalBosses[zone.id]),
    staminaAfter: g.state.stamina,
    roster: g.state.roster.map(heroSnapshot)
  };
  report.days.push(dayReport);

  if (!isFinal && bossChallenge) {
    const regularLootSupport = bossChallenge.loot ? {
      recorded: true,
      essence: bossChallenge.loot.resources?.essence || 0,
      ore: bossChallenge.loot.resources?.ore || 0,
      equipment: bossChallenge.loot.equipment?.length || 0,
      cards: bossChallenge.loot.cards?.length || 0,
      crystals: bossChallenge.loot.crystals?.length || 0
    } : { recorded: false, essence: 0, ore: 0, equipment: 0, cards: 0, crystals: 0 };
    report.regularBosses.push({
      zoneId: zone.id,
      zoneName: zone.name,
      attempted: bossChallenge.attempted,
      started: bossChallenge.started,
      boss: bossChallenge.boss ? clone(bossChallenge.boss) : null,
      projection: bossChallenge.projection ? clone(bossChallenge.projection) : null,
      loot: bossChallenge.loot ? { resources: bossChallenge.loot.resources, equipment: bossChallenge.loot.equipment, cards: bossChallenge.loot.cards, crystals: bossChallenge.loot.crystals, bonuses: bossChallenge.loot.bonuses } : null,
      lootSupport: regularLootSupport,
      combatReport: bossChallenge.combatReport || emptyCombatReport(),
      reportSource: bossChallenge.reportSource,
      bossKillsBefore: bossChallenge.bossKillsBefore,
      bossKillsAfter: bossChallenge.bossKillsAfter,
      squadPower: bossChallenge.squadPower,
      enemyPower: bossChallenge.enemyPower,
      reason: bossChallenge.reason,
      settlementBasis: bossChallenge.settlementBasis
    });
    const regularBossProjection = bossChallenge.projection;
    if (regularBossProjection) {
      if (regularBossProjection.projectedOutcome === 'projected-loss' || (regularBossProjection.powerRatio !== null && regularBossProjection.powerRatio < 1)) {
        report.gaps.push(`${zone.name}（${bossChallenge.boss?.name || '區域首領'}）：一般區 Boss 保守投影戰力不足，powerRatio=${regularBossProjection.powerRatio}，預估可支撐 ${regularBossProjection.roundsToFall} 輪、清場需 ${regularBossProjection.roundsToClear} 輪；此為 Node 投影，未代表 RO 真實勝負。`);
      }
      if (regularBossProjection.squadSupport?.missingTaunt) {
        report.gaps.push(`${zone.name}：一般區 Boss 編制缺少嘲諷坦；首領壓線時會需要公開召喚或編制階段補入守衛/騎士定位同伴。`);
      }
      if (regularBossProjection.squadSupport?.missingHealer) {
        report.gaps.push(`${zone.name}：一般區 Boss 編制缺少治療；長戰需保留補師或體力藥水，否則投影會提前崩潰。`);
      }
    } else {
      report.gaps.push(`${zone.name}：一般區 Boss 公開流程未進入，原因：${bossChallenge.reason || '未知'}`);
    }
  }

  if (isFinal) {
    const lootSupport = loot ? {
      recorded: true,
      essence: loot.resources?.essence || 0,
      ore: loot.resources?.ore || 0,
      equipment: loot.equipment?.length || 0,
      cards: loot.cards?.length || 0,
      crystals: loot.crystals?.length || 0
    } : { recorded: false, essence: 0, ore: 0, equipment: 0, cards: 0, crystals: 0 };
    report.finalBosses.push({
      zoneId: zone.id,
      zoneName: zone.name,
      boss: boss ? clone(boss) : null,
      projection: clone(dayReport.projection),
      loot: dayReport.finalBoss && loot ? { resources: loot.resources, equipment: loot.equipment, cards: loot.cards, crystals: loot.crystals, bonuses: loot.bonuses } : null,
      lootSupport,
      combatReport: dayReport.combatReport,
      reportSource: dayReport.reportSource,
      casualties: dayReport.casualties,
      combatMembers: dayReport.combatMembers,
      expGain: dayReport.expGain,
      enemyCount: dayReport.enemyCount,
      homeSupport: dayReport.homeSupport,
      squadPower: dayReport.squadPower,
      enemyPower: dayReport.enemyPower,
      reputation: loot?.reputation ? clone(loot.reputation) : null,
      gate: clone(dayReport.gate),
      blockedByGate: dayReport.blockedByGate,
      defeated: dayReport.finalBoss && dayReport.gate.passed
    });
    if (dayReport.blockedByGate) {
      report.gaps.push(`${zone.name}：最終 Boss 受四轉門檻鎖定，${dayReport.gate.reason}；本次公開流程未進入戰鬥、未呼叫最終 Boss 結算，也沒有最終 Boss 掉落。`);
    } else if (projectedOutcome === 'projected-loss' || (powerRatio !== null && powerRatio < 1)) {
      report.gaps.push(`${zone.name}（${boss?.name || '首領'}）：保守投影戰力不足，powerRatio=${powerRatio}，預估可支撐 ${roundsToFall} 輪、清場需 ${roundsToClear} 輪。`);
    }
    if (!dayReport.blockedByGate && squadSupport?.missingTaunt) {
      report.gaps.push(`${zone.name}：大世界戰鬥編制缺少嘲諷坦；最終 Boss 反擊會壓向非坦位，需要在公開召喚/編制階段優先補入守衛或騎士定位同伴。`);
    }
    if (!dayReport.blockedByGate && squadSupport?.missingHealer) {
      report.gaps.push(`${zone.name}：大世界戰鬥編制缺少治療；最終 Boss 長戰需保留補師或足夠體力藥水，否則投影會提前崩潰。`);
    }
    if (!dayReport.blockedByGate && lootSupport.equipment === 0 && lootSupport.cards === 0) {
      report.gaps.push(`${zone.name}：本次首領掉落未提供裝備或卡片；後續強化需由一般區域、分解、召喚或製作補足，不能視為固定保底掉落。`);
    }
  }

  report.combatVerification.publicFlowReachedBoss = report.finalBosses.length === 2;
  report.combatVerification.publicSettlementRecorded = report.finalBosses.some(boss => boss.defeated);

  g.settleNight(true);
  g.finalizeMorning();
}

const finalBossRealBattleObserved = report.finalBosses.some(boss => boss.defeated && !boss.blockedByGate);
report.gaps.push(finalBossRealBattleObserved
  ? '最終 Boss 真實 iframe 戰鬥已由獨立 Playwright 驅動進入並結算；本 Node 報告仍未直接觀察即時 Boss 戰，投影勝敗、settlement-default 戰報與掉落路徑都不能代表真實 Boss 勝負。'
  : '最終 Boss 瀏覽器 E2E 已具備 gate-aware 驅動；本次主角未達 Stage 4／Lv.36 門檻，最終 Boss 未進入 RO iframe、未觀察即時 Boss 戰，Node 投影、settlement-default 戰報與掉落路徑都不能代表真實 Boss 勝負。');
report.gaps.push('已提供獨立 scripts/regular-boss-browser-e2e.mjs 驅動一般區 Boss 真實 RO iframe 長戰；本 Node Campaign 報告的 regularBosses[] 仍只是公開結算路徑、Boss 敵人快照、保守投影與掉落，不直接等同該瀏覽器驅動記錄的真實回合、走位、技能時機、死亡時機或實際勝敗。');
g.checkMainEnding();
report.ending = {
  done: Boolean(g.state.endingDone),
  defeated: g.finalBossDefeatCount(),
  target: g.FINAL_ZONE_IDS.length,
  clearedRegular: Object.keys(g.state.stats.clearedZones || {}).length,
  finalBosses: clone(g.state.stats.finalBosses || {})
};
report.finalLoadout = loadoutSnapshot();
report.finalResources = clone(resources());
report.finalAdvancement = clone(g.state.advancement || {});
report.rosterComposition = {
  world: g.worldDefenders().length,
  defense: g.defenders().length,
  production: Object.values(g.state.buildings || {}).filter(building => building.worker).length,
  outpost: Object.values(g.state.outposts || {}).filter(record => record.worker != null).length,
  idle: g.state.roster.filter(hero => hero.assignment === 'idle').length,
  worldCompanions: g.worldCompanions().length,
  companionCap: g.worldCompanionCap()
};
const worldPreview = g.worldExpeditionPreview(g.currentZone(), true);
const defensePreview = g.defenseReadinessPreview();
const growthPreview = g.growthGapPreview();
const squadPreview = g.squadLoadoutPreview();
const recoveryPreview = g.recoveryReadinessPreview();
report.readinessPreviews = {
  world: {
    zone: worldPreview.zone,
    squadCount: worldPreview.squadCount,
    companionCount: worldPreview.companionCount,
    companionCap: worldPreview.companionCap,
    staminaCost: worldPreview.staminaCost,
    staminaEnough: Boolean(worldPreview.staminaEnough),
    risks: [...(worldPreview.risks || [])],
    recommendations: [...(worldPreview.recommendations || [])],
    text: worldPreview.text
  },
  defense: {
    squadCount: defensePreview.squad.length,
    totalPower: defensePreview.totalPower,
    enemyPower: defensePreview.enemyPower,
    powerGap: defensePreview.powerGap,
    tauntCount: defensePreview.tauntCount,
    healCount: defensePreview.healCount,
    risks: [...(defensePreview.risks || [])],
    recommendations: [...(defensePreview.recommendations || [])],
    text: defensePreview.text
  },
  growth: {
    issueCount: growthPreview.issueCount,
    priorityCount: growthPreview.priorities.length,
    risks: [...(growthPreview.risks || [])],
    recommendations: [...(growthPreview.recommendations || [])],
    text: growthPreview.text
  },
  squad: {
    unitCount: squadPreview.units.length,
    missingWeapon: squadPreview.missingWeapon,
    missingArmor: squadPreview.missingArmor,
    missingShield: squadPreview.missingShield,
    recommendations: [...(squadPreview.recommendations || [])],
    text: squadPreview.text
  },
  recovery: {
    injuredCount: recoveryPreview.injuredCount,
    availableCount: recoveryPreview.availableCount,
    healerCount: recoveryPreview.healerCount,
    assignedHealerCount: recoveryPreview.assignedHealerCount,
    potionHp: recoveryPreview.potionHp,
    potionSp: recoveryPreview.potionSp,
    risks: [...(recoveryPreview.risks || [])],
    recommendations: [...(recoveryPreview.recommendations || [])],
    text: recoveryPreview.text
  }
};
const offline = g.offlinePreview(30);
report.offlineSupport = {
  productionAssigned: offline.production.filter(item => item.assigned).length,
  outpostAssigned: offline.outposts.filter(item => item.assigned).length,
  productionTicks: offline.productionTicks,
  productionResources: clone(offline.productionResources),
  idleWorkerCount: offline.idleWorkerCount,
  risks: [...(offline.risks || [])]
};
report.finalBossProgression = report.finalBosses.map((boss, index) => ({
  sequence: index + 1,
  zoneId: boss.zoneId,
  defeated: boss.defeated,
  previousBossDefeated: index === 0 ? false : Boolean(report.finalBosses[index - 1]?.defeated),
  lootSupport: boss.lootSupport
}));
if (worldPreview.risks.length) report.gaps.push(`首領遠征預覽：${worldPreview.risks.join('、')}`);
if (defensePreview.risks.length) report.gaps.push(`守城預覽：${defensePreview.risks.join('、')}`);
report.claimedMilestones = Object.keys(g.state.milestones?.claimed || {}).filter(id => g.state.milestones.claimed[id]);
const productionBuildingSnapshot = (building) => ({
  level: building.level,
  plot: building.plot || null,
  worker: building.worker || null
});
const defenseBuildingSnapshot = (building) => ({
  level: building.level,
  plot: building.plot || null,
  hp: Math.round(Number(building.hp || 0)),
  maxHp: Number(building.maxHp || 0),
  power: Number(building.power || 0)
});
const facilityBuildingSnapshot = (building) => ({
  level: building.level,
  plot: building.plot || null
});
report.homeBuildings = Object.fromEntries(Object.entries(g.state.buildings || {}).map(([id, building]) => [id, productionBuildingSnapshot(building)]));
report.homeDefense = Object.fromEntries(Object.entries(g.state.defense || {}).map(([id, building]) => [id, defenseBuildingSnapshot(building)]));
report.homeFacilities = Object.fromEntries(Object.entries(g.state.facilities || {}).map(([id, building]) => [id, facilityBuildingSnapshot(building)]));
report.outposts = outpostSnapshot();
report.promotionBlockers = g.state.roster
  .map(hero => {
    const promo = g.promotionState(hero);
    return {
      uid: hero.uid,
      name: hero.name,
      job: hero.job,
      level: hero.level,
      power: g.combatPower(hero),
      ready: Boolean(promo.ready),
      canPromote: Boolean(promo.info?.canPromote),
      nextLevel: promo.info?.nextLevel || null,
      material: promo.material || 0,
      promotionCost: promo.cost ? clone(promo.cost) : {},
      promotionMissing: Array.isArray(promo.resource?.missing) ? clone(promo.resource.missing) : [],
      exp: hero.exp,
      expThreshold: hero.level * 20,
      expNeeded: Math.max(0, hero.level * 20 - hero.exp),
      expToPromote: typeof promo.expToPromote === 'number' ? promo.expToPromote : expToReachLevel(hero, promo.info?.nextLevel || 0),
      hint: promo.hint || ''
    };
  })
  .filter(hero => hero.canPromote && !hero.ready);

const completedFights = report.days.filter(day => day.started);
const regularDays = completedFights.filter(day => !g.FINAL_ZONE_IDS.includes(day.zone.id));
const finalDays = completedFights.filter(day => g.FINAL_ZONE_IDS.includes(day.zone.id));
const totalFights = completedFights.reduce((sum, day) => sum + day.farmingRounds, 0);
const regularFights = regularDays.reduce((sum, day) => sum + day.farmingRounds, 0);
const finalBossFights = finalDays.reduce((sum, day) => sum + day.farmingRounds, 0);
const totalExp = completedFights.reduce((sum, day) => sum + (day.expGain || 0) * day.farmingRounds, 0);
const regularExp = regularDays.reduce((sum, day) => sum + (day.expGain || 0) * day.farmingRounds, 0);
const avgExpPerFight = totalFights > 0 ? totalExp / totalFights : 0;
const avgRegularExpPerFight = regularFights > 0 ? regularExp / regularFights : avgExpPerFight;
const resourceAverage = (days) => {
  const fights = days.reduce((sum, day) => sum + day.farmingRounds, 0);
  const keys = [...new Set(days.flatMap(day => Object.keys(day.resourceDelta || {})))];
  const average = Object.fromEntries(keys.map(key => {
    const gain = days.reduce((sum, day) => sum + Math.max(0, day.resourceDelta?.[key] || 0), 0);
    return [key, fights > 0 ? Number((gain / fights).toFixed(2)) : 0];
  }));
  return { fights, averagePerFight: average };
};
const averageResourcePerFight = resourceAverage(completedFights);
const averageResourcePerRegularFight = resourceAverage(regularDays);
const averageResourcePerFinalBoss = resourceAverage(finalDays);
report.progressionMetrics = {
  totalFights,
  avgExpPerFight: Math.round(avgExpPerFight),
  regularFights,
  avgRegularExpPerFight: Math.round(avgRegularExpPerFight),
  finalBossFights
};
report.resourceYieldMetrics = {
  total: averageResourcePerFight,
  regular: averageResourcePerRegularFight,
  finalBoss: averageResourcePerFinalBoss,
  note: 'averagePerFight 只取正向資源增量；最終 Boss 限定材料沒有一般區域農場估算時，estimatedFights 會是 null。'
};

const gateProgression = g.finalBossGateProgression();
const regularBossAttempts = report.regularBosses.filter(boss => boss.started).length;
const regularFieldFights = regularDays.reduce((sum, day) => sum + day.farmingRounds, 0);
const travelerCrystalDrops = report.regularBosses.reduce((sum, boss) => {
  const labels = Array.isArray(boss.loot?.crystals) ? boss.loot.crystals : [];
  return sum + labels.filter(label => !String(label).includes('通用')).length;
}, 0);
const observedTravelerCrystalPerBoss = regularBossAttempts > 0 ? travelerCrystalDrops / regularBossAttempts : 0;
const projectionSquad = g.state.roster.filter(hero => !hero.injured && (hero.type === 'hero' || hero.isPlayer));
const heroSquadCount = projectionSquad.length || 1;
const expectedTravelerCrystalPerBoss = g.bossAdvancementCrystalExpected(heroSquadCount);
const estimatedExpFights = gateProgression.expToRequiredLevel > 0 && avgRegularExpPerFight > 0
  ? Math.ceil(gateProgression.expToRequiredLevel / avgRegularExpPerFight)
  : 0;
const estimatedCrystalBossFights = gateProgression.travelerCrystalsNeeded > 0
  ? (expectedTravelerCrystalPerBoss > 0 ? Math.ceil(gateProgression.travelerCrystalsNeeded / expectedTravelerCrystalPerBoss) : null)
  : 0;
const regularEssencePerFight = averageResourcePerRegularFight.averagePerFight.essence || 0;
const regularCoinPerFight = averageResourcePerRegularFight.averagePerFight.coin || 0;
const estimatedEssenceFights = gateProgression.essenceGap > 0
  ? (regularEssencePerFight > 0 ? Math.ceil(gateProgression.essenceGap / regularEssencePerFight) : null)
  : 0;
const estimatedCoinFights = gateProgression.coinGap > 0
  ? (regularCoinPerFight > 0 ? Math.ceil(gateProgression.coinGap / regularCoinPerFight) : null)
  : 0;
const gateOffline = g.offlinePreview(120);
const offlineExpPerDay = Number(gateOffline.expEach || 0);
const offlineCoinPerDay = Number(gateOffline.resources?.coin || 0);
const offlineEssencePerDay = Number(gateOffline.resources?.essence || 0) + Number(gateOffline.productionResources?.essence || 0);
const regularStaminaPerFight = regularFights > 0
  ? (regularFieldFights * 15 + regularBossAttempts * 25) / regularFights
  : 15;
const activeFightsPerDay = 100 / regularStaminaPerFight;
const activeExpPerDay = avgRegularExpPerFight * activeFightsPerDay;
const expPerDay = activeExpPerDay + offlineExpPerDay;
const estimatedExpDays = gateProgression.expToRequiredLevel > 0 && expPerDay > 0
  ? Math.ceil(gateProgression.expToRequiredLevel / expPerDay)
  : 0;
const activeEssencePerDay = regularEssencePerFight * activeFightsPerDay + offlineEssencePerDay;
const activeCoinPerDay = regularCoinPerFight * activeFightsPerDay + offlineCoinPerDay;
const estimatedEssenceDays = gateProgression.essenceGap > 0
  ? (activeEssencePerDay > 0 ? Math.ceil(gateProgression.essenceGap / activeEssencePerDay) : null)
  : 0;
const estimatedCoinDays = gateProgression.coinGap > 0
  ? (activeCoinPerDay > 0 ? Math.ceil(gateProgression.coinGap / activeCoinPerDay) : null)
  : 0;
const gateEstimatedStamina = estimatedExpFights * 15 + (estimatedCrystalBossFights || 0) * 25 + Math.max(estimatedEssenceFights || 0, estimatedCoinFights || 0) * 15;
const estimatedDaysFromStamina = gateProgression.passed ? 0 : Math.ceil(gateEstimatedStamina / 100);
const gateProjectionBlocked = [estimatedCrystalBossFights, estimatedEssenceFights, estimatedCoinFights, estimatedExpDays, estimatedEssenceDays, estimatedCoinDays].some(value => value === null);
const reachableByPublicProjection = Boolean(gateProgression.passed)
  || (!gateProjectionBlocked && estimatedExpFights >= 0 && estimatedEssenceFights >= 0 && estimatedCoinFights >= 0);
const estimatedDays = reachableByPublicProjection
  ? Math.max(estimatedDaysFromStamina, estimatedExpDays, estimatedEssenceDays || 0, estimatedCoinDays || 0)
  : null;
report.gateProgression = {
  ...gateProgression,
  heroSquadCount,
  avgExpPerRegularFight: Math.round(avgRegularExpPerFight),
  estimatedExpFights,
  estimatedExpDays,
  regularBossAttempts,
  travelerCrystalDrops,
  observedTravelerCrystalPerBoss: Number(observedTravelerCrystalPerBoss.toFixed(3)),
  expectedTravelerCrystalPerBoss: Number(expectedTravelerCrystalPerBoss.toFixed(3)),
  estimatedCrystalBossFights,
  regularEssencePerFight,
  regularCoinPerFight,
  estimatedEssenceFights,
  estimatedCoinFights,
  estimatedEssenceDays,
  estimatedCoinDays,
  offlineExpPerDay,
  offlineCoinPerDay,
  offlineEssencePerDay,
  activeExpPerDay: Number(activeExpPerDay.toFixed(2)),
  expPerDay: Number(expPerDay.toFixed(2)),
  estimatedStamina: gateEstimatedStamina,
  estimatedDays,
  reachableByPublicProjection,
  projectionNote: '此欄依公開 settleWorld 結算收益、離線預覽與現有庫存做 Node 投影；不代表 RO iframe 真實勝利，也不使用 admin、直接塞資源或改寫召喚/掉落機率。結晶估算依 55% 基礎掉落率除以目前戰鬥小隊人數，屬機率期望。'
};
if (!gateProgression.passed) {
  report.gaps.push(`最終 Boss 門檻養成投影：尚差 EXP ${gateProgression.expToRequiredLevel}、主角結晶 ${gateProgression.travelerCrystalsNeeded}、essence ${gateProgression.essenceGap}、coin ${gateProgression.coinGap}；依本次公開結算與離線預覽約需 EXP ${estimatedExpFights} 場／${estimatedExpDays} 天、結晶 Boss ${estimatedCrystalBossFights ?? '無法估算'} 場、essence ${estimatedEssenceFights ?? '無法估算'} 場、coin ${estimatedCoinFights ?? '無法估算'} 場、總約 ${estimatedDays ?? '無法估算'} 天；此為投影，不代表 RO 真實勝利。`);
}

report.promotionBlockers = report.promotionBlockers.map(hero => {
  const resourceMissing = Object.fromEntries(Object.entries(hero.promotionCost || {}).map(([key, need]) => [
    key,
    Math.max(0, Number(need || 0) - Number(report.finalResources?.[key] || 0))
  ]));
  const estimatedResourceFights = Object.entries(resourceMissing)
    .filter(([, missing]) => missing > 0)
    .map(([key, missing]) => {
      const regularAverage = averageResourcePerRegularFight.averagePerFight[key] || 0;
      const totalAverage = averageResourcePerFight.averagePerFight[key] || 0;
      return {
        key,
        missing,
        regularAveragePerFight: regularAverage,
        totalAveragePerFight: totalAverage,
        estimatedFights: regularAverage > 0 ? Math.ceil(missing / regularAverage) : null
      };
    });
  const expRemaining = Number(hero.expToPromote ?? (hero.expNeeded || 0));
  return {
    ...hero,
    expRemainingToPromote: expRemaining,
    estimatedFights: expRemaining > 0 && avgRegularExpPerFight > 0 ? Math.ceil(expRemaining / avgRegularExpPerFight) : null,
    resourceMissing,
    estimatedResourceFights
  };
});
report.powerGapAssessment = report.finalBosses.map(boss => ({
  zoneId: boss.zoneId,
  squadPower: boss.squadPower,
  enemyPower: boss.enemyPower,
  powerRatio: boss.projection.powerRatio,
  powerGap: boss.projection.powerGap,
  requiredSquadPower: boss.projection.requiredSquadPower,
  estimatedPowerShortfallRatio: boss.projection.powerRatio !== null ? Number(Math.max(0, 1 - boss.projection.powerRatio).toFixed(3)) : null
}));

report.potions = clone(g.state.potions || { hp: 0, sp: 0 });
report.cumulativeFinalBossLoot = report.finalBosses.reduce((sum, boss) => ({
  essence: sum.essence + (boss.lootSupport?.essence || 0),
  ore: sum.ore + (boss.lootSupport?.ore || 0),
  equipment: sum.equipment + (boss.lootSupport?.equipment || 0),
  cards: sum.cards + (boss.lootSupport?.cards || 0),
  crystals: sum.crystals + (boss.lootSupport?.crystals || 0)
}), { essence: 0, ore: 0, equipment: 0, cards: 0, crystals: 0 });
report.preparationSupport = {
  blockers: report.promotionBlockers.length,
  worldSquad: report.rosterComposition.world,
  defenseSquad: report.rosterComposition.defense,
  outpostWorkers: report.rosterComposition.outpost,
  companionCap: report.rosterComposition.companionCap,
  potionHp: report.potions.hp,
  potionSp: report.potions.sp,
  essence: report.finalResources.essence || 0,
  ore: report.finalResources.ore || 0,
  shard: report.finalResources.shard || 0,
  coin: report.finalResources.coin || 0
};

if (player.job === 'traveler' && report.rosterComposition.companionCap <= 1) {
  report.gaps.push('主角尚未完成分支晉升，大世界隨隊同伴上限與最終戰編制仍受限；最終 Boss 戰前需要額外等級、同伴數量或編制空間驗證。');
}

const archiveAssignmentPattern = new RegExp(`state\\.(?:stats\\.${'clearedZones'}|stats\\.${'finalBosses'}|${'endingDone'})\\s*=[^=]`);
const directArchiveWrite = archiveAssignmentPattern.test(scriptCode);
const adminActionMarker = ['data-action="ad', 'min-'].join('');
const adminReference = scriptCode.includes(adminActionMarker) || forbiddenExposed.length > 0;

const checks = {
  introCompleted: Boolean(player && starter),
  noAdminExposed: forbiddenExposed.length === 0,
  publicOnly: !directArchiveWrite && !adminReference,
  eightRegularCleared: report.ending.clearedRegular >= 8,
  endingStateRecorded: Number.isInteger(report.ending.defeated) && report.ending.target === 2 && report.ending.defeated >= 0 && report.ending.defeated <= 2 && typeof report.ending.done === 'boolean',
  finalBossGateConsistent: report.finalBosses.length === 2 && report.finalBosses.every(boss => Boolean(boss.gate) && boss.gate.requiredStage === 4 && boss.gate.requiredLevel === 36 && Number.isInteger(boss.gate.currentStage) && Number.isInteger(boss.gate.currentLevel) && typeof boss.gate.reason === 'string' && boss.defeated === Boolean(boss.gate.passed && boss.lootSupport?.recorded) && (!boss.gate.passed ? (boss.blockedByGate && boss.enemyCount === 0 && boss.reportSource === 'stage-gate' && boss.loot === null && !boss.defeated) : true)),
  endingBlockedByGateRecorded: report.ending.defeated === 0 && report.ending.done === false && report.gaps.some(gap => gap.includes('最終 Boss 受四轉門檻鎖定')),
  finalBossSnapshotsRecorded: report.finalBosses.length === 2 && report.finalBosses.every(boss => boss.gate && Number.isFinite(boss.projection.roundsToClear) && Number.isFinite(boss.projection.roundsToFall)),
  finalBossLootRecorded: report.finalBosses.every(boss => boss.loot === null ? !boss.defeated : Array.isArray(boss.loot.crystals) && Number(boss.loot.resources?.essence || 0) >= 2),
  finalBossLootSupportRecorded: report.finalBosses.every(boss => Boolean(boss.lootSupport?.recorded) === Boolean(boss.defeated) && boss.lootSupport.equipment >= 0 && boss.lootSupport.cards >= 0),
  finalResourcesRecorded: typeof report.finalResources?.essence === 'number' && typeof report.finalResources?.ore === 'number' && typeof report.finalResources?.coin === 'number' && report.finalAdvancement && typeof report.finalAdvancement === 'object',
  campaignReachedBothFinalZones: report.days.filter(day => g.FINAL_ZONE_IDS.includes(day.zone.id)).length === 2,
  milestoneChainRecorded: ['first-produce', 'first-defense', 'socket-1', 'refine-1'].every(id => report.claimedMilestones.includes(id)),
  publicLoadoutApplied: report.finalLoadout.equipped >= 3 && report.finalLoadout.boundCards >= 1 && report.finalLoadout.refineTotal > 0,
  staminaFarmingRecorded: report.days.every(day => {
    if (g.FINAL_ZONE_IDS.includes(day.zone.id)) return day.farmingRounds === 0 && day.blockedByGate;
    const regularBoss = report.regularBosses.find(boss => boss.zoneId === day.zone.id);
    return day.farmingRounds >= 4 && Boolean(regularBoss) && regularBoss.bossKillsAfter > regularBoss.bossKillsBefore;
  }),
  regularBossFlowRecorded: report.regularBosses.length === g.WORLD_ZONES.filter(zone => !g.FINAL_ZONE_IDS.includes(zone.id)).length
    && report.regularBosses.every(boss => boss.attempted && boss.started && boss.bossKillsAfter > boss.bossKillsBefore && boss.projection),
  regularBossCoverageRecorded: report.regularBossIframeVerified === false
    && typeof report.regularBossCoverage === 'string'
    && report.gaps.some(gap => gap.includes('regular-boss-browser-e2e.mjs')),
  promotionBlockersRecorded: Array.isArray(report.promotionBlockers) && report.promotionBlockers.every(hero => typeof hero.hint === 'string' && hero.nextLevel !== null),
  squadCompositionRecorded: report.rosterComposition.world >= 1 && report.rosterComposition.defense >= 1 && Number.isInteger(report.rosterComposition.companionCap),
  combatProjectionMetricsRecorded: report.finalBosses.every(boss => Number.isFinite(boss.projection.defenderDef) && Number.isFinite(boss.projection.enemyDef) && Number.isFinite(boss.projection.estimatedRoundsToClear) && Number.isFinite(boss.projection.estimatedRoundsToFall) && Number.isFinite(boss.projection.survivalMargin) && Number.isFinite(boss.projection.damageRoundGap)),
  readinessPreviewsRecorded: Boolean(report.readinessPreviews?.world?.squadCount >= 1 && report.readinessPreviews?.defense?.squadCount >= 1 && typeof report.readinessPreviews?.growth?.issueCount === 'number' && typeof report.readinessPreviews?.squad?.unitCount === 'number' && Array.isArray(report.readinessPreviews?.recovery?.risks) && Array.isArray(report.readinessPreviews?.recovery?.recommendations) && report.readinessPreviews.world.text && report.readinessPreviews.defense.text),
  homeDefenseRecorded: report.homeDefense?.wall?.level >= 1 && report.homeDefense?.tower?.level >= 1 && report.homeDefense?.barracks?.level >= 1 && report.homeFacilities?.warehouse?.level >= 1,
  outpostFlowRecorded: report.outposts.length > 0 && report.outposts.some(outpost => outpost.assigned && outpost.resource && Number.isInteger(outpost.level) && outpost.production > 0),
  outpostPreparationRecorded: Number.isInteger(report.preparationSupport?.outpostWorkers) && report.preparationSupport.outpostWorkers >= 1 && report.outposts.every(outpost => outpost.upgradeCost && outpost.resourceCost && typeof outpost.upgradeHint === 'string'),
  offlineSupportRecorded: Number.isInteger(report.offlineSupport?.productionAssigned) && report.offlineSupport.productionAssigned === report.rosterComposition.production && report.rosterComposition.production > 0 && Number.isInteger(report.offlineSupport?.outpostAssigned) && report.offlineSupport.outpostAssigned === report.rosterComposition.outpost && Number.isInteger(report.offlineSupport?.productionTicks) && report.offlineSupport.productionResources && typeof report.offlineSupport.productionResources === 'object',
  finalBossCombatReportRecorded: report.finalBosses.every(boss => Number.isInteger(boss.casualties) && typeof boss.homeSupport === 'number' && Array.isArray(boss.combatMembers) && ['attacks', 'damage', 'taken', 'heal', 'crits', 'misses', 'statuses', 'taunted', 'skills', 'moves', 'targetSwitches'].every(key => Number.isFinite(boss.combatReport?.[key])) && (boss.gate.passed ? boss.reportSource === 'settlement-default' && boss.enemyCount >= 1 : boss.reportSource === 'stage-gate' && boss.enemyCount === 0)),
  combatVerificationSemanticsRecorded: report.combatVerification?.publicFlowReachedBoss === true && report.combatVerification?.publicSettlementRecorded === report.finalBosses.some(boss => boss.defeated) && report.combatVerification?.stageGateEnforced === true && report.combatVerification?.nodeProjectionOnly === true && report.combatVerification?.realIframeCombatVerified === false && typeof report.combatVerification?.browserHarnessBlocker === 'string' && typeof report.combatVerification?.outcomeSemantics === 'string',
  preparationSupportRecorded: Number.isInteger(report.preparationSupport?.blockers) && report.preparationSupport.worldSquad >= 1 && report.preparationSupport.defenseSquad >= 1 && Number.isFinite(report.preparationSupport.potionHp) && Number.isFinite(report.preparationSupport.potionSp),
  progressionMetricsRecorded: report.progressionMetrics?.totalFights > 0 && report.progressionMetrics.regularFights > 0 && report.progressionMetrics.finalBossFights === report.finalBosses.filter(boss => boss.defeated).length && report.progressionMetrics.avgExpPerFight > 0,
  gateProgressionRecorded: Boolean(report.gateProgression) && Number.isFinite(report.gateProgression.expToRequiredLevel) && Number.isInteger(report.gateProgression.travelerCrystalsNeeded) && Number.isInteger(report.gateProgression.essenceGap) && Number.isInteger(report.gateProgression.coinGap) && typeof report.gateProgression.reachableByPublicProjection === 'boolean' && typeof report.gateProgression.projectionNote === 'string',
  gateReachabilityGapRecorded: report.gateProgression.reachableByPublicProjection || report.gaps.some(gap => gap.includes('最終 Boss 門檻養成投影')),
  powerGapAssessmentRecorded: report.powerGapAssessment.length === 2 && report.powerGapAssessment.every(item => Number.isFinite(item.squadPower) && Number.isFinite(item.enemyPower) && item.powerGap >= 0 && item.requiredSquadPower >= 0 && (item.estimatedPowerShortfallRatio === null || Number.isFinite(item.estimatedPowerShortfallRatio))),
  levelingEstimateRecorded: report.promotionBlockers.every(hero => Number.isInteger(hero.expNeeded) && (hero.estimatedFights === null || Number.isInteger(hero.estimatedFights))),
  resourceYieldRecorded: report.resourceYieldMetrics?.total?.fights === report.progressionMetrics.totalFights && report.resourceYieldMetrics?.regular?.fights === report.progressionMetrics.regularFights && report.resourceYieldMetrics?.finalBoss?.fights === report.progressionMetrics.finalBossFights && Number.isFinite(report.resourceYieldMetrics?.regular?.averagePerFight?.coin) && report.resourceYieldMetrics.regular.averagePerFight.coin > 0,
  resourceGapEstimateRecorded: report.promotionBlockers.every(hero => hero.resourceMissing && typeof hero.resourceMissing === 'object' && Array.isArray(hero.estimatedResourceFights) && hero.estimatedResourceFights.every(item => Number.isFinite(item.missing) && Number.isFinite(item.regularAveragePerFight) && (item.estimatedFights === null || Number.isInteger(item.estimatedFights)))),
  finalBossProgressionRecorded: report.finalBossProgression.length === 2 && report.finalBossProgression.every((boss, index) => boss.sequence === index + 1 && Boolean(boss.lootSupport?.recorded) === Boolean(boss.defeated) && Boolean(boss.previousBossDefeated) === Boolean(index > 0 && report.finalBosses[index - 1]?.defeated))
};

report.checks = checks;
console.log(JSON.stringify(report, null, 2));

if (!Object.values(checks).every(Boolean)) {
  throw new Error(`最終 Boss 公開流程 E2E 檢查失敗：${JSON.stringify(checks)}`);
}
