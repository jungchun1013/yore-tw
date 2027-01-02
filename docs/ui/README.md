# Yore 介面設計準則

網站和各款遊戲的 UI 設計決策都從這裡查找與更新。共用的是判斷方式，各作品保留自己的字體、色票、圖示與操作習慣。

## 索引

| 主題 | 適用範圍 | 要解決的問題 | 驗證 |
| --- | --- | --- | --- |
| [Yorebridge 移築鎮](yorebridge.md) | Arcade 與公開試玩 | 光圈預覽、雙語介紹、蒸汽城自由起步、沙漏撥時及窺看後收手穿越 | [介紹](../../site/games/yorebridge.html) · [實機](../../yorebridge/play.html) |
| [Tide Blinks 網站封面](tidepool-web.md) | 遊戲首頁與介紹頁 | 保留完整紙邊，區分封面與可操作的舞台 | [中英文介紹](../../site/games/tide-blinks.html) |
| [美術研究](art-notes.md) | 首頁及開發日誌 | 中英文摘要、對照圖和導覽 | [研究總覽](../../site/devlog/research.html) |
| [轉生預覽、鐵匠與離線戰果](souls-in-abyss.md#轉生預覽鐵匠與離線戰果) | 奈落魂迴 | 轉生按鈕的尺寸與灰紫色票、年齡門檻、來世能力、強化風險、滿包提示、中英文結算卡與自選廣告 | [轉生與回歸](../../souls-in-abyss/tests/return.spec.ts) · [強化](../../souls-in-abyss/tests/smith-rules.spec.ts) · [掉落](../../souls-in-abyss/tests/loot-recap.spec.ts) · [離線加成](../../souls-in-abyss/tests/ads.spec.ts) |
| [第一世與離線存檔](souls-in-abyss.md#第一世與離線存檔) | 奈落魂迴 | 探索筆記的新手指引、大事記的世次、備份預覽和寫入失敗 | [第一世流程](../../souls-in-abyss/tests/self-contained.spec.ts) · [單檔斷網](../../souls-in-abyss/tests/offline.spec.ts) |
| [膠囊按鈕](pill-buttons.md) | 網站與遊戲的單行膠囊 | 圖示偏離圓心，文字靠圓邊太近。[喵卡龍的按鈕與標籤尺寸](meowcaron.md#膠囊尺寸) | [互動對照](pill-demo.html) · [喵卡龍測試](../../meowcaron/tests/rewards.spec.ts) |
| [商品、反應與獎勵顯示](meowcaron.md) | 喵卡龍 | [16 px 無黑框工具列與抽象掌印](meowcaron.md#工具列和像素符號)、收銀台與展示櫃、輸送帶淨空、值班座位、[各貓的 yum 與連續輕咬](meowcaron.md#被發現偷吃)、[打盹時的呼嚕](meowcaron.md#貓咪打盹)、[木吉他與五隻特殊貓的能力短曲](meowcaron.md#店內配樂與能力短曲)、[聲音工作室與凹嗚三連叫的選音](meowcaron.md#聲音工作室)、[網紅貓首次雇用](meowcaron.md#網紅貓首次雇用)、[成就獎盃與 IG 數字留白](meowcaron.md#膠囊尺寸)、[產量增減](meowcaron.md#產量增減)、[操作目標完成教學](meowcaron.md#新手教學聚光燈)、廣告狀態與加倍按鈕 | [工具列](../../meowcaron/tests/ui-icons.spec.ts) · [櫃檯](../../meowcaron/tests/counter-upgrades.spec.ts) · [走位](../../meowcaron/tests/cat-spacing.spec.ts) · [膠囊](../../meowcaron/tests/pills.spec.ts) · [教學操作](../../meowcaron/tests/first-hire.spec.ts) · [網紅貓](../../meowcaron/tests/influencer.spec.ts) · [工作室](../../meowcaron/tests/studio.spec.ts) · [配樂切換](../../meowcaron/tests/music.spec.ts) · [貓聲與咀嚼同步](../../meowcaron/tests/cat-voices.spec.ts) · [碎屑](../../meowcaron/tests/snacks.spec.ts) · [產量與獎勵](../../meowcaron/tests/rewards.spec.ts) |

下載專案後，可直接用瀏覽器打開 `docs/ui/pill-demo.html`。切換繁中、英文和日文，調整尺寸，再關閉輔助線看原尺寸效果。

## 之後怎麼維護

1. 先找現有條目。同一問題更新原文，新的主題在本目錄建檔並加入索引。
2. 寫明適用範圍、遇到的問題、設計理由和可操作的規則。作品專屬的例外標上遊戲名，從各遊戲文件連回這裡。
3. 附一個能重現的範例或實作連結，交代測試尺寸、語言和需要檢查的狀態。參考圖的數字要說明量測起點與單位。
4. 在實際畫面確認文字、焦點、點擊範圍和相鄰元素。記錄哪些數字是公式，哪些只是目前選用的值。
