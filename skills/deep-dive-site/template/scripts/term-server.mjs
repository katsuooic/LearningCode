// 実環境の端末の中継サーバー。ブラウザのパネル（xterm.js）と、練習用の Docker コンテナの bash をつなぐ。
// 守り方:
// - 127.0.0.1 だけで待ち受ける（ほかのパソコンからはつながらない）
// - このサイト（http://localhost:<サイトのポート>）からの接続だけを受け付ける（Origin の確認）
// - 起動のたびに使い捨ての合言葉（token）を作り、知らない接続は断る。合言葉は同じサイトのページだけが読める
// - シェルはコンテナの中で動く。手元と共有するのはサイトの workspace/（読み書き）と labs/・scripts/（読み取りだけ）
// Docker の操作は Docker Engine API（/var/run/docker.sock）で行い、ネイティブのモジュールを使わない。
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {WebSocketServer} from 'ws';

const run = promisify(execFile);
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(SITE, 'package.json'), 'utf8'));
const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const SITE_PORT = Number(arg('--site-port', 3000));
const PORT = Number(arg('--port', SITE_PORT + 1000));
const ORIGINS = new Set([`http://localhost:${SITE_PORT}`, `http://127.0.0.1:${SITE_PORT}`]);
const TOKEN = crypto.randomBytes(24).toString('hex');
const NAME = `dd-lab-${pkg.name}`;
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; // コンテナの時刻は手元に合わせる
let SOCK = null; // Docker Engine API の接続先。Linux の Docker Engine、Docker Desktop、Colima、OrbStack などで場所が違うので探す

async function findSocket() {
  const cands = [];
  const fromHost = (h) => (h && h.startsWith('unix://') ? h.slice('unix://'.length) : null);
  if (process.env.DOCKER_SOCK) cands.push(process.env.DOCKER_SOCK);
  cands.push(fromHost(process.env.DOCKER_HOST));
  try {
    const {stdout} = await run('docker', ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}']);
    cands.push(fromHost(stdout.trim()));
  } catch {}
  const home = os.homedir();
  cands.push('/var/run/docker.sock', `${home}/.docker/run/docker.sock`, `${home}/.colima/default/docker.sock`, `${home}/.orbstack/run/docker.sock`, `${home}/.rd/docker.sock`);
  return cands.find((c) => c && fs.existsSync(c)) || null;
}
const UID = `${process.getuid()}:${process.getgid()}`;

const state = {status: 'starting', message: '練習用の環境を準備しています…'};
const log = (...a) => console.log('[term]', ...a);

