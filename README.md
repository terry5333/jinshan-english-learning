# 金山高中英語學習網

React + Vite 的金山高中英語學習網，包含學生學習區、教師工作台、管理員介面與口試流程。

Production: https://eng.terry0215.com

## 本機執行

```bash
npm install
npm run dev
```

主要考試、班級、學生、學習內容、排行榜與音檔中繼資料由 Firestore 讀取。空集合會顯示空狀態，不會填入示範學生或考試資料。

## Firebase、Google 登入與自訂網域

1. Firebase 專案 `eng-cshs` 已接入，Firestore Native database 已建立，`firestore.rules` 已部署。
2. Firebase Authentication 使用 Google provider。已將 `eng.terry0215.com` 加入授權網域。
3. Firebase Web App 設定存於本機 `.env.local` 及 Vercel 環境變數；不要提交 `.env.local`。
4. 初始管理員邀請已建立給 `terrylie0215@gmail.com`，教師邀請已建立給 `11405@cshs.ntpc.edu.tw`。兩個帳號首次以 Google 登入時會自動建立角色 profile；教師初始沒有授課班級，可由管理員指派。
5. 班級、學生名單和教材目前由管理端建立，學生資料欄位包含 `classId`、`seat`、`name`。Firestore 集合包含 `users`、`staffInvites`、`classes`、`students`、`exams`、`content`、`media`、`rankings`、`oralSessions`、`oralResults`。

`src/firebase.js` 使用 `.env.local` 初始化 Firebase。教師與管理員以 Google popup 登入，角色由 `users/{uid}` profile 控制；新教師由管理員建立 email 邀請。學生從班級與座號入口進入。空集合會呈現空狀態，正式班級名單、考試與教材需由管理端新增。

## Cloudflare R2 音檔

R2 金鑰只放在 Vercel server-side 環境變數，不可放進 `VITE_` 變數或瀏覽器程式。口說音檔和文法 PDF 上傳會先驗 Firebase ID token 與 `users/{uid}` 的 teacher/admin profile，再簽發 5 分鐘有效的 presigned PUT URL。檔案 key 存在 Firestore `content`，中繼資料寫入 `media`；播放或開啟教材時由 `/api/r2-read-url` 簽發 5 分鐘 GET URL。

在 R2 bucket `eng` 設定 CORS，允許網站來源 `https://eng.terry0215.com`，方法 `GET`、`PUT`，headers `Content-Type`。本機測試可另外允許 `http://localhost:5173`。

## Vercel 部署

正式環境部署於 Vercel，Production URL 為 `https://eng.terry0215.com`。Cloudflare DNS、Vercel 網域驗證與 Firebase Auth 授權網域均已設定。`vercel.json` 已設定 SPA 路由 fallback，`/oral/{sessionId}` 會載入平板口試頁面。

Google OAuth 品牌設定尚待完成。品牌首頁、[隱私權政策](https://eng.terry0215.com/privacy.html)與[服務條款](https://eng.terry0215.com/terms.html)供 OAuth 品牌資料使用。

## 功能

- 學生：班級/座號入口、班級考試查詢、單字/金句翻面練習、口說音檔練習、文法 PDF、小遊戲。
- 教師：授課班級考試新增/編輯/刪除、單字/金句/句子/問答題庫管理、音檔上傳、文法 PDF 管理。
- 管理員：新增班級、貼上 CSV/試算表學生名單、邀請教師與管理員、管理教材及音檔 metadata。
- 口試：建立 Firestore session 與 QR Code；平板頁即時顯示流程；老師選學生、抽取十個單字、逐題評分、輸入句子與問答分數、查詢考試成績。
- 小遊戲：以 Firestore 單字和中文解釋進行英中配對挑戰。排行榜讀取 `rankings` 集合；學生練習積分寫入與學生身分驗證仍需接上正式學生登入流程。
