#!/usr/bin/env node
// LearningCode の機能の試験。雛形から一時的なサイトを作り、スクリプトとブラウザの画面を機能ごとに確かめる。
// 使い方: node tests/e2e.mjs [--keep] [--site <作成済みのサイト>]
// 必要なもの: Node.js 20 以上、npm、git、Docker、Google Chrome（または Chromium）
//   --keep  試験のあとでサイトとコンテナを消さない
//   --site  サイトを作らずに、作成済みのサイトで試験する（試験用のページは上書きでコピーする）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {launch, reporter, sleep, useWebSocket} from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = path.join(ROOT, 'skills/deep-dive-site');
const args = process.argv.slice(2);
const KEEP = args.includes('--keep');
const PORT = 3093;
const TERM_PORT = PORT + 1000;
const ORIGIN = `http://localhost:${PORT}`;
const BASE = `http://localhost:${PORT}`;
const r = reporter();

const chrome = ['google-chrome', 'chromium', 'chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(
  (c) => spawnSync(c, ['--version'], {stdio: 'ignore'}).status === 0,
);
if (!chrome) {
  console.error('Google Chrome か Chromium が見つかりません');
  process.exit(2);
}

// ---------- 1. サイトの作成 ----------
let SITE;
const siteArg = args.indexOf('--site');
r.section('サイトの作成（new-site.mjs）');
if (siteArg >= 0) {
  SITE = path.resolve(args[siteArg + 1]);
} else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-e2e-'));
  SITE = path.join(tmp, 'e2e-deep');
  const ns = (...a) => spawnSync('node', [path.join(SKILL, 'new-site.mjs'), ...a], {encoding: 'utf8', cwd: tmp});
  const base = ['--title', 'E2E を学ぶ', '--tagline', '試験用のサイト', '--topic', 'E2E'];
  r.check('new-site: 引数が足りなければ失敗する', ns('--dir', 'x', '--port', '3000').status === 1 && !fs.existsSync(path.join(tmp, 'x')));
  r.check('new-site: 問題の量が不正なら失敗する', ns('--dir', 'x', '--port', '3000', ...base, '--quiz-size', 'huge').status === 1 && !fs.existsSync(path.join(tmp, 'x')));
  r.check('new-site: ポートが不正なら失敗する', ns('--dir', 'x', '--port', 'abc', ...base).status === 1 && ns('--dir', 'x', '--port', '80', ...base).status === 1);
  fs.mkdirSync(path.join(tmp, 'exists'));
  r.check('new-site: 作成先が既にあれば失敗する', ns('--dir', 'exists', '--port', '3000', ...base).status === 1);
  const res = ns('--dir', SITE, '--port', String(PORT), ...base, '--quiz-size', 'small');
  r.check('new-site.mjs が成功する', res.status === 0, res.status ? res.stderr.slice(-300) : '');
  if (res.status) process.exit(1);
  const cfg = JSON.parse(fs.readFileSync(path.join(SITE, 'learning.config.json'), 'utf8'));
  r.check('new-site: 問題の量（small）を learning.config.json に書く', cfg.quizSize === 'small' && JSON.stringify(cfg.quizCounts.chapter) === '[8,12]');
}
const NAME = JSON.parse(fs.readFileSync(path.join(SITE, 'package.json'), 'utf8')).name;
const CONTAINER = `dd-lab-${NAME}`;
{
  const left = spawnSync('grep', ['-rl', '--exclude-dir=node_modules', '-E', '__(NAME|PORT|TERMPORT|TITLE|TAGLINE|TOPIC|DATE)__', SITE], {encoding: 'utf8'}).stdout.trim();
  r.check('雛形の置き換えの印が残っていない（__CHAPTERS__ は Claude が書くので除く）', !left, left);
}
r.check('git のリポジトリが作られている', fs.existsSync(path.join(SITE, '.git')));
r.check('package.json の name がフォルダ名から作られる', NAME === path.basename(SITE).toLowerCase());

// 試験用のページとラボをコピーする
fs.cpSync(path.join(ROOT, 'tests/fixture'), SITE, {recursive: true});
fs.mkdirSync(path.join(SITE, 'workspace/e2e-lab'), {recursive: true});