// Docker Engine API を呼ぶ
function api(method, p, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({socketPath: SOCK, path: p, method, headers: {'Content-Type': 'application/json'}}, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => (res.statusCode < 300 ? resolve(data ? JSON.parse(data) : {}) : reject(new Error(`${res.statusCode} ${data}`))));
    });
    req.on('error', reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

// lab-env/ の中身から版を決める（Dockerfile を変えたら作り直す）
function imageTag() {
  const h = crypto.createHash('sha256');
  const dir = path.join(SITE, 'lab-env');
  for (const f of fs.readdirSync(dir).sort()) h.update(f).update(fs.readFileSync(path.join(dir, f)));
  return `${NAME}:${h.digest('hex').slice(0, 12)}`;
}

async function ensureContainer() {
  try {
    await run('docker', ['version', '--format', '{{.Server.Version}}']);
  } catch {
    Object.assign(state, {
      status: 'error',
      message: 'Docker が使えません（インストールされていないか、権限がありません）。Claude に「実環境の端末をセットアップして」と頼んでください。',
    });
    log(state.message);
    return;
  }
  SOCK = await findSocket();
  if (!SOCK) {
    Object.assign(state, {status: 'error', message: 'Docker の接続先（ソケット）が見つかりません。DOCKER_SOCK に場所を指定するか、Claude に「実環境の端末をセットアップして」と頼んでください。'});
    log(state.message);
    return;
  }
  const tag = imageTag();
  try {
    await run('docker', ['image', 'inspect', tag]);
  } catch {
    state.message = '練習用の環境（Docker イメージ）を作っています。初回は数分かかります…';
    log(state.message);
    try {
      await run('docker', ['build', '-t', tag, path.join(SITE, 'lab-env')], {maxBuffer: 1 << 26});
    } catch (e) {
      Object.assign(state, {status: 'error', message: `Docker イメージを作れませんでした: ${String(e.stderr || e.message).slice(-400)}`});
      log(state.message);
      return;
    }
  }
  let info = null;
  try {
    info = await api('GET', `/containers/${NAME}/json`);
  } catch {}
  if (info && info.Config.Image !== tag) {
    await run('docker', ['rm', '-f', NAME]).catch(() => {});
    info = null;
  }
  fs.mkdirSync(path.join(SITE, 'workspace'), {recursive: true});
  if (!info) {
    await run('docker', [
      'run', '-d', '--name', NAME, '--user', UID, '--init', '-e', `TZ=${TZ}`,
      '-v', `${path.join(SITE, 'workspace')}:/opt/site/workspace`,
      '-v', `${path.join(SITE, 'labs')}:/opt/site/labs:ro`,
      '-v', `${path.join(SITE, 'scripts')}:/opt/site/scripts:ro`,
      '-w', '/opt/site/workspace', tag, 'sleep', 'infinity',
    ]);
  } else if (!info.State.Running) {
    await run('docker', ['start', NAME]);
  }
  // lab-env/ を変えて作り直したときの古いイメージを消す
  try {
    const {stdout} = await run('docker', ['images', NAME, '--format', '{{.Repository}}:{{.Tag}}']);
    const old = stdout.split('\n').filter((t) => t && t !== tag);
    if (old.length) await run('docker', ['rmi', ...old]);
  } catch {}
  Object.assign(state, {status: 'ready', message: ''});
  log(`コンテナ ${NAME} の準備ができました`);
}

// コンテナの中で bash を起動し、ソケットをつなぐ
async function openShell(cols, rows) {
  const exec = await api('POST', `/containers/${NAME}/exec`, {
    AttachStdin: true, AttachStdout: true, AttachStderr: true, Tty: true,
    Cmd: ['bash', '--rcfile', '/etc/dd-bashrc', '-i'],
    Env: [`COLUMNS=${cols}`, `LINES=${rows}`, 'TERM=xterm-256color'],
    WorkingDir: '/opt/site/workspace',
  });
  const socket = await new Promise((resolve, reject) => {
    const req = http.request({
      socketPath: SOCK, path: `/exec/${exec.Id}/start`, method: 'POST',
      headers: {'Content-Type': 'application/json', Connection: 'Upgrade', Upgrade: 'tcp'},
    });
    req.on('upgrade', (res, s, head) => {
      if (head && head.length) s.unshift(head);
      resolve(s);
    });
    req.on('response', (res) => reject(new Error(`exec の開始に失敗しました（${res.statusCode}）`)));
    req.on('error', reject);
    req.end(JSON.stringify({Detach: false, Tty: true}));
  });
  const resize = (c, r) => api('POST', `/exec/${exec.Id}/resize?h=${r}&w=${c}`).catch(() => {});
  resize(cols, rows);
  return {socket, resize};
}

const cors = (req, res) => {
  const o = req.headers.origin;
  if (!ORIGINS.has(o)) return false;
  res.setHeader('Access-Control-Allow-Origin', o);
  res.setHeader('Vary', 'Origin');
  return true;
};

// 準備を 1 つだけ走らせる。失敗していたら、ブラウザの「再接続」（/token の取得）のたびに確かめ直す
// （サイトを起動したあとで Docker を入れたり起動したりした場合も、起動し直さずにつながる）
let preparing = null;
function prepare() {
  if (preparing) return preparing;
  Object.assign(state, {status: 'starting', message: '練習用の環境を準備しています…'});
  preparing = ensureContainer()
    .catch((e) => {
      Object.assign(state, {status: 'error', message: `練習用の環境を準備できませんでした: ${e.message}`});
      log(state.message);
    })
    .finally(() => {
      preparing = null;
    });
  return preparing;
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/token' && cors(req, res)) {
    // すぐに結果が出るもの（Docker がまだない、など）は待ってから返す。イメージの作成のように長いものは
    // 「準備中」を返し、ブラウザが数秒おきに問い合わせ直す
    if (state.status === 'error') await Promise.race([prepare(), new Promise((r) => setTimeout(r, 2000))]);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({token: TOKEN, status: state.status, message: state.message}));
    return;
  }
  res.statusCode = 403;
  res.end();
});

const wss = new WebSocketServer({noServer: true});
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  const okToken = url.searchParams.get('token') || '';
  const valid =
    ORIGINS.has(req.headers.origin) &&
    okToken.length === TOKEN.length &&
    crypto.timingSafeEqual(Buffer.from(okToken), Buffer.from(TOKEN));
  if (!valid) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, url));
});

wss.on('connection', async (ws, url) => {
  if (state.status !== 'ready') {
    ws.send(`\r\n\x1b[33m${state.message}\x1b[0m\r\n`);
    ws.close(4000, state.status);
    return;
  }
  const cols = Number(url.searchParams.get('cols')) || 80;
  const rows = Number(url.searchParams.get('rows')) || 24;
  let shell;
  try {
    shell = await openShell(cols, rows);
  } catch (e) {
    ws.send(`\r\n\x1b[31m端末を開けませんでした: ${e.message}\x1b[0m\r\n`);
    ws.close();
    return;
  }
  shell.socket.on('data', (d) => ws.readyState === 1 && ws.send(d.toString('utf8')));
  shell.socket.on('close', () => ws.close());
  ws.on('message', (m) => {
    let msg;
    try {
      msg = JSON.parse(m.toString());
    } catch {
      return;
    }
    if (msg.t === 'in' && typeof msg.d === 'string') shell.socket.write(msg.d);
    else if (msg.t === 'resize') shell.resize(Number(msg.cols) || 80, Number(msg.rows) || 24);
  });
  ws.on('close', () => shell.socket.end());
});

server.listen(PORT, '127.0.0.1', () => log(`実環境の端末の中継: 127.0.0.1:${PORT}（サイト: ${SITE_PORT}）`));
prepare();

const stop = () => {
  log(`コンテナ ${NAME} を止めます`);
  execFile('docker', ['stop', '-t', '1', NAME], () => process.exit(0));
  setTimeout(() => process.exit(0), 5000);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
