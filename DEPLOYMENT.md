# 部署與雲端存檔計畫（GitHub 公開 Repo / Cloudflare Workers Static Assets / Firebase）

目前正式前端已從 Netlify 遷移到 Cloudflare Workers Static Assets；Firebase 專案、匿名登入、Realtime Database 規則與存檔路徑維持不變。

## 目前正式架構

```text
GitHub 公開 Repo
  └─ Cloudflare Workers Builds 連線 main 分支，發布靜態 PWA
      └─ Production：https://prism-holo-pack.a201071125h106p1311125.workers.dev/prototype/

Firebase Realtime Database
  └─ 匿名登入後，只允許讀寫自己的存檔節點
      └─ saves/<firebase-uid>/ { updatedAt, appVersion, saveCode }
```

靜態網站負責提供遊戲程式與素材；Firebase 負責保存角色存檔。固定網址本身不會自動產生雲端存檔，兩者是分開的服務。

## GitHub 與 Cloudflare 目前狀態

- 公開 Repo：`https://github.com/a201071125h106p1311125-commits/prism-holo-pack`
- 正式分支：`main`
- Cloudflare Worker 名稱：`prism-holo-pack`
- Production 網址：`https://prism-holo-pack.a201071125h106p1311125.workers.dev/prototype/`
- Firebase Authorized domain：`prism-holo-pack.a201071125h106p1311125.workers.dev`
- Android debug APK workflow 只保留 `workflow_dispatch` 手動觸發；push 到 `main` 不會自動建 APK。
- `www/`、`node_modules/`、本機 Firebase config、`archive/` 與未接入的測試 sprite 不會進入 repo。

## Cloudflare Workers Builds 設定

- Root directory：`/`
- Build command：
  ```bash
  npm run copy:web
  ```
- Deploy command：
  ```bash
  npx wrangler deploy --assets ./www --name prism-holo-pack --compatibility-date 2026-12-06
  ```
- Preview command：
  ```bash
  npx wrangler dev --assets ./www --name prism-holo-pack --compatibility-date 2026-12-06
  ```
- Repo 根目錄的 `wrangler.toml` 也標示靜態資產目錄為 `./www`；Worker 沒有 `main` 入口，是 assets-only 靜態站。
- Firebase web config 已放在公開前端檔 `prototype/firebase-config.public.js`，Cloudflare 不需要額外環境變數。

## Netlify 狀態

- 舊 Netlify 站台 `prism-holo-pack` 已於 2026-12-06 **Disable**，不再做為正式部署來源。
- 舊網址 `https://prism-holo-pack.netlify.app/prototype/index.html` 不應再對外分享；若日後重新 Enable，也不會自動成為正式版。
- 保留在 repo 的 `netlify.toml` 只是歷史建置參考；Cloudflare 部署會忽略它。

## Firebase 雲端存檔

1. Firebase 專案：`realtime-database-f7b99`
2. 登入方式只啟用 **Anonymous**；未開啟 Google、Email/Password、SMS MFA 或 Identity Platform 升級。
3. Realtime Database Rules 限制：讀寫路徑必須 `auth.uid === $uid`，payload 只允許 `updatedAt` number、`appVersion` string ≤32、`saveCode` string 1–200000，其他欄位拒絕。
4. 雲端存檔節點規格：

```json
{
  "updatedAt": 1733510400000,
  "appVersion": "prototype-276",
  "saveCode": "現有 encodeSave() 產生的 Base64 存檔碼"
}
```

雲端只保存現有存檔碼，不重新拆解或改動遊戲存檔 schema；命中、閃避、暴擊、暴擊傷害、傷害公式、種族克制、掉落機率與數量、召喚權重、被動冷卻、卡片效果都不在雲端存檔層調整。

## v269 基線與保護層

