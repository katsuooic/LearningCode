#!/usr/bin/env node
// quiz/*.json の形式を確かめる。使い方: npm run lint-quiz
// - id はファイル名と同じ、level は small / chapter / unit、page は / で始まる
// - 問題の type ごとに必要な項目があるか、正解の番号が範囲内か、選択肢が重複していないか
// - 警告: 問題数が learning.config.json の範囲外、中テスト以上で入力形式（fill・terminal）が少ない、雛形のまま（--strict で失敗にする）
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(ROOT, 'quiz');
const STRICT = process.argv.includes('--strict');
const cfgFile = path.join(ROOT, 'learning.config.json');
const cfg = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {quizCounts: {}, minInputRate: 0.2};
let errors = 0;
let warnings = 0;
const warn = (file, msg) => {
  warnings++;
  console.log(`${file}: 警告: ${msg}`);
};
const err = (file, i, msg) => {
  errors++;
  console.log(`${file} 問${i === null ? '-' : i + 1}: ${msg}`);
};
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  let d;
  try {
    d = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  } catch (e) {
    err(file, null, `JSON として読めない: ${e.message}`);
    continue;
  }
  if (d.id !== file.slice(0, -5)) err(file, null, 'id がファイル名と一致しない');
  if (!['small', 'chapter', 'unit'].includes(d.level)) err(file, null, 'level が不正');
  if (!String(d.page || '').startsWith('/')) err(file, null, 'page が / で始まらない');
  const qs = d.questions || [];
  const range = cfg.quizCounts?.[d.level];
  if (range && (qs.length < range[0] || qs.length > range[1])) warn(file, `問題数 ${qs.length} が範囲（${range[0]}〜${range[1]}、${cfg.quizSize}）の外`);
  if (d.level !== 'small' && qs.length) {
    const input = qs.filter((q) => q.type === 'fill' || q.type === 'terminal').length;
    if (input / qs.length < (cfg.minInputRate ?? 0.2)) warn(file, `入力形式（fill・terminal）が ${input}/${qs.length} 問で、${Math.round((cfg.minInputRate ?? 0.2) * 100)}% に届かない`);
  }
  if (JSON.stringify(d).includes('（問題を書く）')) warn(file, '雛形のままの問題がある');
  qs.forEach((q, i) => {
    const t = q.type || 'single';
    if (!q.q) err(file, i, 'q（問題文）がない');
    if (!q.exp) err(file, i, 'exp（解説）がない');
    if (t === 'single' || t === 'multi') {
      const ch = q.choices || [];
      if (ch.length < 2 || ch.length > 8) err(file, i, '選択肢は 2〜8 個');
      if (new Set(ch).size !== ch.length) err(file, i, '選択肢が重複');
      if (t === 'single' && !Number.isInteger(q.answer)) err(file, i, 'single の answer は番号');
      const ans = Array.isArray(q.answer) ? q.answer : [q.answer];
      if (ans.some((a) => !Number.isInteger(a) || a < 0 || a >= ch.length)) err(file, i, 'answer が範囲外');
    } else if (t === 'fill') {
      if (!(q.accept || []).length) err(file, i, 'fill には accept が必要');
      for (const r of q.regex || []) {
        try {
          new RegExp(r);
        } catch {
          err(file, i, `regex が不正: ${r}`);
        }
      }
    } else if (t === 'order') {
      if ((q.items || []).length < 3) err(file, i, 'order の items は 3 個以上');
    } else if (t === 'terminal') {
      for (const s of q.scenario?.steps || []) if (!s.task || !(s.accept || []).length) err(file, i, 'terminal の各課題に task と accept が必要');
    } else err(file, i, `type が不正: ${t}`);
  });
}
console.log(errors === 0 && warnings === 0 ? '問題なし' : `${errors} 件の誤り、${warnings} 件の警告${STRICT ? '（--strict）' : ''}`);
process.exit(errors || (STRICT && warnings) ? 1 : 0);
