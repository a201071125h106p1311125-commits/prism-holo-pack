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
  "appVersion": "prototype-254",
  "saveCode": "現有 encodeSave() 產生的 Base64 存檔碼"
}
```

雲端只保存現有存檔碼，不重新拆解或改動遊戲存檔 schema；命中、閃避、暴擊、暴擊傷害、傷害公式、種族克制、掉落機率與數量、召喚權重、被動冷卻、卡片效果都不在雲端存檔層調整。

## v254 基線與保護層

v250 把選角頁的主角建立、同伴刪除、選中角色與即時 HP／ATK／DEF／等級顯示接到既有 `state.roster` 存檔；v251 把四格改成主角＋同伴的動態卡片與動態資料面板；v253 還原 v252 對主選單命中框造成的向下偏移；v254 改用使用者提供的無聲循環 MP4 作為選角背景，停用舊 CSS 重複動態，並依影片按鈕對齊選角頁命中框；未新增戰鬥公式、掉落機率或存檔 schema。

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
