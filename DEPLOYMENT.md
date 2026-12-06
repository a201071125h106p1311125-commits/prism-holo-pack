# 部署與雲端存檔計畫（GitHub 公開Repo / Netlify / Firebase）

目前原型本機執行在 `http://127.0.0.1:4180`，這不是外部固定網址；關閉電腦或更換瀏覽器後，本機 `localStorage` 進度不會自動跟著走。

## 目標架構

```text
GitHub 公開Repo
  └─ Netlify 連線同一個 repo，發布靜態 PWA
      └─ 固定網址：https://<netlify-site-name>.netlify.app

Firebase Realtime Database
  └─ 匿名登入後，只允許讀寫自己的存檔節點
      └─ saves/<firebase-uid>/ { updatedAt, appVersion, saveCode }
```

靜態網站負責提供遊戲程式與素材；Firebase 負責保存角色存檔。固定網址本身不會自動產生雲端存檔，兩者是分開的服務。

## GitHub 目前狀態

- 公開 Repo：`https://github.com/a201071125h106p1311125-commits/prism-holo-pack`
- 初始 commit 已推到 `main`；首次 Prototype Smoke 已在 GitHub Actions 成功通過。
- Android debug APK workflow 已改為 **只允許手動觸發**，push 時不會自動建 APK；日後需要測試包時，在 Actions 頁面手動執行即可。
- `www/`、`node_modules/`、本機 Firebase config、`archive/` 與未接入的測試 sprite 不會進入 repo。

## 已先準備的本機檔案

- `netlify.toml`：Netlify 建置指令與發布目錄。
- `.github/workflows/prototype-smoke.yml`：推送或 Pull Request 時跑 JavaScript 語法檢查、原型 Smoke 與靜態 bundle 產生。
- `firebase.database.rules.json`：Firebase Realtime Database 安全規則。
- `prototype/firebase.config.example.js`：Firebase web config 範本。
- `.gitignore`：排除 `node_modules/`、產生後的 `www/`、本機 Firebase config、環境變數、本機參考素材壓縮目錄與未接入的測試 sprite。
- `scripts/copy-web.mjs`：只把原型程式實際參照的素材複製進 `www/`，未接入的測試圖與本地參考畫面不會進 Netlify 或 Android 靜態包。

## Netlify 固定網址狀態

- 公開網址：`https://prism-holo-pack.netlify.app/prototype/index.html`
- Netlify 後台：`https://app.netlify.com/projects/prism-holo-pack`
- 已連結 GitHub repo：`https://github.com/a201071125h106p1311125-commits/prism-holo-pack`
- 目前 Netlify 專案已設為 public，部署狀態 `ready`，部署 commit 為 `ebdc529fed466f29eef79d56ec6fc8fcffa1e255`。
- 已外部驗證：首頁、`prototype/index.html`、`home.js`、`cloud-save.js`、`firebase-config.public.js`、`sw.js`、manifest、兩個 PWA icon、主選單背景、選角背景、騎士與盜賊 sprite 皆回傳 HTTP 200；前端版本更新為 v254。
- Firebase 匿名登入與 Realtime Database 已接入前端；`prototype/firebase-config.public.js` 只保存 Firebase 網頁應用程式公開識別值，不包含服務帳號私密金鑰。未登入讀取根節點與 `saves` 節點皆回 401 Permission denied，表示 Rules 已生效。VM 網路對 `identitytoolkit.googleapis.com` 出現 tunnel 連線失敗，因此匿名 token、雲端寫入與還原仍需在一般瀏覽器網路環境做最後端到端確認。

## Netlify 部署步驟紀錄

1. GitHub 公開 repo 已建立並推送完成。
2. 在 Netlify 選擇 **Import an existing project**，連線該 GitHub repo；雲端 VM 目前沒有 Netlify CLI 或 Netlify 授權 token，所以這一步需要你在 Netlify 網頁用 GitHub 登入授權。
3. Netlify 讀取 `netlify.toml`：
   - 建置指令：`(npm ci || npm install) && npm run copy:web`
   - 發布目錄：`www`
4. 首次部署後取得 Netlify 副網址，例如 `https://prism-holo-pack.netlify.app`。
5. 若要自訂網址，可在 Netlify 重新命名 site，之後再綁定自己的網域；Netlify 副網址在 site 未刪除前可固定使用。

注意：`www/` 是建置產物，Netlify 會重新產生；本機 `www/` 已加入 `.gitignore`，不需要手動提交。

## Firebase 雲端存檔步驟

