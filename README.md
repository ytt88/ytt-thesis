# YTT 碩論網站 — 編輯說明

網站網址：<https://ytt88.github.io/ytt-thesis/>

這個網站的所有內容都是 **Markdown（.md）文字檔**，放在 `content/` 資料夾裡。
你**不需要會寫程式**：在 GitHub 網頁上修改文字、按存檔，等 1～2 分鐘，網站就會自動更新。

---

## 目錄

1. [網站的檔案在哪裡](#網站的檔案在哪裡)
2. [修改文字](#修改文字)
3. [新增子頁](#新增子頁)（子頁、孫頁、曾孫頁）
4. [放影片](#放影片)（影片、聲音、圖片、動畫）
5. [改預設主題](#改預設主題)
6. [Claude 討論記錄的格式](#claude-討論記錄的格式)
7. [第一次發布到 GitHub Pages](#第一次發布到-github-pages)
8. [在自己電腦上預覽](#在自己電腦上預覽)
9. [出問題時](#出問題時)

---

## 網站的檔案在哪裡

```
ytt-thesis/
├─ index.html          ← 網站外框（不用改）
├─ assets/             ← 樣式與程式（不用改）
├─ media/              ← 放影片、聲音、圖片、動畫
└─ content/            ← ★ 所有內容都在這裡 ★
   ├─ site.json        ← 全站設定（網站標題、預設風格、三個區塊）
   ├─ home.md          ← 首頁
   ├─ media-demo.md    ← 影音與格式示範頁
   ├─ 01-thesis/       ← 01 碩士論文
   ├─ 02-claude-log/   ← 02 與 Claude 討論記錄
   └─ 03-courses/      ← 03 修課
```

每個區塊資料夾裡都有：

- `section.json`：這個區塊的**目錄表**（有哪些頁、標題叫什麼、對應哪個 md 檔）。
- `index.md`：區塊首頁。
- 其他 `.md`：各個頁面的內容。

---

## 修改文字

**最簡單的方法：**

1. 打開網站，到你想改的那一頁。
2. 點右上角的 **✏️ 編輯此頁**，會跳到 GitHub 的編輯畫面（需要先登入 GitHub）。
3. 直接修改文字。
4. 按右上角綠色的 **Commit changes…**，再按一次 **Commit changes**。
5. 等 1～2 分鐘，回到網站按重新整理（F5）就看到新內容。

**Markdown 常用寫法小抄：**

| 想要的效果 | 寫法 |
|---|---|
| 大標題 | `# 標題`（每頁第一行用一次） |
| 段落標題 | `## 標題`、`### 小標題` |
| 粗體 | `**重要的字**` |
| 項目清單 | 每行開頭 `- ` |
| 編號清單 | 每行開頭 `1. `、`2. ` |
| 連結 | `[顯示文字](https://網址)` |
| 連到站內其他頁 | `[第一章](#/01-thesis/ch1)` |
| 引用 | 開頭 `> ` |
| 註腳 | 文字後 `[^1]`，另一行寫 `[^1]: 註腳內容` |
| 待辦勾選 | `- [ ] 未完成`、`- [x] 已完成` |

> 💡 頁面中有 3 個以上的 `##`／`###` 標題時，網站會自動在旁邊產生「本頁目錄」。

---

## 新增子頁

網站的左側目錄是依照每個區塊的 `section.json` 產生的。新增一頁要做 **兩件事**：
**(A) 建立 .md 檔**、**(B) 在 section.json 登記它**。

> 網站上每一頁右上角都有 **＋ 新增子頁** 按鈕，點開會直接給你這兩個步驟的連結。

### (A) 建立 .md 檔

1. 在 GitHub 打開該區塊的資料夾，例如 `content/01-thesis/`。
2. 點 **Add file → Create new file**。
3. 檔名請用**英文、數字、減號**（例如 `ch2.md`）。若要放進子資料夾，直接在檔名打 `ch2/2-1.md`，GitHub 會自動建資料夾。
4. 貼上內容，按 **Commit changes**。

### (B) 在 section.json 登記

打開該區塊的 `section.json`，按鉛筆圖示編輯。格式如下：

```json
{
  "title": "01 碩士論文",
  "index": "index.md",
  "pages": [
    { "id": "ch1", "title": "第一章 緒論", "file": "ch1.md",
      "children": [
        { "id": "ch1-1", "title": "1.1 研究背景", "file": "ch1/1-1.md",
          "children": [
            { "id": "ch1-1-1", "title": "1.1.1 花蓮的農業轉型", "file": "ch1/1-1/1.md" }
          ]
        },
        { "id": "ch1-2", "title": "1.2 研究目的", "file": "ch1/1-2.md" }
      ]
    },
    { "id": "ch2", "title": "第二章 文獻回顧", "file": "ch2.md" }
  ]
}
```

- **子頁**：放在某一頁的 `"children": [ … ]` 裡。
- **孫頁、曾孫頁**：在子頁裡再加 `"children"`，一層一層往下，幾層都可以。
- `id`：網址用的代號，只能用英文、數字、減號，同一層不可重複。網址會長這樣：`#/01-thesis/ch1/ch1-1`。
- `title`：顯示在目錄上的中文標題。
- `file`：md 檔的位置，從**該區塊資料夾**開始算（不用寫 `content/01-thesis/`）。
- 目錄的**順序**就是 section.json 裡的順序，想調整順序就搬動那一筆。

**⚠️ JSON 很挑剔，最常見的錯誤：**

- 每一筆之間要有**逗號**，但**最後一筆後面不能有逗號**。
- 文字一律用**半形雙引號** `"`，不能用中文引號「」或 “ ”。
- 大括號 `{ }`、中括號 `[ ]` 要成對。
- 如果改壞了，網站該區塊會顯示「section.json 格式有誤」並告訴你錯在哪；也可以把內容貼到 <https://jsonlint.com/> 檢查。

---

## 放影片

**規則：影片、聲音、圖片都上傳到最外層的 `media/` 資料夾，路徑一律寫 `media/檔名`。**
不管 md 檔放在哪一層，都這樣寫，網站會自己找到。（檔名建議用英文，避免空格。）

**上傳檔案：** 在 GitHub 打開 `media/` 資料夾 → **Add file → Upload files** → 拖曳檔案進去 → **Commit changes**。

| 類型 | 寫法 | 結果 |
|---|---|---|
| 影片 `.mp4` `.webm` `.mov` | `![影片說明](media/interview.mp4)` | 有聲音的播放器，不會自動播放 |
| 聲音 `.mp3` `.wav` `.m4a` | `![錄音說明](media/talk.mp3)` | 聲音播放列 |
| 圖片 `.png` `.jpg` `.gif` `.webp` `.svg` | `![圖片說明](media/map.png)` | 圖片（GIF 會動） |
| YouTube | 把網址**單獨放一行**（前後空一行） | 自動變成影片框 |
| HTML 動畫 | `![動畫說明](media/anim/index.html)` 或 `<iframe>` | 嵌入的動畫框 |

- 中括號 `[ ]` 裡的文字會變成下方的說明文字。
- GitHub **網頁上傳**單檔上限 25 MB、儲存庫單檔上限 100 MB；大影片請放 YouTube 再貼網址。
- Markdown 裡也可以直接寫 HTML，例如 `<video controls src="media/a.mp4"></video>`。
- 完整範例請看網站上的「**影音與格式示範**」頁（`content/media-demo.md`）。

---

## 改預設主題

網站右上角的 **風格** 按鈕，訪客可以自己切換，選擇會記在他自己的瀏覽器裡。
要改「第一次打開時」的預設風格，編輯 `content/site.json` 的 `defaultTheme`：

| 代號 | 風格 |
|---|---|
| `forest-sun` | 森林陽光（目前預設） |
| `misty-lake` | 晨霧湖畔 |
| `autumn-maple` | 秋楓暖陽 |
| `sakura-spring` | 櫻花春日 |
| `night-firefly` | 夜森螢光（深色） |

例如：`"defaultTheme": "autumn-maple",`

> 已經手動選過風格的人，會繼續看到自己選的那一個。

`site.json` 裡也可以改網站標題 `title`、副標題 `subtitle`，以及首頁卡片上的說明 `description`、圖示 `icon`。

---

## Claude 討論記錄的格式

`content/02-claude-log/kuo-group.md` 和 `other.md` 會由 Claude 自動追加條目。規則：

- 檔案裡有一行 `<!-- LOG-ENTRIES-START -->`，**請不要刪除**，新條目會插在這行的正下方（所以最新的在最上面）。
- 每筆條目格式：

```markdown
## 2026-11-26　討論標題

**討論重點**
- ……

**結論**
- ……

**待辦**
- [ ] ……

---
```

---

## 第一次發布到 GitHub Pages

1. 登入 GitHub（帳號 `ytt88`），右上角 **＋ → New repository**，名稱填 `ytt-thesis`，選 **Public**，按 **Create repository**。
2. 在新 repo 頁面點 **uploading an existing file**，把 `ytt-thesis-site` 資料夾**裡面的所有東西**（不是資料夾本身）拖進去，按 **Commit changes**。
   - 注意 `.nojekyll` 這個檔案也要上傳（它是隱藏檔，若拖不進去，可以在 GitHub 用 **Add file → Create new file** 建一個空的、檔名叫 `.nojekyll`）。
3. 到 repo 的 **Settings → Pages**，Source 選 **Deploy from a branch**，Branch 選 **main**、資料夾選 **/(root)**，按 **Save**。
4. 等 1～3 分鐘，打開 <https://ytt88.github.io/ytt-thesis/> 就能看到網站。

---

## 在自己電腦上預覽

直接雙擊 `index.html` 會看不到內容（瀏覽器安全限制擋住讀檔）。要在本機預覽：

1. 在 `ytt-thesis-site\tools\serve.ps1` 按右鍵 → **用 PowerShell 執行**；或在 PowerShell 輸入：
   ```
   powershell -ExecutionPolicy Bypass -File .\tools\serve.ps1
   ```
2. 用瀏覽器打開 <http://localhost:8377/>。
3. 看完把 PowerShell 視窗關掉即可。

---

## 出問題時

| 狀況 | 可能原因 |
|---|---|
| 頁面顯示「此頁尚未建立」 | section.json 寫的 `file` 路徑和實際檔名不一樣（大小寫也要一樣） |
| 整個區塊顯示「籌備中」或「格式有誤」 | 該區塊的 section.json 不存在或 JSON 寫錯 |
| 改了內容但網站沒變 | GitHub Pages 需要 1～3 分鐘更新；請按 Ctrl+F5 強制重新整理 |
| 影片無法播放 | 路徑要寫 `media/…`；建議轉成 mp4（H.264）格式 |
| 目錄沒有出現新頁 | 只建了 md 檔，忘了在 section.json 登記 |
