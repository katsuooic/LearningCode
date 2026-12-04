// 左端の縦のアイコン列。エクスプローラーの表示切り替え、検索、テスト、成績、ターミナルを開く。
import React from 'react';
import {useHistory, useLocation} from '@docusaurus/router';
import {setExplorerHidden, toggleExplorer as toggle} from './explorer';

export default function ActivityBar({panelOpen, onTogglePanel, onPalette}) {
  const history = useHistory();
  const {pathname} = useLocation();
  // 文書のページではエクスプローラーの表示を切り替える。成績のページなど文書以外のページでは、最後に開いたページ（なければトップ）へ戻る
  const toggleExplorer = () => {
    if (document.querySelector('.theme-doc-sidebar-container')) {
      toggle();
      return;
    }
    setExplorerHidden(false);
    let tabs = [];
    try {
      tabs = JSON.parse(window.sessionStorage.getItem('dd-tabs-v1') || '[]');
    } catch {}
    history.push(tabs.length ? tabs[tabs.length - 1] : '/');
  };
  const Item = ({icon, label, active, onClick}) => (
    <button type="button" className={`dd-activity-item ${active ? 'is-active' : ''}`} title={label} aria-label={label} onClick={onClick}>
      <span className={`codicon codicon-${icon}`} />
    </button>
  );
  return (
    <nav className="dd-activity" aria-label="アクティビティバー">
      <Item icon="files" label="エクスプローラー（文書に戻る・表示の切り替え）" active={pathname !== '/progress'} onClick={toggleExplorer} />
      <Item icon="search" label="ページとテストを探す（Ctrl+Shift+P）" onClick={onPalette} />
      <Item icon="beaker" label="テストと成績" active={pathname === '/progress'} onClick={() => history.push('/progress')} />
      <Item icon="terminal" label="パネル（Ctrl+`）" active={panelOpen} onClick={onTogglePanel} />
    </nav>
  );
}
