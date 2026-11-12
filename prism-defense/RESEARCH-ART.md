# 圖像研究樹交接

保留現有 15 項永久研究及其效果、花費、存檔鍵與解鎖順序。互動改成先點圖示檢視，再點「升級技能」消耗晶核；鎖住、已完成或戰鬥中的技能仍可檢視。準備階段可免費重置。

## 素材

- `public/art/research-tree-v4.png`：白色發光樹幹，加深的灰紫、藍灰、灰綠背景；依三個分支、每枝五項技能生成。以既有塔的溫潤像素材質為主要風格參考。枝幹暗部藏有淡紫與灰綠，白樹保持原色，加入沿枝幹的暖白光暈。
- `public/art/research-icons-flat-v3.png`：獨立透明圖示圖集，5 欄 × 3 列。以簡單輪廓和少量色階呈現技能；和樹背景分開使用，介面另外疊上共同的像素六角形底。
- `art-reference/research-branch-layout-v2.png`：生成前使用的技能位置配置圖。實際生成後的端點座標記錄於 `src/research.js` 的 `BRANCHES.points`，以百分比定位。
- `art-reference/research-tree-light-v2.png`：背景加深前的保留版本。
- `art-reference/research-icons-dimensional-v2.png`：立體圖示舊稿，非使用中版本。
- `art-reference/*.prompt.json`：內建 `image_gen` 的完整提示詞。未使用 CLI/API fallback。

## 圖示順序

每列由左至右，與 `ICON_IDS` 一致：

| 分支／圖集列 | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| 火力／上列 | 聚焦 | 共振 | 破甲 | 星芒 | 超頻 |
| 控制／中列 | 折射 | 深冷 | 擴散 | 迴響 | 全光譜 |
| 經濟／下列 | 種晶 | 回收 | 晶格 | 自癒 | 複利 |

樹由下往上解鎖。每條主枝的五個端點依照原有線性前置條件排列，不新增裝飾分枝。圖示的共用六角形底由 `src/research.js` 的 `HEX` 繪製，顏色依鎖定、可用、已升級與選取狀態改變，不烘焙進圖示。樹與圖示可分別替換；請勿將 icon 烘焙進樹圖。科技資料來源仍為 `src/engine.mjs` 的 `RESEARCH`。

## 實作與驗證

`src/research.js` 組裝樹、圖示與詳細資訊，`src/research.css` 處理響應式版面，`src/main.js` 處理選取與升級。`tests/game.spec.cjs` 驗證檢視不扣款、前置要求、明確升級、資源不足、跨重載保存、免費重置、鍵盤操作、戰鬥中唯讀與手機寬度。

此更動不修改塔、怪物、地圖素材或戰鬥平衡。
