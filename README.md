# AI 重構食材批發

hoslab 用嚟拍片嘅香港餐飲食材批發經營模擬遊戲（非牟利）：睇 AI 可以接手批發行邊啲工作、要幾錢、要幾耐、邊度一定要人把關，同埋 AI 接手之後啲人點。

- 玩：https://kenteechow.github.io/ai-food-wholesale/
- 介面：香港粵語書面語（設定可以轉書面語、English）
- 單一 HTML（`dist/standalone.html`），three.js r128（cdnjs）
- 接手請先讀 `START_HERE.md` 同 `HANDOFF.md`

建置同測試：

```
python3 build.py
node tests/balance_test.js
python3 tests/smoke_test.py
python3 tests/game_test.py [shots] [no3d]
```

店名、人名全部虛構；營運數字多數係示範估算（見 `docs/GAME_DATA.md`）。背景音樂由用戶用 Suno 製作。

## 地圖數據

送貨地圖街道、海岸線、公園數據 © OpenStreetMap 貢獻者，以 ODbL 授權（https://www.openstreetmap.org/copyright）。
