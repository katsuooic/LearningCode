// テストの一覧（quiz/*.json）とページの題名を集めて、サイト全体で使えるようにするプラグイン。
// 成績のページ、ステータスバー、コマンドパレット、エディターのタブがこのデータを使う。
const fs = require('fs');
const path = require('path');

const strip = (seg) => seg.replace(/^\d+[-_.]/, '');

function walk(dir, base, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name.startsWith('_') || name === 'CLAUDE.md') continue;
    if (fs.statSync(full).isDirectory()) walk(full, path.join(base, name), out);
    else if (/\.mdx?$/.test(name)) {
      const text = fs.readFileSync(full, 'utf8');
      const fm = text.match(/^---\n([\s\S]*?)\n---/);
      const front = fm ? fm[1] : '';
      const pick = (k) => (front.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1];
      const h1 = (text.match(/^# (.+)$/m) || [])[1];
      const rel = path.join(base, name.replace(/\.mdx?$/, '')).split(path.sep);
      const id = pick('id') ? [...rel.slice(0, -1), pick('id')].join('/') : rel.map(strip).join('/');
      out[id] = (pick('title') || h1 || pick('sidebar_label') || rel[rel.length - 1]).replace(/^['"]|['"]$/g, '');
    }
  }
}

module.exports = function quizIndex(context) {
  const quizDir = path.join(context.siteDir, 'quiz');
  const docsDir = path.join(context.siteDir, 'docs');
  return {
    name: 'quiz-index',
    getPathsToWatch: () => [path.join(quizDir, '*.json'), path.join(docsDir, '**/*.{md,mdx}')],
    async loadContent() {
      const quizzes = [];
      if (fs.existsSync(quizDir)) {
        for (const f of fs.readdirSync(quizDir).filter((x) => x.endsWith('.json')).sort()) {
          const d = JSON.parse(fs.readFileSync(path.join(quizDir, f), 'utf8'));
          quizzes.push({id: d.id, title: d.title, level: d.level, page: d.page, count: d.questions.length});
        }
      }
      const titles = {};
      if (fs.existsSync(docsDir)) walk(docsDir, '', titles);
      return {quizzes, titles};
    },
    async contentLoaded({content, actions}) {
      actions.setGlobalData(content);
    },
  };
};
