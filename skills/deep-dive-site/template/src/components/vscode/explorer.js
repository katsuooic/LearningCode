// エクスプローラー（サイドバー）の表示・非表示。html の data 属性で表し、ブラウザに保存して再読み込みでも保つ。
const KEY = 'dd-explorer-hidden';
const ATTR = 'data-dd-hide-explorer';

export function setExplorerHidden(hidden) {
  document.documentElement.toggleAttribute(ATTR, hidden);
  try {
    if (hidden) window.localStorage.setItem(KEY, '1');
    else window.localStorage.removeItem(KEY);
  } catch {}
}

export const isExplorerHidden = () => document.documentElement.hasAttribute(ATTR);
export const toggleExplorer = () => setExplorerHidden(!isExplorerHidden());

// 起動時に保存した状態を戻す
export function restoreExplorer() {
  try {
    document.documentElement.toggleAttribute(ATTR, window.localStorage.getItem(KEY) === '1');
  } catch {}
}
