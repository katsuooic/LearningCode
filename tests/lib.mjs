// Chrome DevTools Protocol を使った最小限の E2E 試験の道具
import {spawn} from 'node:child_process';
let WebSocket;
export function useWebSocket(ws) {
  WebSocket = ws;
}

export async function launch(chrome, port = 9444, size = '1500,900') {
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, `--window-size=${size}`, '--user-data-dir=' + (process.env.TMPDIR || '/tmp') + '/lc-e2e-profile-' + port, 'about:blank'], {stdio: 'ignore'});
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return {proc, page: await connect(page.webSocketDebuggerUrl)};
    } catch {}
    await sleep(200);
  }
  throw new Error('chrome did not start');
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((r) => ws.on('open', r));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.on('message', (m) => {
    const d = JSON.parse(m);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.split('\n')[0] || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  });
  const call = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      pending.set(i, (d) => (d.error ? reject(new Error(method + ': ' + d.error.message)) : resolve(d.result)));
      ws.send(JSON.stringify({id: i, method, params}));
    });
  await call('Runtime.enable');
  await call('Page.enable');
  const page = {
    call,
    errors,
    async goto(url, wait = 2500) {
      await call('Page.navigate', {url});
      await sleep(wait);
    },
    async eval(expr) {
      const r = await call('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true});
      if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async center(sel) {
      const p = await this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:'center'}); const b=e.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2]})()`);
      if (!p) throw new Error('not found: ' + sel);
      await sleep(80);
      return p;
    },
    async click(sel) {
      const [x, y] = await this.center(sel);
      await this.mouse('mouseMoved', x, y, 0);
      await this.mouse('mousePressed', x, y, 1);
      await this.mouse('mouseReleased', x, y, 0);
      await sleep(150);
    },
    async clickXY(x, y) {
      await this.mouse('mousePressed', x, y, 1);
      await this.mouse('mouseReleased', x, y, 0);
      await sleep(150);
    },
    mouse(type, x, y, buttons) {
      return call('Input.dispatchMouseEvent', {type, x, y, button: 'left', buttons, clickCount: 1});
    },
    async dblclick(sel) {
      const [x, y] = await this.center(sel);
      await call('Input.dispatchMouseEvent', {type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1});
      await call('Input.dispatchMouseEvent', {type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1});
      await call('Input.dispatchMouseEvent', {type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 2});
      await call('Input.dispatchMouseEvent', {type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 2});
      await sleep(150);
    },
    async type(text) {
      await call('Input.insertText', {text});
      await sleep(50);
    },
    async key(key, mods = 0, code) {
      const map = {Enter: 13, ArrowUp: 38, ArrowDown: 40, Escape: 27, Backquote: 192};
      const vk = map[key] ?? map[code] ?? key.toUpperCase().charCodeAt(0);
      const base = {key, code: code || (key.length === 1 ? 'Key' + key.toUpperCase() : key), windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mods};
      await call('Input.dispatchKeyEvent', {type: 'rawKeyDown', ...base});
      if (key === 'Enter') await call('Input.dispatchKeyEvent', {type: 'char', ...base, text: '\r'});
      await call('Input.dispatchKeyEvent', {type: 'keyUp', ...base});
      await sleep(150);
    },
  };
  return page;
}

// 結果の集計
export function reporter() {
  const results = [];
  return {
    results,
    check(name, ok, detail = '') {
      results.push({name, ok: !!ok, detail});
      console.log(`${ok ? '  ✔' : '  ✘'} ${name}${detail ? '  — ' + detail : ''}`);
    },
    section(t) {
      console.log('\n## ' + t);
    },
    summary() {
      const ng = results.filter((r) => !r.ok);
      console.log(`\n${results.length} 項目中 ${results.length - ng.length} 項目が合格、${ng.length} 項目が不合格`);
      return ng;
    },
  };
}
