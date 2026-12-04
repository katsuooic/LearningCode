// パネル（下か右に表示）。「ターミナル」は練習用の Docker コンテナにつながる実環境の端末（一度開いたら、パネルを閉じるまで保つ）。境界線のドラッグで高さ（下）か幅（右）を変え、ダブルクリックで元に戻す。位置と大きさはブラウザに保存する。
// 「問題」（間違えた問題がある テスト）と「ターミナル」（自由に試せる擬似ターミナル）のタブを持つ。
import React, {useEffect, useState} from 'react';
import Link from '@docusaurus/Link';
import RealTerminal from '@site/src/components/RealTerminal';
import {useProgress} from './progress';
import {useSiteIndex} from './site';

const POS_KEY = 'dd-panel-pos';
const SIZE_KEY = {bottom: 'dd-panel-h', right: 'dd-panel-w'};
const VAR = {bottom: '--vsc-panel-h', right: '--vsc-panel-w'};
const LIMIT = {bottom: [120, 0.8], right: [260, 0.7]}; // 最小の px と、画面に対する最大の割合

function applySize(pos, px) {
  document.documentElement.style.setProperty(VAR[pos], `${px}px`);
}

export default function BottomPanel({open, onClose}) {
  const [tab, setTab] = useState('terminal'); // 既定はターミナルのタブ
  const [termUsed, setTermUsed] = useState(true); // ターミナルのタブを開いたらつなぐ（既定で開く）
  const [pos, setPos] = useState('right'); // 既定は右。切り替えたらブラウザに保存する
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(POS_KEY);
    if (saved === 'right' || saved === 'bottom') setPos(saved);
    for (const p of ['bottom', 'right']) {
      const v = parseInt(window.localStorage.getItem(SIZE_KEY[p]) || '', 10);
      if (v > 0) applySize(p, v);
    }
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-dd-panel-right', pos === 'right');
  }, [pos]);

  const togglePos = () => {
    const next = pos === 'bottom' ? 'right' : 'bottom';
    setPos(next);
    window.localStorage.setItem(POS_KEY, next);
  };

  // ドラッグしている間だけ大きさを変える。ポインターをキャプチャするので、端末や別の画面の上でボタンを離しても止まる
  const onSashDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    const statusH = 22;
    const move = (ev) => {
      if (ev.buttons === 0) return up();
      const [min, maxRate] = LIMIT[pos];
      // スクロールバーを除いた表示領域の大きさで計算する（innerWidth はスクロールバーを含み、端がカーソルからずれるため）
      const vw = document.documentElement.clientWidth;
      const vh = document.documentElement.clientHeight;
      const raw = pos === 'bottom' ? vh - statusH - ev.clientY : vw - ev.clientX;
      const max = (pos === 'bottom' ? vh : vw) * maxRate;
      const px = Math.round(Math.min(max, Math.max(min, raw)));
      applySize(pos, px);
      window.localStorage.setItem(SIZE_KEY[pos], String(px));
    };
    const up = () => {
      setDragging(false);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('lostpointercapture', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  };

  const resetSize = () => {
    document.documentElement.style.removeProperty(VAR[pos]);
    window.localStorage.removeItem(SIZE_KEY[pos]);
  };
  const progress = useProgress();
  const {quizzes} = useSiteIndex();
  if (!open) return null;
  const withWrong = quizzes.filter((q) => progress.quizzes[q.id]?.wrong?.length);
  const total = withWrong.reduce((n, q) => n + progress.quizzes[q.id].wrong.length, 0);
  return (
    <section className={`dd-panel dd-panel--${pos}`} aria-label="パネル">
      <div
        className={`dd-panel-sash ${dragging ? 'is-dragging' : ''}`}
        role="separator"
        title="ドラッグで大きさを変更（ダブルクリックで元の大きさ）"
        onPointerDown={onSashDown}
        onDoubleClick={resetSize}
      />
      <div className="dd-panel-tabs">
        <button type="button" className={tab === 'problems' ? 'is-active' : ''} onClick={() => setTab('problems')}>
          問題 <span className="dd-badge">{total}</span>
        </button>
        <button type="button" className={tab === 'terminal' ? 'is-active' : ''} onClick={() => {
            setTab('terminal');
            setTermUsed(true);
          }}>
          ターミナル
        </button>
        <span className="dd-status-spacer" />
        <button
          type="button"
          className="dd-panel-close"
          onClick={togglePos}
          title={pos === 'bottom' ? 'パネルを右に移す' : 'パネルを下に移す'}
          aria-label={pos === 'bottom' ? 'パネルを右に移す' : 'パネルを下に移す'}>
          <span className={`codicon ${pos === 'bottom' ? 'codicon-layout-sidebar-right' : 'codicon-layout-panel'}`} />
        </button>
        <button type="button" className="dd-panel-close" onClick={onClose} aria-label="パネルを閉じる">
          <span className="codicon codicon-close" />
        </button>
      </div>
      <div className="dd-panel-body">
        {tab === 'problems' &&
          (withWrong.length === 0 ? (
            <p className="dd-muted">間違えた問題はありません（最後に解いた回の結果を表示します）。</p>
          ) : (
            <ul className="dd-problems">
              {withWrong.map((q) => (
                <li key={q.id}>
                  <span className="codicon codicon-error" />
                  <Link to={q.page}>{q.title}</Link>
                  <span className="dd-muted">
                    　問 {progress.quizzes[q.id].wrong.map((k) => k + 1).join('、')} を間違えました
                  </span>
                </li>
              ))}
            </ul>
          ))}
        <div style={{display: tab === 'terminal' ? 'block' : 'none', height: '100%'}}>
          {termUsed && <RealTerminal />}
        </div>
      </div>
    </section>
  );
}