v250 把選角頁的主角建立、同伴刪除、選中角色與即時 HP／ATK／DEF／等級顯示接到既有 `state.roster` 存檔；v251 把四格改成主角＋同伴的動態卡片與動態資料面板；v253 還原 v252 對主選單命中框造成的向下偏移；v254 改用使用者提供的無聲循環 MP4 作為選角背景，停用舊 CSS 重複動態；v255 依選角背景圖重新貼合建立、刪除、返回、進入遊戲與右上功能按鈕命中框；v256 接入時界幻術師朔月的 4×6 正式 sprite sheet；v257 接入裂界齒刃玄霄的同規格 sprite sheet；v258 把四靈神使、影刃刺客、聖誓狂戰士、皇家馴獸騎兵改列為主角九條轉職分支，並移除草稿最終職業標記；v259 接入見習旅人 4×6 正式 sprite sheet；v260 接入星輝龍騎祭司與午夜秘儀師 4×6 正式 sprite sheet；v261 接入暗影蝠翼遊俠與潮汐星鐘鍊金師 4×6 正式 sprite sheet；v262 接入厄影賜予者與銀刃 4×6 正式 sprite sheet；v263 把原生面向左的守備方 sheet 統一翻轉到面向右，只修正朝向、不調整戰鬥數值；v264 接入霜雷天穹劍聖與華爾滋槍舞者的 4×6 正式 sprite sheet，只補大世界動作幀與 PWA 快取；v265 接入麥爾克與憾地行者的同規格 sprite sheet，憾地行者沿用原生向左翻轉處理；v266 接入赤月炎獄星砲師與深淵女皇的同規格 sprite sheet；v267 接入農夫、礦工、伐木工基礎同伴 sheet，並為活動 BOSS 暴食暴君保留同規格 sheet 與離線快取；v268 接入蜜蜜公主 sheet、以新礦工 sheet 取代先前與伐木工重複的舊礦工素材，並加入大世界戰鬥地形背景層；v269 接入永夜月蝕終焉女帝、基礎礦工、資深與傳說鍛造師、基礎藥劑師、農夫／礦工／伐木菁英與宗師 sheet，以及召喚師露芽二階、三階專用動作 sheet；未新增戰鬥公式、掉落機率或存檔 schema。
v270 把城門見習守衛、森林採集獵人、初階魔法學徒做為普通 Stage 0 卡池同伴接入，三人沿用最低稀有度基礎數值、中性被動與既有召喚權重框架；只補正式 4×6 動作 sheet、參考設定圖與 PWA 快取，未調整命中、閃避、暴擊、傷害公式、種族克制、掉落機率／數量、召喚權重、卡片效果或存檔 schema。

v271 接入主角分支 `beastrider` 的皇家馴獸騎兵正式動作 sheet；另把月蝕樹妖花葬、深淵骨龍噬月、熔火機械巨像赤鋼做為既有區域首領 `moss-titan`、`abyss-dragon`、`magma-tyrant` 的保留素材與離線快取，尚未接入敵方出戰動作映射。本次只補 sheet metadata、CSS 顯示（主角分支）、PWA 快取與 Smoke 檢查；未改動 Boss 計劃 HP／ATK／POWER、掉落、夜戰序列、召喚權重、命中閃避、暴擊、傷害公式、卡片效果或存檔 schema。

v272 接入第五批次與藥劑師四階共八張 4×6 正式動作 sheet：`blacksmith`（一階鍛造師）、`advblacksmith`（二階進階鍛造師）、`seniorherbalist`（三階資深藥劑師）、`advherbalist`（二階進階藥劑師）、`seniorlumber`（二階專業伐木者）、`masterlumber`（四階森林宗師）與 reward-only 特殊 NPC `smith`（煉金工匠），並補齊藥劑師四階 `masterherbalist`（煉金宗師）正式動作 sheet。另接入騎士線 Stage 1 `knight-stage1`、Stage 4 `knight-stage4` 與獸騎線 Stage 3 `beastrider-stage3` 階段專用 sheet；藥劑師三階與四階動作 sheet 依視覺層級對調。本次只補素材、defender／大世界單位 CSS 顯示、PWA 快取、Smoke 斷言與文件；未改動 Boss 計劃 HP／ATK／POWER、掉落、夜戰序列、召喚權重、命中閃避、暴擊、傷害公式、卡片效果、被動冷卻或存檔 schema。

