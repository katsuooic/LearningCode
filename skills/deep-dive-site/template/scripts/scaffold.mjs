#!/usr/bin/env node
// 決まった形のファイルを作るスクリプト。中身（解説・問題・採点の条件）は書かず、置き場所と形だけを作る。
// 使い方（サイトのフォルダで）:
//   node scripts/scaffold.mjs outline              outline.json から部・章のフォルダと「準備中」のページを作り、README の章の一覧を更新する
//   node scripts/scaffold.mjs page <章> <番号> <英字の名前> <題名>   解説のページと小テストの雛形を作る
//   node scripts/scaffold.mjs lab <章> <番号> <題名>                実環境ラボのページと採点の雛形を作る
//   node scripts/scaffold.mjs test <章> <番号>                      中テストのページと問題の雛形を作る
//   node scripts/scaffold.mjs unit <部>                             まとめのテストのページと問題の雛形を作る（部の最後に置く）
//   node scripts/scaffold.mjs readme                                README の章の一覧（公開・準備中）を、今のページから作り直す
// <章> は docs からのパス（例: part1-basics/ch01-first-step）、<部> は部のフォルダ（例: part1-basics）。
// 既にあるファイルは上書きしない。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const QUIZ = path.join(ROOT, 'quiz');
const [cmd, ...args] = process.argv.slice(2);

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const write = (file, text) => {
  if (fs.existsSync(file)) {
    console.log(`そのまま（既にある）: ${path.relative(ROOT, file)}`);
    return false;
  }
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, text);
  console.log(`作成: ${path.relative(ROOT, file)}`);
  return true;
};
const strip = (seg) => seg.replace(/^\d+[-_.]/, '');
// Docusaurus と同じく、各部分の先頭の番号を外して URL にする
const route = (rel) => '/' + rel.split('/').map(strip).join('/');
const chNum = (chapter) => {
  const m = path.basename(chapter).match(/^ch(\d+)-/);
  if (!m) fail(`章のフォルダ名は chNN-名前 の形にしてください: ${chapter}`);
  return m[1];
};
const partNum = (part) => {
  const m = path.basename(part).match(/^part(\d+)-/);
  if (!m) fail(`部のフォルダ名は partN-名前 の形にしてください: ${part}`);
  return m[1];
};
const two = (n) => String(n).padStart(2, '0');
const pages = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.mdx?$/.test(f) && f !== 'index.md' && !f.startsWith('_')).sort() : [];
// 章に最初のページを作ったら、まだ書いていない章のページ（<!-- placeholder --> の印がある index.md）を消す
const dropPlaceholder = (dir) => {
  const idx = path.join(dir, 'index.md');
  if (fs.existsSync(idx) && /<!-- placeholder -->/.test(fs.readFileSync(idx, 'utf8'))) {
    fs.rmSync(idx);
    console.log(`削除（まだ書いていない章のページ）: ${path.relative(ROOT, idx)}`);
  }
};
const quizStub = (id, title, level, page) =>
  JSON.stringify(
    {
      id,
      title,
      level,
      page,
      questions: [{type: 'single', q: '（問題を書く）', choices: ['（正解）', '（誤り）'], answer: 0, exp: '（解説を書く）'}],
    },
    null,
    1,
  ) + '\n';

function readOutline() {
  const f = path.join(ROOT, 'outline.json');
  if (!fs.existsSync(f)) fail('outline.json がありません（形は SKILL.md を参照）');
  const o = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const p of o.parts || []) {
    partNum(p.dir);
    for (const c of p.chapters || []) chNum(c.dir);
  }
  return o;
}

function syncReadme() {
  const f = path.join(ROOT, 'README.md');
  const o = readOutline();
  const rows = ['| 部 | 章 | 状態 |', '|---|---|---|'];
  for (const p of o.parts) {
    for (const c of p.chapters) {
      const dir = path.join(DOCS, p.dir, c.dir);
      const done = pages(dir).length > 0;
      rows.push(`| ${p.label} | ${c.label} | ${done ? '公開' : '準備中'} |`);
    }
  }
  const table = rows.join('\n');
  let s = fs.readFileSync(f, 'utf8');
  const start = '<!-- chapters:start -->';
  const end = '<!-- chapters:end -->';
  if (!s.includes(start) || !s.includes(end)) fail(`README.md に ${start} と ${end} がありません`);
  s = s.slice(0, s.indexOf(start) + start.length) + '\n\n' + table + '\n\n' + s.slice(s.indexOf(end));
  fs.writeFileSync(f, s);
  console.log('更新: README.md の章の一覧');
}

