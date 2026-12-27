# 台灣小算盤

繁體中文免費線上小工具網站，托管於 GitHub Pages：https://kurai0000001-ui.github.io/

- 修改內容：編輯 `scripts/pages/*.html`（正文）與 `assets/*.js`，再執行 `python3 scripts/build.py` 產生各頁 `index.html` 與 `sitemap.xml`。
- AdSense 通過後：在 `scripts/build.py` 填入 `ADSENSE_CLIENT`，並新增 `ads.txt`。
- 2027 健保級距為預估值，健保署公告後需更新 `assets/salary.js`。
- 小遊戲：`games/<名稱>/index.html` 各自獨立維護，共用 `games/common.js`、`games/common.css`；總覽頁由 build.py 產生。3D 遊戲用 `games/lib/` 的 three.js（MIT）。規則測試：`node scripts/test-games.js`。
