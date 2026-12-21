# 仕事おさめ

落ちてくる「仕」と「事」を箱に詰める、年末の落ち物ゲームです。
<https://shigoto-osame.sudame.net/> で遊べます。

## 遊び方

- 吊り元を左右に動かし、字を 45 度ずつ回してから落とします。
- 字の大きさは 1 個ずつ変わります。
- 字が箱の外へこぼれるか、赤い点線より上にはみ出したまま止まると終わりです。
- 箱に収まった字の数が 30 個以上なら完了です。
- 結果は X と Bluesky に投稿できます。画像を保存することもできます。

## 開発

ツールは mise で入れます。

```sh
mise run dev     # 開発サーバー
mise run test    # テスト
mise run lint    # biome、tsc、jactionlint
mise run build   # dist/ に公開用のファイルを作る
```

- 物理演算は matter-js です。
- 字は Noto Sans JP で描きます。
- 当たり判定は、同じ字形を 80×80 の升目に塗って作った矩形の集まりです。
  升目は `src/glyph-cells.json` にあり、`mise run glyphs` で作り直します（Google Chrome が必要）。
- 見た目はデジタル庁デザインシステムのデザイントークンを使っています。
- `mise run og` で、SNS に URL を貼ったときに出る画像（`public/og.png`）を撮り直します。

main に push すると、GitHub Actions が GitHub Pages に公開します。