1. 在 Firebase Console 建立專案。
2. 開啟 **Authentication → Sign-in method → Anonymous**。
3. 建立 **Realtime Database**，把 `firebase.database.rules.json` 內容貼到 Rules 並發布。
4. 註冊一個 Web app，複製 Firebase web config。
5. 本機複製 `prototype/firebase.config.example.js` 為 `prototype/firebase-config.js`，貼入 config；這個檔案已被 Git 忽略。
6. 遊戲端雲端存檔節點規格：

```json
{
  "updatedAt": 1733510400000,
  "appVersion": "prototype-254",
  "saveCode": "現有 encodeSave() 產生的 Base64 存檔碼"
}
```

雲端只保存現有存檔碼，不重新拆解或改動遊戲存檔 schema；命中、閃避、暴擊、傷害公式、種族克制、掉落機率與數量、召喚權重、被動冷卻、卡片效果都不在雲端存檔層調整。

## 已接入的遊戲端保護層

v247 已加入 `prototype/cloud-save.js` guarded adapter；v248–v249 修正初始化被快取成停用、重試時舊請求覆寫新狀態的問題，並在系統選單即時顯示連線中、已登入、已同步或錯誤狀態，上傳與還原結果會直接出現在雲端存檔面板。v250 把選角頁的主角建立、同伴刪除、選中角色與即時 HP／ATK／DEF／等級顯示接到既有 `state.roster` 存檔；v251 進一步把四格改成主角＋同伴的動態卡片與動態資料面板；v253 還原 v252 對主選單命中框造成的向下偏移；v254 改用使用者提供的無聲循環 MP4 作為選角背景，停用舊 CSS 重複動態，並依影片按鈕對齊選角頁命中框；未新增戰鬥公式、掉落機率或存檔 schema。

`prototype/cloud-save.js` 目前行為：

- 未設定 `window.FIREBASE_CONFIG` 時保持停用，本機 localStorage 與存檔碼匯入匯出仍是 fallback；
- 設定 Firebase 後才動態載入 Firebase App、Auth、Realtime Database compat SDK；
- 匿名登入後使用 `saves/<uid>` 節點；
- 本機存檔變更後會節流備份現有 `encodeSave()` 存檔碼；
- 系統選單已補「上傳雲端存檔」「從雲端還原」；
- 還原前會顯示雲端存檔時間並要求確認，避免誤覆蓋本機存檔。

Firebase Console 端目前已確認匿名登入啟用、Rules 拒絕未登入存取；Web app config 已寫入公開前端檔。剩下未完成的是在可連上 `identitytoolkit.googleapis.com` 的一般瀏覽器網路中，確認匿名登入取得 UID、雲端寫入同一 `saves/<uid>` 節點、讀回相同 payload，以及其他 UID 無法存取該節點。VM 本身的 Identity Toolkit 連線失敗不代表玩家瀏覽器也會失敗。

Firebase Web app 的 `apiKey` 是前端公開識別值，不是後端服務帳號私密金鑰；存取權限必須靠 Realtime Database rules 與匿名 UID 隔離。無論用 Netlify 建置環境變數產生前端 config，還是提交一個已確認可公開的前端 config 檔，都不能把 service account private key、後端 token 或資料庫管理金鑰放進 repo 或靜態網站。

## 公開 repo 前素材檢查

Repo 公開前必須確認所有素材可公開：

- AI 生成角色、sprite sheet、背景圖需確認無第三方品牌或版權角色。
- 原始 README／LICENSE 提到 `assets/brand/` 的 SimpleMkt 字標與舞台背景保留品牌權利；公開部署自有產品前應取代或移除該目錄素材。
- 不要把本機 Firebase 私密金鑰、後端 token、存檔或離線 QA 截圖提交到公開 repo。
- `archive/` 與 `assets/sprites/knight-test-sheet.png` 是本地參考或未接入測試素材，已加入 `.gitignore`；若之後要公開歷史素材，需另外確認授權。
- `.github/workflows/android-apk.yml` 目前只保留 `workflow_dispatch` 手動觸發；push 到 `main` 不會自動建立 debug APK。

## 本機驗證

```bash
node --check prototype/home.js
node --check prototype/cloud-save.js
node scripts/smoke-prototype.mjs
npm run copy:web
```

Smoke 會檢查 Firebase 規則只允許本人節點、本機 Firebase config 未進原始碼或 `www/`、`copy:web` 會排除未引用素材與本機 config。通過後，Netlify 建置時會執行同等檢查再發布 `www/` 靜態 bundle。

## 素材體積注意

目前 `copy:web` 只複製原型實際引用的素材，但角色預覽 PNG 與部分地圖 PNG 體積仍偏大；公開 Netlify 或 GitHub 前可再評估壓縮大圖、縮小解析度或轉 WebP。調整素材路徑或格式後，必須重跑 Smoke，確認角色預覽、地圖預覽、SW 快取與靜態資產檢查都不會斷鏈。
