# media 資料夾

這裡放網站用到的**影片、聲音、圖片、動畫**檔案。

- 上傳：在 GitHub 打開這個資料夾 → **Add file → Upload files** → 拖曳檔案 → **Commit changes**。
- 在 Markdown 裡引用時，路徑一律從 `media/` 開始寫，例如：

```markdown
![訪談片段](media/interview-01.mp4)
![口述錄音](media/oral-a.mp3)
![研究區域圖](media/study-area.png)
```

- 檔名建議只用英文、數字、減號（例如 `interview-01.mp4`），避免空格與中文。
- 可以再分子資料夾，例如 `media/ch1/map.png`，寫成 `![地圖](media/ch1/map.png)`。
- 影片建議 mp4（H.264）；GitHub 網頁上傳單檔上限 25 MB，太大的影片請改放 YouTube。
- HTML 動畫可整包放在子資料夾，例如 `media/animation/index.html`，用法請看網站上的「影音與格式示範」頁。
