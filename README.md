# 金山高中英語學習網

React + Vite 的金山高中英語學習網，包含學生學習區、教師工作台、管理員介面與口試流程。

Production: https://eng.terry0215.com (DNS 設定完成後可用)

## 本機執行

```bash
npm install
npm run dev
```

主要考試、班級、學生、學習內容、排行榜與音檔中繼資料由 Firestore 讀取。空集合會顯示空狀態，不會填入示範學生或考試資料。

## Firebase、Google 登入與自訂網域

1. Firebase 專案 `eng-cshs` 已接入，Firestore Native database 已建立，`firestore.rules` 已部署。
2. Firebase Authentication 使用 Google provider。需在 Firebase Console 的授權網域加入 `eng.terry0215.com`，才能從自訂網域使用 Google 登入。
3. Firebase Web App 設定存於本機 `.env.local` 及 Vercel 環境變數；不要提交 `.env.local`。
4. 使用受信任管理程序建立 `users/{uid}` profile，欄位包含 `role: "teacher" | "admin"` 與 `classIds`。學生資料放在 `students` 集合，欄位包含 `classId`、`seat`、`name`。
5. Firestore 集合：`users`、`classes`、`students`、`exams`、`content`、`media`、`rankings`、`oralResults`。新專案集合目前沒有學校名單與教材資料，需要由管理端或 Firestore 匯入正式內容。

`src/firebase.js` 使用 `.env.local` 初始化 Firebase，教師與管理員入口以 Google popup 登入，並讀取 `users/{uid}` profile 確認角色。頁面內容使用 Firestore 即時讀取；教師可新增考試及上傳口說音檔，口試成績會寫入 `oralResults`。Firestore 目前沒有已提供的正式班級名單、單字、文法 PDF 或考試資料，因此相關畫面會呈現空狀態。

## Cloudflare R2 音檔

R2 金鑰只能放在 Vercel server-side 環境變數，不可放進 `VITE_` 前綴變數或瀏覽器程式。R2 account ID、endpoint、bucket `eng` 和兩個存取金鑰已加至 Vercel Production 與 Preview。口說題庫音檔上傳會先驗 Firebase ID token 與 `users/{uid}` 的 teacher/admin profile，再簽發 5 分鐘有效的 presigned PUT URL，最後把 object key 存進 Firestore `media` 集合。

第一次啟用上傳前，請在 R2 bucket `eng` 設定 CORS，允許網站來源 `https://eng.terry0215.com`，方法 `PUT`，headers `Content-Type`。本機測試可另外允許 `http://localhost:5173`。

## Vercel 部署

正式環境部署於 Vercel，Production URL 為 `https://eng.terry0215.com`。Vercel 專案已綁定該自訂網域；Cloudflare DNS 尚需新增 `CNAME`：名稱 `eng`，目標 `d596057d589692da.vercel-dns-017.com`，並關閉 Proxy（DNS only）。完成後於 Firebase Authentication 授權網域加入 `eng.terry0215.com`。`vercel.json` 已設定 SPA 路由 fallback。

## 目前原型涵蓋

- 學生：班級/座號入口、班級考試查詢、口說練習分類、單字/金句範圍、PDF 講義、小遊戲與排行榜。
- 教師：班級考試管理、考試類型新增、單字/句子/問答題庫、音檔管理入口、PDF 上傳入口、口試成績/開考流程示意。
- 管理員：教師與學生名單管理、內容區和音檔管理入口。
- 口試流程：從 Firestore 讀取考試與班級學生，單字評分及句子、問答分數寫入 `oralResults`。平板 QR 配對仍是流程入口示意，尚未完成平板獨立路由與即時同步 session。
