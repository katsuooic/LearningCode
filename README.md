# LearningCode

1 つの技術（Terraform、Git、Docker、Kubernetes、AWS の各サービスなど）を、基礎から内部の仕組み・運用まで徹底的に学ぶローカルの学習サイトを、Claude Code が作るためのプラグインです。サイトは Docusaurus で動き、VS Code に似た画面で学べます。

## できること

| 機能 | 内容 |
|---|---|
| 学習サイトの作成 | 「Terraform を徹底的に学ぶサイトを作って」と頼むと、章立ての相談から、骨組み、最初の章までを作る |
| VS Code 風の画面 | エクスプローラー、タブ、コマンドパレット（Ctrl+Shift+P）、パネル、ステータスバー。暗い配色と明るい配色 |
| 3 段階のテスト | ページごとの小テスト、章ごとの中テスト、部ごとのまとめのテスト。1 つ選ぶ・全て選ぶ・入力・並べ替え・端末の操作の 5 形式。成績はブラウザに保存し、間違えた問題だけを解き直せる |
| 問題の量 | 作るときに少なめ・標準・多めから選ぶ |
| 擬似ターミナル | ページの中で、課題ごとにコマンドを打って採点する |
| 実環境の端末 | パネルの端末は、練習用の Docker コンテナの中の本物の bash。手元のパソコンには影響しない |
| 実環境ラボ | 本物の環境で課題をこなし、`check <ラボの ID>` で採点する |
| 先生役の Claude | 作ったサイトのフォルダで質問すると、Claude が答えを言わずにヒントを段階的に出す |

## 必要なもの

- Claude Code
- Linux または macOS（Windows は WSL の中で使う）
- Node.js 20 以上、npm、git
- Docker（Linux の Docker Engine、Docker Desktop、Colima、OrbStack など。パネルの実環境の端末とラボに使う）

足りないものがあれば、Claude が確認を取ってからインストールとセットアップを行います。

## インストール

```bash
claude plugin marketplace add katsuooic/LearningCode
claude plugin install learning-code@learning-code
```

Claude Code の中では `/plugin marketplace add katsuooic/LearningCode` と `/plugin install learning-code@learning-code` でも入れられます。新しい版は `claude plugin update learning-code@learning-code` で入れ替えます。

zip で受け取った場合は、消さない場所（例: `~/claude-plugins/`）に解凍し、`claude plugin marketplace add ./LearningCode` を実行してから、上の 2 行目を実行します。

## 使い方

Claude Code で次のように頼みます。

```
Terraform を徹底的に学ぶサイトを作って
```

または skill を直接呼びます。

```
/learning-code:deep-dive-site Terraform
```

Claude が、目標・章立て・問題の量・作成先を確かめてから、サイトを作ります。できたサイトは `npm start` で開きます（作成時に表示される URL）。

## 向いているもの

コマンドや設定で操作する技術に向いています。資格試験や設計の考え方など、知識や文章の答えが中心の分野は、擬似ターミナルとラボの強みが活きません。

## 開発者向け

| パス | 内容 |
|---|---|
| `skills/deep-dive-site/SKILL.md` | Claude への手順 |
| `skills/deep-dive-site/new-site.mjs` | 雛形からサイトを作るスクリプト |
| `skills/deep-dive-site/template/` | サイトの雛形 |
| `tests/e2e.mjs` | 機能の試験（`node tests/e2e.mjs`。Docker と Google Chrome が必要） |

## ライセンス

MIT License（`LICENSE`）。アイコンに [Codicons](https://github.com/microsoft/vscode-codicons)（© Microsoft Corporation、CC BY 4.0）を使っています。画面は Visual Studio Code に似せていますが、Microsoft とは関係がありません。
