---
name: deep-dive-site
description: 特定のサービスや技術（例: Terraform、AWS の各サービス、Git、Linux）を、基礎から内部の仕組み・運用まで徹底的に学ぶローカルの学習サイト（Docusaurus、VS Code 風の画面）を作る。小テスト・中テスト・まとめのテスト、擬似ターミナルの演習、手元で採点する実環境ラボを含む。「〇〇を徹底的に学ぶサイトを作って」「〇〇を深掘りする学習サイト」と言われたときに使う
---

# 1 つの技術を徹底的に学ぶサイトを作る

対象: $ARGUMENTS（学ぶ技術。なければユーザーに確かめる）

この skill のフォルダ（起動時に表示される Base directory。以下 `<skill>`）に、雛形 `template/` と作成用の `new-site.mjs` がある。

| 前提 | 内容 |
|---|---|
| 対応する OS | Linux、macOS。Windows は WSL の中で使う（Windows そのものには対応しない） |
| 必要なもの | Node.js 20 以上、npm、git、Docker（Linux の Docker Engine、Docker Desktop、Colima、OrbStack など） |
| 言語 | 画面とページは日本語 |

## サイトの特徴（雛形に入っているもの）

| 部品 | 内容 | 場所 |
|---|---|---|
| VS Code 風の画面 | アクティビティバー、エクスプローラー、エディターのタブ、パネル、ステータスバー、コマンドパレット（Ctrl+Shift+P）。暗い配色が既定で、明るい配色に切り替えられる | `src/theme/Root.js`、`src/theme/DocBreadcrumbs/`、`src/components/vscode/`、`src/css/custom.css` |
| テスト | 小テスト（ページ）、中テスト（章）、まとめのテスト（部）。形式は single・multi・fill・order・terminal。成績と間違えた問題はブラウザに保存し、間違えた問題だけを解き直せる | `src/components/Quiz/`、`quiz/*.json`、`src/pages/progress.js` |
| 擬似ターミナル | 課題ごとにコマンドを照合し、用意した出力を返す。ヒント、履歴、やり直しがある | `src/components/Terminal/` |
| 実環境の端末 | パネルの「ターミナル」は、練習用の Docker コンテナの中の本物の bash（xterm.js）。`npm start` が中継サーバー（サイトのポート + 1000）とコンテナを一緒に起動する | `scripts/start.mjs`、`scripts/term-server.mjs`、`src/components/RealTerminal/`、`lab-env/` |
| 実環境ラボ | パネルの端末か手元の端末で実際に操作し、`check <ID>`（パネル）か `npm run check -- <ID>`（手元）で結果を採点する | `labs/<ID>/check.sh`、`scripts/check.sh` |
| 環境の確認 | 必要なもの（Node.js、git、Docker、サイトごとの道具）がそろっているかを表示する | `npm run doctor`（`scripts/doctor.sh`） |
| 一覧の収集 | テストの一覧とページの題名を集めて、成績のページ・ステータスバー・タブ・検索で使う | `plugins/quiz-index.js` |

アイコンは Codicons（CC BY 4.0）。Microsoft のロゴと製品名は使わない。

### 実環境の端末の守り方（変えるときはユーザーに確かめる）

ブラウザから手元のシェルを直接操作できる作りにはしない（ほかの Web サイトから乗っ取られる入口になるため）。次の 4 つを必ず守る。

- 中継サーバーは 127.0.0.1 だけで待ち受ける
- サイトの Origin（http://localhost:<ポート>）からの接続だけを受け付ける
- 起動のたびに使い捨ての合言葉を作り、知らない接続は断る
- シェルはコンテナの中で動かし、手元のユーザーの UID で実行する。共有はサイトの `workspace/`（読み書き）と `labs/`・`scripts/`（読み取りだけ）に限る

## 0. 環境を確かめる（サイトを作る前と、学習を始める前）

1. `npm run doctor` か、同じ内容のコマンド（`node -v`、`git --version`、`docker info`、学ぶ道具の版）で、必要なものがそろっているかを確かめる
2. 足りないものがあれば、**インストールの前にユーザーに確認する**。何を・どこから・どの方法で入れるか、管理者権限（sudo）が要るかを示す
3. OK が出たら Claude がインストールとセットアップを行う。公式の手順（Docker は Docker の公式文書、Terraform は HashiCorp の公式のリポジトリなど）に従う
   - sudo が要るコマンドは、パスワードの入力が必要なので、ユーザーに `! <コマンド>` で実行してもらう
   - Linux で Docker Engine を入れたら、ユーザーを docker グループに入れ、ログインし直してもらう（`newgrp docker` でも可）
   - macOS では Docker Desktop（会社の規模によっては有料）か、無料の代わり（Colima、OrbStack など）を案内し、どれを入れるかをユーザーに選んでもらう
