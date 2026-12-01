# 歐哈哪 OHANA 1.1.0

歐哈哪用來記錄你和朋友、家人之間的代墊、借款與還款。每位人物的餘額來自全部交易。正數代表對方欠你，負數代表你欠對方。總覽分別列出應收、應付和淨餘額。

程式使用 React、TypeScript、Vite、Lucide、IndexedDB 和 Service Worker。人物、照片、交易與外觀設定保存在裝置上。首次完成離線快取後，可離線查看、編輯、結清及備份。

## 專案結構

| 位置 | 用途 |
| --- | --- |
| `src/App.tsx`、`src/ui.tsx`、`src/styles.css` | 總覽、人物詳細頁、交易列表及共用介面 |
| `src/forms.tsx`、`src/settings.tsx` | 人物與交易表單、外觀、備份及安裝說明 |
| `src/model.ts`、`src/db.ts` | 金額解析、整數分計算、IndexedDB 與原子交易 |
| `src/backup.ts`、`src/photos.ts`、`src/PhotoCropDialog.tsx` | 備份資料驗證、本機照片處理及裁切介面 |
| `public/` | PWA manifest、App 圖示及 GitHub Pages 用的 `.nojekyll` |
| `scripts/build-sw.mjs` | 依正式建置產生版本化的 Service Worker |
| `tests/` | 金額、交易、備份的自動化測試及 Chromium 操作流程 |
| `.github/workflows/pages.yml` | GitHub Pages 建置與部署流程 |

## 在 Windows 啟動

1. 從 [Node.js 官網](https://nodejs.org/) 安裝 Node.js 24 LTS。完成後打開 **命令提示字元**，用 `node -v` 和 `npm -v` 確認可執行。
2. 解壓專案。在檔案總管開啟含有 `package.json` 的 `ohana` 資料夾，在路徑列輸入 `cmd` 並按 Enter。
3. 執行下列指令，使用瀏覽器開啟終端機顯示的位址，預設為 `http://localhost:5173/`。

```sh
npm ci
npm run dev
```

開發伺服器提供即時更新。要在這台電腦試用正式版與離線模式，請改用下列指令，再開啟 `http://localhost:4173/`。

```sh
npm run build
npm run preview
```

### 在同一個 Wi-Fi 用 iPhone 預覽

1. Windows 與 iPhone 連到同一個 Wi-Fi。在專案資料夾執行 `npm run dev -- --host 0.0.0.0`。若 Windows 跳出防火牆提示，可允許 Node.js 在私人網路上通訊。
2. 開啟另一個命令提示字元，執行 `ipconfig`，找到 Wi-Fi 介面下的 IPv4 位址。
3. 在 iPhone Safari 開啟 `http://電腦的IPv4位址:5173/`，連接埠以終端機顯示為準。

區域網路的普通 HTTP 可預覽頁面與本機資料流程。Service Worker 和完整的離線安裝需要安全來源，請使用 HTTPS 正式站。電腦上的 `localhost` 是瀏覽器允許的開發例外。區網預覽、正式站、不同網域或連接埠的資料各自獨立，可用備份搬移。

## 正式建置與測試

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`dist/` 是完整的靜態網站，包含離線所需的資源。建置後的 Playwright 測試會把網站分別放在根路徑及 `/ohana/`，用 Chromium 模擬手機視窗，測試交易、備份、離線及子路徑。已有 Chromium 的環境可用 `OHANA_CHROMIUM` 指向執行檔。iPhone 的主畫面安裝、檔案分享、相簿選取、安全區與鍵盤仍須實機驗證。

## 免費部署到 GitHub Pages

1. 你決定公開時，在 GitHub 建立 repository，例如 `ohana`。GitHub Free 的個人 Pages 通常需要公開 repository，程式碼與網站皆可能公開。
2. 將專案原始檔上傳到 `main` 分支，含 `.github/workflows/pages.yml` 和 `package-lock.json`。請勿上傳 `node_modules`、`dist` 或私人 JSON 備份。
3. 在 GitHub repository 的 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。
4. 前往 **Actions → Build and deploy OHANA → Run workflow**，選擇 `main` 後執行。之後推送 `main` 會重新部署。
5. 成功後使用 **Settings → Pages** 顯示的 HTTPS 網址，例如 `https://你的帳號.github.io/ohana/`。保留路徑尾端的斜線。子路徑使用相對資源路徑，毋須改 Vite 的 base。

也可把 `npm run build` 產生的 `dist/` 上傳到支援 HTTPS 的免費靜態託管平台，例如 Cloudflare Pages 的 Direct Upload。只上傳網站檔案，私人備份留在自己的裝置。

可以把 HTTPS 網址分享給朋友。每位使用者的帳目存於各自的瀏覽器或主畫面 App，分享網址不會同步帳目。

## 安裝到 iPhone 主畫面

1. 用 Safari 開啟部署好的 HTTPS 網址。
2. 點「分享」→「加入主畫面」。若顯示「以網頁 App 開啟」，請啟用，再點「加入」。
3. 從主畫面開啟「歐哈哪」。第一次請保持連線，在「設定 → 資料與備份」看到離線可用後再關閉網路測試。
4. 若在 Safari 已記帳，而加入主畫面後看不到帳目，請在 Safari 匯出舊資料，再於主畫面 App 匯入。

## 備份及還原

- **匯出**　開啟「設定 → 匯出備份」。選「下載 JSON」，或在支援的裝置點「分享檔案 → 儲存到檔案」，存到裝置或 iCloud Drive。JSON 包含姓名、照片、交易及外觀設定，請妥善保管。
- **還原**　開啟「設定 → 匯入備份」，在檔案 App 選取 JSON。先核對人物和交易數，再按「確認取代」。選擇確認後會一次取代現有資料，無法合併。若還要保留現有帳目，請先匯出。
- **照片**　新增或編輯人物時，選擇大頭貼即可開啟圓形裁切預覽。拖曳照片移動位置，用雙指或滑桿縮放，也可每次旋轉 90°或重設。按「確認裁切」會產生 JPEG，再按「新增人物」或「儲存變更」儲存到裝置。取消裁切會保留原有大頭貼。完成離線快取後也能裁切，匯出及還原備份會保留裁切後的照片。若裝置無法讀取選取的格式，可以改選 JPEG 或 PNG。
- **儲存限制**　App 會向瀏覽器申請持久化儲存，是否授予由瀏覽器決定。清除網站資料、私密瀏覽結束、系統回收儲存空間或更換裝置都可能使資料消失。部署網址或來源改變前，請在舊網址匯出，再到新網址還原。

## 更新版本

更新程式後，調整 `package.json` 和 `src/model.ts` 的版本，執行 `npm install --package-lock-only`、測試並重建。部署到原來的 HTTPS 網址。新版本完成快取後，關閉所有歐哈哪分頁與主畫面 App，再重新開啟。Service Worker 只清理舊版網站資源快取，IndexedDB 保留帳目。變更資料庫結構時，在 `src/db.ts` 增加資料庫版本與升級步驟，並驗證舊資料可以讀取。
