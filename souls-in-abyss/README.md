# Souls in Abyss 奈落魂迴

A Battle Without End style auto-battle RPG. Fully independent from Meowcaron: own package, config, save key (`soulsinabyss.save`) and build. It is one workspace of the repo root, which only supplies the tooling (`node_modules`).

```
npm run dev      # http://localhost:5180
npm run sim      # headless pacing table: npm run sim -- <hours> <startAge>
npm test         # Playwright smoke tests, desktop + mobile
```

## 單檔離線版

在專案根目錄執行 `npm run build:offline -w souls-in-abyss`。產物是 `souls-in-abyss/dist-offline/Souls-in-Abyss.html`。把這一個檔案交給玩家即可。玩家用桌面瀏覽器開啟，無須安裝套件或啟動伺服器。遊戲程式、像素圖、字型與授權文字都已內嵌。網站版仍用原本的 `npm run build`。

首次轉生前，可從「奈落手記 → 探索筆記」了解怎麼學技能、換裝、查看地圖和回草原整備。「大事記」依世次收錄旅程。每 20 分鐘長一歲，年齡旁顯示下次生日倒數。「轉生」按鈕下方會提示「滿 20 歲可轉生」。滿 20 歲後，按鈕亮起，提示換成轉生會保留的項目。點按鈕可預覽來世能力，按「返回」可繼續這一世，按「沉入深淵」才會轉生。

離開超過一分鐘後重開遊戲或切回分頁，會自動顯示「離線戰果」，最多結算六小時。可查看等級、年齡、經驗、金幣、戰鬥統計與裝備去向。按「確認」回到主畫面。單檔版保留基礎離線收益，沒有網路回報、贊助或廣告。

進度儲存在目前瀏覽器。移動或改名 HTML、換瀏覽器或換裝置前，先到「設定 → 匯出存檔」。在另一份遊戲的標題畫面或設定選「讀取備份」，核對角色後再確認。備份是獨立的 JSON 檔，現可讀取 v10 格式。若瀏覽器阻擋自動儲存，務必在關閉前手動匯出。

[第一世介面與驗收](../docs/ui/souls-in-abyss.md#第一世與離線存檔) · [單檔產生器](scripts/build-offline.cjs)

## Core play
- White panel layout: character sheet, monster panel with relative difficulty and local guardian marks, pal panel, skill-chance box, "loot in current map" tally, timestamped colour log, icon navigation on the right.
- Title screen, then race list and eight age figures (10 to 17) with initial stats and age growth. Level-up growth is a quarter of age growth.
- Stats STR DEX INT WILL LUCK; sheet shows ATK min~max, BAL, CRT, CRT.M, DEF, PRT, HP and MP. Damage rolls between min and max pulled by balance, minus flat DEF, then cut by PRT.
- One year of age per 20 real minutes. Birthdays give age growth and 5 AP, levels give 1 AP.
- Rebirth from age 20: level and growth reset, race and starting age re-chosen. Skills, titles, gold, AP, pals and items are kept. 10% of the life's growth becomes permanent.
- Eight equipment slots cover a weapon, shield, helmet, body armor, leggings, boots, ring and necklace. The five rarities are Basic, Rare, Perfect, Epic and Legendary. The smith shows the price and risk for each upgrade up to +10.
- Skills in COMBAT / MAGIC / PASSIVE tabs, ranked F to 1 with AP.
- Type: everything in the Cubic 11 pixel font (OFL), Latin included. License in public/fonts.
- Icons from game-icons.net (Lorc, Delapouite; CC BY 3.0), generated into src/ui/icons.ts and credited in Settings.

## Life in the Abyss
- **Gifts and curses** (`src/data/pacts.ts`): at each rebirth the Abyss offers three gift + curse pairs; take one or refuse. The pact lasts one life. Offers are stored in the save so reloading cannot reroll them.
- **Sanity** (`src/data/sanity.ts`): each area has a dread value. Deaths in dreadful areas drain SAN, softened by WILL and a bonded pal; safe areas restore it; rebirth refills it. Shaken (<50) and Mad (<25) add crit and drops but raise damage taken, and Mad garbles names in the log. At 0 the mind breaks: a short knock-out, then you wake at 40.

## Guardians, pals and the Abyss Journal

Seven habitats have a guardian. A wounded guardian keeps its colour, level, health, affinity and victory count until defeated. The creature can appear as an ordinary encounter elsewhere. The bestiary identifies colours in clear encounters and records observations after 1, 3 and 10 completed fights. The journal also records firsts across lives and the latest twenty rebirths.

A clear sighting and three encounters reveal potential pals among Bloomfeather Owls, Flower Spirits, Mimic Pups and Griffons. Five percent of individuals are friendly. Power, luck and past defeats against that boss determine whether a friendly creature joins. The player can filter by species, colour and healing skills and reserve room for bosses. A pal learns two random skills and keeps its individual colour.

Save v10 migrates previous party and bestiary data on load.

## Where to change things
| Change | File |
|---|---|
| Numbers for races, gear, skills, areas, pals, titles | `src/data/*.ts` |
| Combat, XP, aging, drops | `src/game/engine.ts` |
| Monster and CP formulas | `src/game/monsters.ts`, `src/game/stats.ts` |
| Add a new system that changes stats (food, buffs...) | push a `ModSource` in `src/game/mods.ts` |
| Save shape changes | bump `SAVE_VERSION` and add a migration in `src/game/state.ts` |
| Art | `src/ui/sprites.ts` lists the sprite keys; drop PNGs in `public/sprites/` |
| Text | UI strings in `src/core/i18n.ts`, content strings next to their data |
