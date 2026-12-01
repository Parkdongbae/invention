import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '../../components/ui';
import { uid, useAppStore, XP_TABLE } from '../../store/useAppStore';
import {
  INVENTOR_CATS,
  centuryLabel,
  pick,
  pickDistractors,
  shuffle,
  yearLabel,
  type Inventor,
} from '../../data/inventors';
import { playSfx } from '../../lib/sound';
import { stampById } from '../../lib/level';
import type { StampId } from '../../types';

// ===== 공용 =====
/** 받침에 따라 이/가를 붙인다 (괄호·따옴표는 건너뛰고 마지막 한글을 본다) */
function withSubject(word: string): string {
  const core = word.replace(/([^)]*)s*$/, '').replace(/[^가-힣0-9A-Za-z]+$/, '');
  const last = core.charCodeAt(core.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) return `${word}${(last - 0xac00) % 28 === 0 ? '가' : '이'}`;
  return `${word}이(가)`;
}

export interface GameProps {
  pool: Inventor[];
  /** 최고 기록 저장 키에 붙는 범위 (all | kr) */
  scope: string;
  onExit: () => void;
}

function useRewards() {
  const addXp = useAppStore((s) => s.addXp);
  const earnStamp = useAppStore((s) => s.earnStamp);
  const collectInventor = useAppStore((s) => s.collectInventor);
  const addGameScore = useAppStore((s) => s.addGameScore);
  const setBestRecord = useAppStore((s) => s.setBestRecord);

  const stamp = useCallback(
    (id: StampId) => {
      if (earnStamp(id)) toast(`도장 획득: ${stampById(id).name}`, '🏅');
    },
    [earnStamp],
  );

  /** 정답 처리: XP + 도감 등록 + 첫 정답 도장 */
  const correct = useCallback(
    (inv: Inventor, xp: number) => {
      addXp(xp);
      collectInventor(inv.id);
      stamp('inventor_first');
      if (useAppStore.getState().inventorDex.length >= 30) stamp('dex_30');
    },
    [addXp, collectInventor, stamp],
  );

  const finish = useCallback(
    (mode: string, score: number, total: number) => {
      addGameScore({ id: uid(), playedAt: Date.now(), mode, score, total });
    },
    [addGameScore],
  );

  return { correct, finish, stamp, setBestRecord };
}

