# __TITLE__（__NAME__）

__TAGLINE__（ローカルの学習サイト）。`deep-dive-site` skill で作成しました。

## 起動と停止

```bash
npm start            # サイト（http://localhost:__PORT__）と、実環境の端末の中継サーバー（127.0.0.1:__TERMPORT__）を起動する
npm run doctor       # 必要な環境（Node.js、git、Docker、学ぶ道具）がそろっているかを確かめる
```

- 初回の起動では、実環境の端末で使う練習用の Docker イメージを作るため、数分かかります
- Ctrl+C で止めると、中継サーバーと練習用のコンテナも止まります
- 足りない環境があれば、Claude に「環境をセットアップして」と頼んでください。インストールの前に確認を取ります

## 画面の使い方

| 操作 | 内容 |
|---|---|
| 左端のアイコン | エクスプローラーの表示切り替え（文書以外のページでは文書に戻る）・検索・テストと成績・パネル |
| Ctrl+Shift+P（Ctrl+P） | ページとテストを名前で探す |
| Ctrl+B | エクスプローラーの表示を切り替える |
| Ctrl+` | パネル（間違えた問題の一覧と、実環境の端末）を開閉する。サイトを開くと右に開いた状態で始まる |
| パネルの帯の右のボタン | パネルを右と下で切り替える |
| 境界線のドラッグ | エクスプローラーの幅、パネルの幅・高さを変える。ダブルクリックで元に戻す |
| 最下部の青い帯 | 合格したテストの数、間違えた問題の数、小テストの受験数、既読のページ数 |

成績・既読・画面の大きさは、このブラウザにだけ保存されます。

## 学び方

1. 解説のページを読み、末尾の小テストを解く
2. 擬似ターミナルの演習（ページ内の端末）で、コマンドを打ち込む。課題ごとに採点される
3. 実環境ラボで本物の環境を操作し、採点する（パネルの端末なら `check <ラボの ID>`、手元なら `npm run check -- <ラボの ID>`）
4. 中テスト（80% 以上で合格）で章を締めくくる。部の最後にはまとめのテストがある

## 学習環境

パネルの「ターミナル」は、練習用の Docker コンテナ（`lab-env/`）の中の本物の端末です。学ぶ道具は版をそろえて入れてあり、操作は手元のパソコンに影響しません（サイトの `workspace/` だけを共有します）。

## 章の一覧と状態

<!-- chapters:start -->

（`npm run scaffold -- outline` で作る）

<!-- chapters:end -->

## フォルダの構成

| パス | 内容 |
|---|---|
| `docs/` | ページ。`docs/index.mdx` がトップ（技術の概要） |
| `quiz/` | テストの元データ（`npm run lint-quiz` で形式を確かめる） |
| `labs/` | 実環境ラボの採点 |
| `lab-env/` | 実環境の端末の練習用のコンテナ |
| `workspace/` | ラボの作業場所（Git の対象外） |
| `CLAUDE.md` | Claude（先生役）への指示 |

## ライセンスと使っているもの

- このサイトの雛形は [LearningCode](https://github.com/katsuooic/LearningCode)（Claude Code のプラグイン、MIT License）で作られています
- アイコン: [Codicons](https://github.com/microsoft/vscode-codicons)（© Microsoft Corporation、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。改変せずに使っています
- 主な部品: [Docusaurus](https://docusaurus.io/)、[xterm.js](https://xtermjs.org/)、[ws](https://github.com/websockets/ws)（いずれも MIT License）
- 画面の配色と配置は Visual Studio Code に似せていますが、Microsoft とは関係がなく、ロゴや製品名は使っていません
