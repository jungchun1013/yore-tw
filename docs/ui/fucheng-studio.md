# 府城夜巡・夜巡試映室

[戰鬥試映室](../../fucheng-night-patrol/studio.html)與[自由試玩](../../fucheng-night-patrol/combat.html)共用試映用的戰鬥模組，和正式遊戲分開建置。三類示範共用播放列。場景與紙妖的選單用場地縮圖，武器用遊戲內圖示。小螢幕把側欄移到播放列下方。

- 在時間軸上拖曳或按左右鍵會暫停。遊戲以每秒 30 格推進，慢放為半速。關鍵畫格取自同一招的受擊時間，切換閃避、日夜或武器等級時保留時間。文化中心需先走進音波圈才會受傷，該段以「入圈」標示。
- 預設單段循環。連播依目前分類往下播放，末段播完回到第一段。九景全片是另錄的 52 秒無聲影片，關閉後回到原片段。互動示範可開啟音效，時間軸跳轉略過中途音效。
- 以固定出場位置隔離單一招式。首領從半血以下示範，武器試映固定一批高生命值紙妖並移除地圖反擊。試映不寫入進度。實際進關與操作以自由試玩為準。


## 線上驗收

在專案根目錄執行 `npm run site`，確認 `dist-site/fucheng-night-patrol/` 同時包含 `index.html`、`studio.html` 與 `combat.html`。正式遊戲入口不引入試映室影片。以繁中桌面及手機尺寸檢查時間軸、原地與閃避對照、連播及全片關閉後的播放位置。

```sh
cd fucheng-night-patrol
STUDIO_URL=https://yore-tw.com/fucheng-night-patrol/studio node tests/studio.cjs
```
