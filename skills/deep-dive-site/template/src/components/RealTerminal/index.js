// 実環境の端末（パネルの「ターミナル」）。xterm.js で表示し、中継サーバー（scripts/term-server.mjs）経由で
// 練習用の Docker コンテナの bash につなぐ。ブラウザだけで動くので BrowserOnly で包む。
import React, {useEffect, useRef, useState} from 'react';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import '@xterm/xterm/css/xterm.css';

function css(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function Inner({port, height}) {
  const box = useRef(null);
  const [status, setStatus] = useState('connecting');
  const [round, setRound] = useState(0);

  useEffect(() => {
    let disposed = false;
    let ws = null;
    let term = null;
    let observer = null;
    let retry = null;
    (async () => {
      const [{Terminal}, {FitAddon}] = await Promise.all([import('@xterm/xterm'), import('@xterm/addon-fit')]);
      if (disposed) return;
      term = new Terminal({
        fontFamily: css('--ifm-font-family-monospace', 'monospace'),
        fontSize: 13,
        cursorBlink: true,
        theme: {background: css('--vsc-terminal-bg', '#181818'), foreground: css('--vsc-terminal-fg', '#cccccc'), cursor: css('--vsc-terminal-fg', '#cccccc')},
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.open(box.current);
      fit.fit();
      const send = (o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
      // 大きさ合わせは次の描画のときに 1 回だけ行う（同じ処理の中で行うと ResizeObserver の連鎖のエラーになる）
      let frame = 0;
      let last = '';
      observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          try {
            fit.fit();
            const size = `${term.cols}x${term.rows}`;
            if (size !== last) {
              last = size;
              send({t: 'resize', cols: term.cols, rows: term.rows});
            }
          } catch {}
        });
      });
      observer.observe(box.current);
      term.onData((d) => send({t: 'in', d}));

      let info;
      try {
        const res = await fetch(`http://localhost:${port}/token`);
        info = await res.json();
      } catch {
        term.write('\x1b[33m実環境の端末の中継サーバーにつながりません。\r\nサイトを npm start で起動したか確かめてください。\x1b[0m\r\n');
        setStatus('offline');
        return;
      }
      if (info.status !== 'ready') {
        term.write(`\x1b[33m${info.message}\x1b[0m\r\n`);
        setStatus(info.status);
        if (info.status === 'starting') retry = setTimeout(() => setRound((r) => r + 1), 4000);
        return;
      }
      ws = new WebSocket(`ws://localhost:${port}/?token=${info.token}&cols=${term.cols}&rows=${term.rows}`);
      ws.onopen = () => {
        setStatus('ready');
        term.focus();
      };
      ws.onmessage = (e) => term.write(e.data);
      ws.onclose = () => {
        if (!disposed) {
          term.write('\r\n\x1b[90m[端末が閉じました。「再接続」で開き直せます]\x1b[0m\r\n');
          setStatus('closed');
        }
      };
    })();
    return () => {
      disposed = true;
      clearTimeout(retry);
      observer && observer.disconnect();
      ws && ws.close();
      term && term.dispose();
    };
  }, [port, round]);

  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
      {status !== 'ready' && status !== 'connecting' && (
        <div className="dd-muted" style={{fontSize: 12, padding: '2px 0'}}>
          <button type="button" className="button button--secondary button--sm" onClick={() => setRound((r) => r + 1)}>
            再接続
          </button>
        </div>
      )}
      <div ref={box} className="dd-xterm" style={{height, flex: 1, minHeight: 60}} />
    </div>
  );
}

export default function RealTerminal({height = '100%'}) {
  const {siteConfig} = useDocusaurusContext();
  const port = siteConfig.customFields?.termPort;
  return <BrowserOnly>{() => <Inner port={port} height={height} />}</BrowserOnly>;
}
