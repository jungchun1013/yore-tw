# Yore 介面設計準則

網站和各款遊戲的 UI 設計決策都從這裡查找與更新。共用的是判斷方式，各作品保留自己的字體、色票、圖示與操作習慣。

## 索引

| 主題 | 適用範圍 | 要解決的問題 | 驗證 |
| --- | --- | --- | --- |
| [夜巡試映室](fucheng-studio.md) | 府城夜巡・獨立試映 | 同一畫格比較閃避與受擊、單段重播與全片切換 | [線上試映](https://yore-tw.com/fucheng-night-patrol/studio) · [播放測試](../../fucheng-night-patrol/tests/studio.cjs) |
| [膠囊按鈕](pill-buttons.md) | 網站與遊戲的單行膠囊 | 圖示偏離圓心，文字靠圓邊太近。[喵卡龍的按鈕與標籤尺寸](meowcaron.md#膠囊尺寸) | [互動對照](pill-demo.html) · [喵卡龍測試](../../meowcaron/tests/rewards.spec.ts) |
| [商品、反應與獎勵顯示](meowcaron.md) | 喵卡龍 | [工具列和像素符號](meowcaron.md#工具列和像素符號)、收銀台與展示櫃、輸送帶淨空、值班座位、[偷吃碎屑與貓聲](meowcaron.md#被發現偷吃)、[產量增減](meowcaron.md#產量增減)、教學聚光燈、廣告狀態與加倍按鈕 | [工具列](../../meowcaron/tests/ui-icons.spec.ts) · [櫃檯](../../meowcaron/tests/counter-upgrades.spec.ts) · [走位](../../meowcaron/tests/cat-spacing.spec.ts) · [貓聲](../../meowcaron/tests/cat-voices.spec.ts) · [碎屑](../../meowcaron/tests/snacks.spec.ts) · [產量與獎勵](../../meowcaron/tests/rewards.spec.ts) |

下載專案後，可直接用瀏覽器打開 `docs/ui/pill-demo.html`。切換繁中、英文和日文，調整尺寸，再關閉輔助線看原尺寸效果。

## 之後怎麼維護

1. 先找現有條目。同一問題更新原文，新的主題在本目錄建檔並加入索引。
2. 寫明適用範圍、遇到的問題、設計理由和可操作的規則。作品專屬的例外標上遊戲名，從各遊戲文件連回這裡。
3. 附一個能重現的範例或實作連結，交代測試尺寸、語言和需要檢查的狀態。參考圖的數字要說明量測起點與單位。
4. 在實際畫面確認文字、焦點、點擊範圍和相鄰元素。記錄哪些數字是公式，哪些只是目前選用的值。
