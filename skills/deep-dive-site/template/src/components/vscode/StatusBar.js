// 最下部の帯。テストの合格数、開いたページ数、ショートカットを表示する。
import React from 'react';
import {useHistory} from '@docusaurus/router';
import {useProgress, passed} from './progress';
import {useSiteIndex} from './site';

export default function StatusBar({onTogglePanel, onPalette}) {
  const progress = useProgress();
  const {pages, quizzes} = useSiteIndex();
  const history = useHistory();
  const graded = quizzes.filter((q) => q.level !== 'small');
  const passCount = graded.filter((q) => passed(progress.quizzes[q.id])).length;
  const smallDone = quizzes.filter((q) => q.level === 'small' && progress.quizzes[q.id]).length;
  const smallAll = quizzes.filter((q) => q.level === 'small').length;
  const visited = pages.filter((p) => progress.visited[p.path]).length;
  const wrong = Object.values(progress.quizzes).reduce((n, r) => n + (r.wrong ? r.wrong.length : 0), 0);
  return (
    <footer className="dd-status" aria-label="ステータスバー">
      <button type="button" className="dd-status-item" onClick={() => history.push('/progress')} title="テストと成績を開く">
        <span className="codicon codicon-pass" /> 合格 {passCount}/{graded.length}
      </button>
      <button type="button" className="dd-status-item" onClick={onTogglePanel} title="間違えた問題を開く">
        <span className="codicon codicon-error" /> {wrong}
      </button>
      <span className="dd-status-item">
        <span className="codicon codicon-check-all" /> 小テスト {smallDone}/{smallAll}
      </span>
      <span className="dd-status-item">
        <span className="codicon codicon-book" /> 既読 {visited}/{pages.length}
      </span>
      <span className="dd-status-spacer" />
      <button type="button" className="dd-status-item" onClick={onPalette}>
        Ctrl+Shift+P 検索
      </button>
      <button type="button" className="dd-status-item" onClick={onTogglePanel}>
        Ctrl+` パネル
      </button>
    </footer>
  );
}
