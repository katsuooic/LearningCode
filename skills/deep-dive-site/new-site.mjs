#!/usr/bin/env node
// 雛形（template/）から学習サイトを作る。Linux・macOS（Windows は WSL の中）で動く。必要なもの: Node.js 20 以上、npm、git。
// 使い方: node new-site.mjs --dir <作成先> --port <ポート> --title <題名> --tagline <説明の一文> --topic <技術の名前> [--quiz-size small|standard|large]
// 例:     node new-site.mjs --dir ./terraform-deep --port 3003 --title 'Terraform を徹底的に学ぶ' \
//           --tagline 'Terraform の基礎から内部の仕組み、運用までを、手を動かしながら深く学ぶサイト' --topic Terraform
// 作成先は今いるディレクトリからの相対パスか絶対パス。フォルダ名が package.json の name とコンテナの名前になる。
// --quiz-size はサイトで用意する問題の量（既定は standard）。数は learning.config.json に書き、lint-quiz が確かめる。
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const opts = {};
for (let i = 2; i < process.argv.length; i += 2) opts[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
for (const k of ['dir', 'port', 'title', 'tagline', 'topic']) {
  if (!opts[k]) {
    console.error(`--${k} が必要です（使い方はこのファイルの先頭を参照）`);
    process.exit(1);
  }
}
// 用意する問題の量。[最小, 最大] の問題数
const QUIZ_SIZES = {
  small: {small: [2, 3], chapter: [8, 12], unit: [20, 30]},
  standard: {small: [3, 5], chapter: [15, 30], unit: [40, 60]},
  large: {small: [5, 8], chapter: [30, 50], unit: [80, 100]},
};
const quizSize = opts['quiz-size'] || 'standard';
if (!QUIZ_SIZES[quizSize]) {
  console.error(`--quiz-size は ${Object.keys(QUIZ_SIZES).join(' / ')} のどれかにしてください`);
  process.exit(1);
}
const SKILL = path.dirname(fileURLToPath(import.meta.url));
const DEST = path.resolve(opts.dir);
const NAME = path.basename(DEST).toLowerCase().replace(/[^a-z0-9-]/g, '-');
const PORT = Number(opts.port);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 64535) {
  console.error('--port は 1024〜64535 の数にしてください（+1000 の番号を端末の中継に使う）');
  process.exit(1);
}
if (fs.existsSync(DEST)) {
  console.error(`${DEST} はすでにあります`);
  process.exit(1);
}
fs.cpSync(path.join(SKILL, 'template'), DEST, {recursive: true});

const vars = {
  __NAME__: NAME,
  __TERMPORT__: String(PORT + 1000),
  __PORT__: String(PORT),
  __TITLE__: opts.title,
  __TAGLINE__: opts.tagline,
  __TOPIC__: opts.topic,
  __DATE__: new Date().toISOString().slice(0, 10),
};
const walk = (dir) => {
  for (const name of fs.readdirSync(dir)) {
    const f = path.join(dir, name);
    if (fs.statSync(f).isDirectory()) walk(f);
    else if (/\.(md|mdx|js|mjs|json|sh|css|txt)$|^Dockerfile$|^bashrc$|^\.gitignore$/.test(name)) {
      let s = fs.readFileSync(f, 'utf8');
      const before = s;
      for (const [k, v] of Object.entries(vars)) s = s.split(k).join(v);
      if (s !== before) fs.writeFileSync(f, s);
    }
  }
};
walk(DEST);
fs.writeFileSync(
  path.join(DEST, 'learning.config.json'),
  JSON.stringify({quizSize, quizCounts: QUIZ_SIZES[quizSize], minInputRate: 0.2}, null, 2) + '\n',
);
for (const f of ['scripts/check.sh', 'scripts/doctor.sh']) fs.chmodSync(path.join(DEST, f), 0o755);

console.log('依存パッケージを入れています（数分かかることがあります）…');
execFileSync('npm', ['install', '--no-audit', '--no-fund'], {cwd: DEST, stdio: 'inherit'});
execFileSync('git', ['init', '-q', '-b', 'main'], {cwd: DEST, stdio: 'inherit'});
console.log(`作成しました: ${DEST}（サイト: http://localhost:${PORT} 、端末の中継: 127.0.0.1:${PORT + 1000}）`);
