// サイト全体を包み、VS Code 風の部品（アクティビティバー、ステータスバー、パネル、コマンドパレット）を重ねる。
import React, {useEffect, useState} from 'react';
import ActivityBar from '@site/src/components/vscode/ActivityBar';
import StatusBar from '@site/src/components/vscode/StatusBar';
import BottomPanel from '@site/src/components/vscode/BottomPanel';
import CommandPalette from '@site/src/components/vscode/CommandPalette';
import SidebarSash from '@site/src/components/vscode/SidebarSash';
import {restoreExplorer, toggleExplorer} from '@site/src/components/vscode/explorer';

export default function Root({children}) {
  const [panel, setPanel] = useState(false);
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const done = () => {
        e.preventDefault();
        e.stopPropagation(); // 端末（xterm）などに渡さない
      };
      if (mod && (e.key === '`' || e.code === 'Backquote')) {
        done();
        setPanel((p) => !p);
      } else if (mod && (e.key === 'P' || e.key === 'p' || e.code === 'KeyP')) {
        done();
        setPalette(true);
      } else if (mod && !e.shiftKey && (e.key === 'b' || e.key === 'B' || e.code === 'KeyB')) {
        done();
        toggleExplorer();
      }
    };
    // 捕捉の段階で受け取る。端末（xterm）にフォーカスがあっても、サイトのショートカットを先に処理する（VS Code と同じ）
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // サイトを開いたときは、パネル（ターミナル）を最初から開いておく（画面が狭いときは開かない）
  useEffect(() => {
    restoreExplorer();
    if (window.innerWidth >= 997) setPanel(true);
  }, []);

  useEffect(() => {
    // 印は html の data 属性で持つ（Docusaurus がページの表示ごとに html の class を書き換えるため）
    document.documentElement.toggleAttribute('data-dd-panel-open', panel);
  }, [panel]);

  const togglePanel = () => setPanel((p) => !p);
  return (
    <>
      {children}
      <SidebarSash />
      <ActivityBar panelOpen={panel} onTogglePanel={togglePanel} onPalette={() => setPalette(true)} />
      <BottomPanel open={panel} onClose={() => setPanel(false)} />
      <StatusBar onTogglePanel={togglePanel} onPalette={() => setPalette(true)} />
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </>
  );
}