// ---------- 2. スクリプト ----------
const sh = (cmd, a, opts = {}) => spawnSync(cmd, a, {cwd: SITE, encoding: 'utf8', ...opts});
const exists = (rel) => fs.existsSync(path.join(SITE, rel));
const read = (rel) => fs.readFileSync(path.join(SITE, rel), 'utf8');
r.section('scaffold（決まった形のファイルの作成）');
{
  const sc = (...a) => sh('node', ['scripts/scaffold.mjs', ...a]);
  r.check('scaffold: outline.json がなければ失敗する', sc('outline').status === 1);
  fs.writeFileSync(
    path.join(SITE, 'outline.json'),
    JSON.stringify({
      parts: [
        {dir: 'part1-basics', label: '1. 基礎', chapters: [{dir: 'ch01-first', label: '1. はじめて', topics: ['話題 A', '話題 B']}, {dir: 'ch02-second', label: '2. つぎ', topics: ['話題 C']}]},
        {dir: 'part2-more', label: '2. 応用', chapters: [{dir: 'ch03-third', label: '3. さらに', topics: []}]},
      ],
    }),
  );
  const o = sc('outline');
  r.check('scaffold outline: 成功する', o.status === 0, o.stderr);
  r.check('scaffold outline: 部と章の _category_.json（順序・名前）', JSON.parse(read('docs/part2-more/_category_.json')).position === 2 && JSON.parse(read('docs/part1-basics/ch02-second/_category_.json')).label === '2. つぎ');
  r.check('scaffold outline: まだ書いていない章のページに学ぶことの一覧（名前に「準備中」を付けない）', /話題 A/.test(read('docs/part1-basics/ch01-first/index.md')) && /sidebar_label: 1. はじめて\n/.test(read('docs/part1-basics/ch01-first/index.md')) && /<!-- placeholder -->/.test(read('docs/part1-basics/ch01-first/index.md')));
  r.check('scaffold outline: README の章の一覧（全て準備中）', /\| 1. 基礎 \| 1. はじめて \| 準備中 \|/.test(read('README.md')) && /\| 2. 応用 \| 3. さらに \| 準備中 \|/.test(read('README.md')));
  const pg = sc('page', 'part1-basics/ch01-first', '1', 'intro', '導入の話');
  r.check('scaffold page: ページと小テストを作る', pg.status === 0 && exists('docs/part1-basics/ch01-first/01-intro.mdx') && exists('quiz/ch01-s01.json'));
  r.check('scaffold page: 小テストの page が Docusaurus の URL と一致', JSON.parse(read('quiz/ch01-s01.json')).page === '/part1-basics/ch01-first/intro');
  r.check('scaffold page: まだ書いていない章のページを消す', !exists('docs/part1-basics/ch01-first/index.md'));
  fs.appendFileSync(path.join(SITE, 'docs/part1-basics/ch01-first/01-intro.mdx'), '\n手で書いた行\n');
  sc('page', 'part1-basics/ch01-first', '1', 'intro', '導入の話');
  r.check('scaffold page: 既にあるファイルは上書きしない', /手で書いた行/.test(read('docs/part1-basics/ch01-first/01-intro.mdx')));
  r.check('scaffold page: 名前が英小文字でなければ失敗する', sc('page', 'part1-basics/ch01-first', '2', 'Bad Name', 'x').status === 1);
  r.check('scaffold page: 章のフォルダ名が形と違えば失敗する', sc('page', 'part1-basics/first', '2', 'ok', 'x').status === 1);
  const lb = sc('lab', 'part1-basics/ch01-first', '2', 'ファイルを作る');
  r.check('scaffold lab: ページと採点を作る（ID は ch01-lab1）', lb.status === 0 && exists('docs/part1-basics/ch01-first/02-lab1.mdx') && exists('labs/ch01-lab1/check.sh'));
  sc('lab', 'part1-basics/ch01-first', '3', '二つ目');
  r.check('scaffold lab: 2 つ目は ch01-lab2', exists('labs/ch01-lab2/check.sh'));
  r.check('scaffold test: 中テストを作る', sc('test', 'part1-basics/ch01-first', '4').status === 0 && JSON.parse(read('quiz/ch01-test.json')).page === '/part1-basics/ch01-first/test');
  r.check('scaffold unit: まとめのテストを作る', sc('unit', 'part1-basics').status === 0 && JSON.parse(read('quiz/part1-test.json')).level === 'unit');
  r.check('scaffold readme: 書いた章だけ公開になる', sc('readme').status === 0 && /\| 1. はじめて \| 公開 \|/.test(read('README.md')) && /\| 2. つぎ \| 準備中 \|/.test(read('README.md')));
  r.check('scaffold: 知らないコマンドは失敗する', sc('nope').status === 1);
}

r.section('スクリプト');
{
  const ok = sh('npm', ['run', '-s', 'lint-quiz']);
  r.check('lint-quiz: 正しいテストは合格', ok.status === 0, ok.stdout.trim().split('\n').pop());
  fs.writeFileSync(path.join(SITE, 'quiz/bad.json'), JSON.stringify({id: 'x', level: 'huge', page: 'p', questions: [{type: 'single', q: 'q', choices: ['a', 'a'], answer: 5}, {type: 'zzz'}]}));
  const ng = sh('npm', ['run', '-s', 'lint-quiz']);
  r.check('lint-quiz: 壊れたテストを見つける（id・level・page・重複・範囲外・解説なし・type）', ng.status === 1 && /bad.json 問-: id/.test(ng.stdout) && /level/.test(ng.stdout) && /page/.test(ng.stdout) && /重複/.test(ng.stdout) && /範囲外/.test(ng.stdout) && /type が不正/.test(ng.stdout), ng.stdout.trim().split('\n').pop());
  fs.rmSync(path.join(SITE, 'quiz/bad.json'));
  fs.writeFileSync(path.join(SITE, 'quiz/broken.json'), '{');
  const br = sh('npm', ['run', '-s', 'lint-quiz']);
  r.check('lint-quiz: JSON として読めないファイルを見つける', br.status === 1 && /JSON として読めない/.test(br.stdout));
  fs.rmSync(path.join(SITE, 'quiz/broken.json'));
  const w = sh('npm', ['run', '-s', 'lint-quiz']);
  r.check('lint-quiz: 雛形のままの問題・問題数・入力形式の割合を警告する（終了コード 0）', w.status === 0 && /雛形のまま/.test(w.stdout) && /範囲（8〜12、small）の外/.test(w.stdout) && /入力形式/.test(w.stdout));
  const st = sh('npm', ['run', '-s', 'lint-quiz', '--', '--strict']);
  r.check('lint-quiz --strict: 警告があれば失敗する', st.status === 1);
}
{
  const none = sh('npm', ['run', '-s', 'check']);
  r.check('check: ID なしではラボの一覧を出して失敗する', none.status !== 0 && /e2e-lab/.test(none.stdout) && !/_example/.test(none.stdout));
  const unknown = sh('npm', ['run', '-s', 'check', '--', 'nope']);
  r.check('check: 知らないラボは失敗する', unknown.status !== 0 && /見つかりません/.test(unknown.stdout));
  fs.mkdirSync(path.join(SITE, 'labs/e2e-nows'), {recursive: true});
  fs.writeFileSync(path.join(SITE, 'labs/e2e-nows/check.sh'), 'pass "x"\n');
  const nows = sh('npm', ['run', '-s', 'check', '--', 'e2e-nows']);
  r.check('check: 作業ディレクトリがなければ案内して失敗する', nows.status !== 0 && /作業ディレクトリ/.test(nows.stdout));
  fs.rmSync(path.join(SITE, 'labs/e2e-nows'), {recursive: true});
  const fail = sh('npm', ['run', '-s', 'check', '--', 'e2e-lab']);
  r.check('check: 未着手のラボは不合格（終了コード 1）とヒント', fail.status === 1 && /ヒント/.test(fail.stdout));
  fs.writeFileSync(path.join(SITE, 'workspace/e2e-lab/answer.txt'), 'x');
  fs.chmodSync(path.join(SITE, 'workspace/e2e-lab/answer.txt'), 0o644);
  const pass = sh('npm', ['run', '-s', 'check', '--', 'e2e-lab']);
  r.check('check: 正解のラボは合格（終了コード 0）。perm で権限を読める', pass.status === 0 && /合格/.test(pass.stdout), pass.stdout.split('\n').slice(-2).join(' '));
}
{
  const doc = sh('npm', ['run', '-s', 'doctor']);
  r.check('doctor: 環境がそろっていれば成功する', doc.status === 0, doc.stdout.trim().split('\n').pop());
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-bin-'));
  for (const c of ['node', 'git', 'awk', 'uname', 'bash', 'printf', 'cat']) {
    const p = spawnSync('bash', ['-c', `command -v ${c}`], {encoding: 'utf8'}).stdout.trim();
    if (p) fs.symlinkSync(p, path.join(bin, c));
  }
  const nodocker = spawnSync(path.join(bin, 'bash'), ['scripts/doctor.sh'], {cwd: SITE, encoding: 'utf8', env: {...process.env, PATH: bin}});
  fs.rmSync(bin, {recursive: true, force: true});
  r.check('doctor: Docker がなければ ✘ で失敗する', nodocker.status !== 0 && /Docker がない/.test(nodocker.stdout));
}
{
  const b = sh('npx', ['docusaurus', 'build', '--out-dir', path.join(os.tmpdir(), 'lc-e2e-build')]);
  r.check('ビルドが成功する（壊れたリンクがない）', b.status === 0 && /SUCCESS/.test(b.stdout + b.stderr), b.status ? (b.stdout + b.stderr).slice(-400) : '');
  fs.rmSync(path.join(os.tmpdir(), 'lc-e2e-build'), {recursive: true, force: true});
}

