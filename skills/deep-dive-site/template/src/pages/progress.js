// テストと成績のページ。全てのテストの最高点・合否・間違えた問題を一覧にする。
import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useProgress, passed, resetAll, PASS_RATE} from '@site/src/components/vscode/progress';
import {useSiteIndex} from '@site/src/components/vscode/site';

const LEVELS = [
  ['unit', 'まとめのテスト（部ごと）'],
  ['chapter', '中テスト（章ごと）'],
  ['small', '小テスト（ページごと）'],
];

export default function Progress() {
  const progress = useProgress();
  const {quizzes} = useSiteIndex();
  return (
    <Layout title="テストと成績">
      <main className="container margin-vert--lg dd-progress">
        <h1>
          <span className="codicon codicon-beaker" /> テストと成績
        </h1>
        <p>
          中テストとまとめのテストは {PASS_RATE * 100}% 以上で合格です。成績はこのブラウザだけに保存されます。
        </p>
        {LEVELS.map(([level, label]) => {
          const list = quizzes.filter((q) => q.level === level);
          if (!list.length) return null;
          return (
            <section key={level}>
              <h2>{label}</h2>
              <table>
                <thead>
                  <tr>
                    <th>テスト</th>
                    <th>問題数</th>
                    <th>最高点</th>
                    <th>回数</th>
                    <th>状態</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((q) => {
                    const r = progress.quizzes[q.id];
                    const state = !r ? '未受験' : level === 'small' ? '受験済み' : passed(r) ? '合格' : '不合格';
                    const icon = !r ? 'circle-large' : level === 'small' || passed(r) ? 'pass' : 'error';
                    return (
                      <tr key={q.id}>
                        <td>
                          <Link to={q.page}>{q.title}</Link>
                        </td>
                        <td>{q.count}</td>
                        <td>{r ? `${r.best} / ${r.total}` : '－'}</td>
                        <td>{r ? r.attempts : 0}</td>
                        <td>
                          <span className={`codicon codicon-${icon} dd-state-${icon}`} /> {state}
                          {r?.wrong?.length ? `（前回の誤り: 問 ${r.wrong.map((k) => k + 1).join('、')}）` : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          );
        })}
        <p>
          <button
            type="button"
            className="button button--secondary button--sm"
            onClick={() => window.confirm('全ての成績と既読の記録を消しますか？') && resetAll()}>
            成績を全て消す
          </button>
        </p>
      </main>
    </Layout>
  );
}
