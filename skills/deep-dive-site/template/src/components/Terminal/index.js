// 擬似ターミナル。シナリオの課題ごとに、入力したコマンドを想定の答えと照合し、用意した出力を返す。
// 使い方（.mdx）:
//   import Terminal from '@site/src/components/Terminal';
//   <Terminal scenario={{
//     prompt: '~/hello $ ',            // 省略可
//     intro: ['説明の行', …],          // 省略可。最初に表示する行
//     steps: [{
//       task: '作業ディレクトリを初期化する',   // 課題の説明（コメント行で表示）
//       accept: ['terraform init'],             // 正解のコマンド（空白の数は無視）
//       regex: ['^terraform\\s+init(\\s+-upgrade)?$'],   // 省略可。正規表現の正解
//       output: ['Terraform has been successfully initialized!'],   // 正解のときの出力
//       hint: 'init で始まります',              // hint と入力すると表示
//       wrong: '…',                             // 省略可。同じコマンドの別の書き方を間違えたときの出力
//     }, …],
//   }} />
// 組み込みのコマンド: help、hint、clear、history。↑↓ で履歴、Ctrl+L で画面の消去。
import React, {useEffect, useRef, useState} from 'react';
import styles from './styles.module.css';

const norm = (s) => s.trim().replace(/\s+/g, ' ');

export function matches(step, cmd) {
  const c = norm(cmd);
  if ((step.accept || []).some((a) => norm(a) === c)) return true;
  return (step.regex || []).some((r) => new RegExp(r).test(c));
}

const KNOWN = new Set(['terraform', 'aws', 'git', 'ls', 'cat', 'cd', 'echo', 'pwd', 'docker', 'kubectl', 'tflint', 'jq', 'mkdir', 'rm', 'cp', 'mv', 'grep']);

export default function Terminal({scenario = {}, onComplete, height = 320, autoFocus = false}) {
  const prompt = scenario.prompt ?? '$ ';
  const steps = scenario.steps || [];
  const [lines, setLines] = useState([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([]);
  const [cursor, setCursor] = useState(-1);
  const [usedHint, setUsedHint] = useState(false);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const done = steps.length > 0 && stepIndex >= steps.length;

  const taskLine = (i) => ({k: 'task', t: `# 課題 ${i + 1}/${steps.length}: ${steps[i].task}`});

  const restart = () => {
    const first = [...(scenario.intro || []).map((t) => ({k: 'info', t}))];
    if (steps.length) first.push(taskLine(0));
    else first.push({k: 'info', t: 'help と入力すると、使えるコマンドを表示します。'});
    setLines(first);
    setStepIndex(0);
    setUsedHint(false);
  };

  useEffect(restart, [JSON.stringify(scenario)]);
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [lines]);
  useEffect(() => {
    if (autoFocus && inputRef.current) inputRef.current.focus();
  }, [autoFocus]);

  const run = (raw) => {
    const cmd = norm(raw);
    const out = [{k: 'cmd', t: prompt + raw}];
    let next = stepIndex;
    if (cmd === '') {
      // 何もしない
    } else if (cmd === 'clear') {
      setLines(done || !steps.length ? [] : [taskLine(stepIndex)]);
      return;
    } else if (cmd === 'help') {
      out.push({k: 'info', t: '組み込みのコマンド: hint（ヒント）、clear（画面の消去）、history（履歴）'});
      if (steps.length) out.push({k: 'info', t: '課題に書かれた操作を、実際のコマンドで入力してください。'});
    } else if (cmd === 'history') {
      history.slice().reverse().forEach((h, i) => out.push({k: 'out', t: `  ${i + 1}  ${h}`}));
    } else if (cmd === 'hint') {
      if (done || !steps.length) out.push({k: 'info', t: 'ヒントはありません。'});
      else {
        out.push({k: 'hint', t: `ヒント: ${steps[stepIndex].hint || '公式文書でコマンドの使い方を確かめてみましょう。'}`});
        setUsedHint(true);
      }
    } else if (!done && steps.length && matches(steps[stepIndex], cmd)) {
      (steps[stepIndex].output || []).forEach((t) => out.push({k: 'out', t}));
      next = stepIndex + 1;
      if (next < steps.length) out.push(taskLine(next));
      else {
        out.push({k: 'ok', t: '✔ 全ての課題を完了しました。'});
        onComplete && onComplete({usedHint});
      }
    } else {
      const word = cmd.split(' ')[0];
      if (!KNOWN.has(word)) out.push({k: 'err', t: `bash: ${word}: command not found`});
      else if (done || !steps.length) out.push({k: 'info', t: '（この練習用の端末では、課題に関係するコマンドだけを再現しています）'});
      else out.push({k: 'err', t: steps[stepIndex].wrong || '想定した操作と異なります。課題を読み直してみましょう（hint でヒント）。'});
    }
    setStepIndex(next);
    setLines((l) => [...l, ...out]);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (input.trim()) setHistory((h) => [input, ...h]);
      run(input);
      setInput('');
      setCursor(-1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const c = Math.min(cursor + 1, history.length - 1);
      if (c >= 0) {
        setCursor(c);
        setInput(history[c]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const c = cursor - 1;
      setCursor(Math.max(c, -1));
      setInput(c >= 0 ? history[c] : '');
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      run('clear');
    }
  };

  return (
    <div className={styles.term} onClick={() => inputRef.current && inputRef.current.focus()}>
      <div className={styles.bar}>
        <span className="codicon codicon-terminal" />
        <span className={styles.barTitle}>bash</span>
        {steps.length > 0 && (
          <span className={styles.barStatus}>
            {Math.min(stepIndex, steps.length)} / {steps.length} 完了
          </span>
        )}
        <button type="button" className={styles.barButton} title="最初からやり直す" onClick={restart}>
          <span className="codicon codicon-debug-restart" />
        </button>
      </div>
      <div className={styles.body} ref={bodyRef} style={{height}}>
        {lines.map((l, i) => (
          <div key={i} className={`${styles.line} ${styles[l.k] || ''}`}>
            {l.t}
          </div>
        ))}
        <div className={styles.inputLine}>
          <span className={styles.prompt}>{prompt}</span>
          <input
            ref={inputRef}
            className={styles.input}
            value={input}
            spellCheck={false}
            autoComplete="off"
            aria-label="コマンドの入力"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>
    </div>
  );
}