4. 入れたあとで `npm run doctor` をもう一度実行し、全て ✔ になったことを伝える

## 1. 範囲を確かめる

1. ユーザーに、学ぶ技術と目標（実務で使える、資格試験、内部の仕組みの理解など）を確かめる
2. 章立ての案を表で見せる。部は次の型に当てはめる
   - 第 1 部 基礎: 何を解決するか、用語、最初の操作
   - 第 2 部 仕組み: 内部の動き、設計思想
   - 第 3 部 実践: 現場で使う書き方と構成
   - 第 4 部 運用・障害対応: 壊れたときの直し方、大規模化、セキュリティ
   - 第 5 部 総仕上げ: 横断の総合課題、試験レベルの問題
3. 実環境ラボの環境を決める。練習用のコンテナ（`lab-env/Dockerfile`）に学ぶ道具を版を固定して入れる。無料で動くもの（ローカル、Docker、LocalStack）を優先する。LocalStack の無料版で再現できないサービス（Organizations、Control Tower、Identity Center など）は、擬似ターミナルか練習用のアカウントで扱い、費用を明記する
4. 用意する問題の量をユーザーに選んでもらう（`--quiz-size`。段階ごとの問題数は下の表）
5. 作る順序は、骨組み（全章のまだ書いていないページ）と 1 章だけを先に作り、ユーザーに見てもらう

| 量 | 小テスト（ページ） | 中テスト（章） | まとめのテスト（部） |
|---|---|---|---|
| small（少なめ） | 2〜3 問 | 8〜12 問 | 20〜30 問 |
| standard（標準・既定） | 3〜5 問 | 15〜30 問 | 40〜60 問 |
| large（多め） | 5〜8 問 | 30〜50 問 | 80〜100 問 |

## 2. 土台を作る

1. 作成先をユーザーに確かめる（既定は今いるディレクトリの下の `<技術>-deep`）
2. ポートは使われていない番号を選ぶ（`lsof -i :<ポート>` か `ss -ltn` で確かめる）。サイトのポートと、その + 1000（端末の中継）の両方が空いていること
3. `node <skill>/new-site.mjs --dir <作成先> --port <ポート> --title '<題名>' --tagline '<説明の一文>' --topic '<技術の名前>' --quiz-size <量>`
   - 雛形をコピーし、題名などを置き換え、`learning.config.json`（問題の量）を書き、`npm install` と `git init` を行う
4. 章立てを `outline.json` に書き、`npm run scaffold -- outline` を実行する。部と章のフォルダ・`_category_.json`・まだ書いていない章のページ（学ぶことの一覧。サイドバーの名前に「準備中」は付けない）・README の章の一覧ができる

```json
{"parts": [
  {"dir": "part1-basics", "label": "1. 基礎", "chapters": [
    {"dir": "ch01-first-step", "label": "1. はじめての Terraform", "topics": ["IaC とは", "init・plan・apply"]}
  ]}
]}
```

   - 部のフォルダは `partN-英字`、章のフォルダは `chNN-英字`（N・NN は通し番号）
   - 画面の使い方・学び方・学習環境は README.md に書き、サイトのページには書かない
5. トップページ `docs/index.mdx` に、技術の概要（「〇〇とは」）を書く。ひとことで言うと、できること、苦手なこと、ほかのツールとの違い、製品と周辺の名前、仕組みの全体像、このサイトで学ぶこと（部ごとのねらい）。末尾に小テスト `quiz/ch00-s01.json`
6. サイトの `CLAUDE.md`（先生役の指示）の内容を、その技術に合わせて直す
7. `lab-env/Dockerfile` に学ぶ道具を入れる（ファイルの中の例を参照）。手元でも使う道具は package.json の doctor に `DD_TOOLS=terraform` のように書く
8. `npm start` で起動し、パネルの端末で道具が動くことを確かめる（初回はイメージの作成に数分かかる）

## 3. 章を書く

各章は次の形にする。