v273 補上 `moss-titan`、`abyss-dragon`、`magma-tyrant` 三張 Boss 完整設定板做為 reference 美術圖，並在大世界地圖首領列提供預覽按鈕；另在翡翠林地、浮空群島、赤紅峽谷野怪池各配置一隻 Boss 隨從一般怪物，維持每區四隻野怪；翡翠林地威脅種族補入不死標籤，浮空群島以不死隨從取代原人形野怪標籤。本次只補參考素材、Boss metadata、一般野怪 metadata、PWA 快取、Smoke 斷言與文件；未改動種族克制係數、Boss 計劃 HP／ATK／POWER、掉落機率與數量、夜戰序列、召喚權重、命中閃避、暴擊、傷害公式、卡片效果、被動冷卻或存檔 schema。

v276 在大世界戰鬥層把有外部 `spriteUrl` 或首領 sheet 的敵人接到通用 Sprite Sheet 動畫器：保留怪物 HP／ATK／掉落表與既有數值，只補 `spriteUrl`／`spriteNativeLeft` 執行期欄位、待機／走路／攻擊／施法／受擊／死亡幀映射、像素銳利 CSS、腳底接觸陰影與受擊閃白壓扁；未設定外部圖的敵人改顯示怪物 icon 徽章，離屏 Canvas 波利 fallback sheet 已移除。Auto-Hunt 狀態機在 ON 時會自動索敵、沿 10×10 隱形碰撞網格 A* 尋路追擊、依射程停步、CD／SP 足夠時自動放技能、怪物清場後先撿光柱掉落物，無怪時在可通行點巡邏，卡點 1 秒未前進會重算路徑或小幅脫困；手動點怪與點地板走位依純掛機需求移除。交易所目前只販賣紅色 HP 藥水與藍色 SP 藥水，持有數放在本機存檔的 `potions` 欄位；自動練功在 HP < 50% 或 SP < 30% 時會扣除對應藥水，不再免費補給。SP、藥水冷卻、掉落光柱、尋路路徑與防卡狀態都是戰鬥 runtime 欄位；雲端只保存既有 opaque saveCode，不拆解本地存檔 schema。命中閃避、暴擊、傷害公式、種族克制、掉落機率與數量、召喚權重、被動冷卻、卡片效果仍沿用 v273 規則。

`prototype/cloud-save.js` 目前行為：

- 未設定 `window.FIREBASE_CONFIG` 時保持停用，本機 localStorage 與存檔碼匯入匯出仍是 fallback；
- 設定 Firebase 後才動態載入 Firebase App、Auth、Realtime Database compat SDK；
- 匿名登入後使用 `saves/<uid>` 節點；
- 本機存檔變更後會節流備份現有 `encodeSave()` 存檔碼；
- 系統選單已補「上傳雲端存檔」「從雲端還原」；
- 還原前會顯示雲端存檔時間並要求確認，避免誤覆蓋本機存檔。

Firebase Web app 的 `apiKey` 是前端公開識別值，不是後端服務帳號私密金鑰；存取權限必須靠 Realtime Database rules 與匿名 UID 隔離。repo 或靜態網站不能放入 service account private key、後端 token 或資料庫管理金鑰。

## 本機驗證

```bash
node --check prototype/home.js
node --check prototype/cloud-save.js
node scripts/smoke-prototype.mjs
npm run copy:web
```

Smoke 會檢查 Firebase 規則只允許本人節點、本機 Firebase config 未進原始碼或 `www/`、`copy:web` 排除未引用素材與本機 config，並檢查 PWA 快取、manifest、選角影片、角色卡片與選單命中框。部署前應確認以上指令全部通過。

## 素材體積注意

目前 `copy:web` 只複製原型實際引用的素材；發布成品約 111 個檔案，最大 PNG 約 8.3 MB，符合 Cloudflare Pages/Workers Static Assets 單檔 25 MiB 與 20,000 檔上限。角色預覽 PNG 與部分地圖 PNG 體積仍偏大，未來可再評估壓縮大圖、縮小解析度或轉 WebP。調整素材路徑或格式後，必須重跑 Smoke，確認角色預覽、地圖預覽、SW 快取與靜態資產檢查都不會斷鏈。
