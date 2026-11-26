# 影音與格式示範

這一頁示範在 Markdown 裡可以怎麼放**影片、聲音、動畫、圖片、表格、註腳**。灰色框框裡的文字就是要「照抄」到 .md 檔裡的寫法。

> 📁 **檔案放哪裡？** 影片、聲音、圖片一律上傳到網站最外層的 `media/` 資料夾，寫路徑時從 `media/` 開始寫，例如 `media/訪談片段.mp4`。不管這份 md 放在哪一層資料夾，都這樣寫就對了。

## 影片

把影片檔上傳到 `media/` 之後，用「圖片語法」寫，網站會自動變成有聲音的播放器（不會自動播放）：

```markdown
![第一次田野訪談片段](media/interview-01.mp4)
```

- 支援 `.mp4`、`.webm`、`.mov`（建議用 mp4，各種瀏覽器都能播）。
- 中括號裡的文字會變成影片下方的說明。
- GitHub 單一檔案上限 100 MB、網頁上傳上限 25 MB；太大的影片建議放 YouTube。

## YouTube 影片

把 YouTube 網址**單獨放一行**（前後空一行），就會自動變成會跟著螢幕縮放的影片框：

```markdown
這是我在研討會的發表：

https://www.youtube.com/watch?v=XXXXXXXXXXX

（上面那行會變成影片）
```

也可以用圖片語法加上說明文字：`![研討會發表](https://youtu.be/XXXXXXXXXXX)`。

## 聲音

```markdown
![受訪者 A 的口述（節錄）](media/oral-history-a.mp3)
```

支援 `.mp3`、`.wav`、`.m4a`，會變成一條播放列。

## 圖片與 GIF 動畫

```markdown
![研究區域位置圖](media/study-area.png)
![操作流程動畫](media/workflow.gif)
```

`.png`、`.jpg`、`.gif`、`.webp`、`.svg` 都可以，GIF 會自己動。

## HTML 動畫（iframe 嵌入）

如果有一個做好的 HTML 動畫檔（例如 `media/animation/index.html`），可以這樣嵌入：

```html
<div class="embed embed-anim">
  <iframe src="media/animation/index.html" title="土地利用變遷動畫"></iframe>
</div>
```

想改變長寬比例（例如正方形），在 div 加上 `style="aspect-ratio: 1 / 1"`。也可以直接用圖片語法：`![說明](media/animation/index.html)`。

下面是一個直接寫在 Markdown 裡的小動畫（SVG），示範網頁可以放會動的內容：

<div class="embed embed-anim" style="aspect-ratio: 3 / 1">
<svg viewBox="0 0 300 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="太陽在森林上方升起的小動畫" style="position:absolute;inset:0;width:100%;height:100%">
  <defs>
    <radialGradient id="demo-sun"><stop offset="0" stop-color="#ffe28a"/><stop offset="1" stop-color="#f2b33c" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="150" cy="70" r="40" fill="url(#demo-sun)">
    <animate attributeName="cy" values="85;40;85" dur="8s" repeatCount="indefinite"/>
  </circle>
  <g fill="#5f9a4e" opacity=".85">
    <path d="M20 100 L45 45 L70 100Z"/><path d="M60 100 L90 35 L120 100Z"/><path d="M180 100 L210 40 L240 100Z"/><path d="M230 100 L258 50 L286 100Z"/>
  </g>
  <g fill="#3f7a3a" opacity=".9">
    <path d="M100 100 L125 55 L150 100Z"/><path d="M140 100 L170 60 L200 100Z"/>
  </g>
</svg>
</div>

## 表格

```markdown
| 年份 | 樣區數 | 備註 |
|------|-------:|------|
| 2024 | 12 | 前測 |
| 2025 | 30 | 正式調查 |
```

| 年份 | 樣區數 | 備註 |
|------|-------:|------|
| 2024 | 12 | 前測，以花蓮縣壽豐鄉為主 |
| 2025 | 30 | 正式調查，擴大到台東縱谷 |
| 2026 | 30 | 追蹤調查與訪談 |

> 手機上表格太寬時，可以左右滑動。

## 引用、註腳與程式碼

> 「好的研究問題，常常來自田野裡一句不經意的話。」

文字後面加上 `[^1]` 就會出現註腳上標[^1]，註腳內容寫在頁面任何地方都可以[^note]。

```markdown
文字後面加上註腳[^1]。

[^1]: 這是註腳的內容，會自動排到頁面最下方。
```

行內程式碼用反引號：`section.json`；多行程式碼用三個反引號包起來。

## 待辦清單

- [x] 建立網站框架
- [ ] 上傳第一章草稿
- [ ] 放上田野訪談影片

[^1]: 這是第一個註腳的範例內容。
[^note]: 註腳的名稱可以是數字，也可以是英文，例如 `[^note]`；網站會自動依出現順序編號。
