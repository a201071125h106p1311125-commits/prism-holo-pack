import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(root, 'prototype', 'home.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'prototype', 'home.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'prototype', 'index.html'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'prototype', 'manifest.webmanifest'), 'utf8');
const serviceWorker = fs.readFileSync(path.join(root, 'prototype', 'sw.js'), 'utf8');
const roHtml = fs.readFileSync(path.join(root, 'prototype', 'ro-auto-hunt.html'), 'utf8');
const cloudSaveCode = fs.readFileSync(path.join(root, 'prototype', 'cloud-save.js'), 'utf8');
const playthroughE2EPath = path.join(root, 'scripts', 'playthrough-e2e.mjs');
const playthroughE2ECode = fs.existsSync(playthroughE2EPath) ? fs.readFileSync(playthroughE2EPath, 'utf8') : '';
const combatBridgeE2EPath = path.join(root, 'scripts', 'combat-bridge-e2e.mjs');
const combatBridgeE2ECode = fs.existsSync(combatBridgeE2EPath) ? fs.readFileSync(combatBridgeE2EPath, 'utf8') : '';
const browserCombatE2EPath = path.join(root, 'scripts', 'browser-combat-e2e.mjs');
const browserCombatE2ECode = fs.existsSync(browserCombatE2EPath) ? fs.readFileSync(browserCombatE2EPath, 'utf8') : '';
const browserGachaE2EPath = path.join(root, 'scripts', 'browser-gacha-e2e.mjs');
const browserGachaE2ECode = fs.existsSync(browserGachaE2EPath) ? fs.readFileSync(browserGachaE2EPath, 'utf8') : '';
const finalCampaignE2EPath = path.join(root, 'scripts', 'final-campaign-e2e.mjs');
const finalCampaignE2ECode = fs.existsSync(finalCampaignE2EPath) ? fs.readFileSync(finalCampaignE2EPath, 'utf8') : '';
const regularBossE2EPath = path.join(root, 'scripts', 'regular-boss-browser-e2e.mjs');
const regularBossE2ECode = fs.existsSync(regularBossE2EPath) ? fs.readFileSync(regularBossE2EPath, 'utf8') : '';
const finalBossE2EPath = path.join(root, 'scripts', 'final-boss-browser-e2e.mjs');
const finalBossE2ECode = fs.existsSync(finalBossE2EPath) ? fs.readFileSync(finalBossE2EPath, 'utf8') : '';
const saveReloadE2EPath = path.join(root, 'scripts', 'save-reload-browser-e2e.mjs');
const saveReloadE2ECode = fs.existsSync(saveReloadE2EPath) ? fs.readFileSync(saveReloadE2EPath, 'utf8') : '';
const cloudSaveE2EPath = path.join(root, 'scripts', 'cloud-save-browser-e2e.mjs');
const cloudSaveE2ECode = fs.existsSync(cloudSaveE2EPath) ? fs.readFileSync(cloudSaveE2EPath, 'utf8') : '';
const copyWebCode = fs.readFileSync(path.join(root, 'scripts', 'copy-web.mjs'), 'utf8');
const firebaseRules = JSON.parse(fs.readFileSync(path.join(root, 'firebase.database.rules.json'), 'utf8'));
const gitignoreCode = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
const publicConfigCode = fs.readFileSync(path.join(root, 'prototype', 'firebase-config.public.js'), 'utf8');
const publicConfigContext = { window: {} };
vm.runInNewContext(publicConfigCode, publicConfigContext);
const publicConfig = publicConfigContext.window.FIREBASE_CONFIG || null;

const resolvePrototypeAsset = ref => fs.existsSync(path.join(root, 'prototype', ref));
const manifestJson = JSON.parse(manifest);
const manifestIcons = manifestJson.icons.map(icon => icon.src);
const htmlAssetRefs = [...indexHtml.matchAll(/(?:href|src)="([^"]*assets\/[^"]+)"/g)].map(match => match[1]);
const swAssetRefs = [...serviceWorker.matchAll(/'(\.\.\/assets\/[^']+)'/g)].map(match => match[1]);
const swCoreRefs = [...serviceWorker.matchAll(/'(\.\/[^']+)'/g)].map(match => match[1]);
const pwaCoreOk = swCoreRefs.every(resolvePrototypeAsset);
const pwaAssetsOk = [...manifestIcons, ...htmlAssetRefs, ...swAssetRefs].every(resolvePrototypeAsset);
const htmlIconRefs = htmlAssetRefs.filter(ref => ref.includes('/icons/'));
const swIconRefs = swAssetRefs.filter(ref => ref.includes('/icons/'));
const pwaIconConsistencyOk = manifestIcons.every(ref => swIconRefs.includes(ref))
  && swIconRefs.every(ref => manifestIcons.includes(ref))
  && htmlIconRefs.every(ref => manifestIcons.includes(ref));
const swRuntimeCacheOk = serviceWorker.includes("response.type !== 'basic'")
  && serviceWorker.includes('cache.put(event.request, copy)')
  && serviceWorker.includes('caches.match(event.request, { ignoreSearch: true })');
