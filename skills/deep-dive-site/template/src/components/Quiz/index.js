// テストの部品。quiz/<id>.json を読み込んで表示し、結果をブラウザに保存する。
// 使い方（.mdx）:
//   import Quiz from '@site/src/components/Quiz';
//   import q from '@site/quiz/ch01-s01.json';
//   <Quiz data={q} />
// 問題の形式（type）: single（1 つ選ぶ）、multi（全て選ぶ）、fill（入力）、order（並べ替え）、terminal（擬似ターミナル）
// single と multi は正解を先頭に置いて書いてよい（表示のときに位置をばらけさせる）。order の items は正しい順に書く。
import React, {useMemo, useState} from 'react';
import Link from '@docusaurus/Link';
import Terminal, {matches} from '@site/src/components/Terminal';
import {recordQuiz, PASS_RATE} from '@site/src/components/vscode/progress';
import styles from './styles.module.css';

const MARKS = 'ABCDEFGH';
const LEVEL = {small: '小テスト', chapter: '中テスト', unit: 'まとめのテスト'};
const norm = (s) => s.trim().replace(/\s+/g, ' ');

// 選択肢の並びを問題番号から決まる量だけ回す（毎回同じ並びにして、正解の位置だけをばらけさせる）
function rotate(choices, i) {
  const n = choices.length;
  const shift = (i * 3 + 1) % n;
  const order = choices.map((_, k) => (k - shift + n) % n);
  return order; // 表示の k 番目に元の order[k] 番目の選択肢を出す
}

// 並べ替えの初期の並び（正しい順と同じにならないようにずらす）
function scramble(items, i) {
  const n = items.length;
  const idx = items.map((_, k) => k);
  const out = [];
  const step = n > 2 ? 2 : 1;
  for (let s = 0; s < step; s++) for (let k = s; k < n; k += step) out.push(idx[k]);
  const shift = (i % n) + 1;
  const r = out.slice(shift % n).concat(out.slice(0, shift % n));
  return r.every((v, k) => v === k) ? r.slice(1).concat(r.slice(0, 1)) : r;
}

function judge(q, ans) {
  if (q.type === 'single') return ans === q.answer;
  if (q.type === 'multi') {
    const want = [...q.answer].sort().join(',');
    return [...ans].sort().join(',') === want;
  }
  if (q.type === 'fill') {
    const a = norm(ans);
    return (q.accept || []).some((x) => norm(x) === a) || (q.regex || []).some((r) => new RegExp(r).test(a));
  }
  if (q.type === 'order') return ans.every((v, k) => v === k);
  if (q.type === 'terminal') return ans.completed && !ans.usedHint;
  return false;
}

function Explanation({q, correct, children}) {
  return (
    <div className={`${styles.result} ${correct ? styles.right : styles.wrong}`}>
      <p className={styles.verdict}>
        <span className={`codicon ${correct ? 'codicon-pass' : 'codicon-error'}`} />
        {correct ? ' 正解です' : ' 不正解です'}
      </p>
      {children}
      {q.exp && <p className={styles.exp}>{q.exp}</p>}
      {q.ref && (
        <p className={styles.ref}>
          参照: <Link to={q.ref}>{q.refLabel || q.ref}</Link>
        </p>
      )}
    </div>
  );
}

function Single({q, i, state, onAnswer}) {
  const order = useMemo(() => rotate(q.choices, i), [q, i]);
  const answered = state !== undefined;
  return (
    <>
      <div className={styles.choices}>
        {order.map((orig, k) => {
          let cls = '';
          if (answered && orig === q.answer) cls = styles.choiceRight;
          else if (answered && orig === state) cls = styles.choiceWrong;
          return (
            <button key={k} type="button" disabled={answered} className={`${styles.choice} ${cls}`} onClick={() => onAnswer(orig)}>
              <span className={styles.mark}>{MARKS[k]}</span>
              <span>{q.choices[orig]}</span>
            </button>
          );
        })}
      </div>
      {answered && <Explanation q={q} correct={state === q.answer} />}
    </>
  );
}