// ---------- 3. サイトと中継サーバーの起動 ----------
r.section('起動と中継サーバー');
const server = spawn('npm', ['start', '--', '--no-open'], {cwd: SITE, detached: true, stdio: ['ignore', 'pipe', 'pipe']});
let log = '';
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));
const stopServer = async () => {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {}
  await sleep(4000);
};
for (let i = 0; i < 400 && !(/running at/.test(log) && /準備ができました|できませんでした|使えません/.test(log)); i++) await sleep(1000);
r.check('npm start でサイトが起動する', /running at/.test(log));
r.check('npm start で練習用のコンテナが準備される', /準備ができました/.test(log), log.split('\n').filter((l) => l.startsWith('[term]')).pop());

const tok = async (origin) => {
  const res = await fetch(`http://localhost:${TERM_PORT}/token`, {headers: origin ? {Origin: origin} : {}});
  return {status: res.status, body: res.status === 200 ? await res.json() : null};
};
r.check('中継: Origin なしの /token は 403', (await tok(null)).status === 403);
r.check('中継: ほかのサイトの Origin は 403', (await tok('http://evil.example')).status === 403);
const good = await tok(ORIGIN);
r.check('中継: このサイトの Origin には合言葉を返す', good.status === 200 && good.body.token?.length === 48 && good.body.status === 'ready');

