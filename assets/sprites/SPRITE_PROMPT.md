# Sprite Sheet 生成提示詞規範（目前穩定版本）

## 固定規格

- 透明背景 RGBA PNG
- 成品 `1536 × 2304` px
- 格線：4 欄 × 6 列，每格 `384 × 384` px
- 列順序：`idle`、`walk`、`attack`、`cast`、`hit`、`dead`
- `idle`、`walk`、`attack`、`cast` 各 4 幀；`hit`、`dead` 各 2 幀
- Q 版二頭身，所有幀腳底基準線一致，服裝、武器、配色與職業立繪一致

## 朝向與步態

目前維持現有引擎做法：sheet 內不混放向左、向右兩套動作；單位面向由程式或 CSS 翻轉處理。

`walk` 列所說的「左右交替」是指左右腳前導與身體擺動交替，不是角色在走路循環中先面向右、再面向左：

1. 第 1 幀：右腳前導，手臂與披風自然向後擺
2. 第 2 幀：雙腳接近的過渡／中立姿勢，身體略微下沉
3. 第 3 幀：左腳前導，手臂與披風反向擺動
4. 第 4 幀：回到過渡／中立姿勢，準備銜接第 1 幀

不要在同一張 4 欄 sheet 內規劃第 1–2 欄向右、第 3–4 欄向左；這會需要另外修改引擎取幀與朝向映射，目前不採用。

## 現有引擎提示詞（單一朝向版本）

```text
Q-version chibi two-head-tall fantasy RPG character sprite sheet, transparent RGBA PNG, 1536x2304 pixels, strict 4 columns x 6 rows grid, each character cell 384x384 pixels, clean shared foot baseline, no text, no labels, no UI, no watermark, no background scenery.

Rows from top to bottom: idle, walk, attack, cast, hit, dead.
Row 1 idle: four relaxed breathing poses, consistent costume and weapon, subtle idle sway.
Row 2 walk: four-frame walking cycle with alternating leading leg: right foot forward, neutral pass, left foot forward, neutral pass. Arms swing opposite to legs, cape and hair follow the movement, body bobs naturally. Do not repeat the same leading leg or the same body-side pose. Keep the same facing across all walk frames; this row alternates leg and body motion, not camera or facing direction.
Row 3 attack: four combat poses: windup, forward strike, follow-through, recover. Weapon or skill motion points toward the enemy on the right.
Row 4 cast: four spell poses: raise focus, gather energy, release magic, hold follow-through.
Row 5 hit: two flinch/stagger frames.
Row 6 dead: two downed frames: slump or kneeling, then lying down.

Side profile for combat motion faces right. The character design, armor, weapon, cape, accessories, color scheme, height, proportions and lighting must stay consistent across every cell. Feet remain on the same baseline inside each cell. Hand-painted pixel-fantasy Q style, clean silhouette, readable at small size.

Output only one character per cell, no multiple characters, no duplicate poses, no cropped weapon, no extra limbs, no deformed hands or face, no mismatched armor, no white or colored background, no grid line, no Chinese or English label.
```

## 目前暫時朝向處理

尚未替換為正式新美術前，原型會以 `SHEET_NATIVE_LEFT` 標記原生向左的守備方 sheet，在顯示時水平翻轉面向右。這個翻轉只修正朝向，不改動戰鬥數值、技能冷卻、掉落機率或存檔 schema。