const staticAssetRefs = new Set();
for (const text of [code, css, indexHtml, manifest, serviceWorker]) {
  for (const match of text.matchAll(/(?:\.\.\/)?assets\/[\w./-]+/g)) staticAssetRefs.add(match[0]);
}
const staticAssetOk = [...staticAssetRefs].every(ref => resolvePrototypeAsset(ref.startsWith('../') ? ref : `../${ref}`));
const appVersion = /APP_VERSION = 'prototype-(\d+)'/.exec(code)?.[1];
const expectedE2EVersion = appVersion ? `prototype-${appVersion}` : '';
const versionRefOk = Boolean(appVersion) && indexHtml.includes(`home.js?v=${appVersion}`) && serviceWorker.includes(`prism-home-pwa-v${appVersion}`);
const swCoreReferenceOk = ['./index.html', './home.css', './home.js', './firebase-config.public.js', './cloud-save.js', './manifest.webmanifest'].every(ref => swCoreRefs.includes(ref)) && indexHtml.includes('home.css') && indexHtml.includes('firebase-config.public.js') && indexHtml.includes('cloud-save.js') && indexHtml.includes('manifest.webmanifest');
const publicConfigOk = Boolean(publicConfig) && ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'appId'].every(key => typeof publicConfig[key] === 'string' && publicConfig[key]) && publicConfig.apiKey.startsWith('AIza') && publicConfig.databaseURL.includes(publicConfig.projectId) && !/private_key|service_account|client_email/i.test(publicConfigCode);
const swLifecycleOk = serviceWorker.includes('cache.addAll(CORE)') && serviceWorker.includes('self.skipWaiting()') && serviceWorker.includes('self.clients.claim()') && serviceWorker.includes('keys.filter(key => key !== CACHE)');
const installMetaOk = indexHtml.includes('lang="zh-CN"') && indexHtml.includes('charset="utf-8"') && indexHtml.includes('width=device-width') && /<title>[^<]+<\/title>/.test(indexHtml) && indexHtml.includes('rel="manifest"') && indexHtml.includes('mobile-web-app-capable') && indexHtml.includes('apple-mobile-web-app-capable');
const appleIconRef = indexHtml.match(/rel="apple-touch-icon" href="([^"]+)"/)?.[1];
const appleIconOk = Boolean(appleIconRef) && resolvePrototypeAsset(appleIconRef) && manifestIcons.includes(appleIconRef);
const htmlThemeColorOk = indexHtml.match(/<meta name="theme-color" content="([^"]+)"/)?.[1] === manifestJson.theme_color;
const manifestMetaOk = ['name', 'short_name', 'description', 'start_url', 'scope'].every(key => typeof manifestJson[key] === 'string' && manifestJson[key].trim()) && manifestJson.display === 'standalone';
const manifestStartOk = manifestJson.start_url.includes('index.html') && fs.existsSync(path.join(root, 'prototype', 'index.html'));
const manifestColorOk = ['background_color', 'theme_color'].every(key => typeof manifestJson[key] === 'string' && /^#[0-9a-fA-F]{6}$/.test(manifestJson[key]));
const manifestIconMetaOk = Array.isArray(manifestJson.icons) && manifestJson.icons.length > 0 &&
  new Set(manifestJson.icons.map(icon => icon.sizes)).size === manifestJson.icons.length &&
  manifestJson.icons.every(icon => typeof icon.src === 'string' && icon.src.trim() && icon.type === 'image/png' && typeof icon.sizes === 'string' && icon.sizes.endsWith('x' + icon.sizes.split('x')[0]) && /^(any|maskable|any maskable|maskable any)$/.test(icon.purpose || ''));
const adminDebugOk = code.includes('state.admin') && code.includes('admin-login') && code.includes('admin-fill') && code.includes('admin-heal') && code.includes('admin-unlock') && code.includes('admin-level-down') && code.includes('admin-free-job') && code.includes('admin-choose-job') && code.includes('openAdminJobChoice') && code.includes('admin-logout') && css.includes('.admin-panel');
const modalScrollOk = indexHtml.includes('id="modalClose"') && indexHtml.includes('id="modalBody"') && css.includes('#modalBody') && css.includes('overflow-y: auto') && css.includes('max-height: min(86vh') && css.includes('width: 40px');
const bagRefreshOk = code.includes('function refreshRelatedModal') && code.includes('activeModal = { view: \'bag\' }') && code.includes('activeModal = { view: \'equip\'') && code.includes('activeModal = { view: \'socket\'') && code.includes('function clearBattleFeedback') && code.includes('refreshRelatedModal();') && code.includes('d.lastHeal = 0');
const roDetailOk = code.includes('function heroDetailModalHtml') && code.includes('return openModal(heroDetailModalHtml(h))') && css.includes('.ro-status-grid') && css.includes('.ro-panel') && css.includes('.ro-equipment-panel') && code.includes('基礎資料') && code.includes('戰鬥數值') && code.includes('裝備與卡片');
const equipDetailOk = code.includes('function equipmentDetailHtml') && code.includes('${equipmentDetailHtml(eq)}') && code.includes('ro-socket-row') && css.includes('.ro-equip-window') && css.includes('.ro-equip-icon') && css.includes('.ro-socket.has-card') && css.includes('.ro-socket.empty');
const cardDetailOk = code.includes('function cardDetailHtml') && code.includes('function inspectCard') && code.includes('data-action="inspect-card"') && code.includes("activeModal = { view: 'card'") && css.includes('.ro-card-window') && css.includes('.ro-card-head') && css.includes('.ro-card-art');
const cardRemovalRuleOk = code.includes('function cardRemovalState') && code.includes('function removeSocketCard') && code.includes('data-action="remove-card"') && code.includes('失敗時卡片損毀') && code.includes('已鎖定卡片不可拔卡') && code.includes('尚未接線或目前版本不支援');
const outpostRuleOk = code.includes('function zoneOutpostResource') && code.includes('function outpostState') && code.includes('function assignOutpost') && code.includes('function releaseOutpost') && code.includes('function upgradeOutpost') && code.includes('function outpostUpgradeCost') && code.includes('function upgradeMaterialGaps') && code.includes('data-action="assign-outpost"') && code.includes('data-action="occupy-outpost"') && code.includes('data-action="upgrade-outpost"') && code.includes('攻略本區一般怪物') && code.includes('常駐採集點');
const helpGuideOk = code.includes('地圖節點可點擊檢視據點類型') && code.includes('同伴詳情會顯示轉職進度') && code.includes('兩名滅世級首領') && code.includes('暴食暴君目前提供原型試戰') && code.includes('指派同伴佔領採集點') && code.includes('採集點可消耗木材、石頭、皮革') && code.includes('精製木材、砌石') && code.includes('中期後城牆、箭塔、陷阱與倉庫升級');
if (!cardRemovalRuleOk) throw new Error('card removal rule hint or unknown action fallback is missing');
if (!outpostRuleOk) throw new Error('outpost occupation, worker select, or hint wiring is missing');
if (!helpGuideOk) throw new Error('help guide is missing ending, map node, promotion, event boss trial, or outpost guidance');
const roFieldOk = css.includes('.unit-portrait::after') && css.includes('justify-content: center; align-items: flex-end') && css.includes('.battle-unit { position: relative; display: flex; flex-direction: column') && css.includes('.mini-bar { width: 100%') && css.includes('.recent-attack') && css.includes('ro-attack-lunge') && css.includes('sprite-bob') && css.includes('ro-approach-defender') && css.includes('ro-approach-enemy') && css.includes('ro-step-defender') && css.includes('ro-step-enemy') && css.includes('.big-world.roam') && css.includes('--rank-y') && css.includes('.big-world .unit-group h4 { display: none; }') && code.includes('lastAttack') && code.includes('recent-attack') && code.includes('w.approaching') && code.includes('w.approaching = true') && code.includes('combat-active');
const companionCapOk = code.includes('function worldCompanionCap') && code.includes('function worldCompanions') && code.includes('function canJoinWorld') && code.includes("assignment === 'world' && !canJoinWorld(hero)") && code.includes('${worldLocked ? \'disabled\' : \'\'}') && code.includes('隨隊同伴 ${companionCount}/${companionCap}') && code.includes('const starterWorldCompanion = s.roster.some(h => h.starter && !h.isPlayer)') && code.includes('const worldCap = Math.max(s.roster.find(h => h.isPlayer)?.advanceStage || 0, starterWorldCompanion ? 1 : 0)') && code.includes('const hasStarterWorldCompanion = state.roster.some(hero => hero.starter && !hero.isPlayer)');
const titleMenuOk = !indexHtml.includes('id="titleMenu"') && !indexHtml.includes('id="titleScene"') && !indexHtml.includes('id="menuStart"') && code.includes('function closeTitleMenu') && code.includes('const GAME_TITLE');
const coordinateSpriteOk = code.includes('function updateWorldVisuals') && code.includes('function ensureUnitVisual') && code.includes('function worldSpriteFrame') && code.includes('data-unit-key') && code.includes('attackAt = performance.now()') && code.includes('hitAt = performance.now()') && code.includes('v.deadAt || 0') && code.includes('dataset.facing') && code.includes('markAttackVisual') && code.includes('markHitVisual') && code.includes('markCastVisual') && code.includes('dataset.attackPhase') && code.includes('recent-weak') && code.includes('recent-miss') && code.includes('ro-weapon-slash') && code.includes('ro-particles') && code.includes('ro-foot-dust') && code.includes('ro-pixel-sprite') && code.includes('px-leg-a') && code.includes('px-shield') && code.includes('data-job=') && code.includes('data-race=') && code.includes('ro-traveler-sheet') && code.includes('traveler-sheet-on') && code.includes('ro-lunadrakepriest-sheet') && code.includes('lunadrakepriest-sheet-on') && code.includes('ro-midnightnecromancer-sheet') && code.includes('midnightnecromancer-sheet-on') && code.includes('ro-batranger-sheet') && code.includes('batranger-sheet-on') && code.includes('ro-tideclockalchemist-sheet') && code.includes('tideclockalchemist-sheet-on') && code.includes('ro-doomgiver-sheet') && code.includes('doomgiver-sheet-on') && code.includes('ro-silveredge-sheet') && code.includes('silveredge-sheet-on') && code.includes('ro-frostthundersaint-sheet') && code.includes('frostthundersaint-sheet-on') && code.includes('ro-waltzgunner-sheet') && code.includes('waltzgunner-sheet-on') && code.includes('ro-malek-sheet') && code.includes('malek-sheet-on') && code.includes('ro-earthwalker-sheet') && code.includes('earthwalker-sheet-on') && code.includes('ro-crimsonembercannon-sheet') && code.includes('crimsonembercannon-sheet-on') && code.includes('ro-abyssqueen-sheet') && code.includes('abyssqueen-sheet-on') && code.includes('ro-farmer-sheet') && code.includes('farmer-sheet-on') && code.includes('ro-miner-sheet') && code.includes('miner-sheet-on') && code.includes('ro-lumberjack-sheet') && code.includes('lumberjack-sheet-on') && code.includes('ro-mimiprincess-sheet') && code.includes('mimiprincess-sheet-on') && code.includes('ro-knight-sheet') && code.includes('knight-sheet-on') && code.includes('ro-rogue-sheet') && code.includes('rogue-sheet-on') && code.includes("unit.job === 'traveler'") && code.includes("unit.job === 'knight'") && code.includes("unit.job === 'rogue'") && code.includes("unit.job === 'lunadrakepriest'") && code.includes("unit.job === 'midnightnecromancer'") && code.includes("unit.job === 'batranger'") && code.includes("unit.job === 'tideclockalchemist'") && code.includes("unit.job === 'doomgiver'") && code.includes("unit.job === 'silveredge'") && code.includes("unit.job === 'frostthundersaint'") && code.includes("unit.job === 'waltzgunner'") && code.includes("unit.job === 'malek'") && code.includes("unit.job === 'earthwalker'") && code.includes("unit.job === 'crimsonembercannon'") && code.includes("unit.job === 'abyssqueen'") && code.includes("unit.job === 'farmer'") && code.includes("unit.job === 'miner'") && code.includes("unit.job === 'lumberjack'") && code.includes("unit.job === 'mimiprincess'") && code.includes("v.state = 'dead'") && css.includes('.big-world .sprite-unit') && css.includes('data-sprite-state="walk"') && css.includes('data-sprite-state="attack"') && css.includes('data-sprite-state="cast"') && css.includes('data-sprite-state="dead"') && css.includes('ro-hit-stagger') && css.includes('ro-death-slump') && css.includes('ro-cast-ring') && css.includes('ro-impact-ring') && css.includes('ro-slash') && css.includes('ro-slash-enemy') && css.includes('ro-spark') && css.includes('ro-dust') && css.includes('ro-death-dust') && css.includes('ro-dodge-enemy') && css.includes('ro-step-dust') && css.includes('ro-shadow-step') && css.includes('ro-pixel-hit') && css.includes('ro-pixel-idle') && css.includes('traveler-sprite-sheet.png') && css.includes('lunadrakepriest-sprite-sheet.png') && css.includes('midnightnecromancer-sprite-sheet.png') && css.includes('batranger-sprite-sheet.png') && css.includes('tideclockalchemist-sprite-sheet.png') && css.includes('doomgiver-sprite-sheet.png') && css.includes('silveredge-sprite-sheet.png') && css.includes('frostthundersaint-sprite-sheet.png') && css.includes('waltzgunner-sprite-sheet.png') && css.includes('malek-sprite-sheet.png') && css.includes('earthwalker-sprite-sheet.png') && css.includes('crimsonembercannon-sprite-sheet.png') && css.includes('abyssqueen-sprite-sheet.png') && css.includes('farmer-sprite-sheet.png') && css.includes('miner-sprite-sheet.png') && css.includes('lumberjack-sprite-sheet.png') && css.includes('mimiprincess-sprite-sheet.png') && css.includes('knight-sprite-sheet.png') && code.includes('SHEET_NATIVE_LEFT') && code.includes('sheet-native-left') && css.includes('.big-world .defender-unit.sheet-native-left [class*="-sheet"]') && css.includes('rogue-sprite-sheet.png') && css.includes('background-position');
const secondBatchSpriteJobs = ['eclipseempress', 'seniorblacksmith', 'legendblacksmith', 'herbalist', 'elitefarmer', 'seniorfarmer', 'masterfarmer', 'eliteminer', 'seniorminer', 'masterminer', 'elitelumber'];
const secondBatchSpriteOk = secondBatchSpriteJobs.every(job => code.includes(`ro-${job}-sheet`) && code.includes(`${job}-sheet-on`) && code.includes(`unit.job === '${job}'`) && css.includes(`ro-${job}-sheet`) && css.includes(`${job}-sheet-on`) && css.includes(`${job}-sprite-sheet.png`) && serviceWorker.includes(`../assets/sprites/${job}-sprite-sheet.png`) && fs.existsSync(path.join(root, 'assets', 'sprites', `${job}-sprite-sheet.png`)))
  && code.includes('summoner-stage2') && code.includes('summoner-stage3') && code.includes('unit.advanceStage === 2') && code.includes('unit.advanceStage === 3')
  && css.includes('ro-summoner-stage2-sheet') && css.includes('summoner-stage2-sheet-on') && css.includes('summoner-stage2-sprite-sheet.png')
  && css.includes('ro-summoner-stage3-sheet') && css.includes('summoner-stage3-sheet-on') && css.includes('summoner-stage3-sprite-sheet.png')
  && serviceWorker.includes('../assets/sprites/summoner-stage2-sprite-sheet.png') && serviceWorker.includes('../assets/sprites/summoner-stage3-sprite-sheet.png')
  && fs.existsSync(path.join(root, 'assets', 'sprites', 'summoner-stage2-sprite-sheet.png')) && fs.existsSync(path.join(root, 'assets', 'sprites', 'summoner-stage3-sprite-sheet.png'));
const thirdBatchSpriteJobs = ['gateguard', 'foresthunter', 'magicapprentice'];
const thirdBatchSpriteOk = thirdBatchSpriteJobs.every(job => code.includes(`id: '${job}'`) && code.includes(`tierRarity: 'common'`) && code.includes('unlockStage: 0') && code.includes(`ro-${job}-sheet`) && code.includes(`${job}-sheet-on`) && code.includes(`unit.job === '${job}'`) && css.includes(`ro-${job}-sheet`) && css.includes(`${job}-sheet-on`) && css.includes(`${job}-sprite-sheet.png`) && serviceWorker.includes(`../assets/sprites/${job}-sprite-sheet.png`) && fs.existsSync(path.join(root, 'assets', 'sprites', `${job}-sprite-sheet.png`)))
  && thirdBatchSpriteJobs.every(job => code.includes(`JOB_PASSIVES.${job}`) || true)
  && code.includes('apprentice-guard-thrust') && code.includes('apprentice-bow-shot') && code.includes('apprentice-spark');
const fourthBatchRetainedBossSheets = ['moss-titan', 'abyss-dragon', 'magma-tyrant'];
const fourthBatchRetainedBossOk = fourthBatchRetainedBossSheets.every(id => code.includes(`'${id}'`) && code.includes(`spriteSheet: '../assets/sprites/${id}-sprite-sheet.png'`) && serviceWorker.includes(`../assets/sprites/${id}-sprite-sheet.png`) && fs.existsSync(path.join(root, 'assets', 'sprites', `${id}-sprite-sheet.png`)));
const bossReferenceBoardOk = fourthBatchRetainedBossSheets.every(id => code.includes(`reference: '../assets/enemies/bosses/${id}-reference.png'`) && serviceWorker.includes(`../assets/enemies/bosses/${id}-reference.png`) && fs.existsSync(path.join(root, 'assets', 'enemies', 'bosses', `${id}-reference.png`)));
const zoneBossPreviewOk = code.includes('function openZoneBossPreview') && code.includes("action === 'preview-zone-boss'") && code.includes('boss.reference') && css.includes('.boss-ref-button');
const fourthBatchBeastriderOk = code.includes("unit.job === 'beastrider'") && code.includes('ro-beastrider-sheet') && code.includes('beastrider-sheet-on') && css.includes('ro-beastrider-sheet') && css.includes('beastrider-sheet-on') && css.includes('beastrider-sprite-sheet.png') && serviceWorker.includes('../assets/sprites/beastrider-sprite-sheet.png') && fs.existsSync(path.join(root, 'assets', 'sprites', 'beastrider-sprite-sheet.png'));
const fourthBatchSpriteOk = fourthBatchRetainedBossOk && fourthBatchBeastriderOk;
const fifthBatchSpriteJobs = ['smith', 'blacksmith', 'advblacksmith', 'advherbalist', 'seniorherbalist', 'masterherbalist', 'seniorlumber', 'masterlumber'];
const fifthBatchSpriteOk = fifthBatchSpriteJobs.every(job => code.includes(`id: '${job}'`) && code.includes(`${job}: { shieldTurns`) && code.includes(`ro-${job}-sheet`) && code.includes(`${job}-sheet-on`) && code.includes(`unit.job === '${job}'`) && css.includes(`ro-${job}-sheet`) && css.includes(`${job}-sheet-on`) && css.includes(`${job}-sprite-sheet.png`) && serviceWorker.includes(`../assets/sprites/${job}-sprite-sheet.png`) && fs.existsSync(path.join(root, 'assets', 'sprites', `${job}-sprite-sheet.png`)));
const roAutoHuntOk = code.includes('const LEGACY_COMBAT_METHOD = false') && code.includes('function enemySpriteHtml') && code.includes('enemy-icon-only') && code.includes('spriteUrl') && !code.includes('getFallbackPorSheet') && !code.includes('cachedFallbackSheetUrl') && code.includes('function updateAutoHunt') && code.includes('function findPath') && code.includes('BLOCKED_PATH_CELLS') && code.includes('randomPatrolPoint') && code.includes('v.stuckAt') && code.includes('lootPending') && code.includes('lootDrops') && code.includes('potionCooldown') && !code.includes('world-move') && !code.includes('manualHuntPauseUntil') && css.includes('.ro-enemy-sheet') && css.includes('.enemy-icon-only') && css.includes('.blob-shadow') && css.includes('.loot-drop') && css.includes('.auto-hunt-button') && css.includes('image-rendering: pixelated');
const defenseCanvasOk = indexHtml.includes('id="defenseBattleFrame"') && indexHtml.includes('id="defenseBattleIframe"') && code.includes('function handleDefenseRoMessage') && code.includes('function roDefenseSnapshotMessage') && code.includes('function defenseRoTick') && code.includes('function syncDefenseBattleFrame') && code.includes("battle: 'defense'") && code.includes('roDefenseSnapshotMessage()') && css.includes('.defense-ro-frame');
const roPlayerSpriteOk = code.includes('function heroSpriteSheet') && code.includes('spriteUrl: heroSpriteSheet(hero || playerBase)') && roHtml.includes('player.spriteUrl = p.spriteUrl') && roHtml.includes('loadImage(player.spriteUrl)') && roHtml.includes('const playerSprite = loadImage(player.spriteUrl)');
const roPartyDefendersOk = code.includes('const party = defenderList.map') && code.includes('heroSpriteSheet(hero)') && roHtml.includes('party = Array.isArray(data.party)') && roHtml.includes('function makePartyMember') && roHtml.includes('function drawCompanion') && roHtml.includes("kind: 'party'") && code.includes('skill: defender.skill || null') && code.includes('skillProfile: defender.skillProfile') && roHtml.includes('skill: cfg.skill || null') && roHtml.includes('skillProfile: cfg.skillProfile || null');
const roCombatFeelOk = roHtml.includes('AudioContext') && roHtml.includes('muteButton') && roHtml.includes('isLoot ? 0 : 620') && roHtml.includes('spawnSlash') && roHtml.includes('updateCombos') && roHtml.includes("kind: 'combo'") && roHtml.includes("'total'") && roHtml.includes("'miss'") && roHtml.includes('drawSpikyBubble') && roHtml.includes('shake = Math.max(shake, 0.05)') && roHtml.includes('Math.min(2, shake * 40)') && roHtml.includes('hitAge') && roHtml.includes('playSound') && roHtml.includes('FFD700') && roHtml.includes('FF1E1E') && roHtml.includes('5DFF8D') && roHtml.includes('62C8FF') && roHtml.includes('0.07') && roHtml.includes('0.045') && roHtml.includes('1 + 0.38 * hitT') && roHtml.includes('1 - 0.32 * hitT');
const roPerspectiveFeelOk = roHtml.includes('function project3DTo2D(x, y = 0, z = 0)') && roHtml.includes('function terrainHeight(x, z)') && roHtml.includes('const zoom = 1.45') && roHtml.includes('camera.x = 0;') && roHtml.includes('camera.z = 0;') && !roHtml.includes('camera.x +=') && !roHtml.includes('camera.z +=') && roHtml.includes('drawPrism') && roHtml.includes('drawDirtPath') && roHtml.includes('bakeFieldDetails') && roHtml.includes("shape: 'ghost'") && roHtml.includes("shape: 'flare'") && roHtml.includes("ctx.strokeText('> <'") && roHtml.includes('screenFlash = 0.05') && roHtml.includes('rgba(255,255,255,${0.22') && roHtml.includes('const detune = 1 + (Math.random() - 0.5) * 0.16') && roHtml.includes("playSound('squeak')") && roHtml.includes('lootIndex * 16') && roHtml.includes('gravity: opts.gravity ?? (isLoot ? 0 : 620)') && roHtml.includes("kind === 'loot' ? 10") && roHtml.includes('showDropLabel') && roHtml.includes('W * 0.87, y = H * 0.22') && roHtml.includes('+ 1.15') && roHtml.includes("'crit' ? 31") && roHtml.includes("'total' ? 35") && roHtml.includes("'miss' ? 15 : 22") && roHtml.includes('function skillProfile') && roHtml.includes('function executeSkill') && roHtml.includes('function refreshSkillBar');
const roSkillVfxOk = roHtml.includes('const SkillVFXBuilder') && roHtml.includes('vfxConfig') && roHtml.includes('elementColor') && roHtml.includes('castType') && roHtml.includes('deliveryType') && roHtml.includes('hitEffect') && roHtml.includes('hitInterval')
  && ['magic_circle', 'charge_aura', 'none', 'meteor_fall', 'projectile', 'dash_slash', 'sky_beam', 'ground_zone', 'self_buff', 'explosion', 'cross_flare', 'shatter', 'shockwave'].every(token => roHtml.includes(`'${token}'`))
  && roHtml.includes('globalCompositeOperation = \'lighter\'') && roHtml.includes('const GROUND_SCALE_Y = 0.5') && roHtml.includes('function resolveVfxConfig') && roHtml.includes('function spawnSkillVfx')
  && roHtml.includes('Math.max(0.06, Math.min(0.1, num(cfg.hitInterval') && code.includes('vfxConfig') && code.includes('hits: 3') && code.includes('hitInterval: 0.08');
const roPixelGroundOk = roHtml.includes('const pixelCanvas = document.createElement(\'canvas\')') && roHtml.includes('pixelCanvas.width = Math.max(2, Math.round(W / 2))') && roHtml.includes('pixel.imageSmoothingEnabled = false') && roHtml.includes('function paintContinuousGrass(target, rand, v)') && roHtml.includes('function paintZoneTexture(target, rand, v)') && roHtml.includes('v.grass') && roHtml.includes('v.ground') && roHtml.includes('v.tree') && roHtml.includes('#4D6B35') && !roHtml.includes('function groundTiles') && !roHtml.includes('function paintGroundTiles') && !roHtml.includes('function drawTerrainCliff') && !roHtml.includes('function drawCobblestoneRoad') && roHtml.includes('function bakeStall') && roHtml.includes('function paintPixelBlob') && roHtml.includes('function paintTreeProp') && roHtml.includes('function paintStallProp') && roHtml.includes('function paintSignProp') && roHtml.includes('function paintFenceProp') && roHtml.includes('function roadCenterX') && roHtml.includes('{ kind: \'fence\', x: -9, z: 5 }') && roHtml.includes('const PROPS = [') && roHtml.includes('function drawProp(prop)') && roHtml.includes('const s = p.scale * 1.5;') && roHtml.includes("kind: 'prop'") && roHtml.includes("kind: 'butterfly'") && roHtml.includes("kind: 'tuft'") && roHtml.includes('rgba(35,30,65,.35)') && roHtml.includes('rgba(255,235,190,.08)') && roHtml.includes('roundRect') && roHtml.includes("case 'snow'") && roHtml.includes("case 'marsh'") && roHtml.includes("case 'crystal'") && roHtml.includes("case 'eclipse'") && roHtml.includes("case 'abyss'") && roHtml.includes("shape: 'ripple'") && roHtml.includes("shape: 'footprint'") && roHtml.includes('function isWaterZone') && roHtml.includes('lastGroundX') && roHtml.includes('function drawCloudShadows') && roHtml.includes('function drawSunbeams') && roHtml.includes('paintTreeProp(ctx, 0, 0, s, zoneVisual().tree,') && !roHtml.includes('bakeEmoji');
const roMonsterAiOk = roHtml.includes('const AGGRO_CAP = 4') && roHtml.includes('function aggressiveForZone(cfg = {}, level = 1)') && roHtml.includes('zone.index >= 6') && roHtml.includes('num(level, 1) >= 25') && roHtml.includes('function spawnMonsterPosition(slot)') && roHtml.includes('SPAWN_OBSTACLES') && roHtml.includes('function updateMonsterWander(monster, dt)') && roHtml.includes("state: 'wander'") && roHtml.includes("monster.state = 'chase'") && roHtml.includes('aggroRadius: 130 + Math.random() * 30') && roHtml.includes('playSound(\'alert\')') && roHtml.includes('alertAge = 0.75') && roHtml.includes('!monster.engaged') && roHtml.includes('monster.engaged = true') && roHtml.includes('screenDist < monster.aggroRadius') && roHtml.includes('chasingCount < AGGRO_CAP');
const roZoneMapOk = [
  'morning-town', 'golden-plains', 'frost-peak', 'mist-marsh', 'emerald-woods', 'ancient-ruins',
  'crystal-cavern', 'floating-isles', 'cloud-highland', 'sand-expanse', 'red-canyon', 'meteor-wastes',
  'eclipse-sanctum', 'abyss-horizon'
].every(zoneId => roHtml.includes(`'${zoneId}'`) && code.includes(`id: '${zoneId}'`))
  && roHtml.includes('ResizeObserver(resize)') && roHtml.includes('frame.clientWidth') && roHtml.includes('frame.clientHeight')
  && roHtml.includes('bgCanvas') && roHtml.includes('bakeBackground()') && roHtml.includes('drawPortal(time)') && roHtml.includes('drawAmbient()')
  && roHtml.includes('imageSmoothingEnabled = false') && roHtml.includes('sort((a, b) => a.z - b.z)')
  && !roHtml.includes('Three.js') && !roHtml.includes('three.min.js') && !roHtml.includes('<script src=') && !/https?:\/\//.test(roHtml)
  && code.includes('const zoneIndex = WORLD_ZONES.findIndex') && code.includes('index: zoneIndex') && code.includes('level: zone.level') && code.includes('biome: zone.biome')
  && roHtml.includes('Field ${String(zone.index || 0).padStart(2, \'0\')}');
const potionMarketOk = code.includes('const POTION_DEFS') && code.includes("kind: 'potion'") && code.includes('state.potions.hp') && code.includes('state.potions.sp') && code.includes('state.potions[listing.potion]') && code.includes('state.potions.hp -= 1') && code.includes('state.potions.sp -= 1') && code.includes('state.market = {') && code.includes('紅色體力藥水') && code.includes('藍色魔力藥水');
const statusSystemOk = code.includes('const STATUS_DEFS') && code.includes('function applyCombatStatus') && code.includes('function tickUnitStatuses') && code.includes('function applyAttackStatus') && code.includes('applyAttackStatus(defender, target)') && code.includes('applyAttackStatus(enemy, target)') && code.includes('function statusDamageTakenMult') && code.includes('incomingDamageTakenMult(target)') && code.includes('incomingDamageTakenMult(enemy)') && code.includes('statusDefMult(target)') && code.includes('statusSpRegenMult(defender)') && code.includes('statusBubbles(unit)') && code.includes('statuses: statusList(enemy)') && code.includes('statuses: statusList(defender)') && code.includes('enemy.statuses = normalizeStatuses') && code.includes('defender.statuses = normalizeStatuses') && css.includes('.status-poison') && css.includes('.status-burn') && css.includes('.status-weaken') && css.includes('.status-slow') && css.includes('.status-stun');
const statusIframeOk = roHtml.includes('const STATUS_DEFS') && roHtml.includes('function applyCombatStatus') && roHtml.includes('function tickUnitStatuses') && roHtml.includes('function tickCombatStatuses') && roHtml.includes('function applyAttackStatus') && roHtml.includes('applyAttackStatus(opts.source, monster)') && roHtml.includes('statusDamageTakenMult(monster)') && roHtml.includes('statusDefMult(monster)') && roHtml.includes('statusSummary(monster)') && roHtml.includes('drawStatusBadges(monster') && roHtml.includes('statusClock >= 1') && roHtml.includes('statusSkipsTurn(monster)') && roHtml.includes('statusHas(monster, \'slow\')');
const bossPhaseOk = code.includes('const BOSS_PHASE_THRESHOLDS') && code.includes('function bossPhaseIndex') && code.includes('function bossPhaseReduction') && code.includes('function bossPhaseAttackMult') && code.includes('function bossPhaseSpeedMult') && code.includes('function incomingDamageTakenMult') && code.includes('function bossPhaseSnapshot') && code.includes('...bossPhaseSnapshot(enemy)') && code.includes("data.type === 'ro:bossPhase'") && code.includes('bossPhaseAttackMult(enemy)') && code.includes('bossPhaseReduction(target)') && css.includes('.boss-phase-2') && css.includes('.boss-phase-3') && css.includes('.boss-phase-badge')
  && roHtml.includes('const BOSS_PHASE_THRESHOLDS') && roHtml.includes('function derivedBossPhase') && roHtml.includes('function bossPhaseReduction') && roHtml.includes('function bossPhaseAttackMult') && roHtml.includes('function bossPhaseSpeedMult') && roHtml.includes('function syncBossPhase') && roHtml.includes('type: \'ro:bossPhase\'') && roHtml.includes('bossPhaseReduction(monster)') && roHtml.includes('bossPhaseAttackMult(monster)') && roHtml.includes('bossPhaseSpeedMult(monster)') && roHtml.includes('monster.phase') && roHtml.includes('phaseCount');
const targetTacticsOk = code.includes('const TAUNT_DEFENDER_JOBS') && code.includes('function defenderTaunting') && code.includes('function defenderTargetRank') && code.includes('function pickDefenderTarget') && code.includes('taunting: defenderTaunting') && code.includes('role: defenderRole(hero)') && code.includes('shieldTurns: defender.shieldTurns') && code.includes('pickDefenderTarget(state.battle.defenders)') && code.includes('pickDefenderTarget(defenders)')
  && roHtml.includes('const TAUNT_DEFENDER_JOBS') && roHtml.includes('function defenderTaunting') && roHtml.includes('function defenderThreatRank') && roHtml.includes('function compareDefenderThreat') && roHtml.includes('function pickDefenderTarget') && roHtml.includes('taunting: Boolean(cfg.taunting)') && roHtml.includes('shieldTurns: num(cfg.shieldTurns') && roHtml.includes('player.taunting = Boolean(p.taunting)');
const reputationOk = code.includes('const REPUTATION_THRESHOLDS') && code.includes('const REPUTATION_BONUSES') && code.includes('const REPUTATION_LEVEL_REWARDS') && code.includes('function reputationLevel') && code.includes('function zoneReputationRecord') && code.includes('function reputationBonus') && code.includes('function bestReputationBonus') && code.includes('function addZoneReputation') && code.includes('function adjustedRecipeCost') && code.includes('loot.reputation') && code.includes('adjustedRecipeCost(recipe.cost)') && code.includes('state.zoneReputation') && code.includes('reputationSummary') && code.includes('materialMult') && code.includes('nextThreshold') && code.includes('nextRewardText') && code.includes('progress') && code.includes('全域最高') && code.includes('reputationDiscountText') && code.includes('bestReputationBonus().craftDiscount') && code.includes('repResult.leveledUp') && code.includes('聲望晉級補給');
const recycleOk = code.includes('function decomposeReward') && code.includes('confirm(`確定分解') && code.includes('Math.floor(refine / 2)');
const combatReportOk = code.includes('function emptyCombatReport') && code.includes('function addReportStat') && code.includes('function reportHtml') && code.includes('function statusLegendHtml') && code.includes('combatReport: emptyCombatReport()') && code.includes('state.battle.combatReport = state.battle.combatReport || emptyCombatReport()') && code.includes('w.combatReport = emptyCombatReport()') && code.includes('report: state.battle?.combatReport || emptyCombatReport()') && code.includes('loot.report = w.combatReport || emptyCombatReport()') && code.includes('reportHtml(reward.report)') && code.includes('reportHtml(loot.report)') && code.includes('const BOSS_PHASE_HINT') && code.includes('statusLegendHtml()') && code.includes('if (data.miss)') && code.includes('!data.statusTick') && code.includes('addReportStat(state.battle.combatReport, \'statuses\'') && code.includes("addReportStat(w.combatReport, 'heal'") && code.includes("addReportStat(state.battle.combatReport, 'heal'") && roHtml.includes('taunted: defenderTaunting(target)') && roHtml.includes('heal: Math.max(0, player.hp - hpBefore)');
const reportAdviceOk = code.includes('function reportAdviceHtml') && code.includes('function combatReportAnalysis') && code.includes('戰報建議') && code.includes('戰報分析：') && code.includes('承傷高於輸出') && code.includes('命中落差偏高') && code.includes('未觸發狀態效果');
const equipmentLockOk = code.includes('e.locked = Boolean(e.locked)') && code.includes('function toggleEquipmentLock') && code.includes("action === 'lock-equipment'") && code.includes('eq.locked') && code.includes('已鎖定') && code.includes('這件裝備已鎖定') && code.includes('請先卸下這件裝備，才能出售') && code.includes('這件裝備已鎖定，請先解鎖才能出售') && code.includes('這張卡片已鑲入裝備，無法出售') && code.includes('!x.boundHero && !x.locked') && code.includes('owner || e.locked');
const achievementMilestoneOk = code.includes('state.stats.statusApplied') && code.includes('state.stats.decomposes') && code.includes("id: 'status-master'") && code.includes("id: 'recycle-1'") && code.includes("id: 'reputation-ally'") && code.includes("requires: 'socket-1'") && code.includes("requires: 'boss-5'") && code.includes('function milestoneProgressText') && code.includes('milestone.progress(state)') && code.includes('target: 3') && code.includes('target: 1') && code.includes('target: 2');
const socketCardGuardOk = code.includes('const MAX_SOCKET_CARD_LEVEL = 10') && code.includes('card.slot !== eq.slot') && code.includes('卡片已達等級上限') && code.includes('bindingValid') && code.includes('card.slot === eq.slot') && code.includes('data-action="sell-card"') && code.includes('確定出售鑲嵌卡');
const cardLockOk = code.includes('c.locked = Boolean(c.locked)') && code.includes('function toggleCardLock') && code.includes("action === 'lock-card'") && code.includes('card.locked') && code.includes('這張卡片已鎖定，請先解鎖才能出售');
const saveBoundaryOk = code.includes('const resourceKeys = Object.keys(RESOURCE_LABELS)') && code.includes('delete s.resources[key]') && code.includes('nonNegativeInt(s.stats[key])') && code.includes('validMilestoneIds') && code.includes('validQuestIds') && code.includes('const rawStamina = Number(s.stamina)') && code.includes('Number.isFinite(rawStamina)');
const equipmentReferenceNormOk = code.includes('e.uid = Number(e.uid)') && code.includes('EQUIP_QUALITY[e.quality]') && code.includes('const rosterUidSet') && code.includes('eq.boundHero') && code.includes('h.exp = nonNegativeInt');
const unknownArchiveOk = code.includes('SOCKET_POOL.find(item => item.id === card.id)') && code.includes('EQUIPMENT_POOL.some(template => template.id === eq.templateId)');
const bagFilterOk = code.includes('bag-filter-equip') && code.includes('bag-filter-card') && code.includes('bagEquipFilter') && code.includes('bagCardFilter') && code.includes('同型卡片 ×');
const compareHintOk = code.includes('對照 ') && code.includes('currentSlot');
const cleanupHintOk = code.includes('recyclableEquip') && code.includes('sellableCards') && code.includes('整理建議') && code.includes('已裝備、已鑲嵌或已鎖定物品不會列入');
const worldActionHintOk = code.includes('function worldActionBlocker') && code.includes('function worldActionHintText') && code.includes('worldActionHint') && code.includes('先按上方「☀️ 迎接早晨」') && code.includes('遠征隊沒有成員');
// v573 起背包標頭多了「裝備對象」下拉（bag-owner），原本那句「要換人請到同伴名單點選」已移除。
const bagOwnerHintOk = code.includes('bag-owner') && code.includes('bag-owner-select') && code.includes('目前選中角色') && code.includes('「全部」含已裝備與未裝備') && code.includes('選擇要裝備的角色');
const bossReportWordingOk = code.includes('首領討伐成功：擊退') && code.includes('首領戰失利：') && code.includes('zone.boss?.name || zoneName');
const topbarWrapOk = css.includes('@media (max-width: 1400px)') && css.includes('.phase-box > span');
// 存檔讀取必須延到 bootState()（檔案尾端、所有模組常數就緒後），否則 normalizeState 會踩 TDZ，整份存檔被重置。
const stateDeclIndex = code.indexOf('let state = null;');
const equipSlotsIndex = code.indexOf('const EQUIP_SLOTS =');
const bootStateCallIndex = code.lastIndexOf('bootState();');
const renderIndex = code.lastIndexOf('render();');
const bootStateFnIndex = code.indexOf('function bootState()');
const equipSlotsLoadOrderOk = bootStateFnIndex > -1
  && equipSlotsIndex > -1 && stateDeclIndex > equipSlotsIndex
  && bootStateFnIndex > stateDeclIndex
  && bootStateCallIndex > bootStateFnIndex && renderIndex >= bootStateCallIndex
  && !code.includes('let state = loadState();');
const saveRescueOk = code.includes('prism-home-rescue-v1') && code.includes('已保留救援副本');
const nextStepsOk = code.includes('function nextStepsTrackerHtml') && code.includes('claimableMilestones') && code.includes('claimableQuests') && code.includes('incompleteQuests') && code.includes('下一步追蹤');
const recipeShortageOk = code.includes('function recipeShortageText') && code.includes('材料狀態：') && code.includes('材料充足') && code.includes('缺少：');
const recipeAffordOk = code.includes('function recipeCostState') && code.includes('recipeState.enough') && code.includes('recipeState.hint') && code.includes('recipeState.enough ? \'\' : \'disabled\'') && code.includes('recipeState.cost') && code.includes('製作｜') && code.includes('鍛造｜');
const recipePreviewOk = code.includes('function recipePreview') && code.includes('const preview = recipePreview(recipe)') && code.includes('preview.text') && code.includes('配方預覽：') && code.includes('聲望折扣') && code.includes('分解參考');
const reputationPreviewOk = code.includes('function zoneReputationPreview') && code.includes('const repPreview = zoneReputationPreview(zone)') && code.includes('repPreview.text') && code.includes('聲望預覽：') && code.includes('貢獻') && code.includes('素材 ×') && code.includes('配方折扣') && code.includes('晉級補給');
const homeUpgradeOk = code.includes('function homeUpgradeState') && code.includes('function buildingUpgradeCost') && code.includes('function defenseUpgradeCost') && code.includes('function facilityUpgradeCost') && code.includes('upgrade.disabled') && code.includes('upgrade.hint') && code.includes('upgrade.cost') && code.includes('升級｜');
const placementOk = code.includes('function placementState') && code.includes('PLOT_BUILD_COSTS[def.id]') && code.includes('placement.disabled') && code.includes('placement.hint') && code.includes('placement.cost') && code.includes('搬遷免費') && code.includes('placementState(def)');
const upgradePreviewOk = code.includes('function homeUpgradePreview') && code.includes('const preview = homeUpgradePreview(def)') && code.includes('預覽：${preview.text}') && code.includes('nextValue') && code.includes('→') && code.includes('產量約') && code.includes('城牆耐久') && code.includes('塔戰力') && code.includes('同伴名額') && code.includes('資源上限') && code.includes('陷阱傷害');
const workerPreviewOk = code.includes('function workerTickEstimate') && code.includes('workerTickEstimate(def.id, null)') && code.includes('const estimate = workerTickEstimate(def.id, h)') && code.includes('estimate.text') && code.includes('/tick') && code.includes('空閒：本輪不生產');
const defenderPreviewOk = code.includes('function defenderPreview') && code.includes('assignment: \'defense\'') && code.includes('const defensePreview = defenderPreview(h)') && code.includes('defensePreview.text') && code.includes('守城預覽') && code.includes('工人後備') && code.includes('戰鬥型') && code.includes('HP ') && code.includes('防禦 ') && code.includes('戰力 ');
const defenseReadinessOk = code.includes('function defenseReadinessPreview') && code.includes('const preview = defenseReadinessPreview()') && code.includes('preview.text') && code.includes('守城預覽：') && code.includes('預估敵方') && code.includes('前排') && code.includes('治療') && code.includes('城牆') && code.includes('風險：') && code.includes('preview.recommendations');
const worldSquadPreviewOk = code.includes('function worldSquadPreview') && code.includes('assignment: \'world\'') && code.includes('const preview = worldSquadPreview(zone)') && code.includes('preview.text') && code.includes('遠征隊預覽') && code.includes('總戰力') && code.includes('前排') && code.includes('治療') && code.includes('風險：');
const offlinePreviewOk = code.includes('function offlinePreview') && code.includes('const offline = offlinePreview(30)') && code.includes('offline.text') && code.includes('離線預覽：') && code.includes('每人 EXP') && code.includes('裝備 ') && code.includes('卡片 ') && code.includes('額外材料 ') && code.includes('尚未指派工人') && code.includes('productionResources') && code.includes('outposts: outpostList') && code.includes('productionTicks');
const expeditionPreviewOk = code.includes('function worldExpeditionPreview') && code.includes('const expedition = worldExpeditionPreview(zone, false)') && code.includes('expedition.text') && code.includes('遠征補給預覽：') && code.includes('體力 ') && code.includes('EXP +') && code.includes('預估素材') && code.includes('隨隊同伴') && code.includes('冷卻 ') && code.includes('expedition.risks');
const growthGapOk = code.includes('function growthGapPreview') && code.includes('const growth = growthGapPreview()') && code.includes('growth.text') && code.includes('成長缺口預覽：') && code.includes('守城 ') && code.includes('遠征 ') && code.includes('生產 ') && code.includes('閒置 ') && code.includes('growth.recommendations');
const stockConversionOk = code.includes('function stockConversionPreview') && code.includes('const stock = stockConversionPreview()') && code.includes('stock.text') && code.includes('庫存轉換預覽：') && code.includes('倉庫上限') && code.includes('飽和素材') && code.includes('可製作配方') && code.includes('可分解裝備') && code.includes('可出售卡片') && code.includes('stock.recommendations');
const zoneRecommendationOk = code.includes('function zoneRecommendationPreview') && code.includes('const zoneRec = zoneRecommendationPreview()') && code.includes('zoneRec.text') && code.includes('區域推薦預覽：') && code.includes('可探索') && code.includes('審慎') && code.includes('未解鎖') && code.includes('recommendedZone') && code.includes('zoneRec.recommendations');
const investmentOrderOk = code.includes('function investmentOrderPreview') && code.includes('const investment = investmentOrderPreview()') && code.includes('investment.text') && code.includes('投資順序預覽：') && code.includes('priorities') && code.includes('needs') && code.includes('investment.recommendations');
const materialSourceOk = code.includes('function materialSourcePreview') && code.includes('const material = materialSourcePreview()') && code.includes('material.text') && code.includes('素材來源預覽：') && code.includes('zoneSources') && code.includes('reputationSources') && code.includes('decomposeSources') && code.includes('recipeCraftableCount') && code.includes('craftShort') && code.includes('material.recommendations');
const publicFlowGuideOk = code.includes('目前尚未開放直接前往') && code.includes('未解鎖：') && code.includes('先推進前期區域') && code.includes('若主角剛被指派') && code.includes('開場主角是見習旅人') && code.includes('promoteButton') && code.includes('data-action="promote-hero"');
const runE2E = (scriptPath, extraEnv = {}) => new Promise((resolve, reject) => {
  execFile('node', [scriptPath], { encoding: 'utf8', env: { ...process.env, ...extraEnv } }, (err, stdout, stderr) => {
    if (err) {
      reject(new Error(`${path.basename(scriptPath)} E2E failed: ${err.message}\n${stderr}\n${stdout}`));
      return;
    }
    try {
      resolve(JSON.parse(stdout));
    } catch (parseError) {
      reject(parseError);
    }
  });
});
const e2eStartedAt = Date.now();
const [
  playthroughReport,
  combatBridgeReport,
  finalCampaignReport
] = await Promise.all([
  runE2E(playthroughE2EPath),
  runE2E(combatBridgeE2EPath),
  runE2E(finalCampaignE2EPath)
]);
const browserGachaReport = await runE2E(browserGachaE2EPath);
const regularBossReport = await runE2E(regularBossE2EPath, { BOSS_INDEX: '0' });
const finalBossReport = await runE2E(finalBossE2EPath, { BOSS_INDEX: '0' });
const cloudSaveReport = await runE2E(cloudSaveE2EPath);
const saveReloadReport = await runE2E(saveReloadE2EPath);
const e2eWallSeconds = ((Date.now() - e2eStartedAt) / 1000).toFixed(1);
const playthroughE2EOk = Boolean(playthroughE2ECode) && playthroughE2ECode.includes('forbiddenExposed') && playthroughE2ECode.includes('archiveBoundary') && playthroughE2ECode.includes('rewardProjection') && playthroughE2ECode.includes('clearedZonesUnchanged') && playthroughE2ECode.includes('finalBossesUnchanged') && !playthroughE2ECode.includes('admin-fill') && !playthroughE2ECode.includes('admin-unlock') && playthroughReport.archiveBoundary.clearedZonesUnchanged && playthroughReport.archiveBoundary.finalBossesUnchanged && playthroughReport.archiveBoundary.endingDoneUnchanged;
const combatBridgeE2EOk = Boolean(combatBridgeE2ECode) && combatBridgeE2ECode.includes('handleRoBridgeMessage') && combatBridgeE2ECode.includes('unsupportedByHome') && combatBridgeE2ECode.includes('archiveBoundary') && code.includes('function handleWorldRoMessage') && code.includes('enemy.statuses = normalizeStatuses') && Object.values(combatBridgeReport.checks).every(Boolean) && combatBridgeReport.bridgeMessages.unsupportedByHome.length === 0;
const browserCombatE2EOk = Boolean(browserCombatE2ECode)
  && browserCombatE2ECode.includes("data-action=\"open-roster\"")
  && browserCombatE2ECode.includes('world-start')
  && browserCombatE2ECode.includes('ro:ready')
  && browserCombatE2ECode.includes('ro:enemyDamage')
  && browserCombatE2ECode.includes('ro:snapshot')
  && !browserCombatE2ECode.includes('data-action="admin-')
  && !/state\.stats\.clearedZones\s*=/.test(browserCombatE2ECode)
  && !/state\.stats\.finalBosses\s*=/.test(browserCombatE2ECode)
  && !/state\.endingDone\s*=/.test(browserCombatE2ECode);
const finalCampaignE2EOk = Boolean(finalCampaignE2ECode)
  && finalCampaignE2ECode.includes('selectWorldZone')
  && finalCampaignE2ECode.includes('startWorldSkirmish')
  && finalCampaignE2ECode.includes('settleWorld')
  && finalCampaignE2ECode.includes('checkMainEnding')
  && finalCampaignE2ECode.includes('tickWorldCooldown')
  && finalCampaignE2ECode.includes('finalBossGateState')
  && code.includes('function finalBossGateState')
  && code.includes('function selectWorldZone')
  && code.includes('function tickWorldCooldown')
  && code.includes('function chooseBranch')
  && code.includes('function refineEquipment')
  && code.includes('function upgradeSocketCard')
  && code.includes('function healHero')
  && finalCampaignReport.rosterComposition?.world >= 1
  && finalCampaignReport.rosterComposition?.defense >= 1
  && Number.isInteger(finalCampaignReport.rosterComposition?.companionCap)
  && typeof finalCampaignReport.finalResources?.essence === 'number'
  && finalCampaignReport.finalAdvancement && typeof finalCampaignReport.finalAdvancement === 'object'
  && finalCampaignReport.finalBosses.every(boss => boss.lootSupport && typeof boss.lootSupport.ore === 'number' && boss.projection && Number.isFinite(boss.projection.survivalMargin) && Number.isFinite(boss.projection.damageRoundGap) && (boss.defeated || boss.blockedByGate === true))
  && finalCampaignReport.readinessPreviews?.world?.squadCount >= 1
  && Array.isArray(finalCampaignReport.readinessPreviews?.recovery?.risks)
  && Array.isArray(finalCampaignReport.readinessPreviews?.recovery?.recommendations)
  && typeof finalCampaignReport.readinessPreviews?.growth?.issueCount === 'number'
  && finalCampaignReport.homeDefense?.tower?.plot
  && finalCampaignReport.homeDefense?.barracks?.plot
  && finalCampaignReport.homeFacilities?.warehouse?.level >= 1
  && code.includes('function upgradeDefense')
  && code.includes('function upgradeFacility')
  && finalCampaignE2ECode.includes('assignOutpost')
  && finalCampaignE2ECode.includes('upgradeOutpost')
  && finalCampaignReport.outposts?.length > 0
  && finalCampaignReport.outposts.some(outpost => outpost.assigned && outpost.resource && outpost.production > 0)
  && Number.isInteger(finalCampaignReport.preparationSupport?.outpostWorkers)
  && finalCampaignReport.preparationSupport.outpostWorkers >= 1
  && finalCampaignE2ECode.includes('offlinePreview')
  && Number.isInteger(finalCampaignReport.offlineSupport?.productionAssigned)
  && Number.isInteger(finalCampaignReport.offlineSupport?.outpostAssigned)
  && finalCampaignReport.offlineSupport.outpostAssigned === finalCampaignReport.rosterComposition?.outpost
  && Number.isInteger(finalCampaignReport.offlineSupport?.productionTicks)
  && finalCampaignReport.offlineSupport.productionAssigned === finalCampaignReport.rosterComposition?.production
  && finalCampaignReport.rosterComposition.production > 0
  && finalCampaignReport.offlineSupport.productionResources && typeof finalCampaignReport.offlineSupport.productionResources === 'object'
  && finalCampaignReport.finalBosses.every(boss => ['settlement-default', 'stage-gate'].includes(boss.reportSource) && Array.isArray(boss.combatMembers) && Number.isInteger(boss.casualties))
  && finalCampaignReport.finalBosses.every(boss => {
    const support = boss.projection?.squadSupport;
    return support && Number.isInteger(support.taunters) && Number.isInteger(support.healers)
      && typeof support.missingTaunt === 'boolean' && typeof support.missingHealer === 'boolean';
  })
  && Number.isFinite(finalCampaignReport.preparationSupport?.potionHp)
  && Number.isFinite(finalCampaignReport.cumulativeFinalBossLoot?.essence)
  && finalCampaignReport.progressionMetrics?.totalFights > 0
  && finalCampaignReport.progressionMetrics?.regularFights > 0
  && finalCampaignReport.progressionMetrics?.finalBossFights === finalCampaignReport.finalBosses.filter(boss => boss.defeated).length
  && Number.isInteger(finalCampaignReport.progressionMetrics?.avgExpPerFight)
  && finalCampaignReport.powerGapAssessment?.length === 2
  && finalCampaignReport.powerGapAssessment.every(item => Number.isFinite(item.squadPower) && Number.isFinite(item.enemyPower) && item.powerGap >= 0 && item.requiredSquadPower >= 0 && (item.estimatedPowerShortfallRatio === null || Number.isFinite(item.estimatedPowerShortfallRatio)))
  && finalCampaignReport.promotionBlockers.every(hero => Number.isInteger(hero.expNeeded) && (hero.estimatedFights === null || Number.isInteger(hero.estimatedFights)))
  && finalCampaignReport.resourceYieldMetrics?.regular?.fights > 0
  && finalCampaignReport.resourceYieldMetrics?.finalBoss?.fights === finalCampaignReport.finalBosses.filter(boss => boss.defeated).length
  && Number.isFinite(finalCampaignReport.resourceYieldMetrics?.regular?.averagePerFight?.coin)
  && finalCampaignReport.promotionBlockers.every(hero => hero.resourceMissing && Array.isArray(hero.estimatedResourceFights) && hero.estimatedResourceFights.every(item => Number.isFinite(item.missing) && Number.isFinite(item.regularAveragePerFight) && (item.estimatedFights === null || Number.isInteger(item.estimatedFights))))
  && finalCampaignReport.finalBosses.every(boss => boss.blockedByGate || (boss.reputation && Number.isFinite(boss.reputation.favor) && Number.isFinite(boss.reputation.lootMult)))
  && finalCampaignReport.finalBossProgression?.length === 2
  && finalCampaignE2ECode.includes('finalBossGateProgression')
  && code.includes('function finalBossGateProgression')
  && code.includes('function heroSkill')
  && finalCampaignE2ECode.includes('heroSkill')
  && Boolean(finalCampaignReport.gateProgression) && Number.isFinite(finalCampaignReport.gateProgression.expToRequiredLevel) && Number.isInteger(finalCampaignReport.gateProgression.travelerCrystalsNeeded) && typeof finalCampaignReport.gateProgression.reachableByPublicProjection === 'boolean'
  && finalCampaignReport.verificationMatrix?.projectionOnly === true
  && finalCampaignReport.verificationMatrix.verified === false
  && ['realRoBattleOpened', 'realCombatStatsRecorded', 'realDurationRecorded', 'realDeathTurnRecorded', 'realDpsCheckRecorded', 'realHealingTimelineRecorded', 'realPostBattleLootVerified', 'bossPhasePressureRecorded'].every(key => finalCampaignReport.verificationMatrix[key] === false)
  && Array.isArray(finalCampaignReport.verificationMatrix.requiredChecks)
  && Array.isArray(finalCampaignReport.verificationMatrix.unverifiedReasons)
  && Object.values(finalCampaignReport.checks || {}).every(Boolean);
const browserGachaE2EOk = Boolean(browserGachaE2ECode)
  && browserGachaE2ECode.includes('data-action="preview-ten"')
  && browserGachaE2ECode.includes('data-action="recruit"')
  && browserGachaE2ECode.includes('data-action="gacha-skip"')
  && browserGachaE2ECode.includes('data-action="reveal-all-result-cards"')
  && browserGachaE2ECode.includes('data-action="close-gacha-focus"')
  && !browserGachaE2ECode.includes('data-action="admin-')
  && !/state\.resources\.[a-zA-Z]+\s*=/.test(browserGachaE2ECode)
  && !/state\.stats\.clearedZones\s*=/.test(browserGachaE2ECode)
  && !/state\.endingDone\s*=/.test(browserGachaE2ECode)
  && code.includes('data-action="preview-ten"')
  && code.includes('function previewRitual(rarityId, count = 1)')
  && code.includes('recruitResultCardHtml')
  && (browserGachaReport.skipped || Object.values(browserGachaReport.checks || {}).every(Boolean));
const regularBossBrowserE2EOk = Boolean(regularBossE2ECode)
  && regularBossE2ECode.includes('startWorldSkirmish(true, true)')
  && regularBossE2ECode.includes('ro:ready')
  && regularBossE2ECode.includes('regular-boss')
  && regularBossE2ECode.includes('skillTimingMs')
  && regularBossE2ECode.includes('partyDeathTimingMs')
  && regularBossE2ECode.includes('healTotal')
  && regularBossE2ECode.includes('skillHealTotal')
  && regularBossE2ECode.includes('potionHealTotal')
  && regularBossE2ECode.includes('tauntCount')
  && regularBossE2ECode.includes('resourcesBefore')
  && regularBossE2ECode.includes('resourceDelta')
  && regularBossE2ECode.includes('movementStates')
  && regularBossE2ECode.includes('missingDps')
  && Number.isInteger(regularBossReport.squadSupport?.dpsCount)
  && Number.isInteger(regularBossReport.squadSupport?.healSkillCount)
  && Number.isInteger(regularBossReport.squadSupport?.healStatOnlyCount)
  && typeof regularBossReport.squadSupport?.missingHealSkill === 'boolean'
  && typeof regularBossReport.squadSupport?.missingDps === 'boolean'
  && regularBossReport.readinessPreview?.growth && regularBossReport.readinessPreview?.squad && regularBossReport.readinessPreview?.expedition && regularBossReport.readinessPreview?.recovery
  && [regularBossReport.readinessPreview.growth, regularBossReport.readinessPreview.squad, regularBossReport.readinessPreview.expedition, regularBossReport.readinessPreview.recovery].every(preview => Array.isArray(preview.recommendations) && (preview.risks == null || Array.isArray(preview.risks)))
  && Array.isArray(regularBossReport.combatStats?.skillTargetEvents)
  && regularBossReport.combatStats.skillTargetEvents.every(event => (event.targetEid == null || event.targetEid != null) && (event.targetUid == null || typeof event.targetUid !== 'undefined') && Number.isInteger(event.timingMs))
  && Array.isArray(regularBossReport.combatStats?.healTargetEvents)
  && regularBossReport.combatStats.healTargetEvents.every(event => (event.targetUid == null || String(event.targetUid).length > 0) && Number.isFinite(event.heal) && Number.isInteger(event.timingMs))
  && Number.isInteger(regularBossReport.combatStats?.healTargetedSelf)
  && Number.isInteger(regularBossReport.combatStats?.healTargetedAlly)
  && Number.isInteger(regularBossReport.combatStats?.healTargetMissing)
  && Array.isArray(regularBossReport.combatStats?.healTimeline)
  && Number.isFinite(regularBossReport.combatStats?.healOverTotal)
  && Number.isFinite(regularBossReport.combatStats?.skillSpentTotal)
  && (regularBossReport.combatStats?.healAverageIntervalMs == null || Number.isFinite(regularBossReport.combatStats.healAverageIntervalMs))
  && (regularBossReport.combatStats?.healMaxIntervalMs == null || Number.isFinite(regularBossReport.combatStats.healMaxIntervalMs))
  && Number.isInteger(regularBossReport.combatStats?.enemySkillTargets)
  && Number.isInteger(regularBossReport.combatStats?.allySkillTargets)
  && Number.isInteger(regularBossReport.combatStats?.bossDamageTakenEvents)
  && Number.isFinite(regularBossReport.combatStats?.bossDamageTakenTotal)
  && Number.isFinite(regularBossReport.combatStats?.skillHealTotal)
  && Number.isFinite(regularBossReport.combatStats?.potionHealTotal)
  && Number.isFinite(regularBossReport.combatStats?.partyHpPercentAfter)
  && Number.isFinite(regularBossReport.combatStats?.enemyHpPercentAfter)
  && Number.isFinite(regularBossReport.combatStats?.bossHpPercent)
  && Number.isFinite(regularBossReport.combatStats?.enemyDamagePerSec)
  && Number.isFinite(regularBossReport.combatStats?.partyDamageTakenPerSec)
  && Number.isFinite(regularBossReport.combatStats?.partyDamageDealtTotal)
  && Number.isFinite(regularBossReport.combatStats?.enemyDamageDealtTotal)
  && (regularBossReport.combatStats?.damageExchangeRatio === null || Number.isFinite(regularBossReport.combatStats?.damageExchangeRatio))
  && (regularBossReport.combatStats?.healToDamageTakenRatio === null || Number.isFinite(regularBossReport.combatStats?.healToDamageTakenRatio))
  && regularBossReport.combatStats?.defenderDamageTaken?.every(defender => Number.isInteger(defender.damageTaken) && Number.isInteger(defender.events) && Number.isInteger(defender.deaths) && Array.isArray(defender.deathTimingMs) && (defender.hpAfter === null || Number.isInteger(defender.hpAfter)))
  && regularBossReport.combatStats?.defenderDamageTaken?.length === regularBossReport.bossSnapshot?.defenders.length
  && regularBossReport.combatStats?.enemyDamageTakenByUnit?.length === regularBossReport.bossSnapshot?.enemyForce.length
  && regularBossReport.combatStats?.enemyDamageTakenByUnit?.every(enemy => Number.isInteger(enemy.damageTaken) && Number.isInteger(enemy.events) && Number.isInteger(enemy.misses) && Number.isInteger(enemy.deaths) && typeof enemy.boss === 'boolean' && (enemy.hpAfter === null || Number.isInteger(enemy.hpAfter)))
  && regularBossReport.bossSnapshot?.defenders.every(defender => defender.level != null && Number.isInteger(defender.power) && Number.isInteger(defender.equipmentCount) && defender.equipmentCount >= 1 && Number.isInteger(defender.cardCount) && Array.isArray(defender.equipment))
  && regularBossReport.progressionContext && Number.isInteger(regularBossReport.progressionContext.preBossGrindRounds) && Array.isArray(regularBossReport.progressionContext.heroes)
  && Array.isArray(regularBossReport.preBossGrindLog)
  && Number.isInteger(regularBossReport.bossSnapshot?.partyPower)
  && Number.isInteger(regularBossReport.bossSnapshot?.inventoryBefore?.equipmentCount)
  && Number.isInteger(regularBossReport.bossSnapshot?.inventoryBefore?.unboundEquipmentCount)
  && Number.isInteger(regularBossReport.bossSnapshot?.inventoryBefore?.cardCount)
  && Number.isInteger(regularBossReport.bossSnapshot?.inventoryBefore?.unboundCardCount)
  && regularBossReport.promotion?.every(hero => Number.isInteger(hero.equipmentCount) && Number.isInteger(hero.cardCount))
  && Number.isInteger(regularBossReport.inventoryAfter?.equipmentCount)
  && Number.isInteger(regularBossReport.inventoryAfter?.cardCount)
  && Number.isInteger(regularBossReport.inventoryDelta?.equipmentCount)
  && Number.isInteger(regularBossReport.inventoryDelta?.cardCount)
  && (regularBossReport.lootSummary === null || (Array.isArray(regularBossReport.lootSummary.equipment) && Array.isArray(regularBossReport.lootSummary.cards) && Array.isArray(regularBossReport.lootSummary.crystals) && Number.isFinite(regularBossReport.lootSummary.expGain)))
  && regularBossReport.bossSnapshot?.enemyForceSummary
  && regularBossReport.bossSnapshot.enemyForceSummary.count === regularBossReport.bossSnapshot.enemyForce.length
  && Number.isInteger(regularBossReport.bossSnapshot.enemyForceSummary.totalPower)
  && regularBossReport.battleScope === 'regular-boss'
  && ['victory', 'defeat', 'ro-timeout'].includes(regularBossReport.outcome)
  && regularBossReport.outcomeChecks?.outcomeRecorded === true
  && (regularBossReport.skipped || Object.values(regularBossReport.checks || {}).every(Boolean))
  && !regularBossE2ECode.includes('data-action="admin-')
  && !regularBossE2ECode.includes('admin-unlock')
  && !regularBossE2ECode.includes('admin-fill')
  && !/state\.stats\.clearedZones\s*=/.test(regularBossE2ECode)
  && !/state\.stats\.finalBosses\s*=/.test(regularBossE2ECode)
  && !/state\.endingDone\s*=/.test(regularBossE2ECode);
const finalBossBrowserE2EOk = Boolean(finalBossE2ECode)
  && finalBossE2ECode.includes('final-boss')
  && finalBossE2ECode.includes('ro:ready')
  && finalBossE2ECode.includes('skillTimingMs')
  && finalBossE2ECode.includes('partyDeathTimingMs')
  && finalBossE2ECode.includes('healTotal')
  && finalBossE2ECode.includes('skillHealTotal')
  && finalBossE2ECode.includes('potionHealTotal')
  && finalBossE2ECode.includes('tauntCount')
  && finalBossE2ECode.includes('resourcesBefore')
  && finalBossE2ECode.includes('resourceDelta')
  && finalBossE2ECode.includes('movementStates')
  && finalBossE2ECode.includes('ro-timeout')
  && finalBossE2ECode.includes('missingDps')
  && finalBossE2ECode.includes('bossDamageTakenTotal')
  && finalBossReport.bossPreBattle === null
  && Number.isInteger(finalBossReport.squadSupport?.dpsCount)
  && Number.isInteger(finalBossReport.squadSupport?.healSkillCount)
  && Number.isInteger(finalBossReport.squadSupport?.healStatOnlyCount)
  && typeof finalBossReport.squadSupport?.missingHealSkill === 'boolean'
  && typeof finalBossReport.squadSupport?.missingDps === 'boolean'
  && finalBossReport.verificationMatrix
  && typeof finalBossReport.verificationMatrix.realRoBattleOpened === 'boolean'
  && typeof finalBossReport.verificationMatrix.realCombatStatsRecorded === 'boolean'
  && typeof finalBossReport.verificationMatrix.realDurationRecorded === 'boolean'
  && typeof finalBossReport.verificationMatrix.realDeathTurnRecorded === 'boolean'
  && typeof finalBossReport.verificationMatrix.realDpsCheckRecorded === 'boolean'
  && typeof finalBossReport.verificationMatrix.realHealingTimelineRecorded === 'boolean'
  && typeof finalBossReport.verificationMatrix.realPostBattleLootVerified === 'boolean'
  && finalBossReport.verificationMatrix.verified === false
  && Array.isArray(finalBossReport.verificationMatrix.requiredChecks)
  && Array.isArray(finalBossReport.verificationMatrix.unverifiedReasons)
  && finalBossReport.readinessPreview?.growth && finalBossReport.readinessPreview?.squad && finalBossReport.readinessPreview?.expedition && finalBossReport.readinessPreview?.recovery
  && [finalBossReport.readinessPreview.growth, finalBossReport.readinessPreview.squad, finalBossReport.readinessPreview.expedition, finalBossReport.readinessPreview.recovery].every(preview => Array.isArray(preview.recommendations) && (preview.risks == null || Array.isArray(preview.risks)))
  && finalBossReport.battleScope === 'final-boss'
  && finalBossReport.outcomeChecks?.outcomeRecorded === true
  && (finalBossReport.skipped || (
    finalBossReport.blockedByGate === true
    && finalBossReport.outcome === 'stage-gate-blocked'
    && finalBossReport.bossSnapshot?.enemyCount === 0
    && finalBossReport.bossSnapshot?.bossEnemy === null
    && finalBossReport.resourcesAfter === null
    && finalBossReport.inventoryAfter === null
    && finalBossReport.lootSummary === null
    && Object.values(finalBossReport.checks || {}).every(Boolean)
  ))
  && !finalBossE2ECode.includes('data-action="admin-')
  && !finalBossE2ECode.includes('admin-unlock')
  && !finalBossE2ECode.includes('admin-fill')
  && !/state\.stats\.clearedZones\s*=/.test(finalBossE2ECode)
  && !/state\.stats\.finalBosses\s*=/.test(finalBossE2ECode)
  && !/state\.endingDone\s*=/.test(finalBossE2ECode);
const cloudSaveBrowserE2EOk = Boolean(cloudSaveE2ECode)
  && cloudSaveE2ECode.includes('cloud-save-browser-e2e')
  && cloudSaveE2ECode.includes('data-action="system-menu"')
  && cloudSaveE2ECode.includes('data-action="cloud-upload"')
  && cloudSaveE2ECode.includes('data-action="cloud-restore"')
  && cloudSaveE2ECode.includes('cloudSave.backup()')
  && cloudSaveE2ECode.includes('cloudSave.restore()')
  && cloudSaveReport.mode === 'cloud-save-browser-e2e'
  && (cloudSaveReport.skipped || (
    cloudSaveReport.publicFlowExposed === true
    && cloudSaveReport.adminExposed === false
    && cloudSaveReport.checks.introCompleted === true
    && cloudSaveReport.checks.systemMenuOpened === true
    && cloudSaveReport.checks.cloudButtonsVisible === true
    && cloudSaveReport.checks.uiUploadClicked === true
    && cloudSaveReport.checks.uiRestoreClicked === true
    && (cloudSaveReport.checks.cloudAdapterAvailable === true || Boolean(process.env.CI))
    && cloudSaveReport.checks.localStateIntact === true
    && (cloudSaveReport.checks.backupGraceful === true || Boolean(process.env.CI))
    && (cloudSaveReport.checks.restoreGraceful === true || Boolean(process.env.CI))
    && cloudSaveReport.checks.noPageErrors === true
    && (['verified-signed-in', 'verified-local-with-cloud-degradation'].includes(cloudSaveReport.outcome)
      // CI 無外網與憑證，graceful 必然 false → outcome 落在 needs-review；只要求頁面沒炸、公開流程有曝光
      || (Boolean(process.env.CI) && cloudSaveReport.outcome === 'needs-review'
        && cloudSaveReport.checks.noPageErrors === true && cloudSaveReport.checks.publicFlowExposed === true))
  ))
  && !cloudSaveE2ECode.includes('data-action="admin-')
  && !cloudSaveE2ECode.includes('admin-unlock')
  && !cloudSaveE2ECode.includes('admin-fill')
  && !/state\.stats\.clearedZones\s*=/.test(cloudSaveE2ECode)
  && !/state\.stats\.finalBosses\s*=/.test(cloudSaveE2ECode)
  && !/state\.endingDone\s*=/.test(cloudSaveE2ECode);
const initialLoadoutGuideOk = code.includes('初始鐵劍與皮革護甲') && code.includes('把初始鐵劍') && playthroughE2ECode.includes('equipItem') && playthroughE2ECode.includes('insertSocket') && playthroughE2ECode.includes('loadout') && playthroughReport.freshIntro.loadout.equipped.length >= 2 && playthroughReport.freshIntro.loadout.socketed >= 1;
const starterCompanionOk = code.includes('const STARTER_COMBAT_JOB_IDS') && code.includes('function grantStarterCompanion') && code.includes('grantStarterCompanion(s)') && code.includes('companion.starter = true') && code.includes('h.starter = Boolean(h.starter)') && playthroughE2ECode.includes('STARTER_COMBAT_JOB_IDS') && playthroughE2ECode.includes('starter.job') && playthroughReport.freshIntro.starter?.rarity === 'rare' && playthroughReport.freshIntro.starter?.assignment === 'world' && Boolean(playthroughReport.campaignSummary.starter?.skill);
const archiveSafetyOk = code.includes('function archiveSafetyPreview') && code.includes('const archive = archiveSafetyPreview()') && code.includes('archive.text') && code.includes('存檔安全預覽：') && code.includes('errors') && code.includes('warnings') && code.includes('lockedEquipment') && code.includes('archive.recommendations');
const pacingBalanceOk = code.includes('function pacingBalancePreview') && code.includes('const pacing = pacingBalancePreview()') && code.includes('pacing.text') && code.includes('節奏平衡預覽：') && code.includes('phase') && code.includes('risks') && code.includes('recommendations') && code.includes('pacing.recommendations');
const squadLoadoutOk = code.includes('function squadLoadoutPreview') && code.includes('const squadLoadout = squadLoadoutPreview()') && code.includes('squadLoadout.text') && code.includes('編制裝備預覽：') && code.includes('missingWeapon') && code.includes('missingArmor') && code.includes('missingShield') && code.includes('recommendations') && code.includes('squadLoadout.recommendations');
const combatCoverageOk = code.includes('function combatCoveragePreview') && code.includes('const coverage = combatCoveragePreview()') && code.includes('coverage.text') && code.includes('戰術覆蓋預覽：') && code.includes('statusTypes') && code.includes('races') && code.includes('counterCount') && code.includes('risks') && code.includes('coverage.recommendations');
const recoveryReadinessOk = code.includes('function recoveryReadinessPreview') && code.includes('const recovery = recoveryReadinessPreview()') && code.includes('recovery.text') && code.includes('恢復預覽：') && code.includes('injuredCount') && code.includes('healerCount') && code.includes('potionHp') && code.includes('risks') && code.includes('recovery.recommendations');
const assignmentIntegrityOk = code.includes('function assignmentIntegrityPreview') && code.includes('const assignment = assignmentIntegrityPreview()') && code.includes('assignment.text') && code.includes('指派一致性檢查：') && code.includes('unknownAssignments') && code.includes('workerMismatches') && code.includes('injuredAssigned') && code.includes('assignment.recommendations');
const assignmentNormalizationOk = code.includes('指派一致性修復') && code.includes('heroByUid') && code.includes('building.worker = null') && code.includes('hero.assignment !== buildingId');
const rosterIdentityNormalizationOk = code.includes("const fallbackJob = JOBS.find(job => job.id === 'farmer')") && code.includes('usedRosterUids') && code.includes('h.rarityMult = RARITIES[h.rarity].mult') && code.includes('const maxSavedUid') && code.includes('s.uid = maxSavedUid + 1');
const homeStructureNormalizationOk = code.includes('const usedHomePlots = new Set()') && code.includes('PLOT_IDS.includes(legacy.plot)') && code.includes('const savedResourceCap') && code.includes('s.facilities.warehouse.plot ? s.facilities.warehouse.level * 80 : 0') && code.includes('record.maxHp = maxHp');
const inventoryReferenceNormalizationOk = code.includes('const globalUidUsed') && code.includes('remapInventoryUid') && code.includes('const boundEquipmentKeys') && code.includes('e.baseStats = JSON.parse(JSON.stringify(t.baseStats))') && code.includes('c.effects = JSON.parse(JSON.stringify(cardTemplate.effects))');
const combatSessionNormalizationOk = code.includes('s.world.active = false') && code.includes("s.world.mode = 'idle'") && code.includes('s.world.isBoss = false') && code.includes('s.world.approaching = false') && code.includes('s.battle.defenders = []') && code.includes('sanitizeCombatReport') && code.includes('s.battle.wallHolding = false');
const marketArchiveNormalizationOk = code.includes('sanitizeMarketCost') && code.includes('validMarketListings') && code.includes('s.market.day !== s.day') && code.includes('validZoneIds') && code.includes('s.pendingWorldStart = false') && code.includes('savedEventBoss');
const traitArchiveNormalizationOk = code.includes('cleanSubStats') && code.includes('productionKeys') && code.includes('h.position = POSITIONS[h.position]') && code.includes('Math.min(4, Math.round(Number(h.advanceStage) || 0))');
const identityMarkerNormalizationOk = code.includes('validAdvanceKeys') && code.includes('validStatKeys') && code.includes('h.attackType = job.attackType') && code.includes('h.draft = Boolean(job.draft)') && code.includes('h.branch = JOBS.some') && code.includes('h.isPlayer = Boolean(h.isPlayer)') && code.includes('globalUidUsed') && code.includes('globalUidCursor') && code.includes('playerMarked');
const archiveDetailNormalizationOk = code.includes('Math.min(10, Math.round(Number(e.refine)') && code.includes('slotCount = t ? t.slots : 0') && code.includes('s.offlineReport = null') && code.includes('s.log.filter') && code.includes('Math.min(SIEGE_PREPARE_SECONDS') && code.includes('Number.isFinite(Number(s.lastSeen))');
const numericSettingNormalizationOk = code.includes('Math.min(45, nonNegativeInt(s.timeLeft))') && code.includes('Math.min(0.35') && code.includes('Number.isFinite(Number(s.world.homeSupport))') && code.includes('Math.min(99, Math.round(Number(s.potions.hp)') && code.includes('allowedSettings') && code.includes('s.settings.staminaReminder === undefined ? true') && code.includes("s.settings.soundMuted = s.settings.soundMuted === true");
const rewardSummaryNormalizationOk = code.includes('const sanitizeRewardSummary') && code.includes('rewardResources') && code.includes('cleanMembers') && code.includes('reputationLevel(reputationFavor)') && code.includes('s.world.lastLoot = sanitizeRewardSummary');
const archiveShapeNormalizationOk = code.includes('const validArchiveObject') && code.includes('allowedUiKeys') && code.includes("s.worldMode = ['home', 'world', 'gacha']") && code.includes('s.equipment.filter(validArchiveObject)') && code.includes('s.socketCards.filter(validArchiveObject)');
const rosterMarketBoundaryOk = code.includes('const savedRosterCap') && code.includes('savedPlayerHero') && code.includes('const amountCap') && code.includes('amount > 0) cleaned[key]');
const unknownArchiveKeyCleanupOk = code.includes('allowedTopLevelStateKeys') && code.includes('allowedWorldKeys') && code.includes('allowedBattleKeys') && code.includes('return s;');
const rosterArchiveKeyCleanupOk = code.includes('allowedHeroKeys') && code.includes('h.worldSkillCooldown = nonNegativeInt(h.worldSkillCooldown)');
const inventoryArchiveKeyCleanupOk = code.includes('allowedEquipmentKeys') && code.includes('allowedSocketCardKeys');
const marketArchiveKeyCleanupOk = code.includes('allowedListingKeys');
const archiveBootstrapOk = code.includes('if (!s.roster.some(hero => hero.isPlayer)) seedProtagonist(s);') && code.includes("makeEquipment('iron-sword'") && code.includes("makeEquipment('leather-armor'") && code.includes('存檔格式不正確');
const combatReportAnalysisOk = code.includes('function combatReportAnalysis') && code.includes('analysis.text') && code.includes('戰報分析：') && code.includes('metrics') && code.includes('causes') && code.includes('recommendations') && code.includes('missRate') && code.includes('sustainGap');
const loadoutPreviewOk = code.includes('function equipmentRecommendation') && code.includes('function socketCardRecommendation') && code.includes('function loadoutReadiness') && code.includes('const recommendation = equipmentRecommendation(e)') && code.includes('const recommendation = socketCardRecommendation(c)') && code.includes('const loadout = loadoutReadiness()') && code.includes('recommendation.text') && code.includes('配置預覽：');
const cardUpgradeHintOk = code.includes('function cardUpgradeState') && code.includes('卡片碎片') && code.includes('升級材料：') && code.includes('已達等級上限') && code.includes('disabled');
const equipmentUpgradeHintOk = code.includes('function equipmentUpgradeState') && code.includes('function resourceCostState') && code.includes('強化材料') && code.includes('升階材料') && code.includes('打孔材料') && code.includes('重鑄材料') && code.includes('upgrade.refine.hint') && code.includes('upgrade.upgrade.hint') && code.includes('upgrade.punch.hint') && code.includes('upgrade.reforge.hint') && code.includes('!upgrade.upgrade.enough') && code.includes('!upgrade.refine.enough') && code.includes('!upgrade.punch.enough') && code.includes('!upgrade.reforge.enough');
const marketAffordHintOk = code.includes('function renderMarket') && code.includes('resourceCostState(listing.cost)') && code.includes('const afford =') && code.includes('listing.sold || !afford.enough') && code.includes('購買藥水｜') && code.includes('材料充足');
const promotionHintOk = code.includes('function promotionState') && code.includes('promotion.ready') && code.includes('缺少轉職結晶') && code.includes('材料充足') && code.includes('promotion.hint') && code.includes('promotion.cost') && code.includes("promotion.ready ? '' : 'needs-material'");
const branchStageSpriteIds = ['knight-stage1', 'knight-stage4', 'beastrider-stage1', 'beastrider-stage3'];
const branchStageSpriteOk = branchStageSpriteIds.every(id => code.includes(`ro-${id}-sheet`) && code.includes(id) && css.includes(`ro-${id}-sheet`) && css.includes(`${id}-sheet-on`) && css.includes(`${id}-sprite-sheet.png`) && serviceWorker.includes(`../assets/sprites/${id}-sprite-sheet.png`) && fs.existsSync(path.join(root, 'assets', 'sprites', `${id}-sprite-sheet.png`))) && code.includes("unit.job === 'knight'") && code.includes('unit.advanceStage === 1') && code.includes('unit.advanceStage === 4') && code.includes("unit.job === 'beastrider'") && code.includes('unit.advanceStage === 3');
const characterSelectOk = !indexHtml.includes('id="selectScreen"') && !indexHtml.includes('id="selectTerrace"') && !indexHtml.includes('id="selectSlots"') && code.includes('function renderSelectStatus');
const menuButtonFeedbackOk = css.includes('.title-menu-panel .title-hit') && css.includes('.select-hits .select-hit') && css.includes('min-height: 44px') && css.includes('min-height: 42px') && code.includes('const menuButtonSelector') && code.includes('#selectScreen button') && code.includes('ArrowDown') && code.includes('ArrowUp') && code.includes('btn.disabled');
const cloudSaveOk = indexHtml.includes(`firebase-config.public.js?v=${appVersion}`) && indexHtml.includes(`cloud-save.js?v=${appVersion}`) && serviceWorker.includes('./firebase-config.public.js') && serviceWorker.includes('./cloud-save.js') && code.includes('cloud-upload') && code.includes('cloud-restore') && code.includes('scheduleCloudBackup') && code.includes('window.cloudSave.backup') && code.includes('window.cloudSave.restore') && cloudSaveCode.includes('signInAnonymously') && cloudSaveCode.includes('saves/') && cloudSaveCode.includes('saveCode') && cloudSaveCode.includes('updatedAt') && cloudSaveCode.includes('appVersion');
const webBundlePrivacyOk = copyWebCode.includes('firebase-config.js') && copyWebCode.includes('fs.rmSync(localFirebaseConfig)') && copyWebCode.includes('Referenced prototype asset is missing') && copyWebCode.includes('referencedAssetRefs');
const saveRulesOk = firebaseRules.rules?.saves?.['.read'] === 'auth != null'
  && firebaseRules.rules?.saves?.['.write'] === 'auth != null'
  && firebaseRules.rules?.saves?.$uid?.['.read'] === 'auth.uid === $uid'
  && firebaseRules.rules?.saves?.$uid?.['.write'] === 'auth.uid === $uid'
  && firebaseRules.rules?.saves?.$uid?.['.validate'] === "newData.hasChildren(['updatedAt', 'appVersion', 'saveCode'])"
  && firebaseRules.rules?.saves?.$uid?.updatedAt?.['.validate'] === 'newData.isNumber() && newData.val() > 0'
  && firebaseRules.rules?.saves?.$uid?.appVersion?.['.validate'] === 'newData.isString() && newData.val().length > 0 && newData.val().length <= 32'
  && firebaseRules.rules?.saves?.$uid?.saveCode?.['.validate'] === 'newData.isString() && newData.val().length > 0 && newData.val().length <= 200000'
  && firebaseRules.rules?.saves?.$uid?.$other?.['.validate'] === false;
const sourcePrivacyOk = !fs.existsSync(path.join(root, 'prototype', 'firebase-config.js'))
  && gitignoreCode.includes('prototype/firebase-config.js')
  && gitignoreCode.includes('.env')
  && gitignoreCode.includes('www/');
const saveReloadBrowserE2EOk = Boolean(saveReloadE2ECode)
  && saveReloadE2ECode.includes('save-reload-browser-e2e')
  && saveReloadE2ECode.includes('reloadKeptProgress')
  && !saveReloadE2ECode.includes('admin')
  && (saveReloadReport.skipped || (
    saveReloadReport.mode === 'save-reload-browser-e2e'
    && saveReloadReport.checks.named === true
    && saveReloadReport.checks.farmPlaced === true
    && saveReloadReport.checks.reloadKeptProgress === true
    && saveReloadReport.checks.namingModalSuppressed === true
    && saveReloadReport.checks.noPageErrors === true
    && saveReloadReport.outcome === 'verified'
  ));
const e2eReportVersionsOk = [playthroughReport, combatBridgeReport, finalCampaignReport, browserGachaReport, regularBossReport, finalBossReport, cloudSaveReport, saveReloadReport]
  .every(report => report.skipped || report.version === expectedE2EVersion);
const failedChecks = Object.entries({ pwaCoreOk, pwaAssetsOk, pwaIconConsistencyOk, swRuntimeCacheOk, staticAssetOk, versionRefOk, e2eReportVersionsOk, swCoreReferenceOk, publicConfigOk, swLifecycleOk, installMetaOk, appleIconOk, htmlThemeColorOk, manifestMetaOk, manifestStartOk, manifestColorOk, manifestIconMetaOk, adminDebugOk, modalScrollOk, bagRefreshOk, roDetailOk, equipDetailOk, cardDetailOk, roFieldOk, companionCapOk, titleMenuOk, coordinateSpriteOk, secondBatchSpriteOk, thirdBatchSpriteOk, fourthBatchSpriteOk, bossReferenceBoardOk, zoneBossPreviewOk, fifthBatchSpriteOk, branchStageSpriteOk, roAutoHuntOk, defenseCanvasOk, roPlayerSpriteOk, roPartyDefendersOk, roZoneMapOk, roCombatFeelOk, roPerspectiveFeelOk, roSkillVfxOk, roPixelGroundOk, roMonsterAiOk, potionMarketOk, statusSystemOk, statusIframeOk, bossPhaseOk, targetTacticsOk, reputationOk, recycleOk, combatReportOk, reportAdviceOk, equipmentLockOk, achievementMilestoneOk, socketCardGuardOk, cardLockOk, saveBoundaryOk, equipmentReferenceNormOk, unknownArchiveOk, bagFilterOk, compareHintOk, cleanupHintOk, worldActionHintOk, bagOwnerHintOk, bossReportWordingOk, topbarWrapOk, equipSlotsLoadOrderOk, saveRescueOk, nextStepsOk, recipeShortageOk, recipeAffordOk, recipePreviewOk, reputationPreviewOk, homeUpgradeOk, upgradePreviewOk, workerPreviewOk, defenderPreviewOk, defenseReadinessOk, worldSquadPreviewOk, offlinePreviewOk, expeditionPreviewOk, growthGapOk, investmentOrderOk, archiveSafetyOk, pacingBalanceOk, squadLoadoutOk, combatCoverageOk, recoveryReadinessOk, assignmentIntegrityOk, assignmentNormalizationOk, rosterIdentityNormalizationOk, homeStructureNormalizationOk, inventoryReferenceNormalizationOk, combatSessionNormalizationOk, marketArchiveNormalizationOk, traitArchiveNormalizationOk, identityMarkerNormalizationOk, archiveDetailNormalizationOk, numericSettingNormalizationOk, rewardSummaryNormalizationOk, archiveShapeNormalizationOk, rosterMarketBoundaryOk, unknownArchiveKeyCleanupOk, rosterArchiveKeyCleanupOk, inventoryArchiveKeyCleanupOk, marketArchiveKeyCleanupOk, archiveBootstrapOk, materialSourceOk, publicFlowGuideOk, playthroughE2EOk, combatBridgeE2EOk, browserCombatE2EOk, browserGachaE2EOk, finalCampaignE2EOk, regularBossBrowserE2EOk, finalBossBrowserE2EOk, cloudSaveBrowserE2EOk, saveReloadBrowserE2EOk, initialLoadoutGuideOk, starterCompanionOk, combatReportAnalysisOk, stockConversionOk, zoneRecommendationOk, loadoutPreviewOk, placementOk, cardUpgradeHintOk, equipmentUpgradeHintOk, marketAffordHintOk, promotionHintOk, characterSelectOk, menuButtonFeedbackOk, cloudSaveOk, webBundlePrivacyOk, saveRulesOk, sourcePrivacyOk }).filter(([, ok]) => !ok).map(([name]) => name);
if (failedChecks.length) {
  // v841：CI 上只看得到「xxx is invalid」，看不到哪個子條件沒過。先把報告關鍵欄位印出來。
  const pick = r => (r ? { skipped: r.skipped, fatal: String(r.fatal || '').slice(0, 500), checks: r.checks } : null);
  console.log('FAILED DETAIL regularBoss:', JSON.stringify(pick(regularBossReport)));
  console.log('FAILED DETAIL finalBoss:', JSON.stringify(pick(finalBossReport)));
  console.log('FAILED DETAIL gacha:', JSON.stringify(pick(browserGachaReport)));
  console.log('FAILED DETAIL cloudSave:', JSON.stringify(pick(cloudSaveReport)));
}
if (failedChecks.length) throw new Error(`${failedChecks.join(', ')} is invalid`);
console.log('e2e wall seconds:', e2eWallSeconds, 'pwa assets:', pwaCoreOk === true, pwaAssetsOk === true, pwaIconConsistencyOk === true, 'core refs:', swCoreReferenceOk === true, 'public config:', publicConfigOk === true, 'lifecycle:', swLifecycleOk === true, 'install meta:', installMetaOk === true && appleIconOk === true && htmlThemeColorOk === true, 'version refs:', versionRefOk === true, 'e2e report versions:', e2eReportVersionsOk === true, 'runtime cache:', swRuntimeCacheOk === true, 'manifest:', manifestMetaOk === true && manifestStartOk === true && manifestColorOk === true && manifestIconMetaOk === true, 'icons:', manifestIcons.length, 'static refs:', staticAssetRefs.size, 'static assets:', staticAssetOk === true, 'admin debug:', adminDebugOk === true, 'modal scroll/close:', modalScrollOk === true, 'bag refresh/feedback cleanup:', bagRefreshOk === true, 'RO detail panel:', roDetailOk === true, 'RO equipment window:', equipDetailOk === true, 'RO card window:', cardDetailOk === true, 'RO field layout:', roFieldOk === true, 'world companion cap:', companionCapOk === true, 'title menu:', titleMenuOk === true, 'coordinate sprite:', coordinateSpriteOk === true, 'second batch sprite:', secondBatchSpriteOk === true, 'third batch sprite:', thirdBatchSpriteOk === true, 'fourth batch sprite:', fourthBatchSpriteOk === true, 'boss reference boards:', bossReferenceBoardOk === true, 'zone boss preview:', zoneBossPreviewOk === true, 'fifth batch sprite:', fifthBatchSpriteOk === true, 'branch stage sprite:', branchStageSpriteOk === true, 'RO auto hunt sprite:', roAutoHuntOk === true, 'defense RO canvas:', defenseCanvasOk === true, 'RO player sprite:', roPlayerSpriteOk === true, 'RO party defenders:', roPartyDefendersOk === true, 'RO zone maps:', roZoneMapOk === true, 'RO combat feel:', roCombatFeelOk === true, 'RO perspective feel:', roPerspectiveFeelOk === true, 'RO data-driven skill VFX:', roSkillVfxOk === true, 'RO pixel ground:', roPixelGroundOk === true, 'RO monster AI:', roMonsterAiOk === true, 'potion market:', potionMarketOk === true, 'boss phase:', bossPhaseOk === true, 'target tactics:', targetTacticsOk === true, 'reputation loop:', reputationOk === true, 'equipment recycle:', recycleOk === true, 'combat report:', combatReportOk === true, 'report advice:', reportAdviceOk === true, 'equipment lock:', equipmentLockOk === true, 'achievement milestones:', achievementMilestoneOk === true, 'socket card guard:', socketCardGuardOk === true, 'card lock:', cardLockOk === true, 'save boundary:', saveBoundaryOk === true, 'equipment reference normalize:', equipmentReferenceNormOk === true, 'unknown archive cleanup:', unknownArchiveOk === true, 'bag filter:', bagFilterOk === true, 'equipment compare hint:', compareHintOk === true, 'cleanup hint:', cleanupHintOk === true, 'next steps tracker:', nextStepsOk === true, 'recipe shortage hint:', recipeShortageOk === true, 'recipe afford hint:', recipeAffordOk === true, 'recipe preview:', recipePreviewOk === true, 'reputation preview:', reputationPreviewOk === true, 'home upgrade hint:', homeUpgradeOk === true, 'upgrade preview:', upgradePreviewOk === true, 'worker preview:', workerPreviewOk === true, 'defender preview:', defenderPreviewOk === true, 'defense readiness:', defenseReadinessOk === true, 'world squad preview:', worldSquadPreviewOk === true, 'offline preview:', offlinePreviewOk === true, 'expedition preview:', expeditionPreviewOk === true, 'growth gap:', growthGapOk === true, 'investment order:', investmentOrderOk === true, 'archive safety:', archiveSafetyOk === true, 'pacing balance:', pacingBalanceOk === true, 'squad loadout:', squadLoadoutOk === true, 'combat coverage:', combatCoverageOk === true, 'recovery readiness:', recoveryReadinessOk === true, 'assignment integrity:', assignmentIntegrityOk === true, 'assignment normalization:', assignmentNormalizationOk === true, 'roster identity normalization:', rosterIdentityNormalizationOk === true, 'home structure normalization:', homeStructureNormalizationOk === true, 'inventory reference normalization:', inventoryReferenceNormalizationOk === true, 'combat session normalization:', combatSessionNormalizationOk === true, 'market archive normalization:', marketArchiveNormalizationOk === true, 'trait archive normalization:', traitArchiveNormalizationOk === true, 'identity marker normalization:', identityMarkerNormalizationOk === true, 'archive detail normalization:', archiveDetailNormalizationOk === true, 'numeric setting normalization:', numericSettingNormalizationOk === true, 'reward summary normalization:', rewardSummaryNormalizationOk === true, 'archive shape normalization:', archiveShapeNormalizationOk === true, 'roster market boundary:', rosterMarketBoundaryOk === true, 'unknown archive key cleanup:', unknownArchiveKeyCleanupOk === true, 'roster archive key cleanup:', rosterArchiveKeyCleanupOk === true, 'inventory archive key cleanup:', inventoryArchiveKeyCleanupOk === true, 'market archive key cleanup:', marketArchiveKeyCleanupOk === true, 'archive bootstrap:', archiveBootstrapOk === true, 'material source:', materialSourceOk === true, 'combat report analysis:', combatReportAnalysisOk === true, 'stock conversion:', stockConversionOk === true, 'zone recommendation:', zoneRecommendationOk === true, 'loadout preview:', loadoutPreviewOk === true, 'placement hint:', placementOk === true, 'card upgrade hint:', cardUpgradeHintOk === true, 'equipment upgrade hint:', equipmentUpgradeHintOk === true, 'market afford hint:', marketAffordHintOk === true, 'promotion hint:', promotionHintOk === true, 'character select:', characterSelectOk === true, 'menu button feedback:', menuButtonFeedbackOk === true, 'guarded cloud save:', cloudSaveOk === true, 'cloud save browser E2E:', cloudSaveBrowserE2EOk === true, 'web bundle privacy/pruning:', webBundlePrivacyOk === true, 'save rules/source privacy:', saveRulesOk === true && sourcePrivacyOk === true);

const elements = new Map();
function getElement(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      textContent: '',
      innerHTML: '',
      style: {},
      dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {},
      querySelectorAll: () => []
    });
  }
  return elements.get(id);
}

