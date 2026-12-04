// コマンドパレット（Ctrl+Shift+P または Ctrl+P）。ページとテストを名前で探して開く。
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useHistory} from '@docusaurus/router';
import {useSiteIndex} from './site';

export default function CommandPalette({open, onClose}) {
  const {pages, quizzes} = useSiteIndex();
  const history = useHistory();
  const [text, setText] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);

  const items = useMemo(() => {
    const all = [
      ...pages.map((p) => ({icon: 'file', label: p.title, detail: p.path, to: p.path})),
      ...quizzes.map((q) => ({icon: 'beaker', label: q.title, detail: `テスト（${q.count} 問）`, to: q.page})),
      {icon: 'graph', label: 'テストと成績', detail: '/progress', to: '/progress'},
    ];
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((x) => words.every((w) => `${x.label} ${x.detail}`.toLowerCase().includes(w))).slice(0, 50);
  }, [pages, quizzes, text]);

  useEffect(() => {
    if (open) {
      setText('');
      setSel(0);
      setTimeout(() => inputRef.current && inputRef.current.focus(), 0);
    }
  }, [open]);
  if (!open) return null;

  const go = (item) => {
    if (!item) return;
    onClose();
    history.push(item.to);
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSel((s) => Math.min(s + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (e.key === 'Enter') go(items[sel]);
  };
  return (
    <div className="dd-palette-backdrop" onClick={onClose}>
      <div className="dd-palette" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="コマンドパレット">
        <input
          ref={inputRef}
          value={text}
          placeholder="ページやテストの名前を入力"
          onChange={(e) => {
            setText(e.target.value);
            setSel(0);
          }}
          onKeyDown={onKeyDown}
        />
        <ul>
          {items.map((x, k) => (
            <li key={k} className={k === sel ? 'is-selected' : ''} onMouseEnter={() => setSel(k)} onClick={() => go(x)}>
              <span className={`codicon codicon-${x.icon}`} />
              <span className="dd-palette-label">{x.label}</span>
              <span className="dd-palette-detail">{x.detail}</span>
            </li>
          ))}
          {items.length === 0 && <li className="dd-muted">一致するものはありません</li>}
        </ul>
      </div>
    </div>
  );
}