if (cmd === 'outline') {
  const o = readOutline();
  o.parts.forEach((p, pi) => {
    write(path.join(DOCS, p.dir, '_category_.json'), JSON.stringify({label: p.label, position: pi + 1, collapsed: false}) + '\n');
    p.chapters.forEach((c, ci) => {
      const dir = path.join(DOCS, p.dir, c.dir);
      write(path.join(dir, '_category_.json'), JSON.stringify({label: c.label, position: ci + 1, collapsed: pi !== 0}) + '\n');
      if (pages(dir).length === 0) {
        const list = (c.topics || []).map((t) => `- ${t}`).join('\n');
        write(
          path.join(dir, 'index.md'),
          `---\ntitle: ${c.label}\nsidebar_label: ${c.label}\n---\n\n<!-- placeholder -->\n\n# ${c.label}\n\nこの章はまだ作っていません。学ぶ予定の内容は次のとおりです。\n\n${list}\n`,
        );
      }
    });
  });
  syncReadme();
} else if (cmd === 'page') {
  const [chapter, no, slug, ...t] = args;
  const title = t.join(' ');
  if (!chapter || !no || !slug || !title) fail('使い方: page <章> <番号> <英字の名前> <題名>');
  if (!/^[a-z0-9-]+$/.test(slug)) fail('英字の名前は小文字・数字・ハイフンだけにしてください');
  const n = chNum(chapter);
  const id = `ch${n}-s${two(no)}`;
  const rel = `${chapter}/${two(no)}-${slug}`;
  const label = `${Number(n)}-${Number(no)} ${title}`;
  write(
    path.join(DOCS, rel + '.mdx'),
    `---\ntitle: ${label}\nsidebar_label: ${label}\n---\n\nimport Quiz from '@site/src/components/Quiz';\nimport Terminal from '@site/src/components/Terminal';\nimport q from '@site/quiz/${id}.json';\n\n# ${label}\n\n:::tip[このページのポイント]\n- （要点を 3 つまで書く）\n:::\n\n## （見出し）\n\n（解説を書く）\n\n## 小テスト\n\n<Quiz data={q} />\n`,
  );
  write(path.join(QUIZ, id + '.json'), quizStub(id, label, 'small', route(rel)));
  dropPlaceholder(path.join(DOCS, chapter));
} else if (cmd === 'lab') {
  const [chapter, no, ...t] = args;
  const title = t.join(' ');
  if (!chapter || !no || !title) fail('使い方: lab <章> <番号> <題名>');
  const n = chNum(chapter);
  const done = fs.existsSync(path.join(ROOT, 'labs')) ? fs.readdirSync(path.join(ROOT, 'labs')).filter((d) => d.startsWith(`ch${n}-lab`)).length : 0;
  const id = `ch${n}-lab${done + 1}`;
  const label = `${Number(n)}-${Number(no)} 実環境ラボ：${title}`;
  write(
    path.join(DOCS, `${chapter}/${two(no)}-lab${done + 1}.mdx`),
    `---\ntitle: ${label}\nsidebar_label: ${Number(n)}-${Number(no)} 実環境ラボ\n---\n\n# ${label}\n\n:::tip[このページのポイント]\n- （このラボで身に付けること）\n:::\n\n## 準備\n\nパネルの端末（Ctrl+\`）で作業ディレクトリを作ります。\n\n\`\`\`bash\nmkdir -p ${id}\ncd ${id}\n\`\`\`\n\n## 課題\n\n| # | 満たすこと |\n|---|---|\n| 1 | （条件を書く） |\n\n## 採点\n\nパネルの端末では \`check ${id}\`、手元の端末ではサイトのフォルダで \`npm run check -- ${id}\` を実行します。\n\n<details>\n<summary>ヒント 1</summary>\n\n（ヒントを書く）\n\n</details>\n\n<details>\n<summary>答え（自分で試してから開いてください）</summary>\n\n（答えを書く）\n\n</details>\n\n## 片付け\n\n（片付けの手順を書く）\n`,
  );
  write(
    path.join(ROOT, 'labs', id, 'check.sh'),
    `# ${label} の採点（作業ディレクトリ workspace/${id} に cd 済み）\n# pass "満たした項目" / fail "満たしていない項目" "ヒント" で結果を出す。ファイルの権限は perm <ファイル> で読む\nif [ -f main.tf ]; then pass "（条件）"; else fail "（条件を満たしていない）" "（ヒント）"; fi\n`,
  );
  dropPlaceholder(path.join(DOCS, chapter));
} else if (cmd === 'test') {
  const [chapter, no] = args;
  if (!chapter || !no) fail('使い方: test <章> <番号>');
  const n = chNum(chapter);
  const id = `ch${n}-test`;
  const rel = `${chapter}/${two(no)}-test`;
  const label = `${Number(n)} 章 中テスト`;
  write(
    path.join(DOCS, rel + '.mdx'),
    `---\ntitle: ${label}\nsidebar_label: ${Number(n)}-${Number(no)} 中テスト\n---\n\nimport Quiz from '@site/src/components/Quiz';\nimport q from '@site/quiz/${id}.json';\n\n# ${label}\n\n${Number(n)} 章の内容から出題します。80% 以上で合格です。間違えた問題は、最後に「間違えた問題を解き直す」で解き直せます。\n\n<Quiz data={q} />\n`,
  );
  write(path.join(QUIZ, id + '.json'), quizStub(id, `${Number(n)} 章`, 'chapter', route(rel)));
  dropPlaceholder(path.join(DOCS, chapter));
} else if (cmd === 'unit') {
  const [part] = args;
  if (!part) fail('使い方: unit <部>');
  const n = partNum(part);
  const id = `part${n}-test`;
  const rel = `${part}/99-test`;
  const label = `第 ${n} 部 まとめのテスト`;
  write(
    path.join(DOCS, rel + '.mdx'),
    `---\ntitle: ${label}\nsidebar_label: まとめのテスト\nsidebar_position: 999\n---\n\nimport Quiz from '@site/src/components/Quiz';\nimport q from '@site/quiz/${id}.json';\n\n# ${label}\n\n第 ${n} 部の全ての章から出題します。80% 以上で合格です。\n\n<Quiz data={q} />\n`,
  );
  write(path.join(QUIZ, id + '.json'), quizStub(id, `第 ${n} 部`, 'unit', route(rel)));
} else if (cmd === 'readme') {
  syncReadme();
} else {
  fail('使い方はこのファイルの先頭を参照してください（outline / page / lab / test / unit / readme）');
}
