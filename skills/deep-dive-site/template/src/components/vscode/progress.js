// 学習の記録（テストの最高点と間違えた問題、開いたページ）をブラウザの localStorage に保存する。
// 変更は 'dd-progress' イベントで知らせ、ステータスバーや成績のページが表示を更新する。
import {useEffect, useState} from 'react';

const KEY = 'dd-progress-v1';
const empty = () => ({quizzes: {}, visited: {}});

export function load() {
  if (typeof window === 'undefined') return empty();
  try {
    return {...empty(), ...JSON.parse(window.localStorage.getItem(KEY) || '{}')};
  } catch {
    return empty();
  }
}

function save(data) {
  window.localStorage.setItem(KEY, JSON.stringify(data));
  window.dispatchEvent(new Event('dd-progress'));
}

// 1 回分の結果を記録する。wrong は間違えた問題の番号（全問を解いた回のもの）
export function recordQuiz(id, {score, total, wrong}) {
  const data = load();
  const prev = data.quizzes[id] || {best: 0, attempts: 0};
  data.quizzes[id] = {
    best: Math.max(prev.best, score),
    total,
    last: score,
    wrong,
    attempts: prev.attempts + 1,
    at: new Date().toISOString(),
  };
  save(data);
}

export function markVisited(path) {
  const data = load();
  if (data.visited[path]) return;
  data.visited[path] = true;
  save(data);
}

export function resetAll() {
  save(empty());
}

export function useProgress() {
  const [data, setData] = useState(empty);
  useEffect(() => {
    const update = () => setData(load());
    update();
    window.addEventListener('dd-progress', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('dd-progress', update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return data;
}

export const PASS_RATE = 0.8;
export const passed = (rec) => !!rec && rec.total > 0 && rec.best / rec.total >= PASS_RATE;
