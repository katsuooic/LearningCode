// 本文の上のタブ。開いたページをタブで並べる（ブラウザのタブを閉じるまで保持）。
import React, {useEffect, useState} from 'react';
import Link from '@docusaurus/Link';
import {useHistory, useLocation} from '@docusaurus/router';
import {useSiteIndex} from './site';
import {markVisited} from './progress';

const KEY = 'dd-tabs-v1';
const MAX = 8;

export default function EditorTabs() {
  const {pathname} = useLocation();
  const history = useHistory();
  const {titleOf} = useSiteIndex();
  const [tabs, setTabs] = useState([]);

  useEffect(() => {
    markVisited(pathname);
    let cur = [];
    try {
      cur = JSON.parse(window.sessionStorage.getItem(KEY) || '[]');
    } catch {}
    if (!cur.includes(pathname)) cur = [...cur, pathname].slice(-MAX);
    window.sessionStorage.setItem(KEY, JSON.stringify(cur));
    setTabs(cur);
  }, [pathname]);

  const close = (e, p) => {
    e.preventDefault();
    e.stopPropagation();
    const idx = tabs.indexOf(p);
    const next = tabs.filter((x) => x !== p);
    window.sessionStorage.setItem(KEY, JSON.stringify(next));
    setTabs(next);
    if (p === pathname && next.length) history.push(next[Math.max(0, idx - 1)]);
  };

  return (
    <div className="dd-tabs" role="tablist">
      {tabs.map((p) => (
        <Link key={p} to={p} className={`dd-tab ${p === pathname ? 'is-active' : ''}`} role="tab">
          <span className="codicon codicon-markdown" />
          <span className="dd-tab-label">{titleOf(p) || p}</span>
          <span className="dd-tab-close codicon codicon-close" onClick={(e) => close(e, p)} title="タブを閉じる" />
        </Link>
      ))}
    </div>
  );
}