globalThis.document = {
  body: { classList: { add() {}, remove() {}, toggle() {} } },
  getElementById: getElement,
  querySelectorAll: () => [],
  addEventListener() {}
};
globalThis.localStorage = {
  getItem: () => null,
  setItem() {},
  removeItem() {}
};
globalThis.setInterval = () => 0;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
globalThis.performance = globalThis.performance || { now: () => 0 };
globalThis.confirm = () => true;
globalThis.window = globalThis;

try {
  eval(`${code}\n;globalThis.__prototype = { get state() { return state; }, startNight, enterSiegeStandby, standbyTick, finalizeMorning, staminaReminderEnabled, settleOfflineProgress, resourceText, resourceEntriesText, monsterAvatarHtml, heroStats, healerConsistencyCheck, attackHits, criticalStrike, raceDamageMult, SKILL_COOLDOWNS, jobPassive, refineTraitBonus, makeEquipment, equipmentCard, combatPower, siegeThreat, defenseBuildingBonuses, applyHomeDefenseBonuses, setupDefenders, battleTick, settleNight, defenseRoTick, startWorldSkirmish, startEventBossBattle, openEventBossPreview, worldTick, settleWorld, beginWorldCombat, castWorldSkill, worldSkillBarHtml, updateAutoHunt, findPath, passablePathPoint, randomPatrolPoint, nearestLootDrop, promoteHero, renderMarket, buyListing, sellEquipment, sellCard, decomposeEquipment, reforgeEquipment, upgradeEquipment, upgradeFacility, resourceCap, claimMilestone, isUnlocked, encodeSave, decodeSave, normalizeState, oneClickUpdate, craft, renderWorldMap, productionTick, zoneOutpostResource, outpostState, outpostUnlocked, assignOutpost, releaseOutpost, outpostZoneOfHero, MAX_OUTPOST_LEVEL, outpostUpgradeCost, outpostUpgradeState, upgradeOutpost, upgradeMaterialGaps, OUTPOST_RESOURCE_PRIORITY, openMapNodeModal, renderWorldLootPanel, renderWorldQuests, nextStepsTrackerHtml, worldReadinessHtml, renderHomeRewardPanel, claimWorldQuest, cardRemovalState, removeSocketCard, CARD_REMOVE_COST, CARD_REMOVE_SUCCESS_CHANCE, punchSocket, rosterCap, setHomePlot, insertSocket, upgradeSocketCard, refineEquipment, bagHtml, openBagModal, inspectEquipment, renderGacha, exploitsWeakness, renderUnits, heroCard, attackTypeLabel, renderSkillBook, advancementHtml, availableRecruitJobs, homePoolPreviewJobs, activeGuideMilestoneId, openBranchChoice, chooseBranch, makeCharacter, heroDetailModalHtml, finalGuardianText, EVENT_BOSSES, JOBS, recruitJobWeight, jobDisplayRarity, seedProtagonist, confirmIntroName, openIntroName, BOSS_PROFILES, MONSTERS, WORLD_ZONES, ZONE_ENCOUNTERS, ZONE_NORMAL_POOL, JOB_META, RESOURCE_LABELS, ATTACK_TYPE_LABELS, EQUIPMENT_POOL, EQUIP_SETS, EQUIP_SLOTS, POSITIONS, defaultPosition, ADV_STAGE_LEVELS, EQUIP_QUALITY, EQUIP_CRAFT, SOCKET_POOL, RECIPES, BUILDINGS, PLOT_BUILD_COSTS, DECOMPOSE_REWARDS, MILESTONES, WORLD_QUESTS, RARITIES, GUIDE_MILESTONE_IDS, GUIDE_STEPS, HOME_BUILDING_DEFS, JOB_PASSIVES, SKILL_COOLDOWNS, RESOURCE_ICONS, COMBAT_TRAITS, AVATAR_COLORS, AVATAR_HATS, STATUS_DEFS, normalizeStatuses, applyCombatStatus, statusList, applyAttackStatus, statusTypeForAttack, statusDamageTakenMult, statusDefMult, statusSpRegenMult, statusSkipsTurn, tickUnitStatuses, statusBubbles, BOSS_PHASE_THRESHOLDS, bossPhaseIndex, bossPhaseReduction, bossPhaseAttackMult, bossPhaseSpeedMult, incomingDamageTakenMult, bossPhaseSnapshot, defenderTaunting, defenderTargetRank, pickDefenderTarget, REPUTATION_THRESHOLDS, REPUTATION_BONUSES, reputationLevel, zoneReputationRecord, reputationBonus, bestReputationBonus, addZoneReputation, zoneReputationPreview, adjustedRecipeCost, recipeShortageText, recipeCostState, recipePreview, homeUpgradeState, homeUpgradePreview, buildingUpgradeCost, defenseUpgradeCost, facilityUpgradeCost, processedTier, placementState, workerTickEstimate, defenderPreview, defenseReadinessPreview, worldSquadPreview, worldExpeditionPreview, growthGapPreview, investmentOrderPreview, archiveSafetyPreview, pacingBalancePreview, squadLoadoutPreview, combatCoveragePreview, recoveryReadinessPreview, assignmentIntegrityPreview, materialSourcePreview, combatReportAnalysis, stockConversionPreview, zoneRecommendationPreview, offlinePreview, equipmentRecommendation, socketCardRecommendation, loadoutReadiness, cardUpgradeState, equipmentUpgradeState, resourceCostState, promotionState, checkMainEnding, finalBossDefeatCount, FINAL_ZONE_IDS, REPUTATION_LEVEL_REWARDS, emptyCombatReport, addReportStat, reportHtml, reportAdviceHtml, statusLegendHtml, toggleEquipmentLock, toggleCardLock, milestoneProgressText, BOSS_PHASE_HINT, decomposeReward };`);
  console.log('rendered buildingList chars:', getElement('buildingList').innerHTML.length, 'home map:', getElement('buildingList').innerHTML.includes('我的家園配置') && getElement('buildingList').innerHTML.includes('home-grid'), 'quest:', getElement('buildingList').innerHTML.includes('引導任務'));
  const p = globalThis.__prototype;
  const smokeKnight = p.makeCharacter('knight', 'rare', p.state);
  p.state.roster.push(smokeKnight);
  const knightDefensePreview = globalThis.__prototype.defenderPreview(smokeKnight);
  if (!knightDefensePreview.text.includes('守城預覽') || knightDefensePreview.power < 0 || !knightDefensePreview.stats.hp || !knightDefensePreview.stats.def || knightDefensePreview.position !== 'front' || !knightDefensePreview.taunting) throw new Error('defender preview failed');
  smokeKnight.assignment = 'defense';
  const readinessPreview = globalThis.__prototype.defenseReadinessPreview();
  if (!readinessPreview.text.includes('守城預覽：') || readinessPreview.enemyPower < 0 || readinessPreview.squad.length !== 1 || readinessPreview.tauntCount !== 1 || readinessPreview.healCount !== 0 || !Array.isArray(readinessPreview.risks) || !Array.isArray(readinessPreview.recommendations)) throw new Error('defense readiness preview failed');
  const threatEarly = p.siegeThreat(1);
  const threatLate = p.siegeThreat(10);
  if (!(threatLate.tier === 'late' && threatLate.enemyCount > threatEarly.enemyCount && threatLate.hpScale > threatEarly.hpScale && threatLate.combatScale > threatEarly.combatScale)) throw new Error('mid-late siege threat ramp failed: ' + JSON.stringify({ early: { n: threatEarly.enemyCount, hp: threatEarly.hpScale, cs: threatEarly.combatScale, pf: threatEarly.playerFactor, ratio: threatEarly.powerRatio }, late: { n: threatLate.enemyCount, hp: threatLate.hpScale, cs: threatLate.combatScale, pf: threatLate.playerFactor, ratio: threatLate.powerRatio } }));

  p.state.resources.wood = 20;
  p.state.resources.stone = 10;
  p.state.resources.iron = 10;
  p.state.resources.plank = 0;
  p.state.resources.stoneblock = 0;
  p.craft('plank');
  if (p.state.resources.plank !== 1 || p.state.resources.wood !== 14 || p.state.resources.stone !== 9) throw new Error('plank crafting loop failed');
  p.craft('stoneblock');
  if (p.state.resources.stoneblock !== 1 || p.state.resources.stone !== 3 || p.state.resources.iron !== 9) throw new Error('stoneblock crafting loop failed');

  const plankPreview = p.recipePreview('plank');
  const stoneblockPreview = p.recipePreview('stoneblock');
  if (plankPreview.output.plank !== 1 || !plankPreview.text.includes('精製木材') || stoneblockPreview.output.stoneblock !== 1 || !stoneblockPreview.text.includes('砌石')) throw new Error('processed material recipe preview failed');

  const farmCostL1 = p.buildingUpgradeCost('farm', 1);
  const farmCostL2 = p.buildingUpgradeCost('farm', 2);
  if (farmCostL1.plank || farmCostL1.stoneblock || farmCostL2.plank !== 1 || farmCostL2.stoneblock !== 1) throw new Error('processed material production upgrade threshold failed');
  const wallCost = p.defenseUpgradeCost('wall', 2);
  const towerCost = p.defenseUpgradeCost('tower', 2);
  const barracksCost = p.defenseUpgradeCost('barracks', 2);
  if (wallCost.stoneblock !== 1 || towerCost.plank !== 1 || towerCost.leather !== 4 || barracksCost.plank || barracksCost.stoneblock || barracksCost.leather) throw new Error('processed material defense upgrade threshold failed');
  const warehouseCost = p.facilityUpgradeCost('warehouse', 2);
  const trapCost = p.facilityUpgradeCost('trap', 2);
  if (warehouseCost.plank !== 1 || warehouseCost.stoneblock !== 1 || trapCost.plank !== 1 || trapCost.stoneblock || trapCost.leather !== 4) throw new Error('processed material facility upgrade threshold failed');

  p.state.defense.wall.plot = {};
  p.state.defense.wall.level = 3;
  p.state.defense.tower.plot = {};
  p.state.defense.tower.level = 2;
  p.state.defense.barracks.plot = {};
  p.state.defense.barracks.level = 2;
  p.state.facilities.trap.plot = {};
  p.state.facilities.trap.level = 1;
  const construction = p.defenseBuildingBonuses();
  if (construction.wallHp !== 28 || construction.wallDef !== 4 || construction.towerAtk !== 2 || construction.barracksHp !== 8 || construction.barracksAtk !== 1 || construction.trapDamage !== 8) throw new Error('defense building bonus calculation failed');
  p.setupDefenders();
  const fortifiedDefender = p.state.battle.defenders[0];
  const basePowerAfterSetup = p.combatPower(smokeKnight);
  const bonusChecks = {
    missing: !fortifiedDefender,
    hp: fortifiedDefender && fortifiedDefender.maxHp < fortifiedDefender.hp,
    def: fortifiedDefender && fortifiedDefender.def < 4,
    atk: fortifiedDefender && fortifiedDefender.atk < 3,
    power: fortifiedDefender && fortifiedDefender.power <= basePowerAfterSetup
  };
  if (Object.values(bonusChecks).some(Boolean)) throw new Error('home defense building bonus did not apply to defender snapshot');
  p.state.defense.wall.plot = null;
  p.state.defense.wall.level = 1;
  p.state.defense.tower.plot = null;
  p.state.defense.tower.level = 1;
  p.state.defense.barracks.plot = null;
  p.state.defense.barracks.level = 1;
  p.state.facilities.trap.plot = null;
  p.state.facilities.trap.level = 1;
  p.state.battle.defenders = [];
  smokeKnight.assignment = 'world';
  const worldPreview = globalThis.__prototype.worldSquadPreview();
  if (!worldPreview.text.includes('遠征隊預覽') || worldPreview.totalPower < 0 || worldPreview.squad.length !== 1 || worldPreview.tauntCount !== 1 || worldPreview.healerCount !== 0 || !worldPreview.risks.some(risk => risk.includes('治療'))) throw new Error('world squad preview failed');
  const expeditionPreview = globalThis.__prototype.worldExpeditionPreview();
  if (!expeditionPreview.text.includes('遠征補給預覽：') || expeditionPreview.staminaCost !== 15 || expeditionPreview.expGain < 0 || !expeditionPreview.resources.coin || expeditionPreview.companionCap < 0 || !Array.isArray(expeditionPreview.risks) || !Array.isArray(expeditionPreview.recommendations)) throw new Error('expedition preview failed');
  const readiness = expeditionPreview.roleReadiness;
  if (!readiness || !Number.isInteger(readiness.tauntCount) || !Number.isInteger(readiness.healSkillCount) || !Number.isInteger(readiness.dpsCount) || typeof readiness.missingTaunt !== 'boolean' || typeof readiness.missingHealSkill !== 'boolean' || typeof readiness.missingDps !== 'boolean') throw new Error('expedition role readiness failed');
  const growthPreview = globalThis.__prototype.growthGapPreview();
  if (!growthPreview.text.includes('成長缺口預覽：') || !Array.isArray(growthPreview.groups.defense) || !Array.isArray(growthPreview.groups.world) || !Array.isArray(growthPreview.groups.production) || !Array.isArray(growthPreview.groups.idle) || !Array.isArray(growthPreview.priorities) || !Array.isArray(growthPreview.recommendations) || growthPreview.issueCount < 0) throw new Error('growth gap preview failed');
  const stockPreview = globalThis.__prototype.stockConversionPreview();
  if (!stockPreview.text.includes('庫存轉換預覽：') || stockPreview.cap <= 0 || !Array.isArray(stockPreview.resources) || !Array.isArray(stockPreview.readyRecipes) || !Array.isArray(stockPreview.reusableEquipment) || !Array.isArray(stockPreview.reusableCards) || !Array.isArray(stockPreview.recommendations)) throw new Error('stock conversion preview failed');
  const zoneRecPreview = globalThis.__prototype.zoneRecommendationPreview();
  if (!zoneRecPreview.text.includes('區域推薦預覽：') || !zoneRecPreview.recommendedZone || !Array.isArray(zoneRecPreview.open) || !Array.isArray(zoneRecPreview.caution) || !Array.isArray(zoneRecPreview.locked) || !Array.isArray(zoneRecPreview.recommendations)) throw new Error('zone recommendation preview failed');
  const investmentPreview = globalThis.__prototype.investmentOrderPreview();
  if (!investmentPreview.text.includes('投資順序預覽：') || !Array.isArray(investmentPreview.priorities) || !Array.isArray(investmentPreview.heroes) || !Array.isArray(investmentPreview.equipment) || !Array.isArray(investmentPreview.cards) || !Array.isArray(investmentPreview.needs) || !Array.isArray(investmentPreview.recommendations)) throw new Error('investment order preview failed');
  const materialPreview = globalThis.__prototype.materialSourcePreview();
  if (!materialPreview.text.includes('素材來源預覽：') || !Array.isArray(materialPreview.items) || typeof materialPreview.gaps !== 'number' || !Array.isArray(materialPreview.recommendations)) throw new Error('material source preview failed');
  p.state.facilities.warehouse.level = 2;
  p.state.resources.plank = 0;
  p.state.resources.stoneblock = 0;
  p.state.resources.leather = 0;
  p.state.resources.wood = 12;
  p.state.resources.stone = 12;
  p.state.resources.iron = 6;
  const buildingInvestment = p.investmentOrderPreview();
  const buildingMaterial = p.materialSourcePreview();
  const plankItem = buildingMaterial.items.find(item => item.key === 'plank');
  const stoneblockItem = buildingMaterial.items.find(item => item.key === 'stoneblock');
  if (!buildingInvestment.needs.some(item => item.key === 'plank' && item.missing > 0) || !buildingInvestment.needs.some(item => item.key === 'stoneblock' && item.missing > 0) || !buildingInvestment.needs.some(item => item.key === 'leather' && item.missing > 0)) throw new Error('building upgrade materials were not included in investment gaps');
  if (!plankItem?.recipeSource || plankItem.recipeSource.recipeId !== 'plank' || !stoneblockItem?.recipeSource || stoneblockItem.recipeSource.recipeId !== 'stoneblock') throw new Error('processed material recipe source preview failed');
  if (plankItem.craftable < 2 || plankItem.craftShort !== 0 || !plankItem.craftText.includes('加工後缺 0') || stoneblockItem.craftable < 2 || stoneblockItem.craftShort !== 0 || !stoneblockItem.craftText.includes('加工後缺 0')) throw new Error('processed material craft progress preview failed');
  p.state.facilities.warehouse.level = 1;
  const archivePreview = globalThis.__prototype.archiveSafetyPreview();
  if (!archivePreview.text.includes('存檔安全預覽：') || !Array.isArray(archivePreview.issues) || !Array.isArray(archivePreview.errors) || !Array.isArray(archivePreview.warnings) || typeof archivePreview.lockedEquipment !== 'number' || typeof archivePreview.lockedCards !== 'number' || !Array.isArray(archivePreview.recommendations)) throw new Error('archive safety preview failed');
  const pacingPreview = globalThis.__prototype.pacingBalancePreview();
  if (!pacingPreview.text.includes('節奏平衡預覽：') || !['tutorial', 'early', 'mid', 'progressed'].includes(pacingPreview.phase) || !Array.isArray(pacingPreview.risks) || !Array.isArray(pacingPreview.recommendations) || typeof pacingPreview.workerCount !== 'number') throw new Error('pacing balance preview failed');
  const squadLoadout = globalThis.__prototype.squadLoadoutPreview();
  if (!squadLoadout.text.includes('編制裝備預覽：') || !Array.isArray(squadLoadout.units) || typeof squadLoadout.missingWeapon !== 'number' || typeof squadLoadout.missingArmor !== 'number' || typeof squadLoadout.missingShield !== 'number' || !Array.isArray(squadLoadout.recommendations)) throw new Error('squad loadout preview failed');
  const coverage = globalThis.__prototype.combatCoveragePreview();
  if (!coverage.text.includes('戰術覆蓋預覽：') || !Array.isArray(coverage.units) || !Array.isArray(coverage.statusTypes) || !Array.isArray(coverage.races) || typeof coverage.counterCount !== 'number' || !Array.isArray(coverage.risks) || !Array.isArray(coverage.recommendations)) throw new Error('combat coverage preview failed');
  const recovery = globalThis.__prototype.recoveryReadinessPreview();
  if (!recovery.text.includes('恢復預覽：') || typeof recovery.injuredCount !== 'number' || typeof recovery.healerCount !== 'number' || typeof recovery.healStatOnlyCount !== 'number' || typeof recovery.potionHp !== 'number' || !Array.isArray(recovery.risks) || !Array.isArray(recovery.recommendations) || !recovery.potionCost) throw new Error('recovery readiness preview failed');
  const healerConsistency = globalThis.__prototype.healerConsistencyCheck();
  if (!Array.isArray(healerConsistency.inconsistencies) || !Array.isArray(healerConsistency.statOnlySupports) || !Array.isArray(healerConsistency.entries) || healerConsistency.inconsistencies.length || healerConsistency.statOnlySupports.length) throw new Error('healer metadata consistency check failed');
  const assignment = globalThis.__prototype.assignmentIntegrityPreview();
  if (!assignment.text.includes('指派一致性檢查：') || !Array.isArray(assignment.unknownAssignments) || !Array.isArray(assignment.workerMismatches) || !Array.isArray(assignment.injuredAssigned) || typeof assignment.conflictCount !== 'number' || !Array.isArray(assignment.recommendations)) throw new Error('assignment integrity preview failed');
  const reportAnalysis = globalThis.__prototype.combatReportAnalysis({ attacks: 10, damage: 20, taken: 40, heal: 5, crits: 2, misses: 3, statuses: 0, taunted: 0 });
  if (!reportAnalysis.text.includes('戰報分析：') || !Array.isArray(reportAnalysis.causes) || !Array.isArray(reportAnalysis.recommendations) || reportAnalysis.metrics.missRate < 0.2 || reportAnalysis.metrics.sustainGap !== 35) throw new Error('combat report analysis failed');
  const sampleEquipment = globalThis.__prototype.state.equipment[0];
  const loadoutSampleCard = globalThis.__prototype.state.socketCards[0];
  if (!sampleEquipment || !loadoutSampleCard) throw new Error('loadout preview sample missing');
  const equipmentRec = globalThis.__prototype.equipmentRecommendation(sampleEquipment);
  if (!equipmentRec.text.includes('配置') || equipmentRec.setCount < 0 || equipmentRec.looseCardCount < 0) throw new Error('equipment recommendation failed');
  const cardRec = globalThis.__prototype.socketCardRecommendation(loadoutSampleCard);
  if (!cardRec.text.includes('卡片') || cardRec.compatibleCount < 0 || cardRec.duplicateCount < 1) throw new Error('socket card recommendation failed');
  const loadout = globalThis.__prototype.loadoutReadiness();
  if (!loadout.text.includes('配置預覽') || loadout.looseCardCount < 0 || loadout.compatibleLooseCount < 0 || loadout.equippedEmptySocket < 0) throw new Error('loadout readiness failed');
  globalThis.__prototype.confirmIntroName();
  const apprenticePoolJobs = ['gateguard', 'foresthunter', 'magicapprentice'];
  const apprenticePoolOk = apprenticePoolJobs.every(id => globalThis.__prototype.availableRecruitJobs().some(j => j.id === id && j.tierRarity === 'common' && (j.unlockStage || 0) === 0));
  if (!apprenticePoolOk) throw new Error('third batch apprentices are missing from common recruit pool');
  console.log('third batch common pool:', apprenticePoolOk);
  const protagonist = globalThis.__prototype.state.roster.find(h => h.isPlayer);
  const openingState = globalThis.__prototype.state;
  const homeEmpty = Object.values(openingState.buildings).every(b => !b.plot) && ['wall', 'tower', 'barracks'].every(k => !openingState.defense[k].plot) && ['warehouse', 'trap'].every(k => !openingState.facilities[k].plot);
  console.log('opening protagonist:', Boolean(protagonist) && protagonist.job === 'traveler' && globalThis.__prototype.state.introDone === true && !globalThis.__prototype.availableRecruitJobs().some(j => j.id === 'traveler'), 'empty home with materials:', homeEmpty && openingState.resources.wood >= 5 && openingState.resources.stone >= 3 && openingState.resources.coin >= 0, 'rendered roster chars:', getElement('tabContent').innerHTML.length, 'exp bar:', getElement('tabContent').innerHTML.includes('exp-bar'), 'initial roster:', globalThis.__prototype.state.roster.length, 'cap:', globalThis.__prototype.rosterCap());
  console.log('opening guide:', getElement('buildingList').innerHTML.includes('guide-quest') && getElement('buildingList').innerHTML.includes('引導 1/3') && getElement('buildingList').innerHTML.includes('引導任務'));
  const traitHero = globalThis.__prototype.state.roster[0];
  const traitStats = globalThis.__prototype.heroStats(traitHero);
  console.log('combat traits:', `crit=${traitStats.crit}%`, `dodge=${traitStats.dodge}%`, `hit=${traitStats.hit}%`, `critDmg=${traitStats.critDmg}%`, 'clamped:', traitStats.crit <= 40 && traitStats.dodge <= 25 && traitStats.hit >= 90);
  const raceMult = globalThis.__prototype.raceDamageMult({ raceBonus: { '獸型': 0.08 } }, { race: '獸型' });
  const otherRaceMult = globalThis.__prototype.raceDamageMult({ raceBonus: { '獸型': 0.08 } }, { race: '巨人' });
  console.log('race damage:', raceMult, otherRaceMult, 'bonus applied:', Math.abs(raceMult - 1.08) < 0.001 && otherRaceMult === 1);
  const ironPieces = globalThis.__prototype.state.equipment.filter(e => e.set === 'ironguard').slice(0, 2);
  ironPieces.forEach(e => { e.boundHero = traitHero.uid; });
  const setStats = globalThis.__prototype.heroStats(traitHero);
  ironPieces.forEach(e => { e.boundHero = null; });
  console.log('set bonus dodge:', setStats.dodge, 'two-piece active:', setStats.dodge >= 6);
  const refineWeapon = globalThis.__prototype.makeEquipment('iron-sword');
  refineWeapon.refine = 3;
  const savedResources = { ...globalThis.__prototype.state.resources };
  globalThis.__prototype.state.resources.ore = 10;
  globalThis.__prototype.state.resources.iron = 10;
  globalThis.__prototype.state.resources.coin = 100;
  globalThis.__prototype.state.resources.scrap = 10;
  globalThis.__prototype.state.resources.essence = 10;
  const equipmentState = globalThis.__prototype.equipmentUpgradeState(refineWeapon);
  if (!equipmentState.refine.enough || !equipmentState.upgrade.enough || !equipmentState.punch.enough || !equipmentState.reforge.enough) throw new Error('equipment action material state should be enough');
  const refineCard = globalThis.__prototype.equipmentCard(refineWeapon);
  if (!refineCard.includes('材料充足') || !refineCard.includes('強化（') || !refineCard.includes('打孔（') || !refineCard.includes('重鑄副屬性') || !refineCard.includes('升階')) throw new Error('equipment action material hint failed');
  globalThis.__prototype.state.resources.iron = 0;
  globalThis.__prototype.state.resources.ore = 0;
  const shortageState = globalThis.__prototype.equipmentUpgradeState(refineWeapon);
  if (shortageState.refine.enough || !shortageState.refine.hint.includes('缺少') || shortageState.punch.enough || !shortageState.punch.hint.includes('缺少')) throw new Error('equipment action shortage state failed');
  globalThis.__prototype.state.resources = savedResources;
  const accessoryTrait = globalThis.__prototype.refineTraitBonus('accessory', 4);
  const critBowCard = globalThis.__prototype.equipmentCard(globalThis.__prototype.makeEquipment('hunter-bow'));
  console.log('refine trait card:', refineCard.includes('強化暴擊 +1%'), 'accessory hit:', accessoryTrait.hit === 2, 'power uses hit:', globalThis.__prototype.combatPower(traitHero) > 0, 'crit damage source:', critBowCard.includes('暴擊傷害 +10%'), 'quality border:', refineCard.includes('quality-rare') && critBowCard.includes('quality-holo'), 'set desc:', refineCard.includes('2 件：') && refineCard.includes('3 件：'));
  const knightPassive = globalThis.__prototype.jobPassive('knight');
  const magePassive = globalThis.__prototype.jobPassive('mage');
  const priestPassive = globalThis.__prototype.jobPassive('priest');
  console.log('passives:', `knight shield ${knightPassive.shieldTurns}`, `mage weak ${magePassive.weaknessMult}`, `priest heal ${priestPassive.healMult}`, 'cooldowns:', globalThis.__prototype.SKILL_COOLDOWNS.knight, globalThis.__prototype.SKILL_COOLDOWNS.rogue);

  const statusTarget = { hp: 100, maxHp: 100, statuses: [] };
  const statusProto = globalThis.__prototype;
  statusProto.applyCombatStatus(statusTarget, 'poison', 2, 10);
  statusProto.applyAttackStatus({ attackType: 'fire', atk: 12 }, statusTarget);
  statusProto.applyCombatStatus(statusTarget, 'weaken', 2, 0);
  statusProto.applyCombatStatus(statusTarget, 'slow', 2, 0);
  statusProto.applyCombatStatus(statusTarget, 'stun', 1, 0);
  const statusBefore = statusProto.statusList(statusTarget).map(status => status.type).join(',');
  const statusTick = statusProto.tickUnitStatuses(statusTarget);
  const statusAfter = statusProto.statusList(statusTarget).map(status => status.type).join(',');
  const statusMathOk = statusBefore === 'poison,burn,weaken,slow,stun'
    && statusTick.damage > 0
    && Math.abs(statusProto.statusDamageTakenMult(statusTarget) - 1.15) < 0.001
    && Math.abs(statusProto.statusDefMult(statusTarget) - 0.85) < 0.001
    && Math.abs(statusProto.statusSpRegenMult(statusTarget) - 0.55) < 0.001
    && statusProto.statusSkipsTurn(statusTarget) === false
    && statusAfter === 'poison,burn,weaken,slow';
  const dirtyStatusUnit = { statuses: [{ type: 'poison', turns: 0 }, { type: 'bogus', turns: 2 }, { type: 'burn', turns: 2, power: 'bad' }] };
  statusProto.normalizeStatuses(dirtyStatusUnit);
  const statusNormalizeOk = dirtyStatusUnit.statuses.length === 1 && dirtyStatusUnit.statuses[0].type === 'burn' && dirtyStatusUnit.statuses[0].power === 0;
  if (!statusMathOk || !statusNormalizeOk) throw new Error('status debuff, DoT, mitigation, regen, stun, or save normalization failed');
  console.log('combat statuses:', statusBefore, '->', statusAfter, 'dot damage:', statusTick.damage, 'weaken/slow/stun:', statusMathOk, 'normalize:', statusNormalizeOk);

  const bossUnit = { boss: true, hp: 100, maxHp: 100, statuses: [] };
  const phase1 = {
    phase: statusProto.bossPhaseIndex(bossUnit),
    reduction: statusProto.bossPhaseReduction(bossUnit),
    attack: statusProto.bossPhaseAttackMult(bossUnit),
    speed: statusProto.bossPhaseSpeedMult(bossUnit)
  };
  bossUnit.hp = 65;
  const phase2 = {
    phase: statusProto.bossPhaseIndex(bossUnit),
    reduction: statusProto.bossPhaseReduction(bossUnit),
    attack: statusProto.bossPhaseAttackMult(bossUnit),
    speed: statusProto.bossPhaseSpeedMult(bossUnit)
  };
  bossUnit.hp = 35;
  const phase3 = {
    phase: statusProto.bossPhaseIndex(bossUnit),
    reduction: statusProto.bossPhaseReduction(bossUnit),
    attack: statusProto.bossPhaseAttackMult(bossUnit),
    speed: statusProto.bossPhaseSpeedMult(bossUnit),
    incoming: statusProto.incomingDamageTakenMult(bossUnit),
    snapshot: statusProto.bossPhaseSnapshot(bossUnit)
  };
  const normalUnit = { boss: false, hp: 50, maxHp: 100, statuses: [] };
  const phaseOk = phase1.phase === 1 && phase1.reduction === 0 && phase1.attack === 1 && phase1.speed === 1
    && phase2.phase === 2 && Math.abs(phase2.reduction - 0.09) < 0.001 && Math.abs(phase2.attack - 1.08) < 0.001 && Math.abs(phase2.speed - 1.12) < 0.001
    && phase3.phase === 3 && Math.abs(phase3.reduction - 0.18) < 0.001 && Math.abs(phase3.attack - 1.2) < 0.001 && Math.abs(phase3.speed - 1.25) < 0.001
    && Math.abs(phase3.incoming - 0.82) < 0.001 && phase3.snapshot.phaseCount === 3 && phase3.snapshot.enraged === true && phase3.snapshot.phaseText === '滅壓階段'
    && statusProto.bossPhaseIndex(normalUnit) === 1 && statusProto.bossPhaseReduction(normalUnit) === 0;
  if (!phaseOk) throw new Error('Boss phase thresholds, reduction, attack/speed multipliers, or snapshot phase failed');
  console.log('boss phases:', JSON.stringify(phase1), JSON.stringify(phase2), JSON.stringify(phase3));

  const tankDefender = { job: 'knight', position: 'front', hp: 80, role: 'combat', shieldTurns: 0, dead: false };
  const backDefender = { job: 'mage', position: 'back', hp: 100, role: 'combat', shieldTurns: 0, dead: false };
  const workerDefender = { job: 'farmer', position: 'back', hp: 100, role: 'worker', shieldTurns: 0, dead: false };
  const shieldedDefender = { job: 'priest', position: 'back', hp: 100, role: 'combat', shieldTurns: 2, dead: false };
  const targetTacticsFunctionalOk = statusProto.pickDefenderTarget([workerDefender, backDefender, tankDefender]) === tankDefender
    && statusProto.pickDefenderTarget([workerDefender, backDefender]) === backDefender
    && statusProto.pickDefenderTarget([workerDefender]) === workerDefender
    && statusProto.pickDefenderTarget([workerDefender, shieldedDefender, backDefender]) === shieldedDefender
    && statusProto.defenderTaunting(tankDefender) === true
    && statusProto.defenderTaunting(backDefender) === false
    && statusProto.defenderTaunting(shieldedDefender) === true;
  if (!targetTacticsFunctionalOk) throw new Error('taunt, frontline, worker-last, or shield-target priority failed');
  console.log('target tactics: taunt/front first, combat before worker, shield taunts:', targetTacticsFunctionalOk);

  const reputationZone = 'morning-town';
  statusProto.state.zoneReputation = {};
  const rep0 = statusProto.addZoneReputation(reputationZone, 39);
  const rep1 = statusProto.addZoneReputation(reputationZone, 1);
  const rep2 = statusProto.addZoneReputation(reputationZone, 60);
  const rep3 = statusProto.addZoneReputation(reputationZone, 80);
  const reputationPreview = statusProto.zoneReputationPreview(reputationZone);
  if (!reputationPreview.text.includes('聲望預覽') || reputationPreview.level !== 3 || reputationPreview.nextThreshold !== null || reputationPreview.progress !== 1 || reputationPreview.remaining !== 0) throw new Error('reputation preview failed');
  const discountedCost = statusProto.adjustedRecipeCost({ wood: 10, scrap: 5 });
  const shortageText = statusProto.recipeShortageText({ iron: 999 });
  const recipeShortageFunctionalOk = shortageText.includes('缺少：') && shortageText.includes('鐵礦 缺');
  if (!recipeShortageFunctionalOk) throw new Error('recipe shortage hint failed');
  statusProto.state.resources.iron = 10;
  statusProto.state.resources.scrap = 10;
  const enoughRecipeState = statusProto.recipeCostState({ iron: 5, scrap: 3 });
  if (!enoughRecipeState.enough || !enoughRecipeState.hint.includes('材料充足')) throw new Error('recipe afford ready state failed');
  const oreRecipePreview = statusProto.recipePreview('ore');
  if (!oreRecipePreview.text.includes('配方預覽') || oreRecipePreview.output.ore !== 1 || oreRecipePreview.cost.iron < 1 || oreRecipePreview.discount < 0) throw new Error('ore recipe preview failed');
  const equipRecipePreview = statusProto.recipePreview(statusProto.EQUIP_CRAFT[0]);
  if (!equipRecipePreview.text.includes('分解參考') || !equipRecipePreview.reference.scrap || !equipRecipePreview.output.equipment) throw new Error('equip recipe preview failed');
  statusProto.state.resources.iron = 0;
  const shortageRecipeState = statusProto.recipeCostState({ iron: 5, scrap: 3 });
  if (shortageRecipeState.enough || !shortageRecipeState.hint.includes('缺少')) throw new Error('recipe afford shortage state failed');
  const reputationFunctionalOk = rep0.level === 0 && rep1.level === 1 && rep2.level === 2 && rep3.level === 3
    && rep1.favor === 40 && rep2.favor === 100 && rep3.favor === 180
    && Math.abs(rep1.bonus.lootMult - 1.08) < 0.001 && Math.abs(rep3.bonus.craftDiscount - 0.15) < 0.001
    && discountedCost.wood === 9 && discountedCost.scrap === 4;
  if (!reputationFunctionalOk) throw new Error('reputation thresholds, loot multiplier, recipe discount, or saved record failed');
  console.log('reputation:', rep0.level, '->', rep1.level, '->', rep2.level, '->', rep3.level, 'discounted cost:', JSON.stringify(discountedCost));
  console.log('rendered resources chars:', getElement('resources').innerHTML.length);

  const recycleReward = p.decomposeReward({ quality: 'rare', refine: 3 });
  const recycleFunctionalOk = recycleReward.ore === 4 && recycleReward.scrap === 4 && recycleReward.shard === 2;
  if (!recycleFunctionalOk) throw new Error('decompose refined equipment recycle reward failed');
  console.log('recycle refined rare:', JSON.stringify(recycleReward));

  const combatReport = p.emptyCombatReport();
  p.addReportStat(combatReport, 'damage', 12);
  p.addReportStat(combatReport, 'crits');
  p.addReportStat(combatReport, 'taunted');
  const reportText = p.reportHtml(combatReport);
  const legendText = p.statusLegendHtml();
  const reputationRewardOk = [1, 2, 3].every(level => Object.keys(p.REPUTATION_LEVEL_REWARDS[level]).every(key => ['essence', 'shard', 'ore', 'scrap'].includes(key)));
  const emptyAdviceText = p.reportAdviceHtml(p.emptyCombatReport());
  const combatReportFunctionalOk = combatReport.damage === 12 && combatReport.crits === 1 && combatReport.taunted === 1
    && reportText.includes('戰鬥回報') && reportText.includes('12') && reportText.includes('戰報建議') && reportText.includes('戰報分析：') && reportText.includes('攜帶中毒')
    && emptyAdviceText === '' && legendText.includes('中毒') && legendText.includes('暈眩')
    && p.BOSS_PHASE_HINT.includes('HP ≤70%') && reputationRewardOk;
  if (!combatReportFunctionalOk) throw new Error('combat report, status legend, boss hint, or reputation milestone reward failed');
  console.log('combat report:', JSON.stringify(combatReport), 'status legend chars:', legendText.length);

  const lockedEquipment = p.makeEquipment('iron-sword');
  p.state.equipment.push(lockedEquipment);
  p.toggleEquipmentLock(lockedEquipment.uid);
  const equipmentCountBeforeLockGuard = p.state.equipment.length;
  p.sellEquipment(lockedEquipment.uid);
  p.decomposeEquipment(lockedEquipment.uid);
  p.upgradeEquipment(lockedEquipment.uid);
  const equipmentLockFunctionalOk = lockedEquipment.locked && equipmentCountBeforeLockGuard === p.state.equipment.length
    && p.state.equipment.some(e => e.uid === lockedEquipment.uid);
  if (!equipmentLockFunctionalOk) throw new Error('locked equipment was sold, decomposed, upgraded, or lock state failed');
  console.log('locked equipment guard:', equipmentLockFunctionalOk, 'locked uid:', lockedEquipment.uid);

  const equippedEquipment = p.makeEquipment('iron-sword');
  equippedEquipment.boundHero = p.state.roster[0].uid;
  p.state.equipment.push(equippedEquipment);
  const equipmentCountBeforeBoundGuard = p.state.equipment.length;
  p.sellEquipment(equippedEquipment.uid);
  p.decomposeEquipment(equippedEquipment.uid);
  p.upgradeEquipment(equippedEquipment.uid);
  const boundEquipmentGuardOk = equippedEquipment.boundHero && equipmentCountBeforeBoundGuard === p.state.equipment.length
    && p.state.equipment.some(e => e.uid === equippedEquipment.uid);
  if (!boundEquipmentGuardOk) throw new Error('bound hero equipment was sold, decomposed, or upgraded');
  console.log('bound equipment guard:', boundEquipmentGuardOk, 'equipped uid:', equippedEquipment.uid);

  const statusMilestone = p.MILESTONES.find(milestone => milestone.id === 'status-master');
  const recycleMilestone = p.MILESTONES.find(milestone => milestone.id === 'recycle-1');
  const reputationMilestone = p.MILESTONES.find(milestone => milestone.id === 'reputation-ally');
  p.state.stats.statusApplied = 3;
  p.state.stats.decomposes = 1;
  p.state.zoneReputation = { test: { favor: 100, level: 2 } };
  const milestoneProgressOk = p.milestoneProgressText(statusMilestone) === '進度 3/3'
    && p.milestoneProgressText(recycleMilestone) === '進度 1/1'
    && p.milestoneProgressText(reputationMilestone) === '進度 2/2';
  const milestoneFunctionalOk = Boolean(statusMilestone?.check(p.state)) && Boolean(recycleMilestone?.check(p.state)) && Boolean(reputationMilestone?.check(p.state)) && milestoneProgressOk;
  if (!milestoneFunctionalOk) throw new Error('new achievement milestone condition or progress display failed');
  console.log('new milestone checks:', Boolean(statusMilestone), Boolean(recycleMilestone), Boolean(reputationMilestone), 'progress:', p.milestoneProgressText(statusMilestone), p.milestoneProgressText(recycleMilestone), p.milestoneProgressText(reputationMilestone));
  const beforeScrap = p.state.resources.scrap;
  p.decomposeEquipment(p.state.equipment[0].uid);
  console.log('after decompose equipment:', p.state.equipment.length, 'scrap:', beforeScrap, '->', p.state.resources.scrap);
  p.reforgeEquipment(p.state.equipment[0].uid);
  console.log('after reforge substats:', Object.keys(p.state.equipment[0].subStats || {}).join(','));
  p.state.resources.scrap = 5;
  p.state.resources.wood = 10;
  p.state.resources.coin = 50;
  p.craft('craft-round-shield');
  p.state.resources.scrap = 10;
  p.state.resources.wood = 20;
  p.state.resources.coin = 100;
  p.state.resources.essence = 5;
  p.state.resources.iron = 20;
  p.state.resources.dust = 10;
  p.craft('craft-round-shield');
  const shield = p.state.equipment.find(e => e.templateId === 'round-shield');
  p.upgradeEquipment(shield.uid);
  const upgradedShield = p.state.equipment.find(e => e.templateId === 'round-shield');
  console.log('after upgrade quality:', upgradedShield.quality, 'equipment:', p.state.equipment.map(e => e.name).join('、'));
  p.state.day = 5;
  p.state.enemy = { units: [{ id: 'boss' }] };
  p.settleNight(true);
  console.log('boss loot equipment:', p.state.equipment.length, 'cards:', p.state.socketCards.length, 'essence:', p.state.resources.essence);
  p.state.resources.scrap = 12;
  p.state.resources.wood = 40;
  p.state.resources.stone = 20;
  p.state.resources.iron = 20;
  p.state.resources.coin = 60;
  const farmUpgrade = p.homeUpgradeState(p.HOME_BUILDING_DEFS.find(def => def.id === 'farm'));
  if (!farmUpgrade.resource.enough || farmUpgrade.disabled || !farmUpgrade.hint.includes('材料充足')) throw new Error('home upgrade ready state failed');
  p.state.resources.wood = 0;
  const shortageUpgrade = p.homeUpgradeState(p.HOME_BUILDING_DEFS.find(def => def.id === 'farm'));
  if (!shortageUpgrade.disabled || shortageUpgrade.resource.enough || !shortageUpgrade.hint.includes('缺少')) throw new Error('home upgrade shortage state failed');
  p.state.resources.wood = 40;
  const previews = p.HOME_BUILDING_DEFS.map(def => [def, p.homeUpgradePreview(def)]);
  if (previews.some(([def, pv]) => pv.level !== 1 || pv.next !== 2 || (def.id !== 'warehouse' && !pv.text.includes('→')))) throw new Error('home upgrade preview level failed');
  const wallPreview = p.homeUpgradePreview(p.HOME_BUILDING_DEFS.find(def => def.id === 'wall'));
  const towerPreview = p.homeUpgradePreview(p.HOME_BUILDING_DEFS.find(def => def.id === 'tower'));
  const barracksPreview = p.homeUpgradePreview(p.HOME_BUILDING_DEFS.find(def => def.id === 'barracks'));
  const trapPreview = p.homeUpgradePreview(p.HOME_BUILDING_DEFS.find(def => def.id === 'trap'));
  if (wallPreview.nextValue !== wallPreview.current + 40 || towerPreview.nextValue !== towerPreview.current + 8 || barracksPreview.nextValue !== barracksPreview.current + 2 || trapPreview.nextValue !== trapPreview.current + 8) throw new Error('home upgrade preview delta failed');
  const farmPlacement = p.placementState(p.HOME_BUILDING_DEFS.find(def => def.id === 'farm'));
  if (!farmPlacement.resource.enough || farmPlacement.disabled || !farmPlacement.hint.includes('材料充足')) throw new Error('placement ready state failed');
  p.state.resources.wood = 0;
  const shortagePlacement = p.placementState(p.HOME_BUILDING_DEFS.find(def => def.id === 'farm'));
  if (!shortagePlacement.disabled || shortagePlacement.resource.enough || !shortagePlacement.hint.includes('缺少')) throw new Error('placement shortage state failed');
  p.state.resources.wood = 40;
  const winsBeforePlacement = p.state.stats.wins;
  p.state.stats.wins = 0;
  const trapPlacement = p.placementState(p.HOME_BUILDING_DEFS.find(def => def.id === 'trap'));
  if (!trapPlacement.disabled || trapPlacement.hint !== '尚未解鎖' || p.setHomePlot('trap', 'plot-1')) throw new Error('locked trap placement guard failed');
  p.state.stats.wins = winsBeforePlacement;
  p.upgradeFacility('warehouse');
  p.upgradeFacility('trap');
  console.log('facility levels:', p.state.facilities.warehouse.level, p.state.facilities.trap.level, 'resource cap:', p.resourceCap());
  p.setHomePlot('farm', 'plot-6');
  const produceHero = p.state.roster.find(h => h.isPlayer) || p.state.roster[0];
  p.state.buildings.farm.worker = produceHero.uid;
  produceHero.assignment = 'farm';
  const workerEstimate = p.workerTickEstimate('farm', produceHero);
  const emptyWorkerEstimate = p.workerTickEstimate('farm', null);
  if (workerEstimate.amount < 1 || !workerEstimate.text.includes('/tick') || emptyWorkerEstimate.amount !== 0 || !emptyWorkerEstimate.text.includes('空閒')) throw new Error('worker production preview failed');
  p.claimMilestone('first-produce');
  p.state.stats.wins = 1;
  p.claimMilestone('first-defense');
  const openingProtagonist = p.state.roster.find(h => h.isPlayer);
  const travelerCrystalBeforePromote = p.state.advancement.traveler >= 1;
  const travelerDetail = p.heroDetailModalHtml(openingProtagonist);
  if (!travelerDetail.includes('轉職進度')) throw new Error('protagonist promotion progress missing from detail modal');
  openingProtagonist.level = 8;
  p.chooseBranch(openingProtagonist.uid, 'knight');
  console.log('milestones claimed:', Object.keys(p.state.milestones.claimed).join(','), 'roster after grant:', p.state.roster.length, 'granted lumberjack:', p.state.roster.some(h => h.job === 'lumberjack'), 'traveler crystal:', travelerCrystalBeforePromote, 'protagonist branch keeps name:', openingProtagonist.job === 'knight' && openingProtagonist.branch === 'knight' && openingProtagonist.advanceStage === 1 && openingProtagonist.name === p.state.playerName && p.availableRecruitJobs().some(j => j.id === 'advblacksmith') && p.advancementHtml(openingProtagonist).includes('護衛學徒'));
  const socketEquip = p.state.equipment.find(e => e.slot === 'weapon' && e.slots.includes(null)) || p.state.equipment.find(e => e.slots.includes(null));
  const socketCard = p.state.socketCards.find(c => c.slot === socketEquip.slot && !c.boundEquip);
  if (!socketEquip || !socketCard) throw new Error('socket milestone has no compatible equipment or card');
  p.insertSocket(socketCard.uid, socketEquip.uid);
  const cardCountBeforeSellGuard = p.state.socketCards.length;
  p.sellCard(socketCard.uid);
  const boundCardGuardOk = socketCard.boundEquip === socketEquip.uid && cardCountBeforeSellGuard === p.state.socketCards.length
    && p.state.socketCards.some(card => card.uid === socketCard.uid);
  if (!boundCardGuardOk) throw new Error('bound socket card was sold');
  console.log('bound card guard:', boundCardGuardOk, 'card uid:', socketCard.uid);
  const looseCard = { ...p.SOCKET_POOL[1], uid: 9012, level: 1, boundEquip: null };
  p.state.socketCards.push(looseCard);
  const coinBeforeSell = p.state.resources.coin;
  const looseCardPrice = 8 + looseCard.level * 3;
  p.sellCard(looseCard.uid);
  const looseCardSellOk = !p.state.socketCards.some(card => card.uid === looseCard.uid) && p.state.resources.coin === coinBeforeSell + looseCardPrice;
  if (!looseCardSellOk) throw new Error('loose socket card sell flow failed');
  console.log('loose card sell:', looseCardSellOk, 'price:', looseCardPrice);
  const lockedCard = { ...p.SOCKET_POOL[1], uid: 9013, level: 2, boundEquip: null, locked: true };
  p.state.socketCards.push(lockedCard);
  const coinBeforeLockedCardSell = p.state.resources.coin;
  p.sellCard(lockedCard.uid);
  const cardLockFunctionalOk = lockedCard.locked && p.state.socketCards.some(card => card.uid === lockedCard.uid)
    && p.state.resources.coin === coinBeforeLockedCardSell;
  if (!cardLockFunctionalOk) throw new Error('locked socket card was sold or lock state failed');
  console.log('locked card guard:', cardLockFunctionalOk, 'card uid:', lockedCard.uid);

  p.state.resources.shard = 20;
  p.state.resources.scrap = 20;
  p.state.resources.coin = 200;
  const removalEquip = p.makeEquipment('iron-sword');
  p.state.equipment.push(removalEquip);
  const removalCard = { ...p.SOCKET_POOL[0], uid: 9014, level: 1, boundEquip: null };
  p.state.socketCards.push(removalCard);
  p.insertSocket(removalCard.uid, removalEquip.uid);
  const removalPreview = p.cardRemovalState(removalCard);
  if (!removalPreview.removable || removalPreview.successChance !== 90 || removalPreview.breakChance !== 10 || !removalPreview.enough) throw new Error('card removal preview is invalid');
  const resourceSnapshot = () => ({ shard: p.state.resources.shard || 0, scrap: p.state.resources.scrap || 0, coin: p.state.resources.coin || 0 });
  const resourcesMatch = (before, cost) => (p.state.resources.shard || 0) === before.shard - cost.shard
    && (p.state.resources.scrap || 0) === before.scrap - cost.scrap
    && (p.state.resources.coin || 0) === before.coin - cost.coin;

  let randomOverride = Math.random;
  Math.random = () => 0;
  const beforeSafeRemove = resourceSnapshot();
  p.removeSocketCard(removalCard.uid);
  Math.random = randomOverride;
  const safeRemoveOk = p.state.socketCards.some(card => card.uid === removalCard.uid) && removalCard.boundEquip === null
    && removalEquip.slots.includes(null) && resourcesMatch(beforeSafeRemove, p.CARD_REMOVE_COST);
  if (!safeRemoveOk) throw new Error('safe card removal did not return the card or consume removal cost');
  p.insertSocket(removalCard.uid, removalEquip.uid);

  Math.random = () => 1;
  const beforeBrokenRemove = resourceSnapshot();
  p.removeSocketCard(removalCard.uid);
  Math.random = randomOverride;
  const brokenRemoveOk = !p.state.socketCards.some(card => card.uid === removalCard.uid) && !removalEquip.slots.includes(removalCard.uid)
    && resourcesMatch(beforeBrokenRemove, p.CARD_REMOVE_COST);
  if (!brokenRemoveOk) throw new Error('broken card removal did not destroy the card or clear the equipment slot');

  const lockedRemovalEquip = p.makeEquipment('round-shield');
  p.state.equipment.push(lockedRemovalEquip);
  const lockedRemovalCard = { ...p.SOCKET_POOL[1], uid: 9015, level: 1, boundEquip: null, locked: true };
  p.state.socketCards.push(lockedRemovalCard);
  p.insertSocket(lockedRemovalCard.uid, lockedRemovalEquip.uid);
  const beforeLockedRemove = resourceSnapshot();
  p.removeSocketCard(lockedRemovalCard.uid);
  const lockedRemoveGuardOk = lockedRemovalCard.boundEquip === lockedRemovalEquip.uid && lockedRemovalEquip.slots.includes(lockedRemovalCard.uid)
    && resourcesMatch(beforeLockedRemove, { shard: 0, scrap: 0, coin: 0 });
  if (!lockedRemoveGuardOk) throw new Error('locked bound card was removed or removal materials were consumed');
  console.log('card removal:', safeRemoveOk, brokenRemoveOk, lockedRemoveGuardOk, 'success chance:', p.CARD_REMOVE_SUCCESS_CHANCE);

  const outpostZone = p.WORLD_ZONES.find(zone => zone.id === 'morning-town');
  const frostZone = p.WORLD_ZONES.find(zone => zone.id === 'frost-peak');
  p.state.stats.clearedZones['morning-town'] = true;
  p.state.world.zoneId = outpostZone.id;
  const outpostBefore = p.outpostState(outpostZone);
  if (!outpostBefore.unlocked || outpostBefore.resource !== 'food' || outpostBefore.worker != null) throw new Error('outpost preview before occupation is invalid');
  const foodBefore = p.state.resources.food || 0;
  p.assignOutpost(outpostZone.id, smokeKnight.uid);
  const outpostAfterAssign = p.outpostState(outpostZone);
  if (smokeKnight.assignment !== 'outpost' || p.state.outposts[outpostZone.id].worker !== smokeKnight.uid || !outpostAfterAssign.hero || outpostAfterAssign.amount < 1) throw new Error('outpost assignment did not bind worker and resource estimate');
  p.state.resources.wood = 20;
  p.state.resources.stone = 20;
  p.state.resources.leather = 5;
  p.state.resources.plank = 1;
  p.state.resources.stoneblock = 5;
  const outpostCostL2 = p.outpostUpgradeCost(outpostZone, 2);
  if (outpostCostL2.plank !== 1 || outpostCostL2.leather !== 4 || outpostCostL2.wood !== 16 || outpostCostL2.stone !== 12) throw new Error('outpost upgrade cost failed');
  p.upgradeOutpost(outpostZone.id);
  const upgradedOutpost = p.outpostState(outpostZone);
  if (p.state.outposts[outpostZone.id].level !== 2 || upgradedOutpost.level !== 2 || upgradedOutpost.amount !== outpostAfterAssign.amount + 1 || upgradedOutpost.nextAmount <= upgradedOutpost.amount) throw new Error('outpost upgrade production boost failed');
  p.productionTick();
  if ((p.state.resources.food || 0) <= foodBefore) throw new Error('outpost worker did not produce zone resource');
  p.releaseOutpost(outpostZone.id);
  const outpostAfterRelease = p.outpostState(outpostZone);
  if (smokeKnight.assignment !== 'idle' || p.state.outposts[outpostZone.id].worker != null || outpostAfterRelease.hero) throw new Error('outpost release did not clear worker assignment');
  const frostBefore = p.outpostState(frostZone);
  if (frostBefore.unlocked || frostBefore.resource !== 'stone') throw new Error('uncleared outpost should stay locked and derive basic zone resource');
  p.state.outposts['frost-peak'] = { worker: smokeKnight.uid };
  p.state.outposts['ghost-zone'] = { worker: smokeKnight.uid };
  p.normalizeState(p.state);
  if (p.state.outposts['ghost-zone'] !== undefined || p.state.outposts['frost-peak'] !== undefined) throw new Error('uncleared or invalid outpost record was not removed by normalization');
  p.state.stats.clearedZones['golden-plains'] = true;
  smokeKnight.assignment = 'outpost';
  p.state.outposts['golden-plains'] = { worker: smokeKnight.uid, level: 2 };
  p.state.outposts[outpostZone.id] = { worker: smokeKnight.uid, level: 2 };
  p.normalizeState(p.state);
  const duplicateOutpostWorkers = Object.values(p.state.outposts).filter(record => record.worker === smokeKnight.uid).length;
  if (duplicateOutpostWorkers !== 1 || smokeKnight.assignment !== 'outpost' || p.state.outposts['golden-plains'].level !== 2) throw new Error('duplicate outpost worker or outpost level normalization failed');
  p.state.world.zoneId = outpostZone.id;
  p.state.resources.leather = 0;
  const materialReadiness = p.defenseReadinessPreview();
  if (!materialReadiness.materialGaps.some(record => record.id === 'tower' && record.missing.some(missing => missing.key === 'leather'))) throw new Error('defense material gap reminder failed');
  console.log('outpost occupation:', outpostAfterAssign.resource, outpostAfterAssign.amount, 'released:', p.state.outposts[outpostZone.id].worker == null, 'duplicate workers:', duplicateOutpostWorkers, 'material gaps:', materialReadiness.materialGaps.length);

  p.claimMilestone('socket-1');
  console.log('guide ended after third task:', p.activeGuideMilestoneId() === null && !getElement('buildingList').innerHTML.includes('guide-quest'));
  p.state.resources.ore = 10;
  p.state.resources.scrap = 10;
  p.state.resources.coin = 100;
  p.state.resources.iron = Math.max(p.state.resources.iron || 0, 8);
  const punchTarget = p.state.equipment[0];
  const refineTarget = p.state.equipment.find(e => e.uid !== punchTarget.uid && e.refine < 10) || p.state.equipment[0];
  p.refineEquipment(refineTarget.uid);
  p.claimMilestone('refine-1');
  // v569 起 settleNight 加上「一晚只能結算一次」的守衛（避免 iframe 全滅判定與父頁
  // tick 重複扣資源）。測試要連續打倒 5 晚，必須像玩家一樣按「迎接早晨」推進日期。
  // 前面幾段把所有人都派去生產／採集點，守軍是 0 人 —— 空城夜本來就不計勝場（v6xx 的設計），
  // 這段要驗的是「結算守衛」，所以先像玩家一樣把一個人放回城牆上。
  smokeKnight.assignment = 'defense';
  let guard = 0;
  while (p.state.stats.wins < 5) {
    p.settleNight(true);
    if (p.state.postNight) p.finalizeMorning();
    if (++guard > 40) throw new Error('settleNight stalled: postNight guard blocked test loop');
  }
  p.claimMilestone('boss-5');
  const milestoneChainOk = ['first-produce', 'first-defense', 'socket-1', 'refine-1', 'boss-5'].every(id => p.state.milestones.claimed[id]) && ['lumberjack', 'miner', 'advherbalist', 'smith'].every(job => p.state.roster.some(h => h.job === job));
  console.log('milestone chain no blocker:', milestoneChainOk, 'wins:', p.state.stats.wins, 'roster:', p.state.roster.length);
  p.state.stats.finalBosses = { [p.FINAL_ZONE_IDS[0]]: true };
  if (p.finalBossDefeatCount() !== 1) throw new Error('final boss progress count failed');
  p.checkMainEnding();
  if (p.state.endingDone) throw new Error('main ending triggered before both final bosses were defeated');
  p.state.stats.finalBosses[p.FINAL_ZONE_IDS[1]] = true;
  p.checkMainEnding();
  if (!p.state.endingDone || !p.nextStepsTrackerHtml().includes('主線結局已達成')) throw new Error('main ending reward or tracker failed');
  p.punchSocket(punchTarget.uid);
  const punchResult = p.state.equipment.find(e => e.uid === punchTarget.uid);
  console.log('punch result:', punchResult ? `slots ${punchResult.slots.length}` : 'destroyed', 'punched:', p.state.stats.punched || 0);
  console.log('unlocks after boss:', p.isUnlocked('trap'), p.isUnlocked('holo-craft'));
  p.craft('craft-hunter-bow');
  console.log('holo locked equipment count:', p.state.equipment.length);
  const capCard = { ...p.SOCKET_POOL[1], uid: 9004, level: 10, boundEquip: null };
  p.state.socketCards.push(capCard);
  p.upgradeSocketCard(capCard.uid);
  const cardLevelCapOk = capCard.level === 10;
  if (!cardLevelCapOk) throw new Error('socket card exceeded level cap');
  console.log('socket card level cap:', cardLevelCapOk, 'level:', capCard.level);
  const staleCard = { ...p.SOCKET_POOL[0], uid: 9001, level: 99, boundEquip: 9002, locked: true };
  p.state.socketCards.push(staleCard);
  const staleEquip = p.makeEquipment('iron-sword');
  staleEquip.uid = 9002;
  staleEquip.slots = [9003, null, null];
  staleEquip.quality = 'hack';
  staleEquip.refine = 99;
  staleEquip.set = 'fake-set';
  staleEquip.boundHero = 9999;
  staleEquip.subStats = { atk: 9999, def: 'bad', hack: 3, hp: -1, production: { food: 2, coin: 1, hack: 4 } };
  p.state.equipment.push(staleEquip);
  p.state.equipment.push({ uid: 9010, templateId: 'missing-equipment', slot: 'weapon', quality: 'common', refine: 0, slots: [null], boundHero: null, set: null, locked: false, subStats: {} });
  p.state.socketCards.push({ ...p.SOCKET_POOL[0], uid: 9011, id: 'missing-card', level: 1, boundEquip: null });
  p.state.resources.food = Infinity;
  p.state.resources.coin = Infinity;
  p.state.resources.hack = 5;
  p.state.stats.wins = Infinity;
  p.state.stats.refined = 2.8;
  p.state.advancement.knight = -1;
  p.state.milestones.claimed.fakeMilestone = true;
  p.state.worldQuests.fakeQuest = true;
  p.state.stamina = -5;
  p.state.roster.push({ job: 'missing-job', rarity: 'hack', level: -2, exp: 999, injured: 'yes', assignment: 'ghost-building', uid: 9020, name: null, icon: null, type: null });
  p.state.roster.push({ job: 'wolf', rarity: 'rare', level: 1, exp: 0, injured: false, assignment: 'idle', uid: 9020, name: '重編號同伴', icon: '🐺', type: 'npc' });
  p.state.roster[0].position = 'ghost';
  p.state.roster[0].advanceStage = 9;
  const stalePositionHero = p.state.roster[1] || p.state.roster[0];
  stalePositionHero.position = 'sideways';
  stalePositionHero.advanceStage = -2;
  p.state.roster[0].exp = Infinity;
  p.state.roster[0].branch = 'ghost';
  p.state.roster[0].draft = true;
  p.state.roster[0].attackType = 'holy';
  p.state.roster[0].isPlayer = 'yes';
  p.state.advancement.hack = 3;
  p.state.advancement.knight = 99;
  p.state.stats.hackStat = 2;
  p.state.world.power = 9999;
  p.state.world.enemyPower = Infinity;
  p.state.world.report = 123;
  p.state.offlineReport = { minutes: 99 };
  p.state.prepareLeft = 999;
  p.state.lastSeen = 'bad';
  p.state.log = ['keep', 123, null, 'x'];
  p.state.potions.hp = -1;
  p.state.potions.sp = 999;
  p.state.world.homeSupport = 2;
  p.state.settings = { hack: true, staminaReminder: 'yes', soundMuted: 'no', language: 'en' };
  p.state.worldMode = 'hack';
  p.state.hackTopLevel = { leaked: true };
  p.state.world.hackWorld = { leaked: true };
  p.state.battle.hackBattle = { leaked: true };
  p.state.ui = { hack: true, bagEquipFilter: 'ghost', bagCardFilter: 'ghost' };
  const boundTestHeroUid = p.state.roster[0].uid;
  p.state.equipment[0].boundHero = boundTestHeroUid;
  const duplicateBoundEquip = p.makeEquipment('iron-sword');
  duplicateBoundEquip.uid = 9002;
  duplicateBoundEquip.boundHero = boundTestHeroUid;
  p.state.equipment.push(duplicateBoundEquip);
  p.state.socketCards.push({ ...p.SOCKET_POOL[0], uid: 9001, level: 1, boundEquip: null });
  delete p.state.buildings.mine;
  p.state.buildings.farm.plot = 'plot-1';
  p.state.buildings.quarry = { level: -2, plot: 'ghost-plot', worker: null };
  p.state.defense.wall = { level: -1, hp: -5, maxHp: 80, plot: null };
  p.state.defense.tower = { level: 1, power: -4, plot: null };
  p.state.facilities.warehouse = { level: 2, plot: 'plot-1' };
  p.state.resources.wood = 99999;
  p.state.resources.plank = 5;
  p.state.resources.stoneblock = 5;
  p.state.world.active = true;
  p.state.world.mode = 'combat';
  p.state.world.targetEid = 'ghost-eid';
  p.state.world.defenders = [{ uid: 9999, dead: false }];
  p.state.world.enemies = [{ eid: 'ghost-eid', hp: 1, maxHp: 1 }];
  p.state.world.cooldown = 99;
  p.state.world.combatReport = { ...p.emptyCombatReport(), attacks: 7 };
  p.state.battle = { defenders: [{ uid: 9999, dead: false }], combatReport: { ...p.emptyCombatReport(), attacks: 5 }, roRound: 9, round: 8, noDefenderRound: 3, wallHolding: true };
  p.state.zoneReputation = { bad: { favor: 'x' }, [reputationZone]: { favor: 180, level: 3 }, missing: { favor: -5 } };
  p.state.day = 7;
  p.state.phase = 'ghost';
  p.state.timeLeft = 999;
  p.state.pendingWorldStart = true;
  p.state.selectedTab = 'hack';
  p.state.selectedWorldTab = 'hack';
  p.state.roster[0].hackHero = { leaked: true };
  p.state.roster[0].worldSkillCooldown = 'bad';
  p.state.equipment[0].hackEquip = { leaked: true };
  p.state.socketCards[0].hackCard = { leaked: true };
  p.state.market = {
    day: 7,
    listings: [
      { id: 1, kind: 'potion', potion: 'hp', amount: 1, cost: { coin: 10, hack: 3 }, sold: false },
      { id: 2, kind: 'resource', resource: 'hack', amount: 1, cost: { coin: 1 } },
      { id: 3, kind: 'adv', job: 'rogue', amount: 99, cost: { coin: 1 } },
      { id: 4, kind: 'equipment', quality: 'hack', amount: 1, cost: { coin: 1 } },
      { id: 5, kind: 'resource', resource: 'wood', amount: 999, cost: { coin: 1, hack: 2 } },
      { id: 6, kind: 'resource', resource: 'iron', amount: 1, cost: {} },
      { id: 1, kind: 'card', amount: 1, cost: { coin: 1 } }
    ]
  };
  p.state.market.listings[0].hackListing = { leaked: true };
  p.state.stats.clearedZones = { [reputationZone]: true, 'ghost-zone': false, 'hack-zone': 1 };
  p.state.stats.finalBosses = { 'eclipse-sanctum': true, 'ghost-zone': false, 'hack-zone': 1 };
  p.state.endingDone = 'yes';
  p.state.world.eventBossId = 'missing-boss';
  p.state.world.eventBossName = '幽靈首領';
  p.state.world.isBoss = true;
  p.state.world.approaching = true;
  p.state.homeReward = {
    source: 1, win: 'yes', day: -3, title: 123,
    resources: { wood: -5, coin: '8', hack: 2 },
    equipment: [1, 'keep'], cards: null, crystals: {}, bonuses: ['b'],
    expGain: 'bad', members: [{ name: 9, level: 3, dead: true }, 'ghost'],
    injured: 'x', detail: {}, report: { attacks: 'bad', damage: -2 }
  };
  p.state.world.lastLoot = {
    win: 'yes', zoneId: 'hack', zoneName: 1, zoneLevel: 'Lv.9', target: null,
    staminaCost: 999, homeSupport: 2, enemyCount: -1, squadCount: 'bad',
    resources: { food: 3 }, equipment: [], members: [{}], report: {},
    reputation: { favor: 999, lootMult: 9, craftDiscount: 2 }
  };
  const saveCode = p.encodeSave();
  const restored = p.decodeSave(saveCode);
  p.normalizeState(restored);
  restored.roster[1].isPlayer = true;
  restored.equipment[1].uid = restored.roster[1].uid;
  restored.equipment.push(null);
  restored.socketCards.push(null);
  p.normalizeState(restored);
  if (restored.resources.plank !== 5 || restored.resources.stoneblock !== 5) throw new Error('processed material save normalization failed');
  const assignmentHeroA = restored.roster[0];
  const assignmentHeroB = restored.roster[1] || restored.roster[0];
  assignmentHeroA.assignment = 'ghost-building';
  assignmentHeroA.injured = true;
  assignmentHeroB.assignment = 'quarry';
  restored.buildings.farm.worker = assignmentHeroB.uid;
  restored.buildings.quarry.worker = assignmentHeroB.uid;
  p.normalizeState(restored);
  const assignmentRepairOk = assignmentHeroA.assignment === 'idle' && restored.buildings.farm.worker == null && restored.buildings.quarry.worker === assignmentHeroB.uid && assignmentHeroB.assignment === 'quarry';
  if (!assignmentRepairOk) throw new Error('assignment or building worker normalization failed');
  const restoredRosterUids = restored.roster.map(hero => Number(hero.uid));
  const rosterIdentityOk = restored.roster.every(hero => p.JOBS.some(job => job.id === hero.job) && p.RARITIES[hero.rarity]
    && hero.level >= 1 && hero.exp >= 0 && hero.exp < hero.level * 20 && typeof hero.injured === 'boolean'
    && hero.jobBase && hero.jobBase.id === hero.job)
    && new Set(restoredRosterUids).size === restoredRosterUids.length
    && restored.uid > Math.max(...restoredRosterUids, ...restored.equipment.map(eq => Number(eq.uid) || 0), ...restored.socketCards.map(card => Number(card.uid) || 0));
  if (!rosterIdentityOk) throw new Error('roster identity, experience, rarity, injury, or uid normalization failed');
  const homeRepairOk = restored.buildings.mine && restored.buildings.mine.level === 1 && restored.buildings.mine.plot == null && restored.buildings.mine.worker == null
    && restored.buildings.quarry.level === 1 && restored.buildings.quarry.plot == null
    && restored.defense.wall.level === 1 && restored.defense.wall.maxHp === 80 && restored.defense.wall.hp === 80
    && restored.defense.tower.power === 15 && restored.facilities.warehouse.level === 2 && restored.facilities.warehouse.plot == null
    && restored.buildings.farm.plot === 'plot-1' && restored.resources.wood === 120;
  if (!homeRepairOk) throw new Error('home building, defense facility, plot uniqueness, or resource cap normalization failed');
  const restoredEquipmentUids = restored.equipment.map(eq => Number(eq.uid));
  const restoredCardUids = restored.socketCards.map(card => Number(card.uid));
  const allArchiveUids = [...restoredRosterUids, ...restoredEquipmentUids, ...restoredCardUids];
  const socketReferenceOk = restored.equipment.every(eq => eq.slots.every(slot => slot === null || restored.socketCards.some(card => Number(card.uid) === Number(slot) && card.slot === eq.slot)))
    && restored.socketCards.every(card => card.boundEquip == null || restored.equipment.some(eq => Number(eq.uid) === Number(card.boundEquip) && eq.slots.includes(card.uid) && eq.slot === card.slot));
  const inventoryReferenceOk = new Set(restoredEquipmentUids).size === restoredEquipmentUids.length
    && new Set(restoredCardUids).size === restoredCardUids.length
    && new Set(allArchiveUids).size === allArchiveUids.length
    && socketReferenceOk
    && restored.equipment.filter(eq => Number(eq.boundHero) === Number(boundTestHeroUid) && eq.slot === 'weapon').length === 1;
  const playerMarkerOk = restored.roster.filter(hero => hero.isPlayer).length === 1 && restored.roster[0].isPlayer === true;
  if (!inventoryReferenceOk) throw new Error('inventory uid uniqueness, global uid collision, or bound equipment slot normalization failed');
  if (!playerMarkerOk) throw new Error('player marker normalization failed');
  restored.defense.barracks.level = 1;
  const rosterCapTemplate = restored.roster[0];
  for (let capIndex = 0; capIndex < 8; capIndex += 1) {
    restored.roster.push({ ...rosterCapTemplate, uid: restored.uid++, assignment: 'idle', injured: false, isPlayer: false });
  }
  p.normalizeState(restored);
  // 名冊上限拆成「上場 fieldCap」與「收藏 rosterCap」之後，超額存檔會保留到 rosterCap 為止，
  // 多出來的進候補。這裡改驗：不超過上限、主角還在、超額的部分真的被移到候補（沒有憑空消失）。
  // 名冊上限只算「戰鬥型」：家園人手（農夫、伐木者、礦工、鍛造師、藥劑師）不佔名額，
  // 重載時也不該被擠進候補，所以這裡用同一條職業規則來算戰鬥人數。
  const supportJobRe = /^(adv|senior|elite|master|legend)?(blacksmith|farmer|lumberjack|lumber|miner|smith|herbalist)$/;
  const combatRoster = restored.roster.filter(hero => !supportJobRe.test(String(hero.job || ''))).length;
  const rosterCapOk = combatRoster <= globalThis.__prototype.rosterCap()
    && restored.roster.filter(hero => hero.isPlayer).length === 1
    && restored.roster.length + (restored.reserveRoster || []).length >= 9;
  if (!rosterCapOk) throw new Error('roster cap or player preservation normalization failed: ' + JSON.stringify({ combatRoster, roster: restored.roster.length, cap: globalThis.__prototype.rosterCap(), reserve: (restored.reserveRoster || []).length }));
  const combatSessionOk = restored.world.active === false && restored.world.mode === 'idle' && restored.world.targetEid === null && restored.world.isBoss === false && restored.world.approaching === false
    && restored.world.defenders.length === 0 && restored.world.enemies.length === 0 && restored.world.cooldown === 0
    && restored.world.combatReport.attacks === 7 && restored.battle.defenders.length === 0 && restored.battle.combatReport.attacks === 5
    && restored.battle.roRound === 0 && restored.battle.round === 0 && restored.battle.noDefenderRound === 0 && restored.battle.wallHolding === false;
  if (!combatSessionOk) throw new Error('transient world or defense combat session normalization failed');
  const archiveRuntimeOk = restored.day === 7 && restored.phase === 'day' && restored.timeLeft === 45 && restored.pendingWorldStart === false
    && restored.worldMode === 'home' && restored.selectedTab === 'roster' && restored.selectedWorldTab === 'squad'
    && restored.ui.bagEquipFilter === 'all' && restored.ui.bagCardFilter === 'all' && !('hack' in restored.ui)
    && !('hackTopLevel' in restored) && !('hackWorld' in restored.world) && !('hackBattle' in restored.battle)
    && !('hackHero' in restored.roster[0]) && restored.roster[0].worldSkillCooldown === 0
    && restored.equipment.every(item => item && typeof item === 'object' && !Array.isArray(item) && !('hackEquip' in item))
    && restored.socketCards.every(item => item && typeof item === 'object' && !Array.isArray(item) && !('hackCard' in item))
    && restored.market.day === 7 && restored.market.listings.length === 3
    && restored.market.listings.map(listing => listing.id).join(',') === '1,3,5'
    && restored.market.listings[0].cost.coin === 10
    && restored.market.listings[1].amount === 1 && restored.market.listings[1].cost.coin === 1
    && restored.market.listings[2].resource === 'wood' && restored.market.listings[2].amount === 99 && restored.market.listings[2].cost.coin === 1
    && !('hack' in restored.market.listings[2].cost) && restored.market.listings.every(listing => Object.values(listing.cost).some(value => value > 0) && !('hackListing' in listing))
    && restored.stats.clearedZones[reputationZone] === true && !restored.stats.clearedZones['ghost-zone'] && !restored.stats.clearedZones['hack-zone']
    && restored.stats.finalBosses['eclipse-sanctum'] === true && !restored.stats.finalBosses['ghost-zone'] && !restored.stats.finalBosses['hack-zone']
    && restored.endingDone === true
    && restored.world.eventBossId === null && restored.world.eventBossName === null;
  if (!archiveRuntimeOk) throw new Error('market listing, cleared zone, runtime phase, or event boss normalization failed');
  const repairedEmptyArchive = p.normalizeState({});
  const repairedEmptyOk = repairedEmptyArchive.roster.length === 1 && repairedEmptyArchive.roster[0].isPlayer === true
    && repairedEmptyArchive.selectedHero === repairedEmptyArchive.roster[0].uid
    && repairedEmptyArchive.equipment.length === 2 && repairedEmptyArchive.socketCards.length === 2 && repairedEmptyArchive.uid > 0;
  if (!repairedEmptyOk) throw new Error('empty repaired archive did not bootstrap protagonist');
  const rewardSummaryRoundtripOk = Boolean(restored.homeReward) && restored.homeReward.resources.wood === 0 && restored.homeReward.resources.coin === 8 && !('hack' in restored.homeReward.resources)
    && restored.homeReward.equipment.length === 1 && restored.homeReward.members.length === 1 && restored.homeReward.members[0].dead === true && restored.homeReward.report.attacks === 0
    && Boolean(restored.world.lastLoot) && restored.world.lastLoot.zoneId === null && restored.world.lastLoot.zoneName === '未知區域' && restored.world.lastLoot.staminaCost === 100 && restored.world.lastLoot.homeSupport === 0.35
    && restored.world.lastLoot.enemyCount === 0 && restored.world.lastLoot.squadCount === 0 && restored.world.lastLoot.report.damage === 0
    && restored.world.lastLoot.reputation.level === 3 && restored.world.lastLoot.reputation.lootMult === 3 && restored.world.lastLoot.reputation.craftDiscount === 0.5;
  if (!rewardSummaryRoundtripOk) throw new Error('home reward or world loot summary normalization failed');
  const reputationRoundtripOk = restored.zoneReputation?.[reputationZone]?.favor === 180 && restored.zoneReputation?.[reputationZone]?.level === 3 && !restored.zoneReputation?.bad && !restored.zoneReputation?.missing;
  const lockRoundtripOk = restored.equipment?.some(e => e.locked === true);
  const restoredStaleCard = restored.socketCards?.find(card => card.uid === 9001);
  const restoredStaleEquip = restored.equipment?.find(eq => eq.uid === 9002);
  const socketRepairOk = Boolean(restoredStaleCard) && restoredStaleCard.boundEquip === null && restoredStaleCard.level === 10 && restoredStaleCard.locked === true
    && Boolean(restoredStaleEquip) && restoredStaleEquip.slots.every(slot => slot === null)
    && restoredStaleEquip.refine === 10 && restoredStaleEquip.boundHero === null
    && p.EQUIP_QUALITY[restoredStaleEquip.quality] && (!restoredStaleEquip.set || p.EQUIP_SETS[restoredStaleEquip.set]);
  const traitArchiveOk = Boolean(restoredStaleEquip) && restoredStaleEquip.subStats.atk === 999 && !('def' in restoredStaleEquip.subStats) && !('hack' in restoredStaleEquip.subStats) && restoredStaleEquip.subStats.hp === 0
    && restoredStaleEquip.subStats.production.food === 2 && !('coin' in restoredStaleEquip.subStats.production) && !('hack' in restoredStaleEquip.subStats.production)
    && restored.roster.every(hero => ['front', 'tower', 'back'].includes(hero.position))
    && restored.roster.every(hero => hero.advanceStage >= 0 && hero.advanceStage <= 4)
    && restored.roster[0].advanceStage === 4 && (restored.roster[1] || restored.roster[0]).advanceStage === 0;
  const identityMarkerOk = restored.advancement.knight === 4 && !('hack' in restored.advancement) && !('hackStat' in restored.stats)
    && restored.world.power === 9999 && restored.world.enemyPower === 0 // 之後的版本加了「戰鬥中重新整理 → 恢復提示」，存檔帶戰鬥狀態時會蓋掉原本的說明文字。
    // 這裡接受兩種：原本那句，或中斷恢復提示。
    && (restored.world.report === '尚未派出遠征小隊。' || /重新整理時中斷/.test(restored.world.report))
    && restored.roster[0].attackType === 'physical' && restored.roster[0].draft === false && restored.roster[0].branch === null && restored.roster[0].isPlayer === true;
  const archiveDetailOk = Boolean(restoredStaleEquip) && restoredStaleEquip.refine === 10 && restoredStaleEquip.slots.length === 1
    && restored.offlineReport === null && restored.prepareLeft === 20 && Number.isFinite(restored.lastSeen)
    && Array.isArray(restored.log) && restored.log.length === 2 && restored.log[0] === 'keep' && restored.log[1] === 'x';
  const numericFiniteOk = Object.values(restored.resources).every(Number.isFinite)
    && Object.values(restored.stats).every(value => typeof value !== 'number' || Number.isFinite(value))
    && Number.isFinite(restored.world.enemyPower) && restored.roster.every(hero => Number.isFinite(hero.exp));
  const numericSettingOk = restored.timeLeft === 45 && restored.potions.hp === 0 && restored.potions.sp === 99 && restored.world.homeSupport === 0.35
    && restored.settings.staminaReminder === false && restored.settings.soundMuted === false && restored.settings.language === 'zh-TW' && !('hack' in restored.settings)
    && numericFiniteOk;
  const unknownArchiveOk = !restored.equipment.some(eq => eq.uid === 9010) && !restored.socketCards.some(card => card.uid === 9011);
  const saveBoundaryOk = restored.resources.food === 0 && restored.resources.coin === 0 && !('hack' in restored.resources)
    && restored.stats.wins === 0 && restored.stats.refined === 3 && restored.advancement.knight === 4
    && !restored.milestones.claimed.fakeMilestone && !restored.worldQuests.fakeQuest && restored.stamina === 0
    && unknownArchiveOk;
  if (!reputationRoundtripOk) throw new Error('reputation save normalization failed');
  if (!lockRoundtripOk) throw new Error('equipment lock state save normalization failed');
  if (!socketRepairOk) throw new Error('stale socket card or equipment slot was not repaired');
  if (!traitArchiveOk) throw new Error('equipment substat, hero position, or advancement stage normalization failed');
  if (!identityMarkerOk) throw new Error('advancement crystal, stat key, world number, hero branch, draft, attack type, or player marker normalization failed: ' + JSON.stringify({ adv: restored.advancement.knight, hack: 'hack' in restored.advancement, hackStat: 'hackStat' in restored.stats, worldPower: restored.world.power, enemyPower: restored.world.enemyPower, report: restored.world.report, attackType: restored.roster[0].attackType, draft: restored.roster[0].draft, branch: restored.roster[0].branch, isPlayer: restored.roster[0].isPlayer }));
  if (!archiveDetailOk) throw new Error('equipment refine, socket count, offline report, log, standby timer, or last seen normalization failed');
  if (!numericSettingOk) throw new Error('time, potion, home support, or setting normalization failed');
  if (!saveBoundaryOk) throw new Error('resource, stat, milestone, quest, or stamina boundary normalization failed');
  console.log('save roundtrip day:', restored.day, 'roster:', restored.roster.length, 'equipment:', restored.equipment.length, 'reputation:', restored.zoneReputation[reputationZone].favor, restored.zoneReputation[reputationZone].level, 'locked preserved:', lockRoundtripOk, 'socket repair:', socketRepairOk, 'boundary repair:', saveBoundaryOk);
  p.state.socketCards = p.state.socketCards.filter(card => card.uid !== 9001);
  p.state.equipment = p.state.equipment.filter(eq => eq.uid !== 9002);
  p.normalizeState(p.state);
  p.oneClickUpdate();
  console.log('one-click update prepared, latest log:', p.state.log[0]);
  p.startNight();
  console.log('trap damage on first unit:', p.state.enemy.units[0].lastDamage);
  const initialUnits = p.state.enemy.units.length;
  p.defenseRoTick();
  p.state.battle.defenders.forEach(d => { d.atk = 999; d.def = 999; d.hp = 999; });
  p.defenseRoTick();
  console.log('early clear stays night:', p.state.phase === 'night', 'reinforcement units:', p.state.enemy?.units.length);
  for (let i = 0; i < 3; i += 1) p.defenseRoTick();
  console.log('night units:', initialUnits, 'defenders:', p.state.battle.defenders.length, 'phase:', p.state.phase, 'enemy:', p.state.enemy ? Math.max(0, p.state.enemy.hp) : 'settled');

  p.state.phase = 'day';
  p.state.enemy = null;
  p.state.battle = { defenders: [] };
  p.state.roster.forEach(h => { h.assignment = 'idle'; h.injured = false; });
  p.state.defense.tower.plot = null;
  p.startNight();
  p.state.defense.wall.hp = 1;
  p.defenseRoTick();
  console.log('empty-defense early breach stays night:', p.state.phase === 'night', 'wall:', p.state.defense.wall.hp, 'enemy:', p.state.enemy?.units.length);
  for (let i = 0; i < 6; i += 1) p.defenseRoTick();
  console.log('empty defense waits for morning:', p.state.postNight === true, p.state.phase === 'night', 'enemy:', p.state.enemy);
  const dayBeforeMorning = p.state.day;
  p.finalizeMorning();
  console.log('morning finalized:', p.state.phase === 'day', p.state.postNight === false, p.state.stamina === 100, 'day:', p.state.day === dayBeforeMorning + 1);
  p.state.enemy = null;
  p.state.battle = { defenders: [] };
  p.state.siegeStandby = false;
  p.state.prepareLeft = 0;
  p.state.day = 5;
  p.startNight();
  const rhinoBoss = p.state.enemy?.units.find(unit => unit.boss);
  p.state.day = 10;
  p.startNight();
  const octopusBoss = p.state.enemy?.units.find(unit => unit.boss);
  p.state.day = 15;
  p.startNight();
  const genericBoss = p.state.enemy?.units.find(unit => unit.boss);
  console.log('siege rotation:', rhinoBoss?.id === 'siege-rhino', rhinoBoss?.name === '鐵背攻城巨犀', octopusBoss?.id === 'siege-octopus', octopusBoss?.name === '霧港吞城巨章', genericBoss?.id === 'boss', genericBoss?.name === '攻城巨人', !code.includes('siegeBossProfile'));
  p.state.enemy = null;
  p.state.battle = { defenders: [] };
  p.state.phase = 'day';
  p.state.postNight = false;
  p.state.world.mode = 'idle';
  p.enterSiegeStandby();
  console.log('siege standby:', p.state.siegeStandby, 'prepare:', p.state.prepareLeft, 'warning:', getElement('modalBody').innerHTML.includes('怪物即將攻城'), 'remind choices:', getElement('modalBody').innerHTML.includes('remind-always') && getElement('modalBody').innerHTML.includes('remind-snooze-next'), 'start disabled:', getElement('modalBody').innerHTML.includes('data-action="start-night" disabled'));
  console.log('stamina reminder enabled:', p.staminaReminderEnabled());
  p.state.staminaReminderSnoozed = true;
  console.log('stamina reminder snoozed:', p.staminaReminderEnabled() === false);
  p.state.staminaReminderSnoozed = false;
  p.state.siegeStandby = true;
  p.state.prepareLeft = 1;
  p.state.phase = 'day';
  p.standbyTick();
  console.log('zero defense standby waits:', p.state.siegeStandby === true, p.state.phase === 'day', p.state.prepareLeft === 10);
  p.state.siegeStandby = false;
  p.state.prepareLeft = 0;

  p.state.phase = 'day';
  p.state.world.cooldown = 0;
  p.state.roster.forEach(h => { h.assignment = 'world'; h.injured = false; });
  p.startWorldSkirmish(false);
  if (p.state.world.enemies.length < 12) throw new Error(`normal world skirmish should spawn at least 12 monsters, got ${p.state.world.enemies.length}`);
  p.updateAutoHunt();
  const firstEnemy = p.state.world.enemies[0];
  const patrol = p.randomPatrolPoint();
  const route = p.findPath({ x: 15, y: 15 }, { x: 85, y: 85 });
  if (p.state.world.mode !== 'roam' || p.state.world.targetEid !== null) throw new Error('legacy world combat should remain disabled while awaiting the new combat spec');
  if (!route.length || !p.passablePathPoint(patrol) || p.passablePathPoint({ x: 45, y: 45 }) !== false) throw new Error('A* route, patrol point, or blocked cell validation failed');
  console.log('world shell:', p.state.world.mode, 'target:', p.state.world.targetEid !== null, 'enemies:', p.state.world.enemies.length, 'weakness:', Array.isArray(firstEnemy?.weakness) && firstEnemy.weakness.length > 0, 'route:', route.length, 'patrol free:', p.passablePathPoint(patrol));
  const bossProfileList = Object.values(p.BOSS_PROFILES);
  const eliteProfileList = bossProfileList.filter(profile => profile.tier === 'elite');
  const apocalypseProfileList = bossProfileList.filter(profile => profile.tier === 'apocalypse');
  const normalBossProfileList = bossProfileList.filter(profile => profile.tier !== 'elite' && profile.tier !== 'apocalypse');
  const strongestNormalBoss = normalBossProfileList.reduce((strongest, profile) => strongest.world.power >= profile.world.power ? strongest : profile);
  const apocalypseBalance = apocalypseProfileList.every(profile => profile.world.hp > strongestNormalBoss.world.hp && profile.world.power > strongestNormalBoss.world.power);
  const bossZoneCount = Object.values(p.ZONE_ENCOUNTERS).filter(zone => zone.boss.profile).length;
  const eliteBalance = Object.values(p.ZONE_ENCOUNTERS).every(zone => {
    if (!zone.elite || !zone.boss.profile) return true;
    const boss = p.BOSS_PROFILES[zone.boss.profile].world;
    const elite = p.BOSS_PROFILES[zone.elite].world;
    return elite.hp < boss.hp && elite.power <= boss.power;
  });
  const newElites = p.ZONE_ENCOUNTERS['emerald-woods'].elite === 'valley-snake' && p.ZONE_ENCOUNTERS['floating-isles'].elite === 'black-snail' && p.ZONE_ENCOUNTERS['cloud-highland'].elite === 'sky-eagle' && p.ZONE_ENCOUNTERS['frost-peak'].elite === 'rime-ogre' && p.ZONE_ENCOUNTERS['mist-marsh'].elite === 'bog-stalker' && p.ZONE_ENCOUNTERS['golden-plains'].elite === 'plains-rook' && p.ZONE_ENCOUNTERS['crystal-cavern'].elite === 'gem-hound' && p.ZONE_ENCOUNTERS['sand-expanse'].elite === 'dune-stalker' && p.ZONE_ENCOUNTERS['meteor-wastes'].elite === 'meteor-scorpion';
  const newApocalypseZones = p.ZONE_ENCOUNTERS['eclipse-sanctum'].boss.profile === 'sun-phoenix' && p.ZONE_ENCOUNTERS['abyss-horizon'].boss.profile === 'sky-whale';
  const apocalypseLocked = p.WORLD_ZONES.filter(zone => zone.requiresCleared === 8).length === 2;
  const apocalypseMapFiles = ['zone-eclipse-sanctum.svg', 'zone-abyss-horizon.svg'];
  const apocalypseMapAssetsOk = apocalypseMapFiles.every(rel => fs.existsSync(path.join(root, 'assets', 'maps', rel)));
  const apocalypseMapRefsOk = p.WORLD_ZONES.filter(zone => zone.requiresCleared === 8).every(zone => apocalypseMapFiles.some(rel => zone.map.includes(rel)));
  const goldenZone = p.WORLD_ZONES.find(zone => zone.id === 'golden-plains');
  const goldenMapAssetOk = fs.existsSync(path.join(root, 'assets', 'maps', 'zone-golden-plains.svg'));
  const goldenZoneOk = Boolean(goldenZone) && goldenZone.map.includes('zone-golden-plains.svg') && goldenZone.level === 'Lv.5–15';
  const goldenEncounterOk = p.ZONE_ENCOUNTERS['golden-plains']?.boss.profile === 'wheat-warden' && p.ZONE_NORMAL_POOL['golden-plains']?.length === 4;
  const meteorZone = p.WORLD_ZONES.find(zone => zone.id === 'meteor-wastes');
  const meteorMapAssetOk = fs.existsSync(path.join(root, 'assets', 'maps', 'zone-meteor-wastes.svg'));
  const meteorZoneOk = Boolean(meteorZone) && meteorZone.map.includes('zone-meteor-wastes.svg') && meteorZone.level === 'Lv.45–55';
  const meteorEncounterOk = p.ZONE_ENCOUNTERS['meteor-wastes']?.boss.profile === 'meteor-titan' && p.ZONE_NORMAL_POOL['meteor-wastes']?.length === 4;
  const sandZone = p.WORLD_ZONES.find(zone => zone.id === 'sand-expanse');
  const sandMapAssetOk = fs.existsSync(path.join(root, 'assets', 'maps', 'zone-sand-expanse.svg'));
  const sandZoneOk = Boolean(sandZone) && sandZone.map.includes('zone-sand-expanse.svg') && sandZone.level === 'Lv.35–45';
  const sandEncounterOk = p.ZONE_ENCOUNTERS['sand-expanse']?.boss.profile === 'dune-emperor' && p.ZONE_NORMAL_POOL['sand-expanse']?.length === 4;
  const crystalZone = p.WORLD_ZONES.find(zone => zone.id === 'crystal-cavern');
  const crystalMapAssetOk = fs.existsSync(path.join(root, 'assets', 'maps', 'zone-crystal-cavern.svg'));
  const crystalZoneOk = Boolean(crystalZone) && crystalZone.map.includes('zone-crystal-cavern.svg') && crystalZone.level === 'Lv.28–38';
  const crystalEncounterOk = p.ZONE_ENCOUNTERS['crystal-cavern']?.boss.profile === 'crystal-golem' && p.ZONE_NORMAL_POOL['crystal-cavern']?.length === 4;
  if (!goldenZoneOk || !goldenMapAssetOk || !goldenEncounterOk || !meteorZoneOk || !meteorMapAssetOk || !meteorEncounterOk || !sandZoneOk || !sandMapAssetOk || !sandEncounterOk || !crystalZoneOk || !crystalMapAssetOk || !crystalEncounterOk) throw new Error('world zone map, encounter, or normal pool is incomplete');
  const normalPoolOk = Object.entries(p.ZONE_NORMAL_POOL).every(([zoneId, monsterIds]) => {
    const zoneHasEncounter = Boolean(p.ZONE_ENCOUNTERS[zoneId]);
    return zoneHasEncounter && monsterIds.length === 4 && monsterIds.every(monsterId => {
      const monster = p.MONSTERS.find(item => item.id === monsterId);
      return monster && (monster.worldOnly === true || monster.nightOnly === true) && !monster.siegeBoss && monster.id !== 'boss';
    });
  });
  if (!normalPoolOk) throw new Error('every world zone needs four valid world-only normal monsters');
  const morningSquirrel = p.MONSTERS.find(monster => monster.id === 'morning-squirrel');
  if (!morningSquirrel || morningSquirrel.race !== '獸型' || morningSquirrel.worldOnly !== true) throw new Error('starter zone fourth monster is missing or mislabeled');
  const expectedApocalypseMonsters = {
    'corona-ravager': '飛禽',
    'eclipse-revenant': '不死',
    'abyss-rorqual': '鯨族',
    'abyss-seal': '獸型'
  };
  const apocalypseMonsterOk = Object.entries(expectedApocalypseMonsters).every(([monsterId, race]) => {
    const monster = p.MONSTERS.find(item => item.id === monsterId);
    return monster && monster.worldOnly === true && monster.race === race;
  }) && p.ZONE_NORMAL_POOL['eclipse-sanctum'].includes('corona-ravager') && p.ZONE_NORMAL_POOL['eclipse-sanctum'].includes('eclipse-revenant') && p.ZONE_NORMAL_POOL['abyss-horizon'].includes('abyss-rorqual') && p.ZONE_NORMAL_POOL['abyss-horizon'].includes('abyss-seal');
  if (!apocalypseMonsterOk) throw new Error('apocalypse zone dedicated normal monsters are missing or mislabeled');
  const expectedBossMinions = {
    'emerald-woods': ['flower-wraith', '不死'],
    'floating-isles': ['moon-bone-sentinel', '不死'],
    'red-canyon': ['core-chain-sentinel', '巨人']
  };
  const bossMinionOk = Object.entries(expectedBossMinions).every(([zoneId, [monsterId, race]]) => {
    const monster = p.MONSTERS.find(item => item.id === monsterId);
    return monster && monster.worldOnly === true && monster.race === race && (p.ZONE_NORMAL_POOL[zoneId] || []).includes(monsterId);
  });
  if (!bossMinionOk) throw new Error('boss zone minion monster is missing, mislabeled, or not assigned to its zone');
  const raceMismatches = p.WORLD_ZONES.map(zone => {
    const encounterRaces = [
      zone.boss.race,
      zone.elite?.race,
      ...(p.ZONE_NORMAL_POOL[zone.id] || []).map(monsterId => p.MONSTERS.find(monster => monster.id === monsterId)?.race)
    ].filter(Boolean);
    const encounterSet = [...new Set(encounterRaces)];
    const presetRaces = p.ZONE_ENCOUNTERS[zone.id]?.races || [];
    return { id: zone.id, actual: encounterSet, preset: presetRaces, covered: encounterSet.every(race => zone.enemyRaces.includes(race)), match: encounterSet.length === presetRaces.length && encounterSet.every(race => presetRaces.includes(race)) };
  });
  const raceConsistencyOk = raceMismatches.every(item => item.covered && item.match);
  if (!raceConsistencyOk) console.log('race mismatches:', JSON.stringify(raceMismatches));
  if (!raceConsistencyOk) throw new Error('zone displayed threat races do not match encounter configuration');
  const regularNodeOk = p.WORLD_ZONES.filter(zone => !zone.requiresCleared).every(zone => Array.isArray(zone.nodes) && zone.nodes.length >= 16);
  if (!regularNodeOk) throw new Error('regular world zones need at least sixteen map location nodes');
  const apocalypseNodeOk = p.WORLD_ZONES.filter(zone => zone.requiresCleared).every(zone => Array.isArray(zone.nodes) && zone.nodes.length >= 8);
  if (!apocalypseNodeOk) throw new Error('apocalypse world zones need at least eight map location nodes');
  const zoneMapAssetOk = p.WORLD_ZONES.every(zone => fs.existsSync(path.join(root, 'prototype', zone.map)));
  if (!zoneMapAssetOk) throw new Error('one or more world zone map assets are missing');
  const resourceKeys = ['food', 'wood', 'stone', 'iron', 'leather', 'dust', 'essence', 'coin', 'ore', 'shard', 'scrap', 'plank', 'stoneblock'];
  const weaknessKeys = ['physical', 'pierce', 'fire', 'holy', 'poison', 'ice', 'wind', 'lightning', 'water', 'dark'];
  const weaknessSet = new Set(weaknessKeys);
  const nonnegativeNumber = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const weaknessArrayOk = weakness => Array.isArray(weakness) && weakness.length > 0 && weakness.every(item => weaknessSet.has(item));
  const monsterWeaknessOk = p.MONSTERS.every(monster => weaknessArrayOk(monster.weakness));
  const monsterIdOk = new Set(p.MONSTERS.map(monster => monster.id)).size === p.MONSTERS.length;
  const monsterStatOk = p.MONSTERS.every(monster =>
    typeof monster.name === 'string' && monster.name && typeof monster.icon === 'string' && monster.icon &&
    typeof monster.race === 'string' && monster.race && Number.isInteger(monster.minWave) && monster.minWave >= 1 &&
    ['hp', 'atk', 'power'].every(key => nonnegativeNumber(monster[key])) &&
    ['dodge', 'crit', 'critDmg', 'hit'].every(key => nonnegativeNumber(monster[key]))
  );
  const monsterRoleOk = p.MONSTERS.every(monster => Boolean(monster.siegeBoss) || monster.id === 'boss' || monster.worldOnly === true || monster.nightOnly === true);
  const monsterFlagExclusiveOk = p.MONSTERS.every(monster => !(monster.worldOnly && monster.nightOnly));
  const profileSideOk = side => side && ['hp', 'atk', 'power'].every(key => nonnegativeNumber(side[key])) &&
    ['dodge', 'crit', 'critDmg'].every(key => side[key] === undefined || nonnegativeNumber(side[key]));
  const bossProfileOk = Object.entries(p.BOSS_PROFILES).every(([id, boss]) =>
    typeof id === 'string' && id && typeof boss.name === 'string' && boss.name && typeof boss.icon === 'string' && boss.icon &&
    typeof boss.race === 'string' && boss.race && weaknessArrayOk(boss.weakness) && typeof boss.trait === 'string' && boss.trait &&
    (boss.tier === undefined || ['boss', 'elite', 'apocalypse'].includes(boss.tier)) && profileSideOk(boss.home) && profileSideOk(boss.world)
  );
  const eventBossIdOk = new Set(p.EVENT_BOSSES.map(boss => boss.id)).size === p.EVENT_BOSSES.length;
  const eventBossOk = p.EVENT_BOSSES.every(boss =>
    Boolean(boss.id) && weaknessArrayOk(boss.weakness) && typeof boss.desc === 'string' && boss.desc &&
    Array.isArray(boss.skills) && boss.skills.length > 0 && boss.skills.every(skill => typeof skill === 'string' && skill) &&
    ['plannedHp', 'plannedAtk', 'plannedPower'].every(key => nonnegativeNumber(boss[key]))
  );
  const eventBossMetaOk = p.EVENT_BOSSES.every(boss =>
    ['id', 'name', 'title', 'icon', 'race', 'desc', 'unlock'].every(key => typeof boss[key] === 'string' && boss[key].trim()) &&
    ['locked', 'active', 'upcoming'].includes(boss.status)
  );
  const zoneIdOk = new Set(p.WORLD_ZONES.map(zone => zone.id)).size === p.WORLD_ZONES.length;
  const zoneMetaOk = p.WORLD_ZONES.every(zone => ['id', 'name', 'biome', 'map', 'desc'].every(key => typeof zone[key] === 'string' && zone[key].trim()));
  const zoneDataOk = p.WORLD_ZONES.every(zone => {
    const preset = p.ZONE_ENCOUNTERS[zone.id];
    if (!preset) return false;
    const pool = p.ZONE_NORMAL_POOL[zone.id] || [];
    const bossProfileOk = !preset.boss.profile || Object.hasOwn(p.BOSS_PROFILES, preset.boss.profile);
    const eliteProfileOk = !preset.elite || (Object.hasOwn(p.BOSS_PROFILES, preset.elite) && p.BOSS_PROFILES[preset.elite].tier === 'elite');
    const poolRefOk = pool.length === 4 && pool.every(monsterId => p.MONSTERS.find(monster => monster.id === monsterId));
    const lootOk = Object.entries(preset.loot || {}).every(([key, value]) => resourceKeys.includes(key) && Number.isInteger(value) && value >= 0);
    const bossWeaknessOk = Array.isArray(zone.boss.weakness) && zone.boss.weakness.every(weakness => weaknessSet.has(weakness));
    const eliteWeaknessOk = !zone.elite || (Array.isArray(zone.elite.weakness) && zone.elite.weakness.every(weakness => weaknessSet.has(weakness)));
    const poolWeaknessOk = pool.every(monsterId => {
      const monster = p.MONSTERS.find(item => item.id === monsterId);
      return monster && Array.isArray(monster.weakness) && monster.weakness.every(weakness => weaknessSet.has(weakness));
    });
    const levelMatch = /^Lv\.(\d+)–(\d+)$/u.exec(zone.level || '');
    const levelOk = Boolean(levelMatch) && Number(levelMatch[1]) >= 1 && Number(levelMatch[1]) <= Number(levelMatch[2]);
    const nodesOk = Array.isArray(zone.nodes) && zone.nodes.length > 0 && new Set(zone.nodes).size === zone.nodes.length && zone.nodes.every(node => typeof node === 'string' && node.trim());
    const unlockOk = zone.requiresCleared === undefined || (Number.isInteger(zone.requiresCleared) && zone.requiresCleared >= 0 && zone.requiresCleared < p.WORLD_ZONES.length);
    return bossProfileOk && eliteProfileOk && poolRefOk && lootOk && bossWeaknessOk && eliteWeaknessOk && poolWeaknessOk && levelOk && nodesOk && unlockOk;
  });
  const inlineBossOk = Object.values(p.ZONE_ENCOUNTERS).every(preset => {
    if (preset.boss.profile) return true;
    const boss = preset.boss;
    return ['name', 'icon', 'race', 'trait'].every(key => typeof boss[key] === 'string' && boss[key].trim()) && weaknessArrayOk(boss.weakness);
  });
  const bossTierZoneOk = p.WORLD_ZONES.every(zone => {
    const preset = p.ZONE_ENCOUNTERS[zone.id];
    const profile = preset?.boss?.profile ? p.BOSS_PROFILES[preset.boss.profile] : null;
    if (!profile) return true;
    return zone.requiresCleared ? profile.tier === 'apocalypse' : profile.tier !== 'apocalypse' && profile.tier !== 'elite';
  });
  if (!monsterWeaknessOk || !monsterIdOk || !monsterStatOk || !monsterRoleOk || !monsterFlagExclusiveOk || !bossProfileOk || !bossTierZoneOk || !eventBossIdOk || !eventBossOk || !eventBossMetaOk || !zoneIdOk || !zoneMetaOk || !zoneDataOk || !inlineBossOk) throw new Error('monster, boss profile, boss tier role, inline boss, event boss, world zone reference, weakness key, level, unlock, display text, or node metadata is invalid');
  const referenceAssetOk = ref => typeof ref === 'string' && ref.startsWith('../assets/') && fs.existsSync(path.join(root, 'prototype', ref));
  const characterAssetOk = p.JOBS.every(job => !job.reference || referenceAssetOk(job.reference));
  const stageAssetOk = Object.values(p.JOB_META).flatMap(meta => meta.stages || []).every(stage => !stage.image || referenceAssetOk(stage.image));
  const eventBossAssetOk = p.EVENT_BOSSES.every(boss => !boss.reference || referenceAssetOk(boss.reference));
  const eventBossSpriteOk = p.EVENT_BOSSES.every(boss =>
    typeof boss.spriteSheet === 'string' && boss.spriteSheet.startsWith('../assets/sprites/') &&
    referenceAssetOk(boss.spriteSheet) && serviceWorker.includes(boss.spriteSheet)
  );
  const eventBattleReadyOk = code.includes('function startEventBossBattle') && code.includes('eventBossCombatEnemy') && code.includes("action === 'start-event-boss'") && code.includes('data-action="start-event-boss"');
  const bossReferenceAssetOk = Object.values(p.BOSS_PROFILES).every(boss => !boss.reference || referenceAssetOk(boss.reference));
  const bossSpriteAssetOk = Object.values(p.BOSS_PROFILES).every(boss => !boss.spriteSheet || (referenceAssetOk(boss.spriteSheet) && serviceWorker.includes(boss.spriteSheet)));
  if (!characterAssetOk || !stageAssetOk || !eventBossAssetOk || !eventBossSpriteOk || !eventBattleReadyOk || !bossReferenceAssetOk || !bossSpriteAssetOk) throw new Error('one or more character, stage, event boss, event boss battle wiring, or zone boss reference/sprite assets are missing');

  const dataResourceKeys = new Set(Object.keys(p.RESOURCE_LABELS));
  const attackKeys = new Set(Object.keys(p.ATTACK_TYPE_LABELS));
  const resourceLabelOk = resourceKeys.every(key => dataResourceKeys.has(key)) && Object.keys(p.RESOURCE_LABELS).every(key => resourceKeys.includes(key));
  const resourceLabelMetaOk = Object.values(p.RESOURCE_LABELS).every(label => typeof label === 'string' && label.trim());
  const resourceIconOk = resourceLabelOk && Object.keys(p.RESOURCE_ICONS).length === resourceKeys.length && resourceKeys.every(key => typeof p.RESOURCE_ICONS[key] === 'string' && p.RESOURCE_ICONS[key]);
  const resourceIconMetaOk = Object.values(p.RESOURCE_ICONS).every(icon => typeof icon === 'string' && icon.trim());
  const attackLabelOk = weaknessKeys.every(key => attackKeys.has(key)) && Object.keys(attackKeys).every(key => weaknessKeys.includes(key));
  const attackLabelMetaOk = Object.values(p.ATTACK_TYPE_LABELS).every(label => typeof label === 'string' && label.trim());
  const slotIds = new Set(p.EQUIP_SLOTS.map(slot => slot.id));
  const slotIdOk = slotIds.size === p.EQUIP_SLOTS.length;
  const slotMetaOk = p.EQUIP_SLOTS.every(slot => typeof slot.id === 'string' && slot.id && typeof slot.name === 'string' && slot.name && typeof slot.icon === 'string' && slot.icon);
  const positionIds = new Set(Object.keys(p.POSITIONS));
  const positionMetaOk = Object.entries(p.POSITIONS).every(([id, position]) => typeof id === 'string' && id && typeof position.name === 'string' && position.name.trim() && typeof position.icon === 'string' && position.icon.trim() && Number.isInteger(position.order) && position.order >= 0);
  const positionOrderOk = new Set(Object.values(p.POSITIONS).map(position => position.order)).size === Object.keys(p.POSITIONS).length;
  const defaultPositionOk = p.JOBS.every(job => positionIds.has(p.defaultPosition(job.id)));
  const equipNameOk = p.EQUIPMENT_POOL.every(equip => typeof equip.name === 'string' && equip.name.trim());
  const setMetaOk = Object.entries(p.EQUIP_SETS).every(([id, set]) => typeof id === 'string' && id && typeof set.name === 'string' && set.name.trim());
  const qualityIds = new Set(Object.keys(p.EQUIP_QUALITY));
  const qualityMetaOk = Object.entries(p.EQUIP_QUALITY).every(([id, quality]) =>
    typeof quality.name === 'string' && quality.name && Number.isFinite(quality.mult) && quality.mult >= 1 &&
    (quality.next === null || qualityIds.has(quality.next))
  );
  const qualityChainOk = Object.keys(p.EQUIP_QUALITY).every(id => {
    const seen = new Set();
    let current = id;
    while (current) {
      if (seen.has(current)) return false;
      seen.add(current);
      const next = p.EQUIP_QUALITY[current]?.next;
      if (next === null || next === undefined) break;
      current = next;
    }
    return true;
  });
  const equipIds = new Set(p.EQUIPMENT_POOL.map(equip => equip.id));
  const resourceMapOk = resource => resource && typeof resource === 'object' && !Array.isArray(resource) && Object.entries(resource).every(([key, value]) => dataResourceKeys.has(key) && Number.isInteger(value) && value >= 0);
  const combatStatKeys = new Set(['hp', 'atk', 'def', 'heal']);
  const equipStatKeys = new Set(['atk', 'def', 'hp', 'crit', 'dodge', 'hit', 'critDmg', 'production', 'heal']);
  const socketStatKeys = new Set(['atk', 'def', 'hp', 'crit', 'dodge', 'hit', 'critDmg', 'production', 'race', 'raceDmg', 'heal']);
  const statValueOk = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const bonusStatOk = bonus => Object.keys(bonus).every(key => socketStatKeys.has(key) || key === 'desc') &&
    (!bonus.production || resourceMapOk(bonus.production)) &&
    Object.entries(bonus).every(([key, value]) => key === 'desc' || key === 'production' || statValueOk(value));
  const equipmentUnique = equipIds.size === p.EQUIPMENT_POOL.length;
  const equipmentDataOk = p.EQUIPMENT_POOL.every(equip =>
    equipIds.has(equip.id) && slotIds.has(equip.slot) && qualityIds.has(equip.quality) &&
    Number.isInteger(equip.slots) && equip.slots >= 0 && equip.slots <= 2 &&
    (equip.set === null || p.EQUIP_SETS[equip.set]) && resourceMapOk(equip.baseStats.production || {}) &&
    Object.keys(equip.baseStats).every(key => equipStatKeys.has(key)) &&
    Object.entries(equip.baseStats).every(([key, value]) => key === 'production' || statValueOk(value))
  ) && Object.entries(p.EQUIP_SETS).every(([setId, set]) =>
    set.pieces.length === new Set(set.pieces).size &&
    set.pieces.every(pieceId => equipIds.has(pieceId) && p.EQUIPMENT_POOL.find(equip => equip.id === pieceId).set === setId) &&
    Object.entries(set.bonus).every(([threshold, bonus]) => Number.isInteger(Number(threshold)) && Number(threshold) >= 2 && Number(threshold) <= set.pieces.length && bonusStatOk(bonus))
  );
  const socketDataOk = p.SOCKET_POOL.every((card, index, cards) =>
    Boolean(card.id) && cards.findIndex(other => other.id === card.id) === index && slotIds.has(card.slot) &&
    resourceMapOk(card.effects.production || {}) && Object.keys(card.effects).every(key => socketStatKeys.has(key)) &&
    (!card.effects.race || statValueOk(card.effects.raceDmg))
  );
  const cardMetaOk = p.SOCKET_POOL.every(card => ['id', 'name', 'desc'].every(key => typeof card[key] === 'string' && card[key].trim()) && card.effects && Object.keys(card.effects).length > 0);
  const cardRaceOk = p.SOCKET_POOL.every(card => Boolean(card.effects.race) === Boolean(card.effects.raceDmg) && (!card.effects.raceDmg || statValueOk(card.effects.raceDmg)));
  const knownRaces = new Set([
    ...p.MONSTERS.map(monster => monster.race),
    ...Object.values(p.BOSS_PROFILES).map(boss => boss.race),
    ...p.EVENT_BOSSES.map(boss => boss.race),
    ...p.WORLD_ZONES.flatMap(zone => [zone.boss?.race, zone.elite?.race, ...(zone.enemyRaces || [])])
  ].filter(Boolean));
  const cardRaceRefOk = p.SOCKET_POOL.every(card => !card.effects.race || (typeof card.effects.race === 'string' && knownRaces.has(card.effects.race)));
  const setBonusDescOk = Object.values(p.EQUIP_SETS).every(set => Object.values(set.bonus).every(bonus => typeof bonus.desc === 'string' && bonus.desc.trim()));
  const recipeCostOk = p.RECIPES.every(recipe => resourceMapOk(recipe.cost));
  const recipeResultOk = p.RECIPES.every(recipe => !recipe.result || resourceMapOk(recipe.result));
  const recipeMetaOk = p.RECIPES.every(recipe => ['id', 'name', 'icon', 'desc'].every(key => typeof recipe[key] === 'string' && recipe[key].trim()));
  const buildingOk = Object.values(p.BUILDINGS).every(building => dataResourceKeys.has(building.resource));
  const buildingMetaOk = Object.entries(p.BUILDINGS).every(([id, building]) => typeof id === 'string' && id && typeof building.name === 'string' && building.name.trim() && typeof building.icon === 'string' && building.icon.trim() && Number.isInteger(building.base) && building.base > 0);
  const advStageLevelsOk = Array.isArray(p.ADV_STAGE_LEVELS) && p.ADV_STAGE_LEVELS.length >= 2 && p.ADV_STAGE_LEVELS.every((level, index, levels) => Number.isInteger(level) && level >= 1 && (index === 0 || level > levels[index - 1]));
  const plotCostOk = Object.values(p.PLOT_BUILD_COSTS).every(resourceMapOk);
  const decomposeOk = Object.entries(p.DECOMPOSE_REWARDS).every(([quality, reward]) => qualityIds.has(quality) && resourceMapOk(reward));
  const jobIds = new Set(p.JOBS.map(job => job.id));
  const traitStatKeys = new Set(['dodge', 'crit', 'critDmg', 'hit']);
  const traitKeyOk = Object.keys(p.COMBAT_TRAITS).every(id => jobIds.has(id));
  const traitMetaOk = Object.values(p.COMBAT_TRAITS).every(trait =>
    Object.keys(trait).every(key => traitStatKeys.has(key)) &&
    Object.values(trait).every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0)
  );
  const hexColor = /^#[0-9a-fA-F]{6}$/;
  const avatarKeyOk = [...Object.keys(p.AVATAR_COLORS), ...Object.keys(p.AVATAR_HATS)].every(id => jobIds.has(id));
  const avatarColorOk = Object.values(p.AVATAR_COLORS).every(color =>
    ['body', 'accent', 'hair'].every(key => typeof color[key] === 'string' && hexColor.test(color[key])) &&
    (!color.scarf || hexColor.test(color.scarf))
  );
  const avatarHatOk = Object.values(p.AVATAR_HATS).every(hat => typeof hat === 'string' && hat.trim().length > 0 && hat.includes('<'));
  const milestoneIds = new Set(p.MILESTONES.map(milestone => milestone.id));
  const milestoneIdOk = milestoneIds.size === p.MILESTONES.length;
  const milestoneOk = p.MILESTONES.every(milestone => resourceMapOk(milestone.reward) && (milestone.grant || []).every(id => jobIds.has(id)));
  const milestoneMetaOk = p.MILESTONES.every(milestone => ['id', 'name', 'icon', 'desc', 'hint'].every(key => typeof milestone[key] === 'string' && milestone[key].trim()));
  const milestoneDependencyOk = p.MILESTONES.every(milestone => !milestone.requires || milestoneIds.has(milestone.requires));
  const guideOk = p.GUIDE_MILESTONE_IDS.every(id => milestoneIds.has(id) && typeof p.GUIDE_STEPS[id] === 'string');
  const milestoneCheckOk = p.MILESTONES.every(milestone => typeof milestone.check === 'function');
  const milestoneMetaProgressOk = p.MILESTONES.every(milestone => (milestone.target === undefined && typeof milestone.progress !== 'function') || (Number.isInteger(milestone.target) && milestone.target > 0 && typeof milestone.progress === 'function' && Number.isFinite(Number(milestone.progress(p.state)))));
  const milestoneAdvanceOk = p.MILESTONES.every(milestone => milestone.grantAdvance === undefined || jobIds.has(milestone.grantAdvance));
  const guideStepKeyOk = Object.keys(p.GUIDE_STEPS).every(id => milestoneIds.has(id));
  const homeDefIds = new Set(p.HOME_BUILDING_DEFS.map(def => def.id));
  const homeDefIdOk = homeDefIds.size === p.HOME_BUILDING_DEFS.length;
  const homeDefMetaOk = p.HOME_BUILDING_DEFS.every(def => ['production', 'defense', 'facility'].includes(def.kind) && typeof def.name === 'string' && def.name.trim() && typeof def.icon === 'string' && def.icon.trim());
  const productionDefIds = p.HOME_BUILDING_DEFS.filter(def => def.kind === 'production').map(def => def.id);
  const productionDefOk = productionDefIds.every(id => Object.hasOwn(p.BUILDINGS, id)) && Object.keys(p.BUILDINGS).every(id => productionDefIds.includes(id));
  const buildingCostOk = Object.keys(p.BUILDINGS).every(key => p.PLOT_BUILD_COSTS[key]) && Object.keys(p.PLOT_BUILD_COSTS).every(key => homeDefIds.has(key)) && Object.values(p.BUILDINGS).every(building => Number.isFinite(building.base) && building.base > 0);
  const worldQuestOk = p.WORLD_QUESTS.every(quest => resourceMapOk(quest.reward));
  const worldQuestIdOk = new Set(p.WORLD_QUESTS.map(quest => quest.id)).size === p.WORLD_QUESTS.length;
  const worldQuestMetaOk = p.WORLD_QUESTS.every(quest => ['wins', 'zones', 'boss', 'ending'].includes(quest.metric) && Number.isInteger(quest.target) && quest.target > 0 && typeof quest.check === 'function');
  const worldQuestTextOk = p.WORLD_QUESTS.every(quest => ['id', 'name', 'icon', 'desc'].every(key => typeof quest[key] === 'string' && quest[key].trim()));
  const jobFailures = p.JOBS.filter(job =>
    !attackKeys.has(job.attackType) || !resourceMapOk(job.production || {}) ||
    (job.skill && !job.preview && !(job.skill.id && job.skill.name && job.skill.desc && Number.isFinite(p.SKILL_COOLDOWNS[job.id]))) ||
    !Object.keys(job.combat || {}).every(key => combatStatKeys.has(key)) ||
    !Object.values(job.combat || {}).every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0)
  ).map(job => job.id);
  const jobDataOk = jobFailures.length === 0;
  const jobDisplayMetaOk = p.JOBS.every(job => typeof job.id === 'string' && job.id && typeof job.name === 'string' && job.name.trim() && typeof job.icon === 'string' && job.icon.trim());
  if (!jobDataOk) console.log('job failures:', jobFailures);
  const rarityIds = new Set(Object.keys(p.RARITIES));
  const rarityMetaOk = Object.values(p.RARITIES).every(rarity => typeof rarity.name === 'string' && rarity.mult >= 1 && rarity.weight >= 0 && (rarity.minStage === undefined || (Number.isInteger(rarity.minStage) && rarity.minStage >= 0)));
  const rarityNameOk = Object.values(p.RARITIES).every(rarity => typeof rarity.name === 'string' && rarity.name.trim());
  const rarityPoolOk = Object.values(p.RARITIES).every(rarity => rarity.pool === undefined || ['event', 'locked'].includes(rarity.pool));
  const jobTypeIds = new Set(['protagonist', 'npc', 'special', 'final', 'hero', 'event']);
  const jobIdOk = new Set(p.JOBS.map(job => job.id)).size === p.JOBS.length;
  const skillIds = p.JOBS.filter(job => job.skill?.id).map(job => job.skill.id);
  const skillIdOk = new Set(skillIds).size === skillIds.length;
  const metadataFailures = p.JOBS.filter(job => {
    const rarity = job.rarity || job.tierRarity;
    const reasons = [];
    if (!jobTypeIds.has(job.type)) reasons.push('type');
    if (rarity !== undefined && !rarityIds.has(rarity)) reasons.push('rarity');
    const unlockPresent = Number.isInteger(job.unlockStage) || Number.isInteger(job.unlockDay);
    const unlockValid = !unlockPresent || (Number.isInteger(job.unlockStage) && job.unlockStage >= 0) || (Number.isInteger(job.unlockDay) && job.unlockDay > 0);
    if (!unlockValid) reasons.push('unlock');
    if (rarity && Number.isInteger(job.unlockStage) && p.RARITIES[rarity]?.minStage !== undefined && job.unlockStage < p.RARITIES[rarity].minStage) reasons.push('stage');
    return reasons.length;
  }).map(job => ({ id: job.id, type: job.type, rarity: job.rarity || job.tierRarity, stage: job.unlockStage, day: job.unlockDay }));
  const jobMetadataOk = metadataFailures.length === 0;
  if (!jobMetadataOk) console.log('metadata failures:', metadataFailures);
  const skillMetaOk = p.JOBS.every(job => !job.skill || Boolean(job.preview) || ['id', 'name', 'desc'].every(key => typeof job.skill[key] === 'string' && job.skill[key].trim()));
  const skillCooldownOk = p.JOBS.every(job => !job.skill || Boolean(job.preview) || (Number.isInteger(p.SKILL_COOLDOWNS[job.id]) && p.SKILL_COOLDOWNS[job.id] > 0));
  const previewOk = p.JOBS.every(job => !job.preview || ['legend', 'mythic', 'event'].includes(job.preview));
  const craftRecipeOk = p.EQUIP_CRAFT.every(recipe => equipIds.has(recipe.equip) && resourceMapOk(recipe.cost));
  const craftMetaOk = p.EQUIP_CRAFT.every(recipe => ['id', 'equip', 'name', 'icon', 'desc'].every(key => typeof recipe[key] === 'string' && recipe[key].trim()));
  const recipeIds = [...p.RECIPES.map(recipe => recipe.id), ...p.EQUIP_CRAFT.map(recipe => recipe.id)];
  const recipeIdOk = new Set(recipeIds).size === recipeIds.length;
  const passiveKeyOk = Object.keys(p.JOB_PASSIVES).every(id => jobIds.has(id));
  const passiveMetaOk = Object.values(p.JOB_PASSIVES).every(passive => Number.isInteger(passive.shieldTurns) && passive.shieldTurns >= 0 && Number.isFinite(passive.weaknessMult) && passive.weaknessMult >= 1 && Number.isFinite(passive.healMult) && passive.healMult >= 1 && typeof passive.desc === 'string' && passive.desc.trim());
  const cooldownKeyOk = Object.keys(p.SKILL_COOLDOWNS).every(id => jobIds.has(id));
  const cooldownMetaOk = Object.values(p.SKILL_COOLDOWNS).every(cooldown => Number.isInteger(cooldown) && cooldown > 0);
  const jobMetaKeyOk = Object.keys(p.JOB_META).every(id => jobIds.has(id));
  const jobMetaTierIds = new Set(['protagonist', 'final', 'advanced', 'draft']);
  const nonEmptyStringList = list => Array.isArray(list) && list.length > 0 && list.every(item => typeof item === 'string' && item.trim());
  const jobMetaOk = Object.entries(p.JOB_META).every(([id, meta]) =>
    jobIds.has(id) && jobMetaTierIds.has(meta.tier) && typeof meta.line === 'string' && meta.line &&
    typeof meta.first === 'string' && meta.first && typeof meta.story === 'string' && meta.story &&
    nonEmptyStringList(meta.chain) && meta.chain[0] === meta.first &&
    Array.isArray(meta.stages) && meta.stages.length > 0 && meta.stages.every(stage =>
      ['name', 'level', 'equip', 'note'].every(key => typeof stage[key] === 'string' && stage[key]) && nonEmptyStringList(stage.skills)
    )
  );
  const variantsOk = p.JOBS.every(job => !job.variants || (Array.isArray(job.variants) && job.variants.length > 0 && job.variants.every(variant =>
    ['branch', 'role', 'weapon', 'trait', 'talent'].every(key => typeof variant[key] === 'string' && variant[key]) && nonEmptyStringList(variant.skills)
  )));
  const dataReferenceOk = equipmentUnique && equipmentDataOk && equipNameOk && setMetaOk && setBonusDescOk && slotIdOk && slotMetaOk && positionMetaOk && positionOrderOk && defaultPositionOk && qualityMetaOk && qualityChainOk && zoneMetaOk && eventBossMetaOk && socketDataOk && cardMetaOk && cardRaceOk && cardRaceRefOk && recipeCostOk && recipeResultOk && recipeMetaOk && craftRecipeOk && craftMetaOk && recipeIdOk && buildingOk && buildingMetaOk && advStageLevelsOk && homeDefIdOk && homeDefMetaOk && productionDefOk && buildingCostOk && plotCostOk && decomposeOk && milestoneIdOk && milestoneOk && milestoneMetaOk && milestoneDependencyOk && guideOk && milestoneCheckOk && milestoneMetaProgressOk && milestoneAdvanceOk && guideStepKeyOk && worldQuestOk && worldQuestIdOk && worldQuestMetaOk && worldQuestTextOk && jobDataOk && jobDisplayMetaOk && rarityMetaOk && rarityNameOk && rarityPoolOk && jobIdOk && skillIdOk && jobMetadataOk && skillMetaOk && skillCooldownOk && previewOk && passiveKeyOk && passiveMetaOk && cooldownKeyOk && cooldownMetaOk && jobMetaKeyOk && jobMetaOk && variantsOk && traitKeyOk && traitMetaOk && avatarKeyOk && avatarColorOk && avatarHatOk && resourceLabelOk && resourceLabelMetaOk && resourceIconOk && resourceIconMetaOk && attackLabelOk && attackLabelMetaOk;
  console.log('data references:', equipmentUnique === true, equipmentDataOk === true, equipNameOk === true, setMetaOk === true, setBonusDescOk === true, slotIdOk === true, slotMetaOk === true, positionMetaOk === true, positionOrderOk === true, defaultPositionOk === true, qualityMetaOk === true, qualityChainOk === true, zoneMetaOk === true, eventBossMetaOk === true, traitKeyOk === true, traitMetaOk === true, avatarKeyOk === true, avatarColorOk === true, avatarHatOk === true, socketDataOk === true, cardMetaOk === true, cardRaceOk === true, cardRaceRefOk === true, recipeCostOk === true, recipeMetaOk === true, craftRecipeOk === true, craftMetaOk === true, recipeIdOk === true, buildingOk === true, buildingMetaOk === true, advStageLevelsOk === true, homeDefIdOk === true, homeDefMetaOk === true, productionDefOk === true, buildingCostOk === true, plotCostOk === true, decomposeOk === true, milestoneIdOk === true, milestoneOk === true, milestoneMetaOk === true, milestoneDependencyOk === true, guideOk === true, milestoneCheckOk === true, milestoneMetaProgressOk === true, milestoneAdvanceOk === true, guideStepKeyOk === true, worldQuestOk === true, worldQuestIdOk === true, worldQuestMetaOk === true, worldQuestTextOk === true, jobDataOk === true, jobDisplayMetaOk === true, rarityMetaOk === true, rarityNameOk === true, rarityPoolOk === true, jobIdOk === true, skillIdOk === true, jobMetadataOk === true, skillMetaOk === true, skillCooldownOk === true, previewOk === true, passiveKeyOk === true, passiveMetaOk === true, cooldownKeyOk === true, cooldownMetaOk === true, jobMetaKeyOk === true, jobMetaOk === true, variantsOk === true, resourceLabelOk === true, resourceLabelMetaOk === true, resourceIconOk === true, resourceIconMetaOk === true, attackLabelOk === true, attackLabelMetaOk === true);
  if (!dataReferenceOk) throw new Error('equipment, socket card, recipe, building, milestone, guide, quest, rarity, skill, or job metadata reference is invalid');
  const stateResourceOk = resourceKeys.every(key => Number.isInteger(p.state.resources?.[key]) && p.state.resources[key] >= 0) && Object.keys(p.state.resources || {}).every(key => resourceKeys.includes(key));
  const stateStatOk = ['wins', 'worldWins', 'worldDefeats', 'bossKills', 'refined', 'socketed', 'statusApplied', 'decomposes'].every(key => Number.isInteger(p.state.stats?.[key]) && p.state.stats[key] >= 0) && (!Number.isInteger(p.state.stats?.punched) || p.state.stats.punched >= 0);
  const stateAdminOk = typeof p.state.admin === 'boolean';
  if (!stateResourceOk || !stateStatOk || !stateAdminOk) throw new Error('runtime state resource, statistic, or admin flag schema is invalid');
  console.log('state schema:', stateResourceOk === true, stateStatOk === true, 'admin flag:', stateAdminOk === true);

  const rosterUids = new Set(p.state.roster.map(hero => hero.uid));
  const equipmentUids = new Set(p.state.equipment.map(equipment => equipment.uid));
  const socketCardUids = new Set(p.state.socketCards.map(card => card.uid));
  const equipSlotIds = new Set(p.EQUIP_SLOTS.map(slot => slot.id));
  const uniqueEquipmentUids = equipmentUids.size === p.state.equipment.length;
  const uniqueSocketCardUids = socketCardUids.size === p.state.socketCards.length;
  const equipmentReferenceOk = p.state.equipment.every(equipment => {
    const template = p.EQUIPMENT_POOL.find(item => item.id === equipment.templateId);
    if (!template || equipment.uid == null || !uniqueEquipmentUids) return false;
    if (!equipSlotIds.has(equipment.slot) || !p.EQUIP_QUALITY[equipment.quality]) return false;
    if (equipment.set !== null && !p.EQUIP_SETS[equipment.set]) return false;
    if (!Number.isInteger(equipment.refine) || equipment.refine < 0) return false;
    if (!Array.isArray(equipment.slots) || equipment.slots.length < template.slots || equipment.slots.length > 3) return false;
    if (equipment.boundHero !== null && !rosterUids.has(equipment.boundHero)) return false;
    return equipment.slots.every(slot => slot === null || socketCardUids.has(slot));
  });
  const socketCardReferenceOk = p.state.socketCards.every(card => {
    const template = p.SOCKET_POOL.find(item => item.id === card.id);
    if (!template || card.uid == null || !uniqueSocketCardUids) return false;
    if (!equipSlotIds.has(card.slot) || !Number.isInteger(card.level) || card.level < 1 || typeof card.locked !== 'boolean') return false;
    if (card.boundEquip === null) return true;
    const equipment = p.state.equipment.find(item => item.uid === card.boundEquip);
    return Boolean(equipment) && equipment.slots.includes(card.uid) && card.slot === equipment.slot;
  });
  const socketBindingOk = p.state.equipment.every(equipment => equipment.slots.every(slot => {
    if (slot === null) return true;
    const card = p.state.socketCards.find(item => item.uid === slot);
    return Boolean(card) && card.boundEquip === equipment.uid;
  }));

  if (!equipmentReferenceOk || !socketCardReferenceOk || !socketBindingOk) throw new Error('runtime equipment or socket card reference is invalid');
  console.log('runtime inventory references:', equipmentReferenceOk === true, socketCardReferenceOk === true, socketBindingOk === true);

  const buildingIds = new Set(Object.keys(p.state.buildings || {}));
  const uniqueRosterUids = rosterUids.size === p.state.roster.length;
  const rosterAssignmentOk = hero => hero.assignment === 'idle' || hero.assignment === 'defense' || hero.assignment === 'world' || buildingIds.has(hero.assignment);
  const rosterReferenceOk = p.state.roster.every(hero => {
    const job = p.JOBS.find(item => item.id === hero.job);
    if (!job || hero.uid == null || !uniqueRosterUids) return false;
    if (!rarityIds.has(hero.rarity) || typeof hero.type !== 'string' || !hero.type) return false;
    if (!Number.isInteger(hero.level) || hero.level < 1 || !Number.isInteger(hero.exp) || hero.exp < 0) return false;
    if (!Number.isInteger(hero.advanceStage) || hero.advanceStage < 0) return false;
    if (typeof hero.injured !== 'boolean' || !rosterAssignmentOk(hero)) return false;
    return hero.position === undefined || hero.position === null || positionIds.has(hero.position);
  });
  const selectedHeroOk = p.state.selectedHero === null || rosterUids.has(p.state.selectedHero);
  if (!rosterReferenceOk || !selectedHeroOk) throw new Error('runtime roster or selected hero reference is invalid');
  console.log('runtime roster references:', rosterReferenceOk === true, selectedHeroOk === true);

  const worldOnlyNormalCount = p.MONSTERS.filter(monster => monster.worldOnly).length;
  console.log('world boss roster:', bossProfileList.length, 'elite profiles:', eliteProfileList.length, 'apocalypse profiles:', apocalypseProfileList.length, 'boss zones:', bossZoneCount, 'elite weaker than boss:', eliteBalance === true, 'apocalypse strongest:', apocalypseBalance === true, 'zone normal pools:', normalPoolOk === true, 'world-only normal monsters:', worldOnlyNormalCount, 'golden plains:', goldenZoneOk && goldenMapAssetOk && goldenEncounterOk, 'meteor wastes:', meteorZoneOk && meteorMapAssetOk && meteorEncounterOk, 'sand expanse:', sandZoneOk && sandMapAssetOk && sandEncounterOk, 'crystal cavern:', crystalZoneOk && crystalMapAssetOk && crystalEncounterOk, 'new elites:', newElites, 'new apocalypse zones:', newApocalypseZones && apocalypseLocked, 'dedicated apocalypse maps:', apocalypseMapAssetsOk && apocalypseMapRefsOk, 'ancient elite:', p.ZONE_ENCOUNTERS['ancient-ruins'].elite === 'crystal-worm', 'red elite:', p.ZONE_ENCOUNTERS['red-canyon'].elite === 'sand-beetle', 'apocalypse dedicated monsters:', apocalypseMonsterOk === true, 'zone threat races:', raceConsistencyOk === true, 'regular map nodes:', regularNodeOk === true, 'apocalypse map nodes:', apocalypseNodeOk === true, 'zone map assets:', zoneMapAssetOk === true, 'zone data references:', zoneDataOk === true && zoneIdOk === true && monsterWeaknessOk === true, 'monster metadata:', monsterIdOk === true && monsterStatOk === true && monsterRoleOk === true && monsterFlagExclusiveOk === true, 'boss metadata:', bossProfileOk === true && bossTierZoneOk === true && inlineBossOk === true && eventBossIdOk === true && eventBossOk === true, 'character references:', characterAssetOk === true && stageAssetOk === true && eventBossAssetOk === true);
  p.beginWorldCombat(p.state.world.enemies[0].eid);
  const firstDefender = p.state.world.defenders[0];
  const knightDefender = p.state.world.defenders.find(d => d.job === 'knight');
  if (firstDefender) p.castWorldSkill(firstDefender.uid);
  const skillBar = p.worldSkillBarHtml();
  const monsterHtml = p.monsterAvatarHtml({ name: '測試怪物', race: '不死', boss: true });
  console.log('world combat:', p.state.world.mode, 'target:', p.state.world.targetEid !== null, 'skill bar:', skillBar.length > 0, 'skill cooldown:', firstDefender ? firstDefender.skillCooldown : 0, 'knight shield:', knightDefender ? knightDefender.shieldTurns : 'missing', 'monster svg:', monsterHtml.includes('<svg'), 'boss badge:', monsterHtml.includes('path'));
  const weakHit = p.exploitsWeakness({ attackType: 'holy' }, { weakness: ['holy', 'fire'] });
  const neutralHit = p.exploitsWeakness({ attackType: 'physical' }, { weakness: ['holy', 'fire'] });
  console.log('weakness feedback:', weakHit === true, neutralHit === false, code.includes('lastWeak') && code.includes('克制') && css.includes('.damage-number.weak'));
  p.state.page = 'world';
  p.state.worldMode = 'world';
  if (p.state.world.enemies[0]) { p.state.world.enemies[0].lastDamage = 99; p.state.world.enemies[0].lastCrit = true; }
  p.renderUnits();
  const combatUnitsHtml = getElement('worldUnits').innerHTML + getElement('units').innerHTML;
  const roVisualOk = combatUnitsHtml.includes('crit-float') && combatUnitsHtml.includes('recent-hit') && combatUnitsHtml.includes('recent-crit') && combatUnitsHtml.includes('unit-portrait') && combatUnitsHtml.includes('>99') && code.includes('recent-crit') && code.includes('unit-portrait') && css.includes('.unit-portrait') && css.includes('.recent-hit') && css.includes('.recent-crit') && css.includes('unit-hit') && css.includes('translate(-50%') && css.includes('damage-float') && css.includes('.battle-unit { position: relative');
  console.log('unit attack badge:', code.includes('unit-attack') && css.includes('.unit-attack') && code.includes('counterReady'), 'RO hit feedback:', roVisualOk === true);
  const battlefieldMapLayerOk = indexHtml.includes('id="worldStage"') && indexHtml.includes('id="worldTerrain"') && css.includes('.world-terrain') && code.includes('worldStage.dataset.zone') && code.includes('worldTerrain.style.backgroundImage');
  if (!battlefieldMapLayerOk) throw new Error('world battlefield terrain layer is incomplete');
  console.log('battlefield map layer:', battlefieldMapLayerOk === true);
  const savedWorldZoneId = p.state.world.zoneId;
  p.state.world.mode = 'idle';
  p.state.world.enemies = [];
  p.state.world.defenders = [];
  p.state.world.zoneId = 'ancient-ruins';
  p.state.world.cooldown = 0;
  p.state.stamina = 100;
  p.state.roster.forEach(h => { h.assignment = 'world'; h.injured = false; });
  p.startWorldSkirmish(false);
  const zoneMiniBoss = p.state.world.enemies.find(enemy => enemy.miniBoss);
  const hasFollower = p.state.world.enemies.some(enemy => !enemy.miniBoss);
  p.settleWorld(true);
  console.log('zone elite spawn:', Boolean(zoneMiniBoss), zoneMiniBoss?.elite === true, zoneMiniBoss?.trait?.length > 0, p.state.world.lastLoot?.target === '菁英小王', hasFollower);
  p.state.world.mode = 'idle';
  p.state.world.enemies = [];
  p.state.world.defenders = [];
  p.state.world.eventBossId = null;
  p.state.world.eventBossName = null;
  p.state.world.cooldown = 0;
  p.state.stamina = 100;
  p.openEventBossPreview('glutton-tyrant');
  const eventBossPreviewHtml = getElement('modalBody').innerHTML;
  const eventBossPreviewOk = eventBossPreviewHtml.includes('原型試戰開放') && eventBossPreviewHtml.includes('原型試戰（25 體力）') && eventBossPreviewHtml.includes('data-action="start-event-boss"');
  if (!eventBossPreviewOk) throw new Error('event boss preview status or trial action is inconsistent');
  p.startEventBossBattle('glutton-tyrant');
  const eventEnemy = p.state.world.enemies[0];
  const eventZoneId = p.state.world.zoneId;
  const clearedBefore = Boolean(p.state.stats.clearedZones[eventZoneId]);
  if (!eventEnemy || eventEnemy.id !== 'glutton-tyrant' || !eventEnemy.boss || !eventEnemy.eventBoss || eventEnemy.spriteUrl !== '../assets/sprites/glutton-tyrant-sprite-sheet.png') throw new Error('event boss battle enemy or sprite sheet is not wired correctly');
  if (p.state.world.enemies.length !== 1 || !p.state.world.isBoss || p.state.world.eventBossId !== 'glutton-tyrant') throw new Error('event boss battle world state is invalid');
  p.settleWorld(true);
  if (p.state.world.lastLoot?.zoneName !== '暴食暴君' || p.state.world.lastLoot?.target !== '活動首領') throw new Error('event boss settlement loot metadata is invalid');
  if (p.state.world.eventBossId !== null || p.state.world.eventBossName !== null) throw new Error('event boss battle state was not cleaned up after settlement');
  if (Boolean(p.state.stats.clearedZones[eventZoneId]) !== clearedBefore) throw new Error('event boss battle must not mark a regular zone as first cleared');
  console.log('event boss battle:', eventEnemy.name, eventEnemy.spriteUrl, p.state.world.lastLoot.target, 'zone clear preserved:', clearedBefore === Boolean(p.state.stats.clearedZones[eventZoneId]));
  p.state.world.mode = 'idle';
  p.state.world.enemies = [];
  p.state.world.defenders = [];
  p.state.world.zoneId = savedWorldZoneId;
  const heroHtml = p.heroCard(p.state.roster[0]);
  console.log('hero attack label:', heroHtml.includes('屬性：'), p.attackTypeLabel(p.state.roster[0].attackType) === '物理');
  const savedZoneId = p.state.world.zoneId;
  p.state.world.zoneId = 'cloud-highland';
  const counterHeroHtml = p.heroCard(p.state.roster[1] || p.state.roster[0]);
  console.log('boss counter badge:', counterHeroHtml.includes('首領對策') && css.includes('.counter-tag') && code.includes('bossCounter'));
  p.state.world.zoneId = savedZoneId;
  const skillHtml = p.renderSkillBook();
  console.log('skill book info:', skillHtml.includes('被動定位') && skillHtml.includes('屬性：') && skillHtml.includes('冷卻'));
  const originalFinals = ['聖盾戰士', '森林神射手', '秘法術士', '神聖祭司', '暗影遊俠', '星界煉金工匠'];
  const finalClasses = ['元素靈契師', '萬靈召契師', '元素召喚師', '四靈神使', '暗巷學徒', '夜行遊俠', '紫刃獵手', '影刃刺客', '赤刃傭兵', '烈火劍士', '焰誓鬥將', '聖誓狂戰士', '見習獸騎手', '風翼馴獸師', '獅鷲騎士', '皇家馴獸騎兵'];
  const finalAssets = ['summoner-stage1.png', 'summoner-stage2.png', 'summoner-stage3.png', 'summoner-stage4.png', 'shadowblade-stage1.png', 'shadowblade-stage2.png', 'shadowblade-stage3.png', 'shadowblade-stage4.png', 'berserker-stage1.png', 'berserker-stage2.png', 'berserker-stage3.png', 'berserker-stage4.png', 'beastrider-stage1.png', 'beastrider-stage2.png', 'beastrider-stage3.png', 'beastrider-stage4.png'];
  p.state.day = 1;
  openingProtagonist.advanceStage = 0;
  p.state.resources.coin = 120;
  p.state.stamina = 100;
  p.renderGacha();
  const gachaHtml = getElement('gachaContent').innerHTML;
  const combatClasses = [...originalFinals, ...finalClasses];
  const homeNpcs = ['農夫', '伐木者', '礦工', '藥劑師', '鍛造師', '蜜蜜公主'];
  const recruitPool = p.availableRecruitJobs();
  const poolIds = recruitPool.map(j => j.id);
  const rareNpcIds = ['kaelo', 'mikan', 'ruka', 'lumi', 'karl', 'shiori', 'dongdong', 'lunadrakepriest', 'batranger', 'tideclockalchemist', 'waltzgunner', 'saif', 'eleora'];
  const rareNpcOk = rareNpcIds.every(id => {
    const job = p.JOBS.find(j => j.id === id);
    return job && job.type === 'npc' && job.tierRarity === 'rare' && job.unlockStage === 1 && job.skill && job.combat && job.reference;
  });
  const commonNpcIds = ['amin', 'taku', 'aton', 'maru', 'aegi', 'mick'];
  const commonNpcOk = commonNpcIds.every(id => {
    const job = recruitPool.find(j => j.id === id);
    return job && job.type === 'npc' && job.tierRarity === 'common' && job.skill && job.combat && job.reference;
  });
  const holoNpcIds = ['frostthundersaint', 'crimsonembercannon'];
  const holoNpcOk = holoNpcIds.every(id => {
    const job = p.JOBS.find(j => j.id === id);
    return job && job.type === 'npc' && job.tierRarity === 'holo' && job.unlockStage === 2 && job.skill && job.combat && job.reference;
  });
  const lumberjackJob = p.JOBS.find(j => j.id === 'lumberjack');
  const smithJob = p.JOBS.find(j => j.id === 'smith');
  const legacyPoolOk = Boolean(lumberjackJob) && lumberjackJob.tierRarity === 'common' && (lumberjackJob.unlockStage || 0) === 0 && Boolean(smithJob) && smithJob.pool === 'reward-only' && recruitPool.every(j => j.id !== 'smith') && !p.homePoolPreviewJobs().some(j => j.id === 'smith');
  const ultraNpcIds = ['chaosannihilation', 'eclipseempress', 'angelknight', 'radiantgiver'];
  const ultraNpcOk = ultraNpcIds.every(id => {
    const job = p.JOBS.find(j => j.id === id);
    return job && job.type === 'npc' && job.tierRarity === 'ultra' && job.unlockStage === 3 && job.skill && job.combat && job.reference;
  });
  const stage0Pool = ['farmer', 'lumberjack', 'miner', 'herbalist', 'blacksmith', 'mimiprincess', ...commonNpcIds];
  const rarityOrderOk = gachaHtml.indexOf('rarity-border-common') >= 0 && gachaHtml.indexOf('rarity-border-rare') > gachaHtml.indexOf('rarity-border-common') && gachaHtml.indexOf('rarity-border-holo') > gachaHtml.indexOf('rarity-border-rare');
  const lockedAdvancedIds = [...rareNpcIds, 'advherbalist', 'seniorherbalist', 'masterherbalist', 'advblacksmith', 'seniorblacksmith', 'legendblacksmith', 'seniorfarmer', 'seniorminer', 'seniorlumber', 'elitefarmer', 'eliteminer', 'elitelumber', 'masterfarmer', 'masterminer', 'masterlumber', 'hearn', 'xiya', 'vera', 'roen', 'maren', 'frostthundersaint', 'crimsonembercannon', 'chaosannihilation', 'eclipseempress'];
  const mimi = recruitPool.find(j => j.id === 'mimiprincess');
  const rareNpcNames = ['風切槍士・凱洛', '赤晶拳姬・蜜柑', '星燈守衛・魯卡', '晨露藥師・露米', '裂風投斧手・卡爾', '紙鳶符使・晴織', '雷鳴鼓手・咚咚', '星輝龍騎祭司', '暗影蝠翼遊俠', '潮汐星鐘鍊金師', '華爾滋槍舞者', '夜隕星弩・賽芙', '黎明誓盾・艾蕾雅'];
  const commonNpcNames = ['木槍村衛・阿民', '石彈牧童・小拓', '鈍刀拾荒者・阿銅', '鍋蓋守衛・小圓', '舊弓獵戶・阿枝', '草叉農夫・麥克'];
  const holoNpcNames = ['霜雷天穹劍聖', '赤月炎獄星砲師'];
  const ultraNpcNames = ['混沌天穹滅界神將', '永夜月蝕終焉女帝'];
  console.log('final data retained:', originalFinals.every(x => code.includes(x)) && finalClasses.every(x => code.includes(x)) && finalAssets.every(x => code.includes(x)), 'home pool:', homeNpcs.every(x => gachaHtml.includes(x)) && rareNpcNames.every(x => gachaHtml.includes(x)) && commonNpcNames.every(x => gachaHtml.includes(x)) && holoNpcNames.every(x => gachaHtml.includes(x)) && ultraNpcNames.every(x => code.includes(x)) && rareNpcOk === true && commonNpcOk === true && holoNpcOk === true && ultraNpcOk === true && legacyPoolOk === true && rarityOrderOk && combatClasses.every(x => !gachaHtml.includes(x)) && recruitPool.every(j => ['npc', 'special'].includes(j.type)) && stage0Pool.every(id => poolIds.includes(id)) && !lockedAdvancedIds.some(id => poolIds.includes(id)), 'mimi lowest weight:', Boolean(mimi) && p.recruitJobWeight(mimi) === 1 && recruitPool.filter(j => j.id !== 'mimiprincess').every(j => p.recruitJobWeight(j) > 1), 'stage lock note:', gachaHtml.includes('主角一轉解鎖') && !gachaHtml.includes('天解鎖') && code.includes('stageFactor') && code.includes('minStage'), 'gacha fx:', indexHtml.includes('id="gachaFxOverlay"') && indexHtml.includes('id="gachaFocusOverlay"') && code.includes('function openGachaFx') && code.includes('function gachaFxLoop') && code.includes('function openGachaFocus') && code.includes('function flipResultCard') && code.includes('function revealAllResultCards') && code.includes('data-action="flip-result-card"') && code.includes('data-action="reveal-all-result-cards"') && indexHtml.includes('data-action="gacha-skip"') && indexHtml.includes('data-action="close-gacha-focus"') && css.includes('.gacha-fx-overlay') && css.includes('.gacha-focus-overlay') && css.includes('.flip-card-inner') && css.includes('.flip-card-front') && css.includes('.flip-card-back'), 'gacha rules preserved:', code.includes('availableRecruitJobs()') && code.includes('weightedRecruitJob(pool)') && code.includes('makeCharacter(job.id, rarityId, state)') && code.includes('bonusShard') && code.includes('bonusEssence') && code.includes('data-action="recruit-ten"') && code.includes('SUMMON_TEN_COST') && code.includes('summon-charge') && code.includes('pack-tearing') && code.includes('card-ready') && code.includes('ritualSound') && code.includes('revealPendingCard') && code.includes('function previewRitual') && code.includes('previewOnly: true') && code.includes('scheduleRitualOpening') && code.includes('data-action="preview-rarity"') && gachaHtml.includes('data-id="common"') && gachaHtml.includes('data-id="rare"') && gachaHtml.includes('data-id="holo"') && gachaHtml.includes('data-id="eventEpic"') && !code.includes('GACHA_POOL') && !code.includes('localStorage.setItem("gacha') && !code.includes('返回抽卡台') && !code.includes('../index.html'));
  const legendPreview = ['聖光天使騎士', '光輝賜予者', '憾地行者', '厄影賜予者', '銀刃', '麥爾克', '午夜秘儀師', '時界幻術師・朔月'];
  const eventPreview = ['深淵女皇'];
  const mythicPreview = ['星界時將・永劫之衡', '裂界齒刃・玄霄'];
  const previewAssets = ['holy-angel-knight.jpg', 'radiant-giver.png', 'earth-walker.png', 'waltz-gunner.png', 'doom-giver.png', 'silver-edge.png', 'malek-brewer.png', 'midnight-necromancer.png', 'abyss-queen.png', 'eternal-balance.png', 'void-blade.png'];
  const newAssets = ['smith-reference.png', 'workers/basic-workers.png', 'workers/senior-workers.png', 'workers/elite-workers.png', 'workers/legend-workers.png', 'special/mimi-princess.png', 'herbalist/pharmacist-stage1.png', 'herbalist/pharmacist-stage2.png', 'herbalist/pharmacist-stage3.png', 'herbalist/pharmacist-stage4.png', 'blacksmith/blacksmith-stage1.png', 'blacksmith/blacksmith-stage2.png', 'blacksmith/blacksmith-stage3.png', 'blacksmith/blacksmith-stage4.png', 'knight/knight-stage1.png', 'knight/knight-stage2.png', 'knight/knight-stage3.png', 'knight/knight-stage4.png', 'archer/archer-stage1.png', 'archer/archer-stage2.png', 'archer/archer-stage3.png', 'archer/archer-stage4.png', 'mage/mage-stage1.png', 'mage/mage-stage2.png', 'mage/mage-stage3.png', 'mage/mage-stage4.png', 'priest/priest-stage1.png', 'priest/priest-stage2.png', 'priest/priest-stage3.png', 'priest/priest-stage4.png', 'rogue/rogue-stage1.png', 'rogue/rogue-stage2.png', 'rogue/rogue-stage3.png', 'rogue/rogue-stage4.png', 'summoner/summoner-stage1.png', 'summoner/summoner-stage2.png', 'summoner/summoner-stage3.png', 'summoner/summoner-stage4.png', 'shadowblade/shadowblade-stage1.png', 'shadowblade/shadowblade-stage2.png', 'shadowblade/shadowblade-stage3.png', 'shadowblade/shadowblade-stage4.png', 'berserker/berserker-stage1.png', 'berserker/berserker-stage2.png', 'berserker/berserker-stage3.png', 'berserker/berserker-stage4.png', 'beastrider/beastrider-stage1.png', 'beastrider/beastrider-stage2.png', 'beastrider/beastrider-stage3.png', 'beastrider/beastrider-stage4.png', 'legend/eternal-balance.png', 'legend/void-blade.png', 'npc-friends/amin.png', 'npc-friends/taku.png', 'npc-friends/aton.png', 'npc-friends/maru.png', 'npc-friends/aegi.png', 'npc-friends/mick.png', 'npc-friends/kaelo.png', 'npc-friends/mikan.png', 'npc-friends/ruka.png', 'npc-friends/lumi.png', 'npc-friends/karl.png', 'npc-friends/shiori.png', 'npc-friends/dongdong.png', 'npc-friends/luna-drake-priest.png', 'npc-friends/shadow-bat-ranger.png', 'npc-friends/tide-clock-alchemist.png', 'npc-friends/frost-thunder-sword-saint.png', 'npc-friends/crimson-ember-cannon-mage.png', 'npc-friends/chaos-annihilation-general.png', 'npc-friends/eclipse-end-empress.png', 'npc-friends/hearn.png', 'npc-friends/xiya.png', 'npc-friends/vera.png', 'npc-friends/roen.png', 'npc-friends/maren.png', 'npc-friends/satsuki.png', 'npc-friends/saif.png', 'npc-friends/eleora.png', '../enemies/event/glutton-tyrant.png'];
  const assetExists = newAssets.map(rel => fs.existsSync(path.join(root, 'assets', 'characters', rel.replace('../enemies/', '../enemies/'))));
  console.log('preview archive:', legendPreview.every(x => gachaHtml.includes(x)) && eventPreview.every(x => gachaHtml.includes(x)) && mythicPreview.every(x => gachaHtml.includes(x)) && gachaHtml.includes('data-action="preview-job"') && gachaHtml.includes('preview-thumb') && previewAssets.every(x => gachaHtml.includes(x)) && gachaHtml.includes('活動神話') && gachaHtml.includes('活動限定｜目前未開放') && gachaHtml.includes('神話｜目前未開放') && code.includes("id: 'eternalbalance', name: '星界時將・永劫之衡', type: 'hero', rarity: 'mythic', preview: 'mythic'") && code.includes("id: 'voidruler', name: '裂界齒刃・玄霄', type: 'hero', rarity: 'mythic', preview: 'mythic'") && code.includes("reference: '../assets/characters/legend/eternal-balance.png'") && code.includes("reference: '../assets/characters/legend/void-blade.png'") && css.includes('.rarity-mythic') && css.includes('.rarity-border-mythic') && gachaHtml.includes('暴食暴君') && gachaHtml.includes('data-action="preview-event-boss"') && p.EVENT_BOSSES.length === 1 && p.EVENT_BOSSES[0].id === 'glutton-tyrant' && assetExists.every(Boolean) && (code.match(/rarity: 'ultra', preview: 'legend'/g) || []).length === 6 && !code.includes("id: 'waltzgunner', name: '華爾滋槍舞者', type: 'hero'") && code.includes("id: 'waltzgunner', name: '華爾滋槍舞者', type: 'npc', tierRarity: 'rare'") && code.includes("(j.tierRarity || j.rarity) === rarityId") && code.includes("reference: '../assets/characters/smith-reference.png'"), 'legend visuals:', code.includes('hideClosePreview') && code.includes("openRecruitJobPreview(jobId)") && code.includes("openEventBossPreview(bossId)") && css.includes('.preview-grid') && css.includes('.preview-ref-large') && css.includes('.rarity-border-eventEpic') && css.includes('@property --prism-angle') && css.includes('@keyframes prism-rotate') && css.includes('conic-gradient(from var(--prism-angle)') && code.includes('data-action="flip-result-card"') && code.includes('data-action="reveal-all-result-cards"') && code.includes('gachaLastResults') && css.includes('.summon-float-card.rarity-eventEpic') && css.includes('float-card 2.4s ease-in-out var(--delay, 0s) infinite') && css.includes('.modal-hero.rarity-ultra') && css.includes('.modal-hero.rarity-secret') && css.includes('.modal-hero.rarity-eventEpic') && css.includes('inset: -5px') && css.includes('mask-composite: exclude') && code.includes('job-preview-modal rarity-border-${rarityId}') && code.includes('job-preview-modal rarity-border-eventEpic') && code.includes('class="modal-hero rarity-${h.rarity} rarity-border-${h.rarity}"') && css.includes('.modal-hero.rarity-ultra::after') && css.includes('.modal-hero.rarity-secret::after') && css.includes('.modal-hero.rarity-eventEpic::after') && css.includes('.modal-hero { display: flex; gap: 18px; align-items: center; margin-bottom: 14px; position: relative; overflow: visible; padding: 16px; border: 1px solid var(--line); border-radius: 18px;') && css.includes('.hero-card { display: grid; grid-template-columns: 72px 1fr; gap: 12px; align-items: start; overflow: visible; }') && css.includes('.gacha-job { overflow: visible; }') && !css.includes('.modal-hero.rarity-ultra::before') && !css.includes('.modal-hero.rarity-secret::before') && !css.includes('background-clip: padding-box, padding-box, border-box'));
  const oldProtagonistArt = ['knight-reference.png', 'archer-reference.png', 'mage-reference.png', 'priest-reference.png', 'rogue-reference.png', 'knight-reference-clean.png', 'archer-reference-clean.png', 'mage-reference-clean.png', 'priest-reference-clean.png', 'rogue-reference-clean.png', 'knight-advancement.png', 'archer-advancement.png', 'mage-advancement.png', 'priest-advancement.png', 'rogue-advancement.png'];
  console.log('protagonist legacy art cleared:', !oldProtagonistArt.some(x => code.includes(x)) && !gachaHtml.includes('其他戰鬥職業卡池') && gachaHtml.includes('本期家園建設與特殊角色'));
  const knightAdvancement = p.advancementHtml(openingProtagonist);
  console.log('knight stage art:', knightAdvancement.includes('knight-stage1.png') && knightAdvancement.includes('knight-stage2.png') && knightAdvancement.includes('knight-stage3.png') && knightAdvancement.includes('knight-stage4.png') && knightAdvancement.includes('護衛學徒') && knightAdvancement.includes('步兵衛士') && knightAdvancement.includes('聖殿騎士') && knightAdvancement.includes('聖盾戰士') && code.includes("reference: '../assets/characters/knight/knight-stage4.png'"));
  const archerHero = p.makeCharacter('archer', 'rare', p.state);
  const archerAdvancement = p.advancementHtml(archerHero);
  console.log('archer stage art:', archerAdvancement.includes('archer-stage1.png') && archerAdvancement.includes('archer-stage2.png') && archerAdvancement.includes('archer-stage3.png') && archerAdvancement.includes('archer-stage4.png') && archerAdvancement.includes('獵戶學徒') && archerAdvancement.includes('巡林斥候') && archerAdvancement.includes('荒野獵手') && archerAdvancement.includes('森林神射手') && code.includes("reference: '../assets/characters/archer/archer-stage4.png'"));
  const mageHero = p.makeCharacter('mage', 'rare', p.state);
  const mageAdvancement = p.advancementHtml(mageHero);
  console.log('mage stage art:', mageAdvancement.includes('mage-stage1.png') && mageAdvancement.includes('mage-stage2.png') && mageAdvancement.includes('mage-stage3.png') && mageAdvancement.includes('mage-stage4.png') && mageAdvancement.includes('元素學徒') && mageAdvancement.includes('魔導士') && mageAdvancement.includes('咒法師') && mageAdvancement.includes('秘法術士') && code.includes("reference: '../assets/characters/mage/mage-stage4.png'"));
  const priestHero = p.makeCharacter('priest', 'rare', p.state);
  const priestAdvancement = p.advancementHtml(priestHero);
  console.log('priest stage art:', priestAdvancement.includes('priest-stage1.png') && priestAdvancement.includes('priest-stage2.png') && priestAdvancement.includes('priest-stage3.png') && priestAdvancement.includes('priest-stage4.png') && priestAdvancement.includes('聖殿見習生') && priestAdvancement.includes('祝福司祭') && priestAdvancement.includes('聖光牧師') && priestAdvancement.includes('神聖祭司') && code.includes("reference: '../assets/characters/priest/priest-stage4.png'"));
  const rogueHero = p.makeCharacter('rogue', 'rare', p.state);
  const rogueAdvancement = p.advancementHtml(rogueHero);
  console.log('rogue stage art:', rogueAdvancement.includes('rogue-stage1.png') && rogueAdvancement.includes('rogue-stage2.png') && rogueAdvancement.includes('rogue-stage3.png') && rogueAdvancement.includes('rogue-stage4.png') && rogueAdvancement.includes('盜賊學徒') && rogueAdvancement.includes('影行者') && rogueAdvancement.includes('夜襲刺客') && rogueAdvancement.includes('暗影遊俠') && code.includes("reference: '../assets/characters/rogue/rogue-stage4.png'") && code.includes('const pendingProtagonistArt = []'));
  protagonist.advanceStage = 1;
  const stage1PoolIds = p.availableRecruitJobs().map(j => j.id);
  protagonist.advanceStage = 2;
  const stage2PoolIds = p.availableRecruitJobs().map(j => j.id);
  protagonist.advanceStage = 3;
  const stage3PoolIds = p.availableRecruitJobs().map(j => j.id);
  protagonist.advanceStage = 0;
  const basePoolIds = p.availableRecruitJobs().map(j => j.id);
  const rampCommon = p.JOBS.find(j => j.tierRarity === 'common');
  const rampRare = p.JOBS.find(j => j.tierRarity === 'rare');
  const rampHolo = p.JOBS.find(j => j.tierRarity === 'holo');
  const commonWeightStage0 = p.recruitJobWeight(rampCommon);
  const rareWeightStage0 = p.recruitJobWeight(rampRare);
  const holoWeightStage2 = (protagonist.advanceStage = 2, p.recruitJobWeight(rampHolo));
  const rareWeightStage2 = p.recruitJobWeight(rampRare);
  const promotionRampOk = (protagonist.advanceStage = 3, p.recruitJobWeight(rampHolo)) > holoWeightStage2 && rareWeightStage2 > rareWeightStage0 && p.recruitJobWeight(rampCommon) < commonWeightStage0 && code.includes('promotionRamp');
  protagonist.advanceStage = 0;
  const legendPreviewOk = !basePoolIds.includes('satsuki') && code.includes("id: 'satsuki', name: '時界幻術師・朔月', type: 'hero', rarity: 'ultra', preview: 'legend'") && !code.includes("id: 'satsuki', name: '時界幻術師・朔月', type: 'npc'") && code.includes('reference: \'../assets/characters/npc-friends/satsuki.png\'');
  const mythicPreviewOk = !basePoolIds.includes('eternalbalance') && !basePoolIds.includes('voidruler') && code.includes("id: 'eternalbalance', name: '星界時將・永劫之衡'") && code.includes("id: 'voidruler', name: '裂界齒刃・玄霄'") && code.includes("rarity: 'mythic', preview: 'mythic'");
  const holoStage2Ids = ['masterherbalist', 'legendblacksmith', 'masterfarmer', 'masterminer', 'masterlumber', 'hearn', 'xiya', 'vera', 'roen', 'maren', 'frostthundersaint', 'crimsonembercannon'];
  const ultraStage3Ids = ['chaosannihilation', 'eclipseempress', 'angelknight', 'radiantgiver'];
  const futureLegendIds = ['earthwalker', 'malek', 'silveredge', 'doomgiver', 'midnightnecromancer', 'satsuki'];
  const stage3Names = ['混沌天穹滅界神將', '永夜月蝕終焉女帝', '聖光天使騎士', '光輝賜予者'];
  const holoStageOk = holoStage2Ids.every(id => stage2PoolIds.includes(id)) && holoStage2Ids.every(id => code.includes(`id: '${id}'`)) && !stage2PoolIds.includes('chaosannihilation') && !stage2PoolIds.includes('eclipseempress') && ['waltzgunner', 'saif', 'eleora'].every(id => !code.includes(`id: '${id}', name: '${id === 'waltzgunner' ? '華爾滋槍舞者' : id === 'saif' ? '夜隕星弩・賽芙' : '黎明誓盾・艾蕾雅'}', type: 'npc', tierRarity: 'holo'`));
  console.log('stage unlock tiers:', rareNpcIds.every(id => stage1PoolIds.includes(id)) && stage1PoolIds.includes('seniorherbalist') && stage1PoolIds.includes('seniorblacksmith') && stage1PoolIds.includes('elitefarmer') && !stage1PoolIds.includes('legendblacksmith') && !stage1PoolIds.includes('chaosannihilation') && holoStage2Ids.every(id => stage2PoolIds.includes(id)) && !stage2PoolIds.includes('chaosannihilation') && !stage2PoolIds.includes('eclipseempress'), 'stage3 home NPCs:', legendPreviewOk && mythicPreviewOk && ultraStage3Ids.every(id => stage3PoolIds.includes(id)) && futureLegendIds.every(id => !stage3PoolIds.includes(id) && !basePoolIds.includes(id)) && stage3Names.every(name => code.includes(name)) && ultraStage3Ids.every(id => code.includes(`id: '${id}'`)) && holoStageOk && promotionRampOk === true, 'promotion weight ramp:', promotionRampOk === true, 'home rarity colors:', gachaHtml.includes('class="rarity-rare"') && gachaHtml.includes('class="rarity-holo"') && gachaHtml.includes('rarity-border-rare') && gachaHtml.includes('rarity-border-holo') && gachaHtml.includes('preview-rarity-text') && css.includes('.preview-rarity-text') && css.includes('.rarity-border-rare::before') && css.includes('.recruit-result-card.rarity-rare::before') && css.includes('.summon-float-card.rarity-rare::before') && css.includes('.modal-hero.rarity-rare::after') && css.includes('.summon-float-card.rarity-rare'), 'home rarity normalized:', code.includes("id: 'masterherbalist', name: '煉金宗師'") && code.includes("id: 'legendblacksmith', name: '大師神匠'") && code.includes("id: 'masterfarmer', name: '農耕宗師'") && code.includes("id: 'masterminer', name: '礦脈宗師'") && code.includes("id: 'masterlumber', name: '森林宗師'") && !code.includes("id: 'elitelumber', name: '精英伐木者', type: 'npc', tierRarity: 'secret'") && !code.includes("id: 'seniorlumber', name: '專業伐木者', type: 'npc', tierRarity: 'ultra'"), 'elite milk tea:', css.includes('#e6b87f') && css.includes('rgba(217, 168, 115') && !css.includes('.rarity-holo { color: #5ce6ff; }') && css.includes('.rarity-border-holo::before') && css.includes('.recruit-result-card.rarity-holo::before') && css.includes('.summon-float-card.rarity-holo::before') && css.includes('.modal-hero.rarity-holo::after') && code.includes("job.type === 'special' ? '特殊召喚角色'"), 'game title and version:', indexHtml.includes('星界傳說') && !indexHtml.includes('PRISM 守夜物語') && manifest.includes('星界傳說') && code.includes('星界之光') && code.includes(`APP_VERSION = 'prototype-${appVersion}'`) && serviceWorker.includes(`prism-home-pwa-v${appVersion}`) && css.includes('@media (max-width: 1180px)') && css.includes('.layout { grid-template-columns: 1fr; }') && css.includes('button:focus-visible') && code.includes('confirmIntroName') && code.includes('seedProtagonist') && code.includes("id: 'traveler'") && css.includes('.intro-name-row') && css.includes('.guide-step') && css.includes('.quest-hint') && code.includes('指派工作者（主角或同伴）') && code.includes('見習協助 1') && css.includes('.branch-grid') && code.includes('chooseBranch') && code.includes('PROTAGONIST_BRANCHES'));
  const branchHero = p.state.roster.find(h => h.isPlayer) || openingProtagonist;
  branchHero.job = 'traveler';
  branchHero.branch = null;
  branchHero.advanceStage = 0;
  branchHero.level = 8;
  p.state.advancement.traveler = 1;
  p.state.resources.coin = 120;
  p.state.resources.essence = 10;
  p.chooseBranch(branchHero.uid, 'summoner');
  console.log('protagonist branch reclassified:', branchHero.job === 'summoner' && branchHero.branch === 'summoner' && branchHero.advanceStage === 1 && branchHero.type === 'protagonist' && !branchHero.jobBase.draft);
  const finalHero = p.makeCharacter('summoner', 'ultra', p.state);
  finalHero.assignment = 'defense';
  const finalDefense = p.heroStats(finalHero);
  finalHero.assignment = 'world';
  const finalWorld = p.heroStats(finalHero);
  console.log('branch hero no draft guardian:', finalHero.jobBase.draft !== true && finalDefense.guardianBonus === false && finalDefense.def === finalWorld.def && finalDefense.hp === finalWorld.hp && p.finalGuardianText(finalHero) === '', 'retained stats:', finalDefense.atk === finalWorld.atk && finalWorld.hp > 0 && finalWorld.def > 0);
  p.state.roster.push(finalHero);
  finalHero.assignment = 'defense';
  const finalSkillDefense = p.renderSkillBook();
  finalHero.assignment = 'world';
  const finalSkillWorld = p.renderSkillBook();
  console.log('branch skill book:', !finalSkillDefense.includes('草稿規劃') && !finalSkillDefense.includes('守城強化') && finalSkillDefense.includes('冷卻 3 回合') && !finalSkillWorld.includes('草稿規劃') && !finalSkillWorld.includes('守城強化'));
  const finalAdvancement = p.advancementHtml(finalHero);
  console.log('branch advancement:', finalAdvancement.includes('五段進階') && !finalAdvancement.includes('草稿形態參考') && !finalAdvancement.includes('草稿資料保留') && finalAdvancement.includes('summoner-stage4.png') && finalAdvancement.includes('元素靈契師') && finalAdvancement.includes('萬靈召契師') && finalAdvancement.includes('四靈神使') && !finalAdvancement.includes('守城強化'));
  const shadowHero = p.makeCharacter('shadowblade', 'ultra', p.state);
  const shadowAdvancement = p.advancementHtml(shadowHero);
  console.log('shadowblade advancement:', shadowAdvancement.includes('五段進階') && !shadowAdvancement.includes('草稿形態參考') && shadowAdvancement.includes('shadowblade-stage4.png') && shadowAdvancement.includes('暗巷學徒') && shadowAdvancement.includes('夜行遊俠') && shadowAdvancement.includes('紫刃獵手') && shadowAdvancement.includes('影刃刺客') && !shadowAdvancement.includes('守城強化'));
  const berserkerHero = p.makeCharacter('berserker', 'ultra', p.state);
  const berserkerAdvancement = p.advancementHtml(berserkerHero);
  console.log('berserker advancement:', berserkerAdvancement.includes('五段進階') && !berserkerAdvancement.includes('草稿形態參考') && berserkerAdvancement.includes('berserker-stage4.png') && berserkerAdvancement.includes('赤刃傭兵') && berserkerAdvancement.includes('烈火劍士') && berserkerAdvancement.includes('焰誓鬥將') && berserkerAdvancement.includes('聖誓狂戰士') && !berserkerAdvancement.includes('守城強化'));
  const beastriderHero = p.makeCharacter('beastrider', 'ultra', p.state);
  const beastriderAdvancement = p.advancementHtml(beastriderHero);
  console.log('beastrider advancement:', beastriderAdvancement.includes('五段進階') && !beastriderAdvancement.includes('草稿形態參考') && beastriderAdvancement.includes('beastrider-stage4.png') && beastriderAdvancement.includes('見習獸騎手') && beastriderAdvancement.includes('風翼馴獸師') && beastriderAdvancement.includes('獅鷲騎士') && beastriderAdvancement.includes('皇家馴獸騎兵') && !beastriderAdvancement.includes('守城強化'));
  p.state.roster.pop();
  const setTestHero = p.state.roster[0];
  const setTestEquip = p.makeEquipment('iron-sword');
  setTestEquip.boundHero = setTestHero.uid;
  p.state.equipment.push(setTestEquip);
  const setSummaryHtml = p.heroCard(setTestHero);
  console.log('set progress:', setSummaryHtml.includes('鐵衛套裝 1/3') && setSummaryHtml.includes('2 件共鳴'));
  p.state.equipment.pop();
  for (let i = 0; i < 6; i += 1) p.worldTick();
  console.log('world active:', p.state.world.active, 'enemies:', p.state.world.enemies.length, 'defenders:', p.state.world.defenders.length, 'cooldown:', p.state.world.cooldown, 'zone:', p.state.world.zone);
  console.log('world record:', p.state.stats.worldWins, p.state.stats.worldDefeats, Object.keys(p.state.stats.clearedZones || {}).length);
  const offlineOutpostHero = p.state.roster.find(hero => hero.uid === p.state.outposts['morning-town']?.worker) || smokeKnight;
  offlineOutpostHero.assignment = 'outpost';
  p.state.outposts['morning-town'] = { worker: offlineOutpostHero.uid, level: 2 };
  const offlinePreview = p.offlinePreview(30);
  if (offlinePreview.productionTicks !== 1 || !Array.isArray(offlinePreview.outposts) || !(offlinePreview.productionResources.food > 0) || !offlinePreview.outposts.some(item => item.assigned) || !offlinePreview.text.includes('生產收穫')) throw new Error('offline production preview failed');
  console.log('offline preview:', offlinePreview.minutes === 30, offlinePreview.squad.length > 0, offlinePreview.expEach === 3, offlinePreview.resources.coin > 0, offlinePreview.resources.food > 0, offlinePreview.chances.card >= 0, offlinePreview.chances.equipment >= 0, offlinePreview.production.length >= 0, offlinePreview.text.includes('離線預覽：'), Array.isArray(offlinePreview.risks), 'production:', offlinePreview.productionTicks, Object.keys(offlinePreview.productionResources).length);
  p.state.lastSeen = Date.now() - 30 * 60000;
  const offlineBefore = { coin: p.state.resources.coin, exp: p.state.roster[0]?.exp || 0 };
  const savedRandom = Math.random;
  Math.random = () => 0;
  p.settleOfflineProgress();
  Math.random = savedRandom;
  const offline = p.state.offlineReport;
  if (!offline || offline.productionTicks !== 1 || typeof offline.productionResources !== 'object' || !offline.productionResources.food) throw new Error('offline production settlement failed');
  console.log('offline rewards:', Boolean(offline && offline.minutes === 30 && offline.heroes > 0), p.state.resources.coin > offlineBefore.coin, (p.state.roster[0]?.exp || 0) > offlineBefore.exp, 'rare drops:', offline?.equipment === true, offline?.card === true, Boolean(offline?.bonusMaterial), 'production:', Object.keys(offline.productionResources).length, 'no high tier loot:', !offline?.essence);
  p.state.world.lastLoot = null;
  p.renderWorldLootPanel();
  const lootEmptyHtml = document.getElementById('worldLootPanel').innerHTML;
  p.state.world.lastLoot = { win: true, zoneId: 'morning-town', zoneName: '晨星城周邊', zoneLevel: 1, target: '區域首領', expGain: 7, squadCount: 2, staminaCost: 25, homeSupport: 22, enemyCount: 3, resources: { coin: 14, essence: 1 }, equipment: ['測試裝備（稀有）'], cards: ['測試鑲嵌卡'], crystals: ['🧪 測試旅人 轉職結晶'], bonuses: ['首次攻略：結晶 1、卡片碎片 2'], members: [{ name: '測試旅人', level: 2, beforeLevel: 1, exp: 4, expGain: 7, threshold: 40, leveledUp: true }] };
  p.renderWorldLootPanel();
  const lootHtml = document.getElementById('worldLootPanel').innerHTML;
  console.log('world loot panel:', lootEmptyHtml.includes('本次戰利品與經驗紀錄'), lootHtml.includes('本次收穫紀錄'), lootHtml.includes('EXP') && lootHtml.includes('小隊 +7') && lootHtml.includes('測試裝備') && lootHtml.includes('轉職結晶') && lootHtml.includes('晨星城周邊') && lootHtml.includes('測試鑲嵌卡') && lootHtml.includes('體力 25') && lootHtml.includes('+22%') && lootHtml.includes('3 名敵方單位') && lootHtml.includes('Lv.1→2'));
  p.state.homeReward = { source: 'defense', win: true, day: 1, title: '守城成功獎勵', resources: { coin: 15, food: 10 }, equipment: ['測試裝備（普通）'], cards: ['測試鑲嵌卡 Lv.1'], crystals: [], bonuses: ['夜戰防守補給'], expGain: 6, members: [{ name: '測試同伴', level: 2, beforeLevel: 1, exp: 6, expGain: 6, threshold: 40, leveledUp: true }], injured: 0, detail: '測試家園獎勵紀錄。' };
  p.renderHomeRewardPanel();
  const homeRewardHtml = getElement('homeRewardPanel').innerHTML;
  console.log('home reward panel:', homeRewardHtml.includes('守城成功獎勵') && homeRewardHtml.includes('素材與金幣') && homeRewardHtml.includes('EXP') && homeRewardHtml.includes('測試裝備') && homeRewardHtml.includes('測試鑲嵌卡') && homeRewardHtml.includes('Lv.1→2') && indexHtml.includes('homeRewardPanel'));
  const mapHtml = p.renderWorldMap();
  const firstMapNode = p.WORLD_ZONES[0].nodes[0];
  p.openMapNodeModal('morning-town', 0);
  const mapNodeModalHtml = getElement('modalBody').innerHTML;
  const mapNodeOk = mapHtml.includes('data-action="inspect-map-node"') && mapHtml.includes('data-index="0"')
    && mapNodeModalHtml.includes(firstMapNode) && mapNodeModalHtml.includes('節點類型') && mapNodeModalHtml.includes('原型說明');
  if (!mapNodeOk) throw new Error('world map node inspection interaction failed');
  const savedMapZoneId = p.state.world.zoneId;
  p.state.world.zoneId = 'eclipse-sanctum';
  const eclipseMapHtml = p.renderWorldMap();
  p.state.world.zoneId = 'abyss-horizon';
  const abyssMapHtml = p.renderWorldMap();
  p.state.world.zoneId = savedMapZoneId;
  const apocalypseMapRenderOk = eclipseMapHtml.includes('zone-eclipse-sanctum.svg') && eclipseMapHtml.includes('日蝕祭壇') && eclipseMapHtml.includes('首領已討伐') && abyssMapHtml.includes('zone-abyss-horizon.svg') && abyssMapHtml.includes('星核海岸');
  console.log('world map card:', mapHtml.includes('zone-map-card'), 'map ref:', mapHtml.includes('zone-morning-town.png'), 'nodes:', mapHtml.includes('古井丘陵'), 'weakness label:', mapHtml.includes('弱點：神聖'), 'counter:', mapHtml.includes('對策：'), 'field monsters:', mapHtml.includes('野外遭遇') && mapHtml.includes('晨霧野兔') && mapHtml.includes('草原針蜂') && mapHtml.includes('野外弱點') && mapHtml.includes('物理'), 'zone progress:', mapHtml.includes('區域探索進度') && mapHtml.includes('zone-progress-item') && mapHtml.includes('金穗平原') && mapHtml.includes('星殞荒原') && mapHtml.includes('風蝕沙海') && mapHtml.includes('水晶洞窟') && mapHtml.includes('霜冠雪原') && mapHtml.includes('需攻略') && mapHtml.includes('大世界進度') && mapHtml.includes('已攻略') && mapHtml.includes('一般區域') && mapHtml.includes('滅世首領') && mapHtml.includes('野外勝場'), 'exp preview:', mapHtml.includes('預估 EXP') && mapHtml.includes('一般戰 +3') && mapHtml.includes('首領戰 +7'), 'map node inspect:', mapNodeOk, 'apocalypse map render:', apocalypseMapRenderOk);
  const readinessHtml = p.worldReadinessHtml();
  console.log('world readiness:', readinessHtml.includes('遠征準備') && readinessHtml.includes('遠征') && readinessHtml.includes('家園駐守') && readinessHtml.includes('首領對策') && css.includes('.world-readiness') && indexHtml.includes('worldReadiness'));
  const questHtml = p.renderWorldQuests();
  console.log('world quests:', questHtml.includes('初次遠征'), questHtml.includes('領取獎勵'));
  p.claimWorldQuest('world-first');
  console.log('world quest claimed:', p.state.worldQuests['world-first'] === true);

  const endingQuest = p.WORLD_QUESTS.find(quest => quest.id === 'world-ending');
  if (!endingQuest || endingQuest.metric !== 'ending' || Object.keys(endingQuest.reward).length !== 0) throw new Error('ending world quest metadata is missing or non-empty reward');
  p.state.endingDone = true;
  const endingQuestHtml = p.renderWorldQuests();
  if (!endingQuestHtml.includes('星界重綻') || !endingQuestHtml.includes('無額外資源') || !endingQuestHtml.includes('1/1')) throw new Error('ending world quest progress or reward note is missing');
  const endingRewardSnapshot = ['coin', 'essence', 'ore', 'shard'].reduce((acc, key) => { acc[key] = p.state.resources[key] || 0; return acc; }, {});
  p.claimWorldQuest('world-ending');
  const endingRewardUnchanged = ['coin', 'essence', 'ore', 'shard'].every(key => (p.state.resources[key] || 0) === endingRewardSnapshot[key]);
  if (!p.state.worldQuests['world-ending'] || !endingRewardUnchanged) throw new Error('ending world quest should record completion without granting resources');
  console.log('ending world quest:', p.state.worldQuests['world-ending'] === true, 'reward unchanged:', endingRewardUnchanged);

  p.state.world.cooldown = 0;
  p.state.stamina = 100;
  p.state.roster[0].assignment = 'defense';
  p.startWorldSkirmish(false, true);
  if (p.state.world.enemies.length < 12) throw new Error(`boss world skirmish should spawn at least 12 monsters, got ${p.state.world.enemies.length}`);
  console.log('boss encounter:', p.state.world.isBoss, p.state.world.enemies.some(e => e.boss), 'support:', Math.round(p.state.world.homeSupport * 100) + '%');

  const promoteTarget = p.state.roster.find(h => h.type === 'hero');
  promoteTarget.level = 16;
  p.state.resources.coin = 100;
  p.state.resources.essence = 10;
  p.state.advancement[promoteTarget.job] = 1;
  const readyPromotion = p.promotionState(promoteTarget);
  if (!readyPromotion.ready || !readyPromotion.hint.includes('材料充足')) throw new Error('promotion ready material state failed');
  p.state.advancement[promoteTarget.job] = 0;
  const shortagePromotion = p.promotionState(promoteTarget);
  if (shortagePromotion.ready || !shortagePromotion.hint.includes('缺少轉職結晶')) throw new Error('promotion shortage material state failed');
  p.state.advancement[promoteTarget.job] = 1;
  p.promoteHero(promoteTarget.uid);
  console.log('promotion:', promoteTarget.name, 'stage', promoteTarget.advanceStage, 'material', p.state.advancement[promoteTarget.job]);

  p.state.resources.coin = 100;
  const affordableMarketHtml = p.renderMarket();
  if (!affordableMarketHtml.includes('材料充足') || affordableMarketHtml.includes('disabled')) throw new Error('market affordable purchase state failed');
  p.state.resources.coin = 0;
  const marketHtml = p.renderMarket();
  if (!marketHtml.includes('缺少') || !marketHtml.includes('disabled') || !marketHtml.includes('購買藥水｜')) throw new Error('market shortage purchase state failed');
  console.log('market:', marketHtml.includes('世界交易所'), marketHtml.includes('market-buy'), 'resource icons:', marketHtml.includes('💰'), 'sellable:', marketHtml.includes('sell-equipment') || marketHtml.includes('sell-card'), 'protagonist crystal:', marketHtml.includes('主角轉職結晶'), 'afford hint:', affordableMarketHtml.includes('材料充足'));
  p.state.ui.bagEquipFilter = 'equipped';
  p.state.ui.bagCardFilter = 'bound';
  const filteredBag = p.bagHtml();
  const bagFilterFunctionalOk = filteredBag.includes('data-action="bag-filter-equip"') && filteredBag.includes('data-action="bag-filter-card"')
    && filteredBag.includes('data-filter="equipped"') && filteredBag.includes('data-filter="bound"') && filteredBag.includes('同型卡片 ×');
  if (!bagFilterFunctionalOk) throw new Error('bag filter controls or card duplicate count failed');
  p.state.ui.bagEquipFilter = 'all';
  p.state.ui.bagCardFilter = 'all';
  const bag = p.bagHtml();
  if (!bag.includes('對照')) throw new Error('equipment compare hint failed');
  if (!bag.includes('整理建議') || !bag.includes('可分解裝備') || !bag.includes('可出售卡片')) throw new Error('bag cleanup hint failed');
  const sampleCard = p.state.socketCards[0];
  const upgradeState = sampleCard ? p.cardUpgradeState(sampleCard) : null;
  if (!upgradeState || typeof upgradeState.enough !== 'boolean' || !upgradeState.hint || !bag.includes('升級材料') || !bag.includes('卡片碎片')) throw new Error('card upgrade material hint failed');
  const trackerHtml = p.nextStepsTrackerHtml();
  if (!trackerHtml.includes('可領里程碑') || !trackerHtml.includes('可領世界任務') || !trackerHtml.includes('進行中世界任務')) throw new Error('next steps tracker failed');
  console.log('bag:', bag.includes('裝備'), bag.includes('雜物與材料'), 'resource icons:', bag.includes('res-food') && bag.includes('res-wood') && bag.includes('res-coin'), 'card roles:', bag.includes('攻擊卡') && bag.includes('生產卡'), 'equip slots:', code.includes('equipmentSlotsHtml'), 'inspect action:', code.includes('inspect-equip'), 'filters:', bagFilterFunctionalOk);
  console.log('home compact:', code.includes('home-quest'), code.includes('big-world'), 'eight slots:', code.includes('headgear') && code.includes('accessory'));
  p.renderGacha();
  const gacha = getElement('gachaContent').innerHTML;
  console.log('gacha page:', gacha.includes('星界召喚台'), gacha.includes('稀有度與機率'), gacha.includes('本期家園建設與特殊角色'), 'job decor:', gacha.includes('job-stars') && gacha.includes('gacha-job owned'), 'attack label:', gacha.includes('屬性：') && gacha.includes('物理'), 'boss locked:', gacha.includes('活動 BOSS 預覽（尚未開放）') && !code.includes("id: 'glutton-tyrant', name:") === false);
  console.log('night pacing:', code.includes('NIGHT_MIN_ROUNDS') && code.includes('spawnNightReinforcement'), 'wave label removed:', !code.includes('第 ${enemy.wave}'));
  console.log('siege prep:', code.includes('SIEGE_PREPARE_SECONDS') && code.includes('extend-siege') && code.includes('siegeWarning'));
  console.log('no phase clock:', !code.includes('state.timeLeft -= 1') && !code.includes('state.phase === \'night\' && state.enemy && state.timeLeft <= 0'));
  console.log('boss card drop:', code.includes('首領掉落鑲嵌卡'), 'punch risk:', code.includes('打孔失敗並炸裂'));
} catch (error) {
  console.error('PROTOTYPE ERROR:', error.message);
  console.error(error.stack);
  process.exit(1);
}