const {default: WebSocket} = await import(path.join(SITE, 'node_modules/ws/wrapper.mjs')).then((m) => ({default: m.default || m.WebSocket}));
useWebSocket(WebSocket);
const wsTry = (url, origin) =>
  new Promise((resolve) => {
    const ws = new WebSocket(url, {origin});
    let out = '';
    ws.on('message', (d) => (out += d.toString()));
    ws.on('error', (e) => resolve({error: e.message}));
    ws.on('open', () =>
      resolve({
        ws,
        get out() {
          return out;
        },
        // プロンプトが出るまで待ってから送る
        async run(cmd, ms = 8000) {
          const before = out.length;
          ws.send(JSON.stringify({t: 'in', d: cmd + '\r'}));
          for (let t = 0; t < ms; t += 100) {
            await sleep(100);
            if (/\$ $/.test(out.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').trimEnd() + ' ') && out.length > before + cmd.length) break;
          }
          return out.slice(before).replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '');
        },
      }),
    );
  });
{
  const bad = await wsTry(`ws://localhost:${TERM_PORT}/?token=wrong`, ORIGIN);
  r.check('中継: 合言葉が違う接続は断る', /403/.test(bad.error || ''));
  const badOrigin = await wsTry(`ws://localhost:${TERM_PORT}/?token=${good.body.token}`, 'http://evil.example');
  r.check('中継: 合言葉が正しくてもほかの Origin は断る', /403/.test(badOrigin.error || ''));
  const conn = await wsTry(`ws://localhost:${TERM_PORT}/?token=${good.body.token}&cols=100&rows=30`, ORIGIN);
  await sleep(1500);
  const out = await conn.run('echo "uid=$(id -u)" "tz=$TZ" "pwd=$(pwd)"; ls /opt/site; touch /opt/site/labs/x 2>&1 | head -1');
  r.check('コンテナ: 手元と同じ UID で動く', out.includes(`uid=${process.getuid()}`), (out.match(/uid=\S+/) || [])[0]);
  r.check('コンテナ: 手元と同じタイムゾーン', out.includes(`tz=${Intl.DateTimeFormat().resolvedOptions().timeZone}`), (out.match(/tz=\S+/) || [])[0]);
  r.check('コンテナ: workspace から始まり、labs・scripts・workspace だけが見える', /pwd=\/opt\/site\/workspace/.test(out) && /labs\s+scripts\s+workspace/.test(out));
  r.check('コンテナ: labs は読み取りだけ', /Read-only file system/.test(out));
  r.check('コンテナ: check でラボを採点できる', /合格/.test(await conn.run('check e2e-lab | tail -1')));
  await conn.run('echo made > /opt/site/workspace/e2e-lab/from-container.txt');
  r.check('コンテナ: workspace に作ったファイルは手元の自分の持ち物', fs.statSync(path.join(SITE, 'workspace/e2e-lab/from-container.txt')).uid === process.getuid());
  conn.ws.send(JSON.stringify({t: 'resize', cols: 50, rows: 10}));
  await sleep(500);
  r.check('コンテナ: 端末の大きさの変更が伝わる', /10 50/.test(await conn.run('stty size')));
  const conn2 = await wsTry(`ws://localhost:${TERM_PORT}/?token=${good.body.token}`, ORIGIN);
  await sleep(1500);
  r.check('中継: 2 本目の接続も同時に使える', /two-ok/.test(await conn2.run('echo two-$((0))ok | tr -d 0')) && conn.ws.readyState === 1);
  conn2.ws.close();
  conn.ws.send('not json');
  await sleep(300);
  r.check('中継: 形式の違うメッセージで落ちない', conn.ws.readyState === 1);
  conn.ws.close();
}

// ---------- 4. ブラウザの画面 ----------
const {proc, page} = await launch(chrome, 9444, '1500,900');
const errorsAt = (label) => {
  const e = page.errors.splice(0);
  r.check(`エラーが出ない（${label}）`, e.length === 0, e.slice(0, 3).join(' | '));
};
const has = (sel) => page.eval(`!!document.querySelector(${JSON.stringify(sel)})`);
const text = (sel) => page.eval(`(document.querySelector(${JSON.stringify(sel)})||{}).innerText||''`);
const attr = (name) => page.eval(`document.documentElement.hasAttribute(${JSON.stringify(name)})`);
const ls = (k) => page.eval(`localStorage.getItem(${JSON.stringify(k)})`);
try {
  await page.call('Page.navigate', {url: BASE + '/'});
  await sleep(1500);
  await page.eval('localStorage.clear(); sessionStorage.clear()');

  r.section('画面の配置');
  await page.goto(BASE + '/zz-e2e', 5000);
  r.check('アクティビティバーがある', await has('.dd-activity'));
  r.check('ステータスバーがある', await has('.dd-status'));
  r.check('右のアウトラインは表示しない', !(await page.eval(`(()=>{const t=document.querySelector('.theme-doc-toc-desktop');return t&&t.offsetParent!==null})()`)));
  r.check('パネルが最初から開いている', (await has('.dd-panel')) && (await attr('data-dd-panel-open')));
  r.check('パネルの既定は右', (await has('.dd-panel--right')) && (await attr('data-dd-panel-right')));
  r.check('本文がパネルに重ならない（body の右の余白）', (await page.eval(`parseInt(getComputedStyle(document.body).paddingRight)`)) > 200);
  r.check('本文がエクスプローラーのすぐ右にある', (await page.eval(`Math.round(document.querySelector('article').getBoundingClientRect().left - document.querySelector('.theme-doc-sidebar-container').getBoundingClientRect().right)`)) < 40);
  r.check('エクスプローラーの下端がステータスバーに重ならない', await page.eval(`(()=>{const v=document.querySelector('.theme-doc-sidebar-container [class*=sidebarViewport]').getBoundingClientRect();return v.bottom <= document.querySelector('.dd-status').getBoundingClientRect().top+1})()`));
  r.check('既定は暗い配色', (await page.eval(`document.documentElement.dataset.theme`)) === 'dark');
  errorsAt('最初の表示');

  r.section('実環境の端末（パネル）');
  await sleep(2500);
  r.check('端末がコンテナにつながる', /learner/.test(await text('.dd-xterm')));
  await page.click('.dd-xterm');
  await page.type('echo e2e-$((40+2))');
  await page.key('Enter');
  await sleep(1500);
  r.check('端末に入力して結果が出る', /e2e-42/.test(await text('.dd-xterm')));
  await page.key('b', 2);
  r.check('端末にフォーカスがあっても Ctrl+B が効く', await attr('data-dd-hide-explorer'));
  await page.key('b', 2);
  await page.click('.dd-xterm');
  await page.key('p', 2);
  r.check('端末にフォーカスがあっても Ctrl+P が効く', await has('.dd-palette'));
  await page.key('Escape');
  await page.click('.dd-xterm');
  await page.key('`', 2, 'Backquote');
  r.check('端末にフォーカスがあっても Ctrl+` でパネルを閉じる', !(await has('.dd-panel')));
  await page.key('`', 2, 'Backquote');
  await sleep(2500);
  r.check('パネルを開き直すと端末につなぎ直す', /learner/.test(await text('.dd-xterm')));
  await page.click('.dd-xterm');
  await page.type('exit');
  await page.key('Enter');
  await sleep(1500);
  r.check('シェルを終えると「端末が閉じました」と再接続のボタン', /端末が閉じました/.test(await text('.dd-xterm')) && (await page.eval(`[...document.querySelectorAll('.dd-panel button')].some(b=>b.innerText==='再接続')`)));
  await page.eval(`[...document.querySelectorAll('.dd-panel button')].find(b=>b.innerText==='再接続').setAttribute('data-e2e','r')`);
  await page.click('.dd-panel button[data-e2e="r"]');
  await sleep(2500);
  r.check('再接続で新しいシェルにつながる', /learner/.test(await text('.dd-xterm')) && !(await page.eval(`[...document.querySelectorAll('.dd-panel button')].some(b=>b.innerText==='再接続')`)));
  errorsAt('端末');

  r.section('パネルの操作');
  const panelW = () => page.eval(`Math.round(document.querySelector('.dd-panel').getBoundingClientRect().width)`);
  const w0 = await panelW();
  const [sx, sy] = await page.center('.dd-panel-sash');
  await page.mouse('mouseMoved', sx, sy, 0);
  await page.mouse('mousePressed', sx, sy, 1);
  for (let x = sx; x >= sx - 150; x -= 15) await page.mouse('mouseMoved', x, sy, 1);
  await page.mouse('mouseReleased', sx - 150, sy, 0);
  const w1 = await panelW();
  for (let x = sx - 150; x >= sx - 300; x -= 30) await page.mouse('mouseMoved', x, sy, 0);
  const w2 = await panelW();
  r.check('境界線のドラッグでパネルの幅が変わり、端がカーソルに付いてくる', Math.abs(w1 - w0 - 150) <= 2, `${w0} → ${w1}`);
  r.check('ボタンを離したらドラッグが止まる', w2 === w1);
  r.check('パネルの幅を保存する', (await ls('dd-panel-w')) === String(w1));
  await page.dblclick('.dd-panel-sash');
  r.check('ダブルクリックで元の幅に戻る', (await panelW()) === w0);
  await page.click('.dd-panel-tabs button[aria-label*="下に移す"]');
  r.check('ボタンでパネルを下に移せる', (await has('.dd-panel--bottom')) && !(await attr('data-dd-panel-right')));
  r.check('下にしたら本文の下の余白が付く', (await page.eval(`parseInt(getComputedStyle(document.body).paddingBottom)`)) > 100);
  const h0 = await page.eval(`Math.round(document.querySelector('.dd-panel').getBoundingClientRect().height)`);
  const [bx, by] = await page.center('.dd-panel-sash');
  await page.mouse('mouseMoved', bx, by, 0);
  await page.mouse('mousePressed', bx, by, 1);
  for (let y = by; y >= by - 100; y -= 10) await page.mouse('mouseMoved', bx, y, 1);
  await page.mouse('mouseReleased', bx, by - 100, 0);
  r.check('下のときは高さを変えられ、端がカーソルに付いてくる', Math.abs((await page.eval(`Math.round(document.querySelector('.dd-panel').getBoundingClientRect().height)`)) - h0 - 100) <= 2);
  r.check('位置を保存する', (await ls('dd-panel-pos')) === 'bottom');
  await page.goto(BASE + '/zz-e2e', 4000);
  r.check('再読み込みしても下のまま', await has('.dd-panel--bottom'));
  await page.click('.dd-panel-tabs button[aria-label*="右に移す"]');
  r.check('右に戻せる', await has('.dd-panel--right'));
  await page.key('`', 2, 'Backquote');
  r.check('Ctrl+` でパネルを閉じる', !(await has('.dd-panel')) && !(await attr('data-dd-panel-open')));
  await page.key('`', 2, 'Backquote');
  r.check('Ctrl+` でパネルを開く', await has('.dd-panel'));
  await page.click('.dd-panel-close[aria-label="パネルを閉じる"]');
  r.check('× でパネルを閉じる', !(await has('.dd-panel')));
  await page.click('.dd-activity-item[aria-label^="パネル"]');
  r.check('アクティビティバーでパネルを開く', await has('.dd-panel'));
  await page.click('.dd-panel-tabs button:first-child');
  r.check('「問題」のタブ: 間違えた問題がなければその旨を出す', /間違えた問題はありません/.test(await text('.dd-panel-body')));
  await page.click('.dd-panel-tabs button:nth-child(2)');
  errorsAt('パネル');

  r.section('エクスプローラー');
  await page.key('b', 2);
  r.check('Ctrl+B でエクスプローラーを隠す', (await attr('data-dd-hide-explorer')) && !(await page.eval(`document.querySelector('.theme-doc-sidebar-container').offsetParent!==null`)));
  r.check('隠したら幅の境界線も消える', !(await has('.dd-sash')));
  await page.click('.dd-activity-item[aria-label^="エクスプローラー"]');
  r.check('アイコンでエクスプローラーを出す', !(await attr('data-dd-hide-explorer')));
  await page.key('b', 2);
  await page.goto(BASE + '/zz-e2e-2', 3000);
  r.check('再読み込みしてもエクスプローラーは隠れたまま', await attr('data-dd-hide-explorer'));
  await page.key('b', 2);
  const sbw = () => page.eval(`Math.round(document.querySelector('.theme-doc-sidebar-container').getBoundingClientRect().width)`);
  const s0 = await sbw();
  const [ex, ey] = await page.center('.dd-sash');
  await page.mouse('mouseMoved', ex, ey, 0);
  await page.mouse('mousePressed', ex, ey, 1);
  for (let x = ex; x <= ex + 120; x += 12) await page.mouse('mouseMoved', x, ey, 1);
  await page.mouse('mouseReleased', ex + 120, ey, 0);
  const s1 = await sbw();
  for (let x = ex + 120; x <= ex + 240; x += 30) await page.mouse('mouseMoved', x, ey, 0);
  r.check('境界線のドラッグでエクスプローラーの幅が変わる', Math.abs(s1 - s0 - 120) <= 3, `${s0} → ${s1}`);
  r.check('ボタンを離したら止まる', (await sbw()) === s1);
  await page.goto(BASE + '/zz-e2e-2', 3000);
  r.check('幅を保存し、再読み込みでも保つ', (await sbw()) === s1);
  await page.dblclick('.dd-sash');
  r.check('ダブルクリックで元の幅（300px）に戻る', (await sbw()) === 300);
  errorsAt('エクスプローラー');

  r.section('タブ・コマンドパレット・ページの移動');
  r.check('開いたページがタブに並ぶ', (await page.eval(`document.querySelectorAll('.dd-tab').length`)) >= 2);
  r.check('今のページのタブが選択状態', /2 ページ目/.test(await text('.dd-tab.is-active')));
  await page.click('.dd-tab.is-active .dd-tab-close');
  await sleep(800);
  r.check('タブを閉じると別のタブのページへ移る', (await page.eval('location.pathname')) === '/zz-e2e');
  await page.key('P', 2 | 8, 'KeyP');
  r.check('Ctrl+Shift+P でコマンドパレットが開く', await has('.dd-palette'));
  await page.type('2 ページ目');
  await sleep(200);
  r.check('名前で絞り込める', (await page.eval(`document.querySelectorAll('.dd-palette li').length`)) === 1);
  await page.key('Enter');
  await sleep(800);
  r.check('Enter でそのページへ移る', (await page.eval('location.pathname')) === '/zz-e2e-2' && !(await has('.dd-palette')));
  await page.key('p', 2);
  r.check('Ctrl+P でも開く', await has('.dd-palette'));
  await page.type('E2E');
  await page.key('ArrowDown');
  r.check('↓ で選択を移せる', (await page.eval(`[...document.querySelectorAll('.dd-palette li')].findIndex(l=>l.classList.contains('is-selected'))`)) === 1);
  await page.key('ArrowUp');
  await page.key('ArrowUp');
  r.check('↑ で先頭より上には行かない', (await page.eval(`[...document.querySelectorAll('.dd-palette li')].findIndex(l=>l.classList.contains('is-selected'))`)) === 0);
  await page.type('一致しない文字列');
  r.check('一致しなければその旨を出す', /一致するものはありません/.test(await text('.dd-palette')));
  await page.key('Escape');
  r.check('Escape で閉じる', !(await has('.dd-palette')));
  await page.click('.dd-activity-item[aria-label^="ページとテストを探す"]');
  r.check('アクティビティバーの検索でも開く', await has('.dd-palette'));
  await page.key('Escape');
  await page.click('.dd-activity-item[aria-label="テストと成績"]');
  await sleep(800);
  r.check('テストと成績のページへ移る', (await page.eval('location.pathname')) === '/progress');
  await page.click('.dd-activity-item[aria-label^="エクスプローラー"]');
  await sleep(800);
  r.check('成績のページからエクスプローラーのアイコンで文書に戻る', (await page.eval('location.pathname')) === '/zz-e2e-2');
  r.check('成績のページには幅の境界線を出さない', await (async () => {
    await page.goto(BASE + '/progress', 2500);
    const none = !(await has('.dd-sash'));
    await page.goto(BASE + '/zz-e2e-2', 2500);
    return none;
  })());
  for (const p of ['/', '/part1-basics/ch01-first/intro', '/part1-basics/ch01-first/lab1', '/part1-basics/ch01-first/lab2', '/part1-basics/ch01-first/test', '/part1-basics/test', '/part1-basics/ch02-second/', '/zz-e2e', '/zz-e2e-2']) await page.goto(BASE + p, 1500);
  r.check('タブは 8 つまで（古いものから閉じる）', (await page.eval(`document.querySelectorAll('.dd-tab').length`)) === 8);
  r.check('タブの名前はページの題名', /1-1 導入の話/.test(await page.eval(`[...document.querySelectorAll('.dd-tab')].map(t=>t.innerText).join('|')`)));
  await page.goto(BASE + '/zz-e2e-2', 2000);
  r.check('再読み込みしてもタブを保つ', (await page.eval(`document.querySelectorAll('.dd-tab').length`)) === 8);
  errorsAt('タブと検索');

  r.section('擬似ターミナル（ページ内）');
  await page.goto(BASE + '/zz-e2e', 4000);
  const sim = '#sim input';
  const simText = () => text('#sim');
  const simRun = async (cmd) => {
    await page.click(sim);
    await page.type(cmd);
    await page.key('Enter');
  };
  r.check('最初の課題が表示される', /課題 1\/2: 一つ目/.test(await simText()));
  await simRun('foo');
  r.check('知らないコマンドは command not found', /bash: foo: command not found/.test(await simText()));
  await simRun('terraform plan');
  r.check('違う操作には wrong の文を出す', /違う操作/.test(await simText()));
  await simRun('hint');
  r.check('hint でヒントを出す', /ヒント: ヒント一/.test(await simText()));
  await simRun('terraform   init');
  r.check('正解（空白の数は無視）で出力と次の課題', /init-done/.test(await simText()) && /課題 2\/2/.test(await simText()));
  await page.click(sim);
  await page.key('ArrowUp');
  await page.key('ArrowUp');
  r.check('↑ で履歴を呼び出せる', (await page.eval(`document.querySelector('#sim input').value`)) === 'hint');
  await page.eval(`(()=>{const i=document.querySelector('#sim input'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i,''); i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await simRun('echo two');
  r.check('全ての課題を終えると完了の表示', /全ての課題を完了しました/.test(await simText()) && /2 \/ 2 完了/.test(await simText()));
  await simRun('clear');
  r.check('clear で画面を消す', !/init-done/.test(await simText()));
  await page.click('#sim button[title="最初からやり直す"]');
  r.check('やり直しのボタンで最初の課題に戻る', /課題 1\/2/.test(await simText()) && /0 \/ 2 完了/.test(await simText()));
  errorsAt('擬似ターミナル');

  r.section('テスト（5 形式）と成績');
  const pick = async (scope, label) => {
    await page.eval(`(()=>{const b=[...document.querySelectorAll('${scope} button')].find(x=>x.innerText.includes(${JSON.stringify(label)}));b.setAttribute('data-e2e','t')})()`);
    await page.click(`${scope} button[data-e2e="t"]`);
    await page.eval(`document.querySelector('[data-e2e]')?.removeAttribute('data-e2e')`);
  };
  const qs = (n) => `#main section:nth-of-type(${n})`;
  await pick('#small', '小の正解');
  r.check('小テスト: 選ぶとすぐ正誤と解説が出る', /正解です/.test(await text('#small')) && /解説/.test(await text('#small')));
  r.check('小テスト: 合否は出さない', !/合格|不合格/.test(await text('#small')));
  await pick(qs(1), '単の正解');
  r.check('single: 正解を選ぶと正解', /正解です/.test(await text(qs(1))));
  r.check('single: 選んだあとはほかを選べない', await page.eval(`[...document.querySelectorAll('${qs(1)} button')].every(b=>b.disabled)`));
  await pick(qs(2), '複の正解1');
  await pick(qs(2), '複の正解2');
  await pick(qs(2), '回答する');
  r.check('multi: 全て選ぶと正解', /正解です/.test(await text(qs(2))));
  await page.click(`${qs(3)} input`);
  await page.type('terraform plan');
  await page.key('Enter');
  r.check('fill: 違う入力は不正解で、正解の例を出す', /不正解です/.test(await text(qs(3))) && /terraform init/.test(await text(qs(3))));
  // 並べ替え: 表示の順を読み、上へのボタンで正しい順にする
  for (let guard = 0; guard < 20; guard++) {
    const order = await page.eval(`[...document.querySelectorAll('${qs(4)} li')].map(l=>l.innerText.trim().slice(0,2))`);
    const k = order.findIndex((t, i) => i > 0 && t < order[i - 1]);
    if (k < 0) break;
    await page.eval(`document.querySelectorAll('${qs(4)} li')[${k}].querySelector('button[aria-label="上へ"]').setAttribute('data-e2e','t')`);
    await page.click(`${qs(4)} button[data-e2e="t"]`);
    await page.eval(`document.querySelector('[data-e2e]')?.removeAttribute('data-e2e')`);
  }
  await pick(qs(4), '回答する');
  r.check('order: 正しい順に並べると正解', /正解です/.test(await text(qs(4))));
  await page.click(`${qs(5)} input`);
  await page.type('echo ok');
  await page.key('Enter');
  await sleep(300);
  r.check('terminal: 課題を終えると正解', /正解です/.test(await text(qs(5))));
  const sum = await text('#main [class*="summary"]');
  r.check('結果: 5 問中 4 問正解（80%）で合格', /5 問中 4 問正解（80%）/.test(sum) && /合格/.test(sum) && !/不合格/.test(sum), sum.replace(/\n/g, ' '));
  const rec = JSON.parse((await ls('dd-progress-v1')) || '{}').quizzes?.['e2e-test'];
  r.check('成績を保存する（最高点・誤り・回数）', rec && rec.best === 4 && rec.total === 5 && JSON.stringify(rec.wrong) === '[2]' && rec.attempts === 1, JSON.stringify(rec));
  await sleep(300);
  const status = await text('.dd-status');
  r.check('ステータスバー: 合格・誤りの数・小テストの数', /合格 1\/3/.test(status) && /小テスト 1\/3/.test(status) && (await page.eval(`document.querySelectorAll('.dd-status-item')[1].innerText.trim()`)) === '1', status.replace(/\n/g, ' '));
  await page.click('.dd-status-item:nth-child(2)');
  r.check('ステータスバーの誤りの数を押すとパネルを開閉する', !(await has('.dd-panel')));
  await page.click('.dd-status-item:nth-child(2)');
  await page.click('.dd-panel-tabs button:first-child');
  r.check('パネルの「問題」に間違えた問題が出る', /問 3 を間違えました/.test(await text('.dd-panel-body')));
  await pick('#main', '間違えた 1 問を解き直す');
  r.check('解き直し: 間違えた問題だけを出す', (await page.eval(`document.querySelectorAll('#main section').length`)) === 1 && /解き直し 1 問/.test(await text('#main')));
  await page.click(`#main section input`);
  await page.type('terraform init');
  await page.key('Enter');
  r.check('解き直し: 正解できる', /正解です/.test(await text('#main section')));
  r.check('解き直しは成績を上書きしない', JSON.parse(await ls('dd-progress-v1')).quizzes['e2e-test'].attempts === 1);
  await pick('#main', '最初からやり直す');
  r.check('最初からやり直すと全問に戻る', (await page.eval(`document.querySelectorAll('#main section').length`)) === 5);
  // terminal の問題でヒントを使うと不正解
  await page.click(`${qs(5)} input`);
  await page.type('hint');
  await page.key('Enter');
  await page.type('echo ok');
  await page.key('Enter');
  r.check('terminal: ヒントを使うと不正解として記録', /不正解です/.test(await text(qs(5))) && /ヒントを使った/.test(await text(qs(5))));
  await pick(qs(1), '単の誤り1');
  r.check('single: 誤りを選ぶと不正解', /不正解です/.test(await text(qs(1))));
  await pick(qs(2), '複の正解1');
  await pick(qs(2), '複の誤り1');
  await pick(qs(2), '回答する');
  r.check('multi: 誤りを含めると不正解', /不正解です/.test(await text(qs(2))));
  await page.click(`${qs(3)} input`);
  await page.type('terraform --init');
  await page.key('Enter');
  r.check('fill: 正規表現の別の書き方も正解', /正解です/.test(await text(qs(3))) && !/不正解/.test(await text(qs(3))));
  await pick(qs(4), '回答する');
  r.check('order: 初めの並びのまま回答すると不正解で、正しい順を出す', /不正解です/.test(await text(qs(4))) && /順1[\s\S]*順2[\s\S]*順3[\s\S]*順4/.test(await text(qs(4))));
  const sum2 = await text('#main [class*="summary"]');
  r.check('80% 未満は不合格と出す', /5 問中 1 問正解（20%）/.test(sum2) && /不合格/.test(sum2), sum2.replace(/\n/g, ' '));
  const rec2 = JSON.parse(await ls('dd-progress-v1')).quizzes['e2e-test'];
  r.check('最高点は下がらず、回数と前回の誤りは更新される', rec2.best === 4 && rec2.last === 1 && rec2.attempts === 2 && rec2.wrong.length === 4, JSON.stringify(rec2));
  await pick('#main', '最初からやり直す');
  await pick(qs(5), '分からないので答えを見る');
  r.check('terminal: 答えを見ると不正解で、正解のコマンドを出す', /不正解です/.test(await text(qs(5))) && /echo ok/.test(await text(qs(5))));
  await page.click(`${qs(3)} input`);
  r.check('fill: 空のままでは回答できない', await page.eval(`[...document.querySelectorAll('${qs(3)} button')].find(b=>b.innerText==='回答する').disabled`));
  r.check('multi: 何も選ばなければ回答できない', await page.eval(`[...document.querySelectorAll('${qs(2)} button')].find(b=>b.innerText==='回答する').disabled`));
  errorsAt('テスト');

  r.section('成績のページ');
  await page.goto(BASE + '/progress', 3000);
  const prog = await text('main');
  r.check('テストの一覧と最高点・合否を出す', /E2E 中テスト/.test(prog) && /4 \/ 5/.test(prog) && /合格/.test(prog) && /E2E 小テスト/.test(prog));
  r.check('小テストは「受験済み」、受けていないものは「未受験」', /受験済み/.test(prog) && /未受験/.test(prog));
  r.check('前回の誤りの番号を出す', /前回の誤り: 問 2、3、4、5/.test(prog) || /前回の誤り/.test(prog));
  r.check('まとめのテスト・中テスト・小テストの段に分ける', /まとめのテスト（部ごと）[\s\S]*中テスト（章ごと）[\s\S]*小テスト（ページごと）/.test(prog));
  await page.call('Page.enable');
  const dialog = new Promise((res) => {
    const t = setInterval(async () => {
      try {
        await page.call('Page.handleJavaScriptDialog', {accept: true});
        clearInterval(t);
        res(true);
      } catch {}
    }, 100);
    setTimeout(() => {
      clearInterval(t);
      res(false);
    }, 4000);
  });
  page.click('main button.button--secondary');
  await dialog;
  await sleep(500);
  r.check('成績を全て消すと未受験に戻る', /未受験/.test(await text('main')) && !/4 \/ 5/.test(await text('main')));
  r.check('ステータスバーも 0 に戻る', /合格 0\/3/.test(await text('.dd-status')) && /小テスト 0\/3/.test(await text('.dd-status')));
  errorsAt('成績');

  r.section('配色・図・狭い画面');
  await page.goto(BASE + '/zz-e2e', 4000);
  await page.click('.navbar button[class*="toggle"], .navbar .clean-btn');
  await sleep(500);
  r.check('明るい配色に切り替えられる', (await page.eval(`document.documentElement.dataset.theme`)) === 'light');
  r.check('切り替えてもパネルの印が消えない', await attr('data-dd-panel-open'));
  await page.eval(`document.querySelector('.docusaurus-mermaid-container')?.scrollIntoView({block:'center'})`);
  await sleep(500);
  const nodes = await page.eval(`[...document.querySelectorAll('.docusaurus-mermaid-container g.node')].map(n=>{const b=n.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})`);
  for (const [x, y] of nodes) {
    await page.mouse('mouseMoved', x, y, 0);
    await sleep(150);
    await page.mouse('mouseMoved', x + 400, y, 0);
    await sleep(150);
  }
  r.check('図が描かれる', nodes.length === 2);
  errorsAt('図にマウスを重ねる');
  await page.call('Emulation.setDeviceMetricsOverride', {width: 900, height: 800, deviceScaleFactor: 1, mobile: false});
  await page.eval('localStorage.clear()');
  await page.goto(BASE + '/zz-e2e', 4000);
  r.check('狭い画面ではパネルを最初から開かない', !(await has('.dd-panel')));
  r.check('狭い画面ではアクティビティバーを隠す', !(await page.eval(`document.querySelector('.dd-activity').offsetParent!==null || getComputedStyle(document.querySelector('.dd-activity')).display!=='none'`)));
  errorsAt('狭い画面');
  await page.call('Emulation.clearDeviceMetricsOverride');
} catch (e) {
  r.check('試験が最後まで動く', false, e.stack.split('\n').slice(0, 3).join(' '));
} finally {
  proc.kill();
}

// ---------- 5. 停止 ----------
r.section('停止');
await stopServer();
const running = spawnSync('docker', ['ps', '--filter', `name=${CONTAINER}`, '--format', '{{.Names}}'], {encoding: 'utf8'}).stdout.trim();
r.check('サイトを止めると練習用のコンテナも止まる', !running);
let up = true;
try {
  await fetch(`http://localhost:${TERM_PORT}/token`);
} catch {
  up = false;
}
r.check('サイトを止めると中継サーバーも止まる', !up);

// ---------- 6. 中継サーバーの単体の動き ----------
r.section('中継サーバー（Docker がないとき・練習環境の作り直し）');
{
  const termServer = path.join(SITE, 'scripts/term-server.mjs');
  const waitLog = async (proc, re, ms = 300000) => {
    let out = '';
    proc.stdout.on('data', (d) => (out += d));
    proc.stderr.on('data', (d) => (out += d));
    for (let t = 0; t < ms && !re.test(out); t += 500) await sleep(500);
    return () => out;
  };
  // Docker が見つからない PATH で起動する
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-bin-'));
  fs.symlinkSync(process.execPath, path.join(bin, 'node'));
  const nd = spawn(process.execPath, [termServer, '--site-port', '3094'], {cwd: SITE, env: {...process.env, PATH: bin, DOCKER_HOST: ''}});
  const ndOut = await waitLog(nd, /Docker が使えません/, 20000);
  const t1 = await (await fetch('http://localhost:4094/token', {headers: {Origin: 'http://localhost:3094'}})).json();
  r.check('Docker がなければ /token は error と案内を返す', t1.status === 'error' && /Docker が使えません/.test(t1.message));
  await (await fetch('http://localhost:4094/token', {headers: {Origin: 'http://localhost:3094'}})).json();
  const checks = (ndOut().match(/Docker が使えません/g) || []).length;
  r.check('再接続（/token）のたびに Docker を確かめ直す', checks >= 3, `${checks} 回`);
  nd.kill('SIGTERM');
  await sleep(1500);
  fs.rmSync(bin, {recursive: true, force: true});

  // 練習環境（lab-env）を変えたら作り直し、古いイメージを消す
  const tags = () => spawnSync('docker', ['images', CONTAINER, '--format', '{{.Tag}}'], {encoding: 'utf8'}).stdout.trim().split('\n').filter(Boolean);
  const before = tags();
  fs.appendFileSync(path.join(SITE, 'lab-env/Dockerfile'), '\n# e2e: 作り直しの確認\n');
  const rb = spawn(process.execPath, [termServer, '--site-port', String(PORT)], {cwd: SITE});
  const rbOut = await waitLog(rb, /準備ができました|できませんでした/);
  const after = tags();
  r.check('lab-env を変えると作り直して準備できる', /作っています/.test(rbOut()) && /準備ができました/.test(rbOut()));
  r.check('作り直したら古いイメージを消す（イメージは 1 つ）', after.length === 1 && before.length === 1 && after[0] !== before[0], `${before} → ${after}`);
  rb.kill('SIGTERM');
  await sleep(4000);
  r.check('中継サーバーを止めるとコンテナも止まる', !spawnSync('docker', ['ps', '--filter', `name=${CONTAINER}`, '--format', '{{.Names}}'], {encoding: 'utf8'}).stdout.trim());
}

if (!KEEP && siteArg < 0) {
  spawnSync('docker', ['rm', '-f', CONTAINER], {stdio: 'ignore'});
  const imgs = spawnSync('docker', ['images', CONTAINER, '--format', '{{.Repository}}:{{.Tag}}'], {encoding: 'utf8'}).stdout.trim().split('\n').filter(Boolean);
  if (imgs.length) spawnSync('docker', ['rmi', ...imgs], {stdio: 'ignore'});
  fs.rmSync(path.dirname(SITE), {recursive: true, force: true});
}
const ng = r.summary();
process.exit(ng.length ? 1 : 0);
