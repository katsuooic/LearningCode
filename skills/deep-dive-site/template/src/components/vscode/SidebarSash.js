// エクスプローラー（サイドバー）の右端をドラッグして幅を変える（VS Code の境界線と同じ操作）。
// ダブルクリックで既定の幅に戻す。幅はブラウザに保存する。
import React, {useEffect, useState} from 'react';
import {useLocation} from '@docusaurus/router';

const KEY = 'dd-sidebar-width';
const DEFAULT = 300;
const MIN = 170;
const MAX = 640;

const apply = (w) => document.documentElement.style.setProperty('--doc-sidebar-width', `${w}px`);

export default function SidebarSash() {
  const {pathname} = useLocation();
  const [show, setShow] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const saved = parseInt(window.localStorage.getItem(KEY) || '', 10);
    if (saved >= MIN && saved <= MAX) apply(saved);
  }, []);

  // サイドバーがあるページで、表示されているときだけ境界線を出す
  useEffect(() => {
    const check = () =>
      setShow(!!document.querySelector('.theme-doc-sidebar-container') && !document.documentElement.hasAttribute('data-dd-hide-explorer'));
    check();
    const t = setTimeout(check, 100);
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, {attributes: true, attributeFilter: ['data-dd-hide-explorer', 'class']});
    return () => {
      clearTimeout(t);
      obs.disconnect();
    };
  }, [pathname]);

  // ドラッグしている間だけ幅を変える（ポインターをキャプチャし、ボタンを離した時点で必ず止める）
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    const left = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vsc-activity-w'), 10) || 0;
    const move = (ev) => {
      if (ev.buttons === 0) return up();
      const w = Math.min(MAX, Math.max(MIN, ev.clientX - left));
      apply(w);
      window.localStorage.setItem(KEY, String(w));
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

  const reset = () => {
    apply(DEFAULT);
    window.localStorage.removeItem(KEY);
  };

  if (!show) return null;
  return (
    <div
      className={`dd-sash ${dragging ? 'is-dragging' : ''}`}
      role="separator"
      aria-orientation="vertical"
      title="ドラッグで幅を変更（ダブルクリックで元の幅）"
      onPointerDown={onPointerDown}
      onDoubleClick={reset}
    />
  );
}
