# ころころキャノン アドベンチャー（Claude Code 作業メモ）

子ども向け・縦スクロールカジュアルシューティング。**全20ステージ（v2）**。
ChatGPT作成の詳細プロンプト（2026-06-12受領）で初版を実装後、保護者フィードバックでv2に改修。

## 保護者フィードバック（2026-06-13・v2で対応済み）

- 「マウスを速く動かすと左右のゲートを両方取れて選択の意味がない」→ **ゲートは左右排他**（pairIdで片方を取るともう片方は✕でロック）
- 「全体的に簡単すぎる。複雑性がほしい。小2にとらわれなくてよい」→ 敵5種・とげとげブロック・動くブロック/ゲート・ボスほんきモード・コンボ倍率・20ステージ化
- 難易度は高め志向。ただしUI文言のひらがな中心は維持し、下の子用に「かんたんモード」を残す
- 「同じステージで何度か負けたら少し易しくして」(06-13追記) → **段階式おうえんパワー Lv1〜4**（ステージ別敗北数で自動調整、クリアでリセット）で対応済み

## 構成

- `index.html` … 8つのオーバーレイ画面（title/howto/stage/booster/pause/clear/gameover/records）＋HUD＋canvas
- `style.css` … パステル・角丸。**フォント・サイズは cqw（コンテナクエリ単位）**で自動スケール
- `main.js` … 1ファイル完結。定数群（CONFIG/SKINS/GATE_TYPES/BOOSTER_CARDS/ENEMY_DEFS/THEMES/LEVELS）＋クラス（StorageManager/SoundManager/Player/Bullet/Block/Enemy/Coin/Gate/Boss/Particle/Game)
- 画像・音声ファイルなし（Canvas描画＋Web Audio API）

## v2の主要メカニクス

| 要素 | 実装場所 |
|---|---|
| ゲート左右排他 | `Gate.pairId`、collisions()内で sibling を lockT=0.45 でロック |
| 敵5種（patrol/zigzag/chaser/shooter/tank） | `ENEMY_DEFS` ＋ `Enemy.update()`、解放は `enemySetFor(id)` |
| とげとげブロック（壊せない） | `Block.spiky`、生成は `generateStage()`（1列1個まで・500px間隔） |
| 動くブロック / 動くゲート | `Block.vx`（st9〜）/ `Gate.moving`（st13〜） |
| ボスほんきモード | `Boss.update()` HP50%で phase2、攻撃は aim/fan/rain/summon を循環 |
| コンボ倍率 | `Game.gainScore()`：scoreMul ×(1+combo×0.06、上限+60%) |
| 救済（段階式おうえんパワー） | `failsByStage`（ステージ別の敗北数、クリアでリセット）→ `ASSIST` 配列のLv1〜4を適用。startStage/Enemy/Boss/generateStageが `game.assist` を参照。3敗でゲームオーバー画面に「かんたんモードでやってみる」ボタン(#btn-go-easy) |

## 絶対に守るルール

- **UI文言はひらがな・カタカナ中心**（漢字を使うなら小1〜2配当のみ）
- 怖い・暴力的な表現禁止（「倒す」→「やっつける」、失敗時は明るく励ます）
- 課金・広告・ランキング要素を入れない
- セーブキーは `korokoroCannonSaveV1`。スキーマを変えるときはキーのバージョンを上げる。`StorageManager.validate()` の値検証も更新すること

## よくいじる場所

- ステージ追加：`LEVELS` に `L(id, 名前, テーマ, ボス名, 色, 上書き?)` を1行追加（数値は自動計算）
- 難易度カーブ：`L()` 内の計算式、解放タイミングは `gateSetFor/badSetFor/enemySetFor/patternsFor`
- プレイヤー初期値/最大値：`CONFIG.player`

## 動作確認

- プレビュー：`.claude/launch.json` の `korokoro-cannon`（port 8643）。**プレビューウィンドウは非表示のため rAF が止まる**→ `game.update(1/60)` をループで直接呼んでシミュレートする（過去ログ参照）
- 距離ワープでテストするときは `game.eventIndex = game.events.length` で湧きをスキップしないと敵が一斉湧きする
- 修正後の最低ライン：ステージ1通し（ゲート排他の確認含む）・ボスphase2・クリア保存・コンソールエラーゼロ
