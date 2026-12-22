# 膠囊按鈕的視覺留白

[全部 UI 準則](README.md) · [打開互動對照](pill-demo.html)

用在兩端為半圓、內容為單行的按鈕。每一端依緊鄰的內容決定內距。小圓角矩形、會換行的選項和像素切角框有不同輪廓，另行判斷。

## 圖示對圓心，文字補留白

以下距離都以**按鈕外緣**為起點，單位為 CSS px。令外高為 `H`，端點半徑 `r = H / 2`，圖示框寬為 `I`，文字側想看見的平均留白為 `P`。

| 靠近這一端的內容 | 外緣到內容框的距離 | H = 40，I = 16，P = 10 |
| --- | --- | --- |
| 圖示 | `r − I / 2` | 12 px，圖示中心在 20 px |
| 文字 | `P + (1 − π / 4) × r` | 14.29 px，估計可見 10 px |

半圓端比同寬的矩形少了兩塊角。把少掉的面積 `2r² − πr² / 2` 除以高度 `2r`，得到平均少掉的寬度 `(1 − π / 4) × r`。高 40 px 時少了 4.29 px。若直接留 10 px，平均只剩 5.71 px。這是面積估算，實際字形還會有自己的左右留白。

- **純文字**兩端都用文字公式。**圖示加文字**只在圖示那一端用圖示公式。尾端有圖示時反向套用，圖文間距獨立設定。
- **只有圖示**時將圖示水平、垂直置中，為按鈕提供可讀名稱。若圖示只是文字旁的裝飾，設 `aria-hidden="true"`。
- **有實體邊框**時從兩側計算結果各扣掉該側框寬。高 40 px、框寬 2 px 的範例，CSS 內距為 10 px 和 12.29 px。內陰影不佔版面，無須扣除。

## 可直接試用的 CSS

以下範例預設雙文字端。圖示在開頭或結尾時分別加上 `has-start-icon` 或 `has-end-icon`。尺寸與間距是範例值，可依作品調整。膠囊隨內容決定寬度，避免額外的固定寬度把內容推離圓心。

```css
.pill {
  --h: 40px;
  --i: 16px;
  --p: 10px;
  --stroke: 2px;
  --r: calc(var(--h) / 2);
  --icon-pad: calc(var(--r) - var(--i) / 2 - var(--stroke));
  --text-pad: calc(var(--p) + 0.21460184 * var(--r) - var(--stroke));
  box-sizing: border-box;
  min-height: var(--h);
  border: var(--stroke) solid currentColor;
  border-radius: 999px;
  padding: 0 var(--text-pad);
  white-space: nowrap;
  gap: 6px;
  align-items: center;
}
.pill:not([hidden]) { display: inline-flex; }
.pill.has-start-icon { padding-inline-start: var(--icon-pad); }
.pill.has-end-icon { padding-inline-end: var(--icon-pad); }
.pill > svg { width: var(--i); height: var(--i); flex: none; }
```

## 驗收

1. 用實際外高核對圖示框中心與半圓圓心，兩軸誤差以 0.5 px 內為目標。若換字體或放大文字使內容撐高，按實際高度重新檢查。
2. 關掉輔助線，以原尺寸看字與圖。圖示偏斜先檢查 SVG 的 `viewBox` 與圖形空白。繁中、日文和拉丁字母要分別看字面重心，只有在實際字體確有偏差時才微調文字。
3. 測試窄螢幕、長翻譯、大數字、觸控和鍵盤。整顆按鈕可按，焦點清晰，隱藏時不佔位。空間不足先縮短文案，保留動作與結果。

### 喵卡龍實例

[獎勵按鈕樣式](../../meowcaron/src/style.css) 採桌機高 40 px、粗指標裝置高 44 px，圖示框 16 px。廣告設定按鈕採雙文字端。加速按鈕保留「看廣告 · 產量 ×2」，把加成時長放在補充說明及獲得獎勵後的提示。[瀏覽器測試](../../meowcaron/tests/rewards.spec.ts) 核對中英文排版與獎勵狀態。

公式來源為專案提供的 Hiromi Maeo 膠囊按鈕圖解，圖中引述 Diego Haz 的留白計算。互動頁用同一組基準尺寸重現，另加實際專案的邊框換算與檢查方式。
