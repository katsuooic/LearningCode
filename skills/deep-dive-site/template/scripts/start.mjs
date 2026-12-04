// npm start で、サイト（docusaurus start）と実環境の端末の中継サーバーを一緒に起動する。
// どちらかが終わったら、もう一方も止める。引数（--no-open など）は docusaurus にそのまま渡す。
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const i = args.indexOf('--port');
const port = i >= 0 ? args[i + 1] : '3000';

const term = spawn(process.execPath, [path.join(SITE, 'scripts/term-server.mjs'), '--site-port', port], {cwd: SITE, stdio: 'inherit'});
const docs = spawn(path.join(SITE, 'node_modules/.bin/docusaurus'), ['start', ...args], {cwd: SITE, stdio: 'inherit'});

let ending = false;
const end = (code) => {
  if (ending) return;
  ending = true;
  for (const p of [docs, term]) if (p.exitCode === null) p.kill('SIGTERM');
  setTimeout(() => process.exit(code ?? 0), 3000);
};
docs.on('exit', (c) => end(c));
term.on('exit', () => {
  if (!ending) console.log('[term] 中継サーバーが止まりました（サイトは動き続けます）');
});
process.on('SIGINT', () => end(0));
process.on('SIGTERM', () => end(0));