function GameHeader(props: { title: string; onExit: () => void; children?: React.ReactNode }) {
  return (
    <div className="row" style={{ marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
      <button className="btn btn-sm" onClick={props.onExit}>← 게임 목록</button>
      <strong style={{ fontSize: 16 }}>{props.title}</strong>
      <div className="spacer" />
      {props.children}
    </div>
  );
}

function ResultCard(props: {
  icon: string;
  title: string;
  lines: string[];
  newBest: boolean;
  onRetry: () => void;
  onExit: () => void;
}) {
  return (
    <div className="card center game-pop" style={{ padding: 36 }}>
      <div style={{ fontSize: 56 }}>{props.icon}</div>
      <h3 style={{ fontSize: 22, fontWeight: 800, margin: '8px 0 6px' }}>{props.title}</h3>
      {props.newBest && (
        <p className="badge" style={{ background: 'var(--amber-soft)', color: '#92400e', marginBottom: 6 }}>
          🎉 최고 기록 갱신!
        </p>
      )}
      {props.lines.map((l) => (
        <p key={l} className="muted">{l}</p>
      ))}
      <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
        <button className="btn btn-primary" onClick={props.onRetry}>🔁 다시 하기</button>
        <button className="btn" onClick={props.onExit}>게임 목록</button>
      </div>
    </div>
  );
}

function InventorReveal(props: { inv: Inventor; good: boolean }) {
  const { inv, good } = props;
  return (
    <div
      className="card card-tight game-pop"
      style={{
        marginTop: 12,
        background: good ? 'var(--mint-soft)' : 'var(--accent-soft)',
        borderColor: good ? 'var(--mint)' : 'var(--accent)',
      }}
    >
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        <span style={{ fontSize: 40, lineHeight: 1 }}>{inv.emoji}</span>
        <div style={{ flex: 1 }}>
          <div className="tiny" style={{ fontWeight: 800 }}>{good ? '정답! 도감에 등록됐어요' : '아쉬워요! 정답은'}</div>
          <strong style={{ fontSize: 17 }}>
            {inv.flag} {inv.nameKo}
          </strong>
          <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>
            {inv.item} · {yearLabel(inv)}
          </div>
          <p className="tiny" style={{ marginTop: 4 }}>{inv.summary}</p>
        </div>
      </div>
    </div>
  );
}

// ===== 1. 발명가 추리 (단서 공개) =====
const DETECTIVE_POINTS = [40, 30, 20, 10];
const DETECTIVE_ROUNDS = 6;

function buildClues(inv: Inventor): { icon: string; label: string; value: string }[] {
  return [
    { icon: '🗓️', label: '시대와 나라', value: `${centuryLabel(inv)}에 대표 발명을 내놓았다 · ${inv.flag} ${inv.nation}` },
    { icon: INVENTOR_CATS[inv.cat].icon, label: '분야', value: INVENTOR_CATS[inv.cat].label },
    { icon: '💬', label: '뒷이야기', value: inv.hint },
    { icon: '🛠️', label: '한 일', value: inv.summary },
  ];
}

export function DetectiveGame({ pool, scope, onExit }: GameProps) {
  const { correct, finish, stamp, setBestRecord } = useRewards();
  const [rounds, setRounds] = useState<Inventor[]>(() => shuffle(pool).slice(0, DETECTIVE_ROUNDS));
  const [roundIdx, setRoundIdx] = useState(0);
  const [clueIdx, setClueIdx] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [result, setResult] = useState<'good' | 'bad' | null>(null);
  const [hits, setHits] = useState(0);
  const [points, setPoints] = useState(0);
  const [done, setDone] = useState(false);
  const [newBest, setNewBest] = useState(false);

  const card = rounds[roundIdx];
  const clues = useMemo(() => buildClues(card), [card]);
  const choices = useMemo(() => shuffle([card, ...pickDistractors(card, pool)]), [card, pool]);
  const worth = DETECTIVE_POINTS[Math.min(clueIdx, DETECTIVE_POINTS.length - 1)];

  function restart() {
    setRounds(shuffle(pool).slice(0, DETECTIVE_ROUNDS));
    setRoundIdx(0);
    setClueIdx(0);
    setWrongIds([]);
    setResult(null);
    setHits(0);
    setPoints(0);
    setDone(false);
    setNewBest(false);
  }

  function moreClue() {
    if (result || clueIdx >= clues.length - 1) return;
    playSfx('click');
    setClueIdx((i) => i + 1);
  }

  function choose(inv: Inventor) {
    if (result || wrongIds.includes(inv.id)) return;
    if (inv.id === card.id) {
      playSfx('correct');
      correct(card, XP_TABLE.gameCorrect);
      setHits((v) => v + 1);
      setPoints((v) => v + worth);
      setResult('good');
      return;
    }
    playSfx('wrong');
    setWrongIds((w) => [...w, inv.id]);
    if (clueIdx >= clues.length - 1) setResult('bad');
    else setClueIdx((i) => i + 1);
  }

  function next() {
    if (roundIdx + 1 < rounds.length) {
      setRoundIdx((i) => i + 1);
      setClueIdx(0);
      setWrongIds([]);
      setResult(null);
      return;
    }
    finish('detective', points, rounds.length * DETECTIVE_POINTS[0]);
    if (hits === rounds.length) stamp('inventor_perfect');
    setNewBest(setBestRecord(`detective-${scope}`, points));
    setDone(true);
  }

  if (done) {
    return (
      <ResultCard
        icon={hits === rounds.length ? '🏆' : hits >= rounds.length / 2 ? '🎉' : '💪'}
        title={`${points}점 · ${hits}/${rounds.length}명 추리 성공`}
        lines={[`단서를 적게 보고 맞힐수록 점수가 높아요. XP +${hits * XP_TABLE.gameCorrect}`]}
        newBest={newBest}
        onRetry={restart}
        onExit={onExit}
      />
    );
  }

  return (
    <div>
      <GameHeader title="🕵️ 발명가 추리" onExit={onExit}>
        <span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-deep)' }}>
          {roundIdx + 1} / {rounds.length}
        </span>
        <span className="badge" style={{ background: 'var(--amber-soft)', color: '#92400e' }}>⭐ {points}점</span>
      </GameHeader>

      <div className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="tiny" style={{ fontWeight: 800 }}>이 사람은 누구일까요?</span>
          <div className="spacer" />
          {!result && <span className="tiny">지금 맞히면 <strong>+{worth}점</strong></span>}
        </div>

        <div className="col" style={{ gap: 8 }}>
          {clues.map((c, i) => {
            const open = i <= clueIdx || result !== null;
            const fresh = i === clueIdx && !result;
            return (
              <div
                key={c.label}
                className={`card card-tight ${fresh ? 'game-pop' : ''}`}
                style={{
                  background: fresh ? 'var(--amber-soft)' : 'var(--surface-2)',
                  borderColor: fresh ? 'var(--amber)' : 'var(--line)',
                  opacity: open ? 1 : 0.55,
                }}
              >
                <div className="tiny" style={{ fontWeight: 800 }}>
                  {open ? c.icon : '🔒'} 단서 {i + 1} · {c.label}
                </div>
                {open && <div style={{ fontSize: 14.5, fontWeight: 600, marginTop: 2 }}>{c.value}</div>}
              </div>
            );
          })}
        </div>

        {result ? (
          <>
            <InventorReveal inv={card} good={result === 'good'} />
            <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={next}>
              {roundIdx + 1 >= rounds.length ? '🏁 결과 보기' : '다음 발명가 →'}
            </button>
          </>
        ) : (
          <>
            <div className="grid grid-2" style={{ marginTop: 14 }}>
              {choices.map((c) => {
                const wrong = wrongIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="btn game-choice"
                    disabled={wrong}
                    style={{ opacity: wrong ? 0.4 : 1 }}
                    onClick={() => choose(c)}
                  >
                    {wrong ? '❌' : '🤔'} {c.nameKo}
                  </button>
                );
              })}
            </div>
            {clueIdx < clues.length - 1 && (
              <div className="center" style={{ marginTop: 10 }}>
                <button className="btn btn-ghost btn-sm" onClick={moreClue}>
                  🔓 단서 하나 더 보기 (점수 -10)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ===== 2. 뭐가 먼저? (연표 대결) =====
const TIMELINE_LIVES = 3;

/** 연승이 길어질수록 연도 차이가 작은(어려운) 짝을 낸다 */
function makePair(pool: Inventor[], streak: number, avoid: string[]): [Inventor, Inventor] {
  const minGap = streak < 3 ? 150 : streak < 6 ? 60 : streak < 10 ? 25 : 8;
  const maxGap = streak < 6 ? Infinity : streak < 10 ? 150 : 60;
  for (let tries = 0; tries < 200; tries++) {
    const a = pick(pool);
    const b = pick(pool);
    const gap = Math.abs(a.itemYear - b.itemYear);
    if (a.id === b.id || avoid.includes(a.id) || avoid.includes(b.id)) continue;
    if (tries < 150 && (gap < minGap || gap > maxGap)) continue;
    if (gap < 3) continue;
    return [a, b];
  }
  const sorted = shuffle(pool);
  return [sorted[0], sorted.find((x) => Math.abs(x.itemYear - sorted[0].itemYear) >= 3) ?? sorted[1]];
}

export function TimelineGame({ pool, scope, onExit }: GameProps) {
  const { correct, finish, stamp, setBestRecord } = useRewards();
  const best = useAppStore((s) => s.bestRecords[`timeline-${scope}`] ?? 0);
  const [pair, setPair] = useState<[Inventor, Inventor]>(() => makePair(pool, 0, []));
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(TIMELINE_LIVES);
  const [total, setTotal] = useState(0);
  const [done, setDone] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const maxStreak = useRef(0);

  const earlier = pair[0].itemYear <= pair[1].itemYear ? pair[0] : pair[1];
  const isRight = picked === earlier.id;

  function restart() {
    setPair(makePair(pool, 0, []));
    setPicked(null);
    setStreak(0);
    setLives(TIMELINE_LIVES);
    setTotal(0);
    setDone(false);
    setNewBest(false);
    maxStreak.current = 0;
  }

  function choose(inv: Inventor) {
    if (picked) return;
    setPicked(inv.id);
    if (inv.id === earlier.id) {
      playSfx('correct');
      correct(inv, XP_TABLE.gameQuick);
      const s = streak + 1;
      setStreak(s);
      setTotal((t) => t + 1);
      maxStreak.current = Math.max(maxStreak.current, s);
      if (s >= 10) stamp('timeline_10');
    } else {
      playSfx('wrong');
      setStreak(0);
      setLives((l) => l - 1);
    }
  }

  function next() {
    if (lives <= 0) {
      finish('timeline', maxStreak.current, Math.max(maxStreak.current, 10));
      setNewBest(setBestRecord(`timeline-${scope}`, maxStreak.current));
      setDone(true);
      return;
    }
    setPair(makePair(pool, streak, [pair[0].id, pair[1].id]));
    setPicked(null);
  }

  if (done) {
    return (
      <ResultCard
        icon={maxStreak.current >= 10 ? '🏆' : maxStreak.current >= 5 ? '🎉' : '💪'}
        title={`최고 ${maxStreak.current}연승 · 모두 ${total}문제 정답`}
        lines={['연승이 길어질수록 연도가 가까운 어려운 문제가 나와요.']}
        newBest={newBest}
        onRetry={restart}
        onExit={onExit}
      />
    );
  }

  return (
    <div>
      <GameHeader title="⏳ 뭐가 먼저?" onExit={onExit}>
        <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
          🔥 {streak}연승
        </span>
        <span className="badge" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}>최고 {Math.max(best, maxStreak.current)}</span>
        <span aria-label={`남은 기회 ${lives}번`} style={{ fontSize: 16, letterSpacing: 2 }}>
          {'❤️'.repeat(Math.max(lives, 0))}
          {'🤍'.repeat(TIMELINE_LIVES - Math.max(lives, 0))}
        </span>
      </GameHeader>

      <p className="center" style={{ fontWeight: 800, fontSize: 17, margin: '6px 0 14px' }}>
        둘 중 <span style={{ color: 'var(--primary-deep)' }}>먼저 세상에 나온</span> 발명은?
      </p>

      <div className="vs-wrap">
        {pair.map((inv, i) => {
          const reveal = picked !== null;
          const win = reveal && inv.id === earlier.id;
          const lose = reveal && picked === inv.id && inv.id !== earlier.id;
          return (
            <button
              key={`${inv.id}-${i}`}
              type="button"
              className={`card vs-card ${win ? 'is-win' : ''} ${lose ? 'is-lose game-shake' : ''}`}
              disabled={reveal}
              onClick={() => choose(inv)}
            >
              <div style={{ fontSize: 54, lineHeight: 1.1 }}>{inv.emoji}</div>
              <div style={{ fontWeight: 800, fontSize: 16.5, marginTop: 8 }}>{inv.item}</div>
              <div className="tiny" style={{ marginTop: 4 }}>
                {inv.flag} {inv.nameKo}
              </div>
              <div className="vs-year">{reveal ? yearLabel(inv) : '?'}</div>
            </button>
          );
        })}
        <span className="vs-badge">VS</span>
      </div>

      {picked && (
        <div className="center game-pop" style={{ marginTop: 14 }}>
          <p className="badge" style={{ background: isRight ? 'var(--mint-soft)' : 'var(--accent-soft)', color: isRight ? '#0f766e' : 'var(--accent)' }}>
            {isRight ? '정답!' : '땡!'} {withSubject(earlier.item)} {Math.abs(pair[0].itemYear - pair[1].itemYear)}년 먼저예요
          </p>
          <div>
            <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={next}>
              {lives <= 0 ? '🏁 결과 보기' : '다음 문제 →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ===== 3. 짝 맞추기 (발명가 ↔ 발명품) =====
const MATCH_PAIRS = 6;

interface MatchCard {
  key: string;
  inv: Inventor;
  side: 'who' | 'what';
}

function makeBoard(pool: Inventor[]): MatchCard[] {
  const chosen = shuffle(pool).slice(0, MATCH_PAIRS);
  return shuffle(
    chosen.flatMap((inv): MatchCard[] => [
      { key: `${inv.id}-who`, inv, side: 'who' },
      { key: `${inv.id}-what`, inv, side: 'what' },
    ]),
  );
}

export function MatchGame({ pool, scope, onExit }: GameProps) {
  const { correct, finish, setBestRecord } = useRewards();
  const [board, setBoard] = useState<MatchCard[]>(() => makeBoard(pool));
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [lastFact, setLastFact] = useState<Inventor | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [score, setScore] = useState(0);
  const lock = useRef(false);

  const done = matched.length === MATCH_PAIRS;

  function restart() {
    setBoard(makeBoard(pool));
    setOpen([]);
    setMatched([]);
    setMoves(0);
    setLastFact(null);
    setNewBest(false);
    setScore(0);
    lock.current = false;
  }

  function flip(card: MatchCard) {
    if (lock.current || open.includes(card.key) || matched.includes(card.inv.id)) return;
    playSfx('click');
    if (open.length === 0) {
      setOpen([card.key]);
      return;
    }
    const first = board.find((c) => c.key === open[0]);
    if (!first) return;
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    setOpen([first.key, card.key]);
    lock.current = true;
    if (first.inv.id === card.inv.id) {
      setTimeout(() => {
        playSfx('correct');
        correct(card.inv, XP_TABLE.gameQuick);
        setLastFact(card.inv);
        setOpen([]);
        lock.current = false;
        const all = [...matched, card.inv.id];
        setMatched(all);
        if (all.length === MATCH_PAIRS) {
          // 6번 만에 끝내면 100점, 한 번 더 뒤집을 때마다 -6점
          const s = Math.max(10, 100 - (nextMoves - MATCH_PAIRS) * 6);
          setScore(s);
          finish('match', s, 100);
          setNewBest(setBestRecord(`match-${scope}`, s));
        }
      }, 450);
    } else {
      setTimeout(() => {
        playSfx('wrong');
        setOpen([]);
        lock.current = false;
      }, 950);
    }
  }

  return (
    <div>
      <GameHeader title="🧩 짝 맞추기" onExit={onExit}>
        <span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-deep)' }}>
          짝 {matched.length} / {MATCH_PAIRS}
        </span>
        <span className="badge" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}>뒤집기 {moves}번</span>
      </GameHeader>

      {done ? (
        <ResultCard
          icon={score >= 80 ? '🏆' : score >= 50 ? '🎉' : '💪'}
          title={`${score}점 · ${moves}번 만에 완성!`}
          lines={['적게 뒤집을수록 점수가 높아요. 발명가 6명이 도감에 등록됐어요.']}
          newBest={newBest}
          onRetry={restart}
          onExit={onExit}
        />
      ) : (
        <>
          <p className="tiny center" style={{ marginBottom: 10 }}>
            카드를 두 장씩 뒤집어 <strong>발명가</strong>와 <strong>그 사람의 발명</strong>을 짝지어 보세요.
          </p>
          <div className="match-grid">
            {board.map((c) => {
              const isMatched = matched.includes(c.inv.id);
              const faceUp = isMatched || open.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  className={`flip-card ${faceUp ? 'is-up' : ''} ${isMatched ? 'is-matched' : ''}`}
                  onClick={() => flip(c)}
                  aria-label={faceUp ? (c.side === 'who' ? c.inv.nameKo : c.inv.item) : '뒤집힌 카드'}
                >
                  <span className="flip-inner">
                    <span className="flip-face flip-back">💡</span>
                    <span className={`flip-face flip-front ${c.side === 'who' ? 'is-who' : 'is-what'}`}>
                      {c.side === 'who' ? (
                        <>
                          <span style={{ fontSize: 24 }}>{c.inv.flag}</span>
                          <strong>{c.inv.nameKo}</strong>
                          <span className="flip-tag">발명가</span>
                        </>
                      ) : (
                        <>
                          <span style={{ fontSize: 28 }}>{c.inv.emoji}</span>
                          <strong>{c.inv.item}</strong>
                          <span className="flip-tag">발명</span>
                        </>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {lastFact && (
            <p key={lastFact.id} className="card card-tight game-pop" style={{ marginTop: 12, background: 'var(--mint-soft)', borderColor: 'var(--mint)', fontSize: 13.5 }}>
              ✅ <strong>{lastFact.nameKo}</strong> → {lastFact.item} ({yearLabel(lastFact)}) · {lastFact.hint}
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ===== 4. 60초 스피드 퀴즈 =====
const SPEED_SECONDS = 60;
const SPEED_PENALTY = 3;

interface SpeedQ {
  inv: Inventor;
  /** who: 발명 → 사람 고르기 / what: 사람 → 발명 고르기 */
  kind: 'who' | 'what';
  choices: Inventor[];
}

function makeQuestion(pool: Inventor[], prevId: string | null): SpeedQ {
  let inv = pick(pool);
  for (let i = 0; i < 10 && inv.id === prevId; i++) inv = pick(pool);
  return {
    inv,
    kind: Math.random() < 0.5 ? 'who' : 'what',
    choices: shuffle([inv, ...pickDistractors(inv, pool)]),
  };
}

export function SpeedGame({ pool, scope, onExit }: GameProps) {
  const { correct, finish, setBestRecord } = useRewards();
  const best = useAppStore((s) => s.bestRecords[`speed-${scope}`] ?? 0);
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [q, setQ] = useState<SpeedQ>(() => makeQuestion(pool, null));
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [asked, setAsked] = useState(0);
  const [combo, setCombo] = useState(0);
  const [left, setLeft] = useState(SPEED_SECONDS);
  const [newBest, setNewBest] = useState(false);
  const deadline = useRef(0);
  const scoreRef = useRef(0);
  const hitsRef = useRef(0);

  const end = useCallback(() => {
    setPhase('done');
    playSfx('success');
    finish('speed', scoreRef.current, Math.max(scoreRef.current, 200));
    setNewBest(setBestRecord(`speed-${scope}`, scoreRef.current));
  }, [finish, setBestRecord, scope]);

  useEffect(() => {
    if (phase !== 'play') return;
    const t = setInterval(() => {
      const remain = (deadline.current - Date.now()) / 1000;
      if (remain <= 0) {
        setLeft(0);
        clearInterval(t);
        end();
      } else {
        setLeft(remain);
      }
    }, 100);
    return () => clearInterval(t);
  }, [phase, end]);

  function start() {
    deadline.current = Date.now() + SPEED_SECONDS * 1000;
    scoreRef.current = 0;
    hitsRef.current = 0;
    setScore(0);
    setHits(0);
    setAsked(0);
    setCombo(0);
    setLeft(SPEED_SECONDS);
    setPicked(null);
    setNewBest(false);
    setQ(makeQuestion(pool, null));
    setPhase('play');
  }

  function choose(inv: Inventor) {
    if (picked || phase !== 'play') return;
    setPicked(inv.id);
    setAsked((a) => a + 1);
    const good = inv.id === q.inv.id;
    if (good) {
      const c = combo + 1;
      const gain = 10 + (c >= 3 ? 5 : 0);
      playSfx('correct');
      correct(q.inv, XP_TABLE.gameQuick);
      scoreRef.current += gain;
      hitsRef.current += 1;
      setScore(scoreRef.current);
      setHits(hitsRef.current);
      setCombo(c);
    } else {
      playSfx('wrong');
      setCombo(0);
      deadline.current -= SPEED_PENALTY * 1000;
    }
    setTimeout(
      () => {
        setPicked(null);
        setQ((prev) => makeQuestion(pool, prev.inv.id));
      },
      good ? 350 : 1100,
    );
  }

  if (phase === 'ready') {
    return (
      <div>
        <GameHeader title="⚡ 60초 스피드 퀴즈" onExit={onExit} />
        <div className="card center" style={{ padding: 36 }}>
          <div style={{ fontSize: 54 }}>⚡</div>
          <h3 style={{ fontSize: 20, fontWeight: 800, margin: '8px 0 6px' }}>60초 동안 최대한 많이!</h3>
          <p className="muted" style={{ maxWidth: 420, margin: '0 auto 6px' }}>
            발명을 보고 발명가를, 발명가를 보고 발명을 고르세요.
          </p>
          <p className="tiny">정답 +10점 · 3연속부터 콤보 +5점 · 오답은 시간 -{SPEED_PENALTY}초</p>
          {best > 0 && <p className="tiny" style={{ marginTop: 4 }}>내 최고 기록: {best}점</p>}
          <button className="btn btn-primary btn-lg" style={{ marginTop: 16 }} onClick={start}>
            ⚡ 시작!
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <ResultCard
        icon={score >= 150 ? '🏆' : score >= 80 ? '🎉' : '💪'}
        title={`${score}점 · ${hits}/${asked}문제 정답`}
        lines={[`XP +${hits * XP_TABLE.gameQuick}`]}
        newBest={newBest}
        onRetry={start}
        onExit={onExit}
      />
    );
  }

  const ratio = Math.max(0, left / SPEED_SECONDS);
  return (
    <div>
      <GameHeader title="⚡ 60초 스피드 퀴즈" onExit={onExit}>
        {combo >= 2 && (
          <span key={combo} className="badge game-pop" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            🔥 콤보 x{combo}
          </span>
        )}
        <span className="badge" style={{ background: 'var(--amber-soft)', color: '#92400e' }}>⭐ {score}점</span>
      </GameHeader>

      <div className="timer-bar" role="timer" aria-label={`남은 시간 ${Math.ceil(left)}초`}>
        <span style={{ width: `${ratio * 100}%`, background: ratio < 0.25 ? 'var(--danger)' : undefined }} />
      </div>
      <p className="tiny" style={{ textAlign: 'right', margin: '4px 0 10px', fontWeight: 800 }}>{Math.ceil(left)}초</p>

      <div className="card center" style={{ padding: 26 }}>
        <p className="tiny" style={{ marginBottom: 6 }}>
          {q.kind === 'who' ? '이것을 만든 사람은?' : '이 사람이 만든 것은?'}
        </p>
        <div style={{ fontSize: q.kind === 'who' ? 44 : 34 }}>{q.kind === 'who' ? q.inv.emoji : q.inv.flag}</div>
        <div style={{ fontSize: 21, fontWeight: 800, margin: '4px 0 16px' }}>
          {q.kind === 'who' ? q.inv.item : q.inv.nameKo}
        </div>
        <div className="grid grid-2">
          {q.choices.map((c) => {
            const showGood = picked !== null && c.id === q.inv.id;
            const showBad = picked === c.id && c.id !== q.inv.id;
            return (
              <button
                key={c.id}
                type="button"
                className={`btn game-choice ${showBad ? 'game-shake' : ''}`}
                disabled={picked !== null}
                style={{
                  borderColor: showGood ? 'var(--ok)' : showBad ? 'var(--danger)' : undefined,
                  background: showGood ? 'var(--mint-soft)' : showBad ? 'var(--accent-soft)' : undefined,
                }}
                onClick={() => choose(c)}
              >
                {showGood ? '✅ ' : showBad ? '❌ ' : ''}
                {q.kind === 'who' ? c.nameKo : `${c.emoji} ${c.item}`}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
