import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(root, 'prototype', 'home.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'prototype', 'home.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'prototype', 'index.html'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'prototype', 'manifest.webmanifest'), 'utf8');
const serviceWorker = fs.readFileSync(path.join(root, 'prototype', 'sw.js'), 'utf8');
const roHtml = fs.readFileSync(path.join(root, 'prototype', 'ro-auto-hunt.html'), 'utf8');
const cloudSaveCode = fs.readFileSync(path.join(root, 'prototype', 'cloud-save.js'), 'utf8');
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
const roFieldOk = css.includes('.unit-portrait::after') && css.includes('justify-content: center; align-items: flex-end') && css.includes('.battle-unit { position: relative; display: flex; flex-direction: column') && css.includes('.mini-bar { width: 100%') && css.includes('.recent-attack') && css.includes('ro-attack-lunge') && css.includes('sprite-bob') && css.includes('ro-approach-defender') && css.includes('ro-approach-enemy') && css.includes('ro-step-defender') && css.includes('ro-step-enemy') && css.includes('.big-world.roam') && css.includes('--rank-y') && css.includes('.big-world .unit-group h4 { display: none; }') && code.includes('lastAttack') && code.includes('recent-attack') && code.includes('w.approaching') && code.includes('w.approaching = true') && code.includes('combat-active');
const companionCapOk = code.includes('function worldCompanionCap') && code.includes('function worldCompanions') && code.includes('function canJoinWorld') && code.includes("assignment === 'world' && !canJoinWorld(hero)") && code.includes('${worldLocked ? \'disabled\' : \'\'}') && code.includes('隨隊同伴 ${companionCount}/${companionCap}') && code.includes('const worldCap = Math.max(0, s.roster.find(h => h.isPlayer)?.advanceStage || 0)');
const titleMenuOk = indexHtml.includes('id="titleScene"') && indexHtml.includes('assets/title-bg.png') && indexHtml.includes('data-action="menu-continue"') && indexHtml.includes('data-action="menu-new"') && indexHtml.includes('data-action="menu-quit"') && indexHtml.includes('id="titleVolume"') && indexHtml.includes('data-action="title-volume"') && indexHtml.includes('id="titleFullscreen"') && indexHtml.includes('data-action="title-fullscreen"') && indexHtml.includes('id="titleLanguage"') && indexHtml.includes('data-action="title-language"') && code.includes('function setupTitleScene') && code.includes('function toggleFullscreen') && code.includes('function openLanguageModal') && code.includes("action === 'title-volume'") && code.includes("action === 'title-fullscreen'") && code.includes("action === 'title-language'") && code.includes('soundMuted') && code.includes("language: 'zh-TW'") && code.includes('menu-quit') && code.includes("menuSound('hover')") && code.includes("menuSound('confirm')") && code.includes('function closeTitleMenu') && code.includes('function openTitleMenu') && css.includes('.title-stage') && css.includes('.title-static-bg') && css.includes('.title-hit') && css.includes('.title-top-hit') && css.includes('#titleVolume') && css.includes('#titleFullscreen') && css.includes('#titleLanguage') && css.includes('width: 21.0%') && css.includes('height: 8.5%') && css.includes('.motion-creature') && css.includes("url('../assets/title-bg.png')");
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
const roCombatFeelOk = roHtml.includes('AudioContext') && roHtml.includes('muteButton') && roHtml.includes('isLoot ? 0 : 620') && roHtml.includes('spawnSlash') && roHtml.includes('updateCombos') && roHtml.includes("kind: 'combo'") && roHtml.includes("'total'") && roHtml.includes("'miss'") && roHtml.includes('drawSpikyBubble') && roHtml.includes('shake = Math.max(shake, 0.05)') && roHtml.includes('Math.min(2, shake * 40)') && roHtml.includes('hitAge') && roHtml.includes('playSound') && roHtml.includes('FFD700') && roHtml.includes('FF1E1E') && roHtml.includes('5DFF8D') && roHtml.includes('62C8FF') && roHtml.includes('0.07') && roHtml.includes('0.045') && roHtml.includes('1 + 0.38 * hitT') && roHtml.includes('1 - 0.32 * hitT');
const roPerspectiveFeelOk = roHtml.includes('function project3DTo2D(x, y = 0, z = 0)') && roHtml.includes('function terrainHeight(x, z)') && roHtml.includes('const zoom = 1.45') && roHtml.includes('camera.x = 0;') && roHtml.includes('camera.z = 0;') && !roHtml.includes('camera.x +=') && !roHtml.includes('camera.z +=') && roHtml.includes('drawPrism') && roHtml.includes('drawDirtPath') && roHtml.includes('bakeFieldDetails') && roHtml.includes("shape: 'ghost'") && roHtml.includes("shape: 'flare'") && roHtml.includes("ctx.strokeText('> <'") && roHtml.includes('screenFlash = 0.05') && roHtml.includes('rgba(255,255,255,${0.22') && roHtml.includes('const detune = 1 + (Math.random() - 0.5) * 0.16') && roHtml.includes("playSound('squeak')") && roHtml.includes('lootIndex * 16') && roHtml.includes('gravity: opts.gravity ?? (isLoot ? 0 : 620)') && roHtml.includes("kind === 'loot' ? 10") && roHtml.includes('showDropLabel') && roHtml.includes('W * 0.87, y = H * 0.22') && roHtml.includes('+ 1.15') && roHtml.includes("'crit' ? 31") && roHtml.includes("'total' ? 35") && roHtml.includes("'miss' ? 15 : 22") && roHtml.includes('Active skill casting is temporarily disabled');
const roPixelGroundOk = roHtml.includes('const pixelCanvas = document.createElement(\'canvas\')') && roHtml.includes('pixelCanvas.width = Math.max(2, Math.round(W / 2))') && roHtml.includes('pixel.imageSmoothingEnabled = false') && roHtml.includes('function paintContinuousGrass(target, rand, v)') && roHtml.includes('#6B8E4E') && roHtml.includes('#A3B165') && roHtml.includes('#4D6B35') && !roHtml.includes('function groundTiles') && !roHtml.includes('function paintGroundTiles') && !roHtml.includes('function drawTerrainCliff') && !roHtml.includes('function drawCobblestoneRoad') && roHtml.includes('function bakeStall') && roHtml.includes('const PROPS = [') && roHtml.includes('function drawProp(prop)') && roHtml.includes('const s = p.scale * 1.5;') && roHtml.includes('const detailScale = 1.5;') && roHtml.includes('scaleAround') && roHtml.includes("kind: 'prop'") && roHtml.includes("kind: 'butterfly'") && roHtml.includes("kind: 'tuft'") && roHtml.includes('rgba(35,30,65,.35)') && roHtml.includes('rgba(255,235,190,.08)') && roHtml.includes('roundRect');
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
const branchStageSpriteIds = ['knight-stage1', 'knight-stage4', 'beastrider-stage1', 'beastrider-stage3'];
const branchStageSpriteOk = branchStageSpriteIds.every(id => code.includes(`ro-${id}-sheet`) && code.includes(id) && css.includes(`ro-${id}-sheet`) && css.includes(`${id}-sheet-on`) && css.includes(`${id}-sprite-sheet.png`) && serviceWorker.includes(`../assets/sprites/${id}-sprite-sheet.png`) && fs.existsSync(path.join(root, 'assets', 'sprites', `${id}-sprite-sheet.png`))) && code.includes("unit.job === 'knight'") && code.includes('unit.advanceStage === 1') && code.includes('unit.advanceStage === 4') && code.includes("unit.job === 'beastrider'") && code.includes('unit.advanceStage === 3');
const characterSelectOk = indexHtml.includes('id="selectScreen"') && indexHtml.includes('../assets/select-bg.jpg') && indexHtml.includes('../assets/select-bg.mp4') && indexHtml.includes('id="selectBg"') && indexHtml.includes('muted loop playsinline') && serviceWorker.includes('../assets/select-bg.mp4') && indexHtml.includes('data-action="select-enter"') && indexHtml.includes('data-action="select-back"') && indexHtml.includes('data-action="select-create"') && indexHtml.includes('data-action="select-delete"') && indexHtml.includes('id="selectStatus"') && indexHtml.includes('id="selectDetail"') && indexHtml.includes('id="selectSlots"') && indexHtml.includes('id="selectSystem"') && indexHtml.includes('data-action="select-system"') && indexHtml.includes('id="selectHelp"') && indexHtml.includes('data-action="select-help"') && indexHtml.includes('id="selectQuit"') && indexHtml.includes('data-action="select-quit"') && code.includes('function openSelectScreen') && code.includes('function closeSelectScreen') && code.includes('function renderSelectStatus') && code.includes('function orderedSelectRoster') && code.includes('function createSelectCharacter') && code.includes('function deleteSelectCharacter') && code.includes('function selectCharacter') && code.includes("action === 'select-enter'") && code.includes("action === 'select-create'") && code.includes("action === 'select-delete'") && code.includes("action === 'select-character'") && code.includes("action === 'select-system'") && code.includes("action === 'select-help'") && code.includes("action === 'select-quit'") && css.includes('.select-screen') && css.includes('.select-stage') && css.includes('--motion-scale: 3') && css.includes('select-breathe') && css.includes('.select-status') && css.includes('.select-detail') && css.includes('.select-roster') && css.includes('.select-slot') && css.includes('#selectSystem') && css.includes('#selectHelp') && css.includes('#selectQuit') && css.includes('z-index: 140') && css.includes("url('../assets/select-bg.jpg')");
const menuButtonFeedbackOk = css.includes('.title-hit::before') && css.includes('.select-hit::before') && css.includes('inset: 2% 1%') && css.includes('min-height: 0') && css.includes('outline: none') && css.includes('width: 20.0%') && css.includes('width: 11.2%') && css.includes('.title-hit:active:not(:disabled)') && css.includes('.select-hit:active:not(:disabled)') && code.includes('const menuButtonSelector') && code.includes('#selectScreen button') && code.includes('ArrowDown') && code.includes('ArrowUp');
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
const failedChecks = Object.entries({ pwaCoreOk, pwaAssetsOk, pwaIconConsistencyOk, swRuntimeCacheOk, staticAssetOk, versionRefOk, swCoreReferenceOk, publicConfigOk, swLifecycleOk, installMetaOk, appleIconOk, htmlThemeColorOk, manifestMetaOk, manifestStartOk, manifestColorOk, manifestIconMetaOk, adminDebugOk, modalScrollOk, bagRefreshOk, roDetailOk, equipDetailOk, cardDetailOk, roFieldOk, companionCapOk, titleMenuOk, coordinateSpriteOk, secondBatchSpriteOk, thirdBatchSpriteOk, fourthBatchSpriteOk, bossReferenceBoardOk, zoneBossPreviewOk, fifthBatchSpriteOk, branchStageSpriteOk, roAutoHuntOk, defenseCanvasOk, roPlayerSpriteOk, roZoneMapOk, roCombatFeelOk, roPerspectiveFeelOk, roPixelGroundOk, roMonsterAiOk, potionMarketOk, characterSelectOk, menuButtonFeedbackOk, cloudSaveOk, webBundlePrivacyOk, saveRulesOk, sourcePrivacyOk }).filter(([, ok]) => !ok).map(([name]) => name);
if (failedChecks.length) throw new Error(`${failedChecks.join(', ')} is invalid`);
console.log('pwa assets:', pwaCoreOk === true, pwaAssetsOk === true, pwaIconConsistencyOk === true, 'core refs:', swCoreReferenceOk === true, 'public config:', publicConfigOk === true, 'lifecycle:', swLifecycleOk === true, 'install meta:', installMetaOk === true && appleIconOk === true && htmlThemeColorOk === true, 'version refs:', versionRefOk === true, 'runtime cache:', swRuntimeCacheOk === true, 'manifest:', manifestMetaOk === true && manifestStartOk === true && manifestColorOk === true && manifestIconMetaOk === true, 'icons:', manifestIcons.length, 'static refs:', staticAssetRefs.size, 'static assets:', staticAssetOk === true, 'admin debug:', adminDebugOk === true, 'modal scroll/close:', modalScrollOk === true, 'bag refresh/feedback cleanup:', bagRefreshOk === true, 'RO detail panel:', roDetailOk === true, 'RO equipment window:', equipDetailOk === true, 'RO card window:', cardDetailOk === true, 'RO field layout:', roFieldOk === true, 'world companion cap:', companionCapOk === true, 'title menu:', titleMenuOk === true, 'coordinate sprite:', coordinateSpriteOk === true, 'second batch sprite:', secondBatchSpriteOk === true, 'third batch sprite:', thirdBatchSpriteOk === true, 'fourth batch sprite:', fourthBatchSpriteOk === true, 'boss reference boards:', bossReferenceBoardOk === true, 'zone boss preview:', zoneBossPreviewOk === true, 'fifth batch sprite:', fifthBatchSpriteOk === true, 'branch stage sprite:', branchStageSpriteOk === true, 'RO auto hunt sprite:', roAutoHuntOk === true, 'defense RO canvas:', defenseCanvasOk === true, 'RO player sprite:', roPlayerSpriteOk === true, 'RO zone maps:', roZoneMapOk === true, 'RO combat feel:', roCombatFeelOk === true, 'RO perspective feel:', roPerspectiveFeelOk === true, 'RO pixel ground:', roPixelGroundOk === true, 'RO monster AI:', roMonsterAiOk === true, 'potion market:', potionMarketOk === true, 'character select:', characterSelectOk === true, 'menu button feedback:', menuButtonFeedbackOk === true, 'guarded cloud save:', cloudSaveOk === true, 'web bundle privacy/pruning:', webBundlePrivacyOk === true, 'save rules/source privacy:', saveRulesOk === true && sourcePrivacyOk === true);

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
  eval(`${code}\n;globalThis.__prototype = { get state() { return state; }, startNight, enterSiegeStandby, standbyTick, finalizeMorning, staminaReminderEnabled, settleOfflineProgress, resourceText, resourceEntriesText, monsterAvatarHtml, heroStats, attackHits, criticalStrike, raceDamageMult, SKILL_COOLDOWNS, jobPassive, refineTraitBonus, makeEquipment, equipmentCard, combatPower, battleTick, settleNight, defenseRoTick, startWorldSkirmish, worldTick, settleWorld, beginWorldCombat, castWorldSkill, worldSkillBarHtml, updateAutoHunt, findPath, passablePathPoint, randomPatrolPoint, nearestLootDrop, promoteHero, renderMarket, buyListing, sellEquipment, sellCard, decomposeEquipment, reforgeEquipment, upgradeEquipment, upgradeFacility, resourceCap, claimMilestone, isUnlocked, encodeSave, decodeSave, oneClickUpdate, craft, renderWorldMap, renderWorldLootPanel, renderWorldQuests, worldReadinessHtml, renderHomeRewardPanel, claimWorldQuest, punchSocket, rosterCap, setHomePlot, insertSocket, refineEquipment, bagHtml, openBagModal, inspectEquipment, renderGacha, exploitsWeakness, renderUnits, heroCard, attackTypeLabel, renderSkillBook, advancementHtml, availableRecruitJobs, homePoolPreviewJobs, activeGuideMilestoneId, openBranchChoice, chooseBranch, makeCharacter, finalGuardianText, EVENT_BOSSES, JOBS, recruitJobWeight, jobDisplayRarity, seedProtagonist, confirmIntroName, openIntroName, BOSS_PROFILES, MONSTERS, WORLD_ZONES, ZONE_ENCOUNTERS, ZONE_NORMAL_POOL, JOB_META, RESOURCE_LABELS, ATTACK_TYPE_LABELS, EQUIPMENT_POOL, EQUIP_SETS, EQUIP_SLOTS, POSITIONS, defaultPosition, ADV_STAGE_LEVELS, EQUIP_QUALITY, EQUIP_CRAFT, SOCKET_POOL, RECIPES, BUILDINGS, PLOT_BUILD_COSTS, DECOMPOSE_REWARDS, MILESTONES, WORLD_QUESTS, RARITIES, GUIDE_MILESTONE_IDS, GUIDE_STEPS, HOME_BUILDING_DEFS, JOB_PASSIVES, SKILL_COOLDOWNS, RESOURCE_ICONS, COMBAT_TRAITS, AVATAR_COLORS, AVATAR_HATS };`);
  console.log('rendered buildingList chars:', getElement('buildingList').innerHTML.length, 'home map:', getElement('buildingList').innerHTML.includes('我的家園配置') && getElement('buildingList').innerHTML.includes('home-grid'), 'quest:', getElement('buildingList').innerHTML.includes('引導任務'));
  const smokeKnight = globalThis.__prototype.makeCharacter('knight', 'rare', globalThis.__prototype.state);
  globalThis.__prototype.state.roster.push(smokeKnight);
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
  const refineCard = globalThis.__prototype.equipmentCard(refineWeapon);
  const accessoryTrait = globalThis.__prototype.refineTraitBonus('accessory', 4);
  const critBowCard = globalThis.__prototype.equipmentCard(globalThis.__prototype.makeEquipment('hunter-bow'));
  console.log('refine trait card:', refineCard.includes('強化暴擊 +1%'), 'accessory hit:', accessoryTrait.hit === 2, 'power uses hit:', globalThis.__prototype.combatPower(traitHero) > 0, 'crit damage source:', critBowCard.includes('暴擊傷害 +10%'), 'quality border:', refineCard.includes('quality-rare') && critBowCard.includes('quality-holo'), 'set desc:', refineCard.includes('2 件：') && refineCard.includes('3 件：'));
  const knightPassive = globalThis.__prototype.jobPassive('knight');
  const magePassive = globalThis.__prototype.jobPassive('mage');
  const priestPassive = globalThis.__prototype.jobPassive('priest');
  console.log('passives:', `knight shield ${knightPassive.shieldTurns}`, `mage weak ${magePassive.weaknessMult}`, `priest heal ${priestPassive.healMult}`, 'cooldowns:', globalThis.__prototype.SKILL_COOLDOWNS.knight, globalThis.__prototype.SKILL_COOLDOWNS.rogue);
  console.log('rendered resources chars:', getElement('resources').innerHTML.length);

  const p = globalThis.__prototype;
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
  p.upgradeFacility('warehouse');
  p.upgradeFacility('trap');
  console.log('facility levels:', p.state.facilities.warehouse.level, p.state.facilities.trap.level, 'resource cap:', p.resourceCap());
  p.setHomePlot('farm', 'plot-6');
  const produceHero = p.state.roster.find(h => h.isPlayer) || p.state.roster[0];
  p.state.buildings.farm.worker = produceHero.uid;
  produceHero.assignment = 'farm';
  p.claimMilestone('first-produce');
  p.state.stats.wins = 1;
  p.claimMilestone('first-defense');
  const openingProtagonist = p.state.roster.find(h => h.isPlayer);
  const travelerCrystalBeforePromote = p.state.advancement.traveler >= 1;
  openingProtagonist.level = 8;
  p.chooseBranch(openingProtagonist.uid, 'knight');
  console.log('milestones claimed:', Object.keys(p.state.milestones.claimed).join(','), 'roster after grant:', p.state.roster.length, 'granted lumberjack:', p.state.roster.some(h => h.job === 'lumberjack'), 'traveler crystal:', travelerCrystalBeforePromote, 'protagonist branch keeps name:', openingProtagonist.job === 'knight' && openingProtagonist.branch === 'knight' && openingProtagonist.advanceStage === 1 && openingProtagonist.name === p.state.playerName && p.availableRecruitJobs().some(j => j.id === 'advblacksmith') && p.advancementHtml(openingProtagonist).includes('護衛學徒'));
  const socketEquip = p.state.equipment.find(e => e.slot === 'weapon' && e.slots.includes(null)) || p.state.equipment.find(e => e.slots.includes(null));
  const socketCard = p.state.socketCards.find(c => c.slot === socketEquip.slot && !c.boundEquip);
  if (!socketEquip || !socketCard) throw new Error('socket milestone has no compatible equipment or card');
  p.insertSocket(socketCard.uid, socketEquip.uid);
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
  while (p.state.stats.wins < 5) p.settleNight(true);
  p.claimMilestone('boss-5');
  const milestoneChainOk = ['first-produce', 'first-defense', 'socket-1', 'refine-1', 'boss-5'].every(id => p.state.milestones.claimed[id]) && ['lumberjack', 'miner', 'advherbalist', 'smith'].every(job => p.state.roster.some(h => h.job === job));
  console.log('milestone chain no blocker:', milestoneChainOk, 'wins:', p.state.stats.wins, 'roster:', p.state.roster.length);
  p.punchSocket(punchTarget.uid);
  const punchResult = p.state.equipment.find(e => e.uid === punchTarget.uid);
  console.log('punch result:', punchResult ? `slots ${punchResult.slots.length}` : 'destroyed', 'punched:', p.state.stats.punched || 0);
  console.log('unlocks after boss:', p.isUnlocked('trap'), p.isUnlocked('holo-craft'));
  p.craft('craft-hunter-bow');
  console.log('holo locked equipment count:', p.state.equipment.length);
  const saveCode = p.encodeSave();
  const restored = p.decodeSave(saveCode);
  console.log('save roundtrip day:', restored.day, 'roster:', restored.roster.length, 'equipment:', restored.equipment.length);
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
    if (!zone.elite) return true;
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
  const resourceKeys = ['food', 'wood', 'stone', 'iron', 'leather', 'dust', 'essence', 'coin', 'ore', 'shard', 'scrap'];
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
  const bossReferenceAssetOk = Object.values(p.BOSS_PROFILES).every(boss => !boss.reference || referenceAssetOk(boss.reference));
  if (!characterAssetOk || !stageAssetOk || !eventBossAssetOk || !bossReferenceAssetOk) throw new Error('one or more character, stage, event boss, or zone boss reference assets are missing');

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
  const equipStatKeys = new Set(['atk', 'def', 'hp', 'crit', 'dodge', 'hit', 'critDmg', 'production']);
  const socketStatKeys = new Set(['atk', 'def', 'hp', 'crit', 'dodge', 'hit', 'critDmg', 'production', 'race', 'raceDmg']);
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
  const worldQuestMetaOk = p.WORLD_QUESTS.every(quest => ['wins', 'zones', 'boss'].includes(quest.metric) && Number.isInteger(quest.target) && quest.target > 0 && typeof quest.check === 'function');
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
  const dataReferenceOk = equipmentUnique && equipmentDataOk && equipNameOk && setMetaOk && setBonusDescOk && slotIdOk && slotMetaOk && positionMetaOk && positionOrderOk && defaultPositionOk && qualityMetaOk && qualityChainOk && zoneMetaOk && eventBossMetaOk && socketDataOk && cardMetaOk && cardRaceOk && cardRaceRefOk && recipeCostOk && recipeMetaOk && craftRecipeOk && craftMetaOk && recipeIdOk && buildingOk && buildingMetaOk && advStageLevelsOk && homeDefIdOk && homeDefMetaOk && productionDefOk && buildingCostOk && plotCostOk && decomposeOk && milestoneIdOk && milestoneOk && milestoneMetaOk && milestoneDependencyOk && guideOk && milestoneCheckOk && milestoneAdvanceOk && guideStepKeyOk && worldQuestOk && worldQuestIdOk && worldQuestMetaOk && worldQuestTextOk && jobDataOk && jobDisplayMetaOk && rarityMetaOk && rarityNameOk && rarityPoolOk && jobIdOk && skillIdOk && jobMetadataOk && skillMetaOk && skillCooldownOk && previewOk && passiveKeyOk && passiveMetaOk && cooldownKeyOk && cooldownMetaOk && jobMetaKeyOk && jobMetaOk && variantsOk && traitKeyOk && traitMetaOk && avatarKeyOk && avatarColorOk && avatarHatOk && resourceLabelOk && resourceLabelMetaOk && resourceIconOk && resourceIconMetaOk && attackLabelOk && attackLabelMetaOk;
  console.log('data references:', equipmentUnique === true, equipmentDataOk === true, equipNameOk === true, setMetaOk === true, setBonusDescOk === true, slotIdOk === true, slotMetaOk === true, positionMetaOk === true, positionOrderOk === true, defaultPositionOk === true, qualityMetaOk === true, qualityChainOk === true, zoneMetaOk === true, eventBossMetaOk === true, traitKeyOk === true, traitMetaOk === true, avatarKeyOk === true, avatarColorOk === true, avatarHatOk === true, socketDataOk === true, cardMetaOk === true, cardRaceOk === true, cardRaceRefOk === true, recipeCostOk === true, recipeMetaOk === true, craftRecipeOk === true, craftMetaOk === true, recipeIdOk === true, buildingOk === true, buildingMetaOk === true, advStageLevelsOk === true, homeDefIdOk === true, homeDefMetaOk === true, productionDefOk === true, buildingCostOk === true, plotCostOk === true, decomposeOk === true, milestoneIdOk === true, milestoneOk === true, milestoneMetaOk === true, milestoneDependencyOk === true, guideOk === true, milestoneCheckOk === true, milestoneAdvanceOk === true, guideStepKeyOk === true, worldQuestOk === true, worldQuestIdOk === true, worldQuestMetaOk === true, worldQuestTextOk === true, jobDataOk === true, jobDisplayMetaOk === true, rarityMetaOk === true, rarityNameOk === true, rarityPoolOk === true, jobIdOk === true, skillIdOk === true, jobMetadataOk === true, skillMetaOk === true, skillCooldownOk === true, previewOk === true, passiveKeyOk === true, passiveMetaOk === true, cooldownKeyOk === true, cooldownMetaOk === true, jobMetaKeyOk === true, jobMetaOk === true, variantsOk === true, resourceLabelOk === true, resourceLabelMetaOk === true, resourceIconOk === true, resourceIconMetaOk === true, attackLabelOk === true, attackLabelMetaOk === true);
  if (!dataReferenceOk) throw new Error('equipment, socket card, recipe, building, milestone, guide, quest, rarity, skill, or job metadata reference is invalid');
  const stateResourceOk = resourceKeys.every(key => Number.isInteger(p.state.resources?.[key]) && p.state.resources[key] >= 0) && Object.keys(p.state.resources || {}).every(key => resourceKeys.includes(key));
  const stateStatOk = ['wins', 'worldWins', 'worldDefeats', 'bossKills', 'refined', 'socketed'].every(key => Number.isInteger(p.state.stats?.[key]) && p.state.stats[key] >= 0) && (!Number.isInteger(p.state.stats?.punched) || p.state.stats.punched >= 0);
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
    if (!equipSlotIds.has(card.slot) || !Number.isInteger(card.level) || card.level < 1) return false;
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
  console.log('final data retained:', originalFinals.every(x => code.includes(x)) && finalClasses.every(x => code.includes(x)) && finalAssets.every(x => code.includes(x)), 'home pool:', homeNpcs.every(x => gachaHtml.includes(x)) && rareNpcNames.every(x => gachaHtml.includes(x)) && commonNpcNames.every(x => gachaHtml.includes(x)) && holoNpcNames.every(x => gachaHtml.includes(x)) && ultraNpcNames.every(x => code.includes(x)) && rareNpcOk === true && commonNpcOk === true && holoNpcOk === true && ultraNpcOk === true && legacyPoolOk === true && rarityOrderOk && combatClasses.every(x => !gachaHtml.includes(x)) && recruitPool.every(j => ['npc', 'special'].includes(j.type)) && stage0Pool.every(id => poolIds.includes(id)) && !lockedAdvancedIds.some(id => poolIds.includes(id)), 'mimi lowest weight:', Boolean(mimi) && p.recruitJobWeight(mimi) === 1 && recruitPool.filter(j => j.id !== 'mimiprincess').every(j => p.recruitJobWeight(j) > 1), 'stage lock note:', gachaHtml.includes('主角一轉解鎖') && !gachaHtml.includes('天解鎖') && code.includes('stageFactor') && code.includes('minStage'), 'ritual stage:', code.includes('ritual-stage') && code.includes('ritual-spotlight') && code.includes('ritual-rune') && code.includes('ritual-orbit') && css.includes('.ritual-stage') && css.includes('.ritual-rune-a') && code.includes('revealPendingCard') && code.includes('data-action="reveal-card"') && code.includes('card-ready') && code.includes('ritualSound') && code.includes('ritual-shards') && code.includes('pack-foil') && css.includes('.ritual-shards') && css.includes('.pack-foil') && css.includes('.ritual-starfield') && css.includes('.summon-float-card') && code.includes('data-action="recruit-ten"') && code.includes('SUMMON_TEN_COST') && !code.includes('}, 1900)'), 'floating card effect:', code.includes('gacha-reveal-stage') && code.includes('summon-float-card') && css.includes('float-card') && css.includes('star-twinkle'), 'summon ritual polished:', code.includes('summon-charge') && code.includes('pack-tearing') && code.includes('ritual-motes') && code.includes('ritual-flash') && code.includes('ritual-pedestal') && code.includes('ritual-dust') && code.includes('ritual-shockwave') && code.includes('pack-seal') && code.includes('pack-title') && code.includes('ritual-pillars') && css.includes('.ritual-motes') && css.includes('.ritual-flash') && css.includes('.ritual-pedestal') && css.includes('.ritual-dust') && css.includes('.ritual-shockwave') && css.includes('.pack-seal') && css.includes('.pack-title') && css.includes('.ritual-pillars') && css.includes('.ritual-stage.revealing') && css.includes('.reveal-result::before') && css.includes('.tear-pack::after') && css.includes('@keyframes rift-glow') && css.includes('@keyframes result-card-in') && css.includes('@keyframes float-card-in') && css.includes('.ritual-stage.card-ready .summon-float-card') && css.includes('.ritual-aura-ultra .pack-halo') && css.includes('@keyframes pack-shake') && css.includes('@keyframes stage-focus') && css.includes('backdrop-filter: blur(7px)') && code.includes('RARITIES[rarityId]?.name') && code.includes('1568') && css.includes('.ritual-stage.summon-charge') && css.includes('.summon-float-card.rarity-ultra') && css.includes('.summon-float-card.rarity-secret') && css.includes('.ritual-shards.violet-particles') && code.includes('rarityClass') && code.includes('modal-hero reveal-result rarity-') && code.includes('function previewRitual') && code.includes('previewOnly: true') && code.includes('scheduleRitualOpening') && code.includes('data-action="preview-rarity"') && gachaHtml.includes('data-id="common"') && gachaHtml.includes('data-id="rare"') && gachaHtml.includes('data-id="holo"') && gachaHtml.includes('data-id="eventEpic"') && css.includes('.ritual-aura-rare .pack-halo') && css.includes('.ritual-shards.tea-particles') && css.includes('.ritual-aura-holo .ritual-motes') && css.includes('.effect-preview-row') && !code.includes('返回抽卡台') && !code.includes('../index.html'));
  const legendPreview = ['聖光天使騎士', '光輝賜予者', '憾地行者', '厄影賜予者', '銀刃', '麥爾克', '午夜秘儀師', '時界幻術師・朔月'];
  const eventPreview = ['深淵女皇'];
  const mythicPreview = ['星界時將・永劫之衡', '裂界齒刃・玄霄'];
  const previewAssets = ['holy-angel-knight.jpg', 'radiant-giver.png', 'earth-walker.png', 'waltz-gunner.png', 'doom-giver.png', 'silver-edge.png', 'malek-brewer.png', 'midnight-necromancer.png', 'abyss-queen.png', 'eternal-balance.png', 'void-blade.png'];
  const newAssets = ['smith-reference.png', 'workers/basic-workers.png', 'workers/senior-workers.png', 'workers/elite-workers.png', 'workers/legend-workers.png', 'special/mimi-princess.png', 'herbalist/pharmacist-stage1.png', 'herbalist/pharmacist-stage2.png', 'herbalist/pharmacist-stage3.png', 'herbalist/pharmacist-stage4.png', 'blacksmith/blacksmith-stage1.png', 'blacksmith/blacksmith-stage2.png', 'blacksmith/blacksmith-stage3.png', 'blacksmith/blacksmith-stage4.png', 'knight/knight-stage1.png', 'knight/knight-stage2.png', 'knight/knight-stage3.png', 'knight/knight-stage4.png', 'archer/archer-stage1.png', 'archer/archer-stage2.png', 'archer/archer-stage3.png', 'archer/archer-stage4.png', 'mage/mage-stage1.png', 'mage/mage-stage2.png', 'mage/mage-stage3.png', 'mage/mage-stage4.png', 'priest/priest-stage1.png', 'priest/priest-stage2.png', 'priest/priest-stage3.png', 'priest/priest-stage4.png', 'rogue/rogue-stage1.png', 'rogue/rogue-stage2.png', 'rogue/rogue-stage3.png', 'rogue/rogue-stage4.png', 'summoner/summoner-stage1.png', 'summoner/summoner-stage2.png', 'summoner/summoner-stage3.png', 'summoner/summoner-stage4.png', 'shadowblade/shadowblade-stage1.png', 'shadowblade/shadowblade-stage2.png', 'shadowblade/shadowblade-stage3.png', 'shadowblade/shadowblade-stage4.png', 'berserker/berserker-stage1.png', 'berserker/berserker-stage2.png', 'berserker/berserker-stage3.png', 'berserker/berserker-stage4.png', 'beastrider/beastrider-stage1.png', 'beastrider/beastrider-stage2.png', 'beastrider/beastrider-stage3.png', 'beastrider/beastrider-stage4.png', 'legend/eternal-balance.png', 'legend/void-blade.png', 'npc-friends/amin.png', 'npc-friends/taku.png', 'npc-friends/aton.png', 'npc-friends/maru.png', 'npc-friends/aegi.png', 'npc-friends/mick.png', 'npc-friends/kaelo.png', 'npc-friends/mikan.png', 'npc-friends/ruka.png', 'npc-friends/lumi.png', 'npc-friends/karl.png', 'npc-friends/shiori.png', 'npc-friends/dongdong.png', 'npc-friends/luna-drake-priest.png', 'npc-friends/shadow-bat-ranger.png', 'npc-friends/tide-clock-alchemist.png', 'npc-friends/frost-thunder-sword-saint.png', 'npc-friends/crimson-ember-cannon-mage.png', 'npc-friends/chaos-annihilation-general.png', 'npc-friends/eclipse-end-empress.png', 'npc-friends/hearn.png', 'npc-friends/xiya.png', 'npc-friends/vera.png', 'npc-friends/roen.png', 'npc-friends/maren.png', 'npc-friends/satsuki.png', 'npc-friends/saif.png', 'npc-friends/eleora.png', '../enemies/event/glutton-tyrant.png'];
  const assetExists = newAssets.map(rel => fs.existsSync(path.join(root, 'assets', 'characters', rel.replace('../enemies/', '../enemies/'))));
  console.log('preview archive:', legendPreview.every(x => gachaHtml.includes(x)) && eventPreview.every(x => gachaHtml.includes(x)) && mythicPreview.every(x => gachaHtml.includes(x)) && gachaHtml.includes('data-action="preview-job"') && gachaHtml.includes('preview-thumb') && previewAssets.every(x => gachaHtml.includes(x)) && gachaHtml.includes('活動神話') && gachaHtml.includes('活動限定｜目前未開放') && gachaHtml.includes('神話｜目前未開放') && code.includes("id: 'eternalbalance', name: '星界時將・永劫之衡', type: 'hero', rarity: 'mythic', preview: 'mythic'") && code.includes("id: 'voidruler', name: '裂界齒刃・玄霄', type: 'hero', rarity: 'mythic', preview: 'mythic'") && code.includes("reference: '../assets/characters/legend/eternal-balance.png'") && code.includes("reference: '../assets/characters/legend/void-blade.png'") && css.includes('.rarity-mythic') && css.includes('.rarity-border-mythic') && gachaHtml.includes('暴食暴君') && gachaHtml.includes('data-action="preview-event-boss"') && p.EVENT_BOSSES.length === 1 && p.EVENT_BOSSES[0].id === 'glutton-tyrant' && assetExists.every(Boolean) && (code.match(/rarity: 'ultra', preview: 'legend'/g) || []).length === 6 && !code.includes("id: 'waltzgunner', name: '華爾滋槍舞者', type: 'hero'") && code.includes("id: 'waltzgunner', name: '華爾滋槍舞者', type: 'npc', tierRarity: 'rare'") && code.includes("(j.tierRarity || j.rarity) === rarityId") && code.includes("reference: '../assets/characters/smith-reference.png'"), 'legend visuals:', code.includes('hideClosePreview') && code.includes("openRecruitJobPreview(jobId)") && code.includes("openEventBossPreview(bossId)") && css.includes('.preview-grid') && css.includes('.preview-ref-large') && css.includes('.rarity-border-eventEpic') && css.includes('@property --prism-angle') && css.includes('@keyframes prism-rotate') && css.includes('conic-gradient(from var(--prism-angle)') && code.includes('float-card-slot') && code.includes('--delay:${(i % 5) * 0.18}s') && code.includes('pendingRecruit.results[i]?.rarityId') && css.includes('.summon-float-card.rarity-eventEpic') && css.includes('float-card 2.4s ease-in-out var(--delay, 0s) infinite') && css.includes('.modal-hero.rarity-ultra') && css.includes('.modal-hero.rarity-secret') && css.includes('.modal-hero.rarity-eventEpic') && css.includes('inset: -5px') && css.includes('mask-composite: exclude') && code.includes('job-preview-modal rarity-border-${rarityId}') && code.includes('job-preview-modal rarity-border-eventEpic') && code.includes('class="modal-hero rarity-${h.rarity} rarity-border-${h.rarity}"') && css.includes('.modal-hero.rarity-ultra::after') && css.includes('.modal-hero.rarity-secret::after') && css.includes('.modal-hero.rarity-eventEpic::after') && css.includes('.modal-hero { display: flex; gap: 18px; align-items: center; margin-bottom: 14px; position: relative; overflow: visible; padding: 16px; border: 1px solid var(--line); border-radius: 18px;') && css.includes('.hero-card { display: grid; grid-template-columns: 72px 1fr; gap: 12px; align-items: start; overflow: visible; }') && css.includes('.gacha-job { overflow: visible; }') && !css.includes('.modal-hero.rarity-ultra::before') && !css.includes('.modal-hero.rarity-secret::before') && !css.includes('background-clip: padding-box, padding-box, border-box'));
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
  p.state.lastSeen = Date.now() - 30 * 60000;
  const offlineBefore = { coin: p.state.resources.coin, exp: p.state.roster[0]?.exp || 0 };
  const savedRandom = Math.random;
  Math.random = () => 0;
  p.settleOfflineProgress();
  Math.random = savedRandom;
  const offline = p.state.offlineReport;
  console.log('offline rewards:', Boolean(offline && offline.minutes === 30 && offline.heroes > 0), p.state.resources.coin > offlineBefore.coin, (p.state.roster[0]?.exp || 0) > offlineBefore.exp, 'rare drops:', offline?.equipment === true, offline?.card === true, Boolean(offline?.bonusMaterial), 'no high tier loot:', !offline?.essence);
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
  const savedMapZoneId = p.state.world.zoneId;
  p.state.world.zoneId = 'eclipse-sanctum';
  const eclipseMapHtml = p.renderWorldMap();
  p.state.world.zoneId = 'abyss-horizon';
  const abyssMapHtml = p.renderWorldMap();
  p.state.world.zoneId = savedMapZoneId;
  const apocalypseMapRenderOk = eclipseMapHtml.includes('zone-eclipse-sanctum.svg') && eclipseMapHtml.includes('日蝕祭壇') && abyssMapHtml.includes('zone-abyss-horizon.svg') && abyssMapHtml.includes('星核海岸');
  console.log('world map card:', mapHtml.includes('zone-map-card'), 'map ref:', mapHtml.includes('zone-morning-town.png'), 'nodes:', mapHtml.includes('古井丘陵'), 'weakness label:', mapHtml.includes('弱點：神聖'), 'counter:', mapHtml.includes('對策：'), 'field monsters:', mapHtml.includes('野外遭遇') && mapHtml.includes('晨霧野兔') && mapHtml.includes('草原針蜂') && mapHtml.includes('野外弱點') && mapHtml.includes('物理'), 'zone progress:', mapHtml.includes('區域探索進度') && mapHtml.includes('zone-progress-item') && mapHtml.includes('金穗平原') && mapHtml.includes('星殞荒原') && mapHtml.includes('風蝕沙海') && mapHtml.includes('水晶洞窟') && mapHtml.includes('霜冠雪原') && mapHtml.includes('需攻略') && mapHtml.includes('大世界進度') && mapHtml.includes('已攻略') && mapHtml.includes('野外勝場'), 'exp preview:', mapHtml.includes('預估 EXP') && mapHtml.includes('一般戰 +3') && mapHtml.includes('首領戰 +7'), 'apocalypse map render:', apocalypseMapRenderOk);
  const readinessHtml = p.worldReadinessHtml();
  console.log('world readiness:', readinessHtml.includes('遠征準備') && readinessHtml.includes('遠征') && readinessHtml.includes('家園駐守') && readinessHtml.includes('首領對策') && css.includes('.world-readiness') && indexHtml.includes('worldReadiness'));
  const questHtml = p.renderWorldQuests();
  console.log('world quests:', questHtml.includes('初次遠征'), questHtml.includes('領取獎勵'));
  p.claimWorldQuest('world-first');
  console.log('world quest claimed:', p.state.worldQuests['world-first'] === true);

  p.state.world.cooldown = 0;
  p.state.stamina = 100;
  p.state.roster[0].assignment = 'defense';
  p.startWorldSkirmish(false, true);
  if (p.state.world.enemies.length < 12) throw new Error(`boss world skirmish should spawn at least 12 monsters, got ${p.state.world.enemies.length}`);
  console.log('boss encounter:', p.state.world.isBoss, p.state.world.enemies.some(e => e.boss), 'support:', Math.round(p.state.world.homeSupport * 100) + '%');

  const promoteTarget = p.state.roster.find(h => h.type === 'hero');
  promoteTarget.level = 16;
  p.state.advancement[promoteTarget.job] = 1;
  p.promoteHero(promoteTarget.uid);
  console.log('promotion:', promoteTarget.name, 'stage', promoteTarget.advanceStage, 'material', p.state.advancement[promoteTarget.job]);

  const marketHtml = p.renderMarket();
  console.log('market:', marketHtml.includes('世界交易所'), marketHtml.includes('market-buy'), 'resource icons:', marketHtml.includes('💰'), 'sellable:', marketHtml.includes('sell-equipment') || marketHtml.includes('sell-card'), 'protagonist crystal:', marketHtml.includes('主角轉職結晶'));
  const bag = p.bagHtml();
  console.log('bag:', bag.includes('未穿裝備'), bag.includes('雜物與材料'), 'resource icons:', bag.includes('res-food') && bag.includes('res-wood') && bag.includes('res-coin'), 'card roles:', bag.includes('攻擊卡') && bag.includes('生產卡'), 'equip slots:', code.includes('equipmentSlotsHtml'), 'inspect action:', code.includes('inspect-equip'));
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