function Multi({q, i, state, onAnswer}) {
  const order = useMemo(() => rotate(q.choices, i), [q, i]);
  const [sel, setSel] = useState([]);
  const answered = state !== undefined;
  const toggle = (orig) => setSel((s) => (s.includes(orig) ? s.filter((x) => x !== orig) : [...s, orig]));
  return (
    <>
      <p className={styles.note}>当てはまるものを全て選んでください。</p>
      <div className={styles.choices}>
        {order.map((orig, k) => {
          const on = (answered ? state : sel).includes(orig);
          let cls = on ? styles.choiceOn : '';
          if (answered && q.answer.includes(orig)) cls = styles.choiceRight;
          else if (answered && on) cls = styles.choiceWrong;
          return (
            <button key={k} type="button" disabled={answered} className={`${styles.choice} ${cls}`} onClick={() => toggle(orig)}>
              <span className={`codicon ${on ? 'codicon-pass-filled' : 'codicon-circle-large'} ${styles.check}`} />
              <span>{q.choices[orig]}</span>
            </button>
          );
        })}
      </div>
      {!answered && (
        <button type="button" className={styles.submit} disabled={!sel.length} onClick={() => onAnswer(sel)}>
          回答する
        </button>
      )}
      {answered && <Explanation q={q} correct={judge(q, state)} />}
    </>
  );
}

function Fill({q, state, onAnswer}) {
  const [text, setText] = useState('');
  const answered = state !== undefined;
  return (
    <>
      <div className={styles.fillRow}>
        <span className={styles.fillPrompt}>{q.prefix ?? '$'}</span>
        <input
          className={styles.fill}
          value={answered ? state : text}
          disabled={answered}
          spellCheck={false}
          autoComplete="off"
          placeholder={q.placeholder || '答えを入力して Enter'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && text.trim() && onAnswer(text)}
        />
        {!answered && (
          <button type="button" className={styles.submit} disabled={!text.trim()} onClick={() => onAnswer(text)}>
            回答する
          </button>
        )}
      </div>
      {answered && (
        <Explanation q={q} correct={judge(q, state)}>
          {!judge(q, state) && (
            <p className={styles.exp}>
              正解の例: <code>{(q.accept || [])[0]}</code>
            </p>
          )}
        </Explanation>
      )}
    </>
  );
}