ファイルの形は `npm run scaffold` で作り、中身を書く。章に最初のページを作ると、まだ書いていない章のページ（`<!-- placeholder -->` の印がある index.md）は消える。

| 作るもの | コマンド |
|---|---|
| 解説のページ＋小テスト | `npm run scaffold -- page <章> <番号> <英字の名前> <題名>` |
| 実環境ラボのページ＋採点 | `npm run scaffold -- lab <章> <番号> <題名>` |
| 中テストのページ | `npm run scaffold -- test <章> <番号>` |
| まとめのテストのページ | `npm run scaffold -- unit <部>` |
| README の章の一覧（公開・準備中） | `npm run scaffold -- readme` |

1. 解説のページ（2〜5 ページ）
   - 冒頭に `:::tip[このページのポイント]`
   - 基礎から内部の仕組みまで深く書く。図は Mermaid、比較は表
   - 末尾に小テスト（`quiz/chNN-sMM.json`。問題数は `learning.config.json`）
2. 擬似ターミナルの演習（解説のページの中か、独立したページ）
   - `<Terminal scenario={{...}} />`。出力は手元で実際に実行して得たものを使う（実行できなかったときはその旨をページに書く）
3. 実環境ラボのページ
   - 課題、手順、ヒントと答え（`<details>`）、採点のコマンド（パネルの端末は `check chNN-labM`、手元は `npm run check -- chNN-labM`）
   - 採点は `labs/chNN-labM/check.sh` に書く。作業ディレクトリは `workspace/chNN-labM`（git の対象外）。`pass "…"`・`fail "…" "ヒント"` で結果を出す
   - 手元（Linux と macOS）でも動くように書く。ファイルの権限は `stat` ではなく `perm <ファイル>` で調べる（GNU と BSD の違いを吸収する）
   - 書いたら、コンテナの中で正解の操作を行って採点が合格になること、未着手で不合格になることを確かめる
4. 中テスト（`quiz/chNN-test.json`）を章の最後のページに置く
5. 部の最後の章を書いたら、まとめのテスト（`quiz/partN-test.json`）
6. 章を書き終えたら `npm run scaffold -- readme` で README の章の一覧を更新する

テストの JSON の形:

```json
{"id": "ch01-s01", "title": "1-1 IaC とは", "level": "small", "page": "/part1-basics/ch01-first-step/iac",
 "questions": [
  {"type": "single", "q": "問題文", "choices": ["正解", "誤り", "誤り"], "answer": 0, "exp": "解説"},
  {"type": "multi", "q": "…", "choices": ["…"], "answer": [0, 2], "exp": "…"},
  {"type": "fill", "q": "…", "accept": ["terraform init"], "regex": ["^terraform\\s+init$"], "exp": "…"},
  {"type": "order", "q": "…", "items": ["1 番目", "2 番目", "3 番目"], "exp": "…"},
  {"type": "terminal", "q": "…", "scenario": {"steps": [{"task": "…", "accept": ["…"], "output": ["…"], "hint": "…"}]}, "exp": "…"}
 ]}
```

- `code` に問題に添えるコード、`ref` に参照するページのパスを書ける
- single と multi は正解を先頭に書いてよい。order の items は正しい順に書く
- 中テスト以上は fill か terminal を 2 割以上入れる
- `npm run lint-quiz` で形式を、`npm run lint-quiz -- --strict` で問題数・入力形式の割合・雛形のままの問題も確かめる

事実は公式文書で裏取りし、出典のリンクを付ける。上限、既定値、新しい機能、名前が変わったものは特に確かめる。

## 4. 仕上げ

1. `npm run lint-quiz -- --strict` と `npm run build` を通す（`build/` は消す）
2. ユーザーの環境にサイトの起動をまとめる仕組み（起動用の skill やスクリプト）があれば、登録するかを確かめる
3. サイトを起動し、URL、作ったもの、確かめられなかったことを報告する。ブラウザでの見た目はユーザーに確かめてもらう

## 雛形を直すとき

- 画面の部品やテストの部品を直したら、`template/` にも同じ変更を入れる（ほかのサイトにも配る場合はユーザーに確かめる）
- Docusaurus の版を上げるときは、`src/theme/` の 2 つ（Root、DocBreadcrumbs の包み）が動くかを確かめる
- docusaurus を止めると（Ctrl+C や `pkill -f "[d]ocusaurus start"`）、`scripts/start.mjs` が中継サーバーとコンテナも止める