function Order({q, i, state, onAnswer}) {
  const [cur, setCur] = useState(() => scramble(q.items, i));
  const answered = state !== undefined;
  const list = answered ? state : cur;
  const move = (k, d) =>
    setCur((c) => {
      const n = [...c];
      [n[k], n[k + d]] = [n[k + d], n[k]];
      return n;
    });
  return (
    <>
      <p className={styles.note}>↑↓ で正しい順に並べ替えてください。</p>
      <ol className={styles.order}>
        {list.map((orig, k) => (
          <li key={orig} className={`${styles.orderItem} ${answered ? (orig === k ? styles.choiceRight : styles.choiceWrong) : ''}`}>
            <span className={styles.orderText}>{q.items[orig]}</span>
            {!answered && (
              <span className={styles.orderButtons}>
                <button type="button" disabled={k === 0} onClick={() => move(k, -1)} aria-label="上へ">
                  <span className="codicon codicon-arrow-up" />
                </button>
                <button type="button" disabled={k === list.length - 1} onClick={() => move(k, 1)} aria-label="下へ">
                  <span className="codicon codicon-arrow-down" />
                </button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {!answered && (
        <button type="button" className={styles.submit} onClick={() => onAnswer(cur)}>
          回答する
        </button>
      )}
      {answered && (
        <Explanation q={q} correct={judge(q, state)}>
          {!judge(q, state) && (
            <ol className={styles.exp}>
              {q.items.map((t, k) => (
                <li key={k}>{t}</li>
              ))}
            </ol>
          )}
        </Explanation>
      )}
    </>
  );
}

function TerminalQ({q, state, onAnswer}) {
  const answered = state !== undefined;
  return (
    <>
      <Terminal scenario={q.scenario} height={220} onComplete={({usedHint}) => onAnswer({completed: true, usedHint})} />
      {!answered && (
        <button type="button" className={styles.skip} onClick={() => onAnswer({completed: false})}>
          分からないので答えを見る（不正解になります）
        </button>
      )}
      {answered && (
        <Explanation q={q} correct={judge(q, state)}>
          {state.usedHint && <p className={styles.exp}>ヒントを使ったため、不正解として記録しました。</p>}
          {!state.completed && (
            <ol className={styles.exp}>
              {q.scenario.steps.map((s, k) => (
                <li key={k}>
                  {s.task}: <code>{(s.accept || [])[0]}</code>
                </li>
              ))}
            </ol>
          )}
        </Explanation>
      )}
    </>
  );
}

const BODY = {single: Single, multi: Multi, fill: Fill, order: Order, terminal: TerminalQ};

export default function Quiz({data}) {
  const all = data.questions;
  const [answers, setAnswers] = useState({});
  const [only, setOnly] = useState(null); // 解き直す問題の番号の一覧
  const [round, setRound] = useState(0);
  const targets = only || all.map((_, k) => k);
  const answered = targets.filter((k) => answers[k] !== undefined);
  const score = targets.filter((k) => answers[k] !== undefined && judge(all[k], answers[k])).length;
  const done = answered.length === targets.length;
  const isFull = !only;
  const pass = score / targets.length >= PASS_RATE;

  const answer = (k, v) => {
    const next = {...answers, [k]: v};
    setAnswers(next);
    const finished = targets.every((t) => next[t] !== undefined);
    if (finished && isFull) {
      const wrong = targets.filter((t) => !judge(all[t], next[t]));
      recordQuiz(data.id, {score: targets.length - wrong.length, total: targets.length, wrong});
    }
  };

  const restart = (subset) => {
    setAnswers({});
    setOnly(subset);
    setRound((r) => r + 1);
  };

  const wrongNow = targets.filter((k) => answers[k] !== undefined && !judge(all[k], answers[k]));

  return (
    <div className={`${styles.quiz} ${styles[data.level] || ''}`}>
      <div className={styles.header}>
        <span className="codicon codicon-beaker" />
        <span className={styles.level}>{LEVEL[data.level] || 'テスト'}</span>
        <span className={styles.headerTitle}>{data.title}</span>
        <span className={styles.count}>{only ? `解き直し ${targets.length} 問` : `全 ${all.length} 問`}</span>
      </div>
      {targets.map((k, n) => {
        const q = all[k];
        const Body = BODY[q.type || 'single'];
        return (
          <section key={`${round}-${k}`} className={styles.question}>
            <p className={styles.title}>
              <span className={styles.number}>問 {n + 1}</span>
              <span>{q.q}</span>
            </p>
            {q.code && <pre className={styles.code}>{q.code}</pre>}
            <Body q={q} i={k} state={answers[k]} onAnswer={(v) => answer(k, v)} />
          </section>
        );
      })}
      <div className={styles.summary}>
        <span>
          {done ? (
            <>
              結果: {targets.length} 問中 {score} 問正解（{Math.round((score / targets.length) * 100)}%）
              {data.level !== 'small' && isFull && (
                <strong className={pass ? styles.passText : styles.failText}>{pass ? ' 合格' : ` 不合格（合格は ${PASS_RATE * 100}% 以上）`}</strong>
              )}
            </>
          ) : (
            `回答済み: ${answered.length} / ${targets.length} 問`
          )}
        </span>
        <span className={styles.actions}>
          {done && wrongNow.length > 0 && (
            <button type="button" className={styles.submit} onClick={() => restart(wrongNow)}>
              間違えた {wrongNow.length} 問を解き直す
            </button>
          )}
          {answered.length > 0 && (
            <button type="button" className={styles.reset} onClick={() => restart(null)}>
              最初からやり直す
            </button>
          )}
        </span>
      </div>
    </div>
  );
}
