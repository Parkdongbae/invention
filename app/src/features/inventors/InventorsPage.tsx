import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, Modal, Section } from '../../components/ui';
import { useAppStore } from '../../store/useAppStore';
import {
  INVENTORS,
  INVENTOR_CATS,
  INVENTOR_STATS,
  KOREAN_INVENTORS,
  wikiUrl,
  yearLabel,
  type Inventor,
  type InventorCat,
} from '../../data/inventors';
import { DetectiveGame, MatchGame, SpeedGame, TimelineGame, type GameProps } from './games';

type View = 'hub' | 'detective' | 'timeline' | 'match' | 'speed' | 'dex';
type Scope = 'all' | 'kr';

const GAMES: {
  key: Exclude<View, 'hub' | 'dex'>;
  icon: string;
  title: string;
  desc: string;
  unit: string;
  color: string;
  Comp: (p: GameProps) => JSX.Element;
}[] = [
  { key: 'detective', icon: '🕵️', title: '발명가 추리', desc: '단서가 하나씩 열려요. 적게 보고 맞힐수록 고득점!', unit: '점', color: '#eef2ff', Comp: DetectiveGame },
  { key: 'timeline', icon: '⏳', title: '뭐가 먼저?', desc: '두 발명 중 먼저 나온 것은? 목숨 3개로 연승 도전!', unit: '연승', color: '#fff0ee', Comp: TimelineGame },
  { key: 'match', icon: '🧩', title: '짝 맞추기', desc: '카드를 뒤집어 발명가와 발명을 짝지어요.', unit: '점', color: '#ccfbf1', Comp: MatchGame },
  { key: 'speed', icon: '⚡', title: '60초 스피드 퀴즈', desc: '60초 동안 몇 문제나 맞힐 수 있을까요? 콤보를 노려요!', unit: '점', color: '#fef3c7', Comp: SpeedGame },
];

const MODE_LABEL: Record<string, string> = {
  detective: '🕵️ 추리',
  timeline: '⏳ 뭐가 먼저',
  match: '🧩 짝 맞추기',
  speed: '⚡ 스피드',
  who: '🤔 누구게',
  whoKr: '🇰🇷 한국 챌린지',
  invention: '🛠️ 발명품 퀴즈',
};

// ===== 발명가 도감 =====
function DexView(props: { scope: Scope }) {
  const collected = useAppStore((s) => s.inventorDex);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<InventorCat | null>(null);
  const [sort, setSort] = useState<'default' | 'year'>('default');
  const [onlyMine, setOnlyMine] = useState(false);
  const [selected, setSelected] = useState<Inventor | null>(null);

  const base = props.scope === 'kr' ? KOREAN_INVENTORS : INVENTORS;
  const got = base.filter((i) => collected.includes(i.id)).length;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = base.filter((i) => {
      if (cat && i.cat !== cat) return false;
      if (onlyMine && !collected.includes(i.id)) return false;
      if (!q) return true;
      return `${i.name} ${i.nameKo} ${i.item} ${i.inventions} ${i.summary}`.toLowerCase().includes(q);
    });
    return sort === 'year' ? [...filtered].sort((a, b) => a.itemYear - b.itemYear) : filtered;
  }, [base, query, cat, sort, onlyMine, collected]);

  return (
    <div>
      <div className="card card-tight" style={{ marginBottom: 14 }}>
        <div className="row" style={{ marginBottom: 6 }}>
          <strong style={{ fontSize: 14 }}>📖 내 도감 수집</strong>
          <div className="spacer" />
          <span className="tiny" style={{ fontWeight: 800 }}>{got} / {base.length}명</span>
        </div>
        <div className="timer-bar">
          <span style={{ width: `${(got / base.length) * 100}%`, background: 'linear-gradient(90deg, var(--mint), var(--primary))' }} />
        </div>
        <p className="tiny" style={{ marginTop: 6 }}>게임에서 정답을 맞힌 발명가는 ✅ 표시와 함께 도감에 등록돼요.</p>
      </div>

      <div className="card card-tight" style={{ marginBottom: 14 }}>
        <input
          className="input"
          placeholder="이름·발명품으로 찾기 (예: 거중기, 테슬라, 점자)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="row-wrap" style={{ marginTop: 10 }}>
          <button type="button" className={`chip ${cat === null ? 'selected' : ''}`} onClick={() => setCat(null)}>
            전체 분야
          </button>
          {(Object.keys(INVENTOR_CATS) as InventorCat[]).map((k) => (
            <button key={k} type="button" className={`chip ${cat === k ? 'selected' : ''}`} onClick={() => setCat(k)}>
              {INVENTOR_CATS[k].icon} {INVENTOR_CATS[k].label}
            </button>
          ))}
        </div>
        <div className="row-wrap" style={{ marginTop: 8 }}>
          <button type="button" className={`chip ${sort === 'year' ? 'selected' : ''}`} onClick={() => setSort((s) => (s === 'year' ? 'default' : 'year'))}>
            🗓️ 오래된 발명부터
          </button>
          <button type="button" className={`chip ${onlyMine ? 'selected' : ''}`} onClick={() => setOnlyMine((v) => !v)}>
            ✅ 내가 맞힌 발명가만
          </button>
        </div>
      </div>

      <p className="tiny" style={{ marginBottom: 10 }}>{list.length}명</p>
      {list.length === 0 ? (
        <EmptyState icon="🔍" title="찾는 발명가가 없어요" sub="다른 낱말이나 분야로 찾아보세요!" />
      ) : (
        <div className="grid grid-4">
          {list.map((i) => (
            <button key={i.id} type="button" className="card dex-card" onClick={() => setSelected(i)}>
              <span className="dex-mark">
                {i.story && <span title="심화 스토리 있음">⭐</span>}
                {collected.includes(i.id) && <span title="내가 맞힌 발명가">✅</span>}
              </span>
              <div style={{ fontSize: 34, lineHeight: 1.1 }}>{i.emoji}</div>
              <div style={{ fontWeight: 800, fontSize: 15, marginTop: 6 }}>
                {i.flag} {i.nameKo}
              </div>
              <div className="tiny" style={{ marginTop: 2, fontWeight: 700, color: 'var(--ink-2)' }}>{i.item}</div>
              <div className="tiny" style={{ marginTop: 2 }}>{yearLabel(i)}</div>
            </button>
          ))}
        </div>
      )}

      <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected ? `${selected.flag} ${selected.nameKo}` : ''} wide>
        {selected && (
          <div>
            <div className="row" style={{ alignItems: 'flex-start', gap: 14, marginBottom: 12 }}>
              <span style={{ fontSize: 56, lineHeight: 1 }}>{selected.emoji}</span>
              <div style={{ flex: 1 }}>
                <div className="tiny">{selected.name}</div>
                <div style={{ fontWeight: 800, fontSize: 17 }}>{selected.item}</div>
                <div className="row-wrap" style={{ marginTop: 6 }}>
                  <span className="badge" style={{ background: 'var(--amber-soft)', color: '#92400e' }}>🗓️ {yearLabel(selected)}</span>
                  <span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-deep)' }}>
                    {INVENTOR_CATS[selected.cat].icon} {INVENTOR_CATS[selected.cat].label}
                  </span>
                  <span className="badge" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}>{selected.nation}</span>
                  <span className="badge" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}>{selected.life}</span>
                </div>
              </div>
            </div>

            <p style={{ fontSize: 14.5, lineHeight: 1.7 }}>{selected.summary}</p>

            <div className="card card-tight" style={{ background: 'var(--amber-soft)', borderColor: 'var(--amber)', margin: '12px 0' }}>
              <div className="tiny" style={{ fontWeight: 800, color: '#92400e', marginBottom: 2 }}>💬 알고 있나요?</div>
              <div style={{ fontSize: 14 }}>{selected.hint}</div>
            </div>

            <div className="card card-tight" style={{ background: 'var(--surface-2)' }}>
              <div className="tiny" style={{ fontWeight: 800, marginBottom: 2 }}>🛠️ 주요 발명·업적</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{selected.inventions}</div>
            </div>

            {selected.story && (
              <div className="col" style={{ marginTop: 14, gap: 10 }}>
                <div className="tiny" style={{ fontWeight: 800, color: '#92400e' }}>⭐ 심화 스토리</div>
                {selected.story.map((s, idx) => (
                  <div key={s.title} className="card card-tight">
                    <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>
                      {idx + 1}. {s.title}
                    </div>
                    <p className="muted" style={{ fontSize: 13.5 }}>{s.text}</p>
                  </div>
                ))}
              </div>
            )}

            {wikiUrl(selected) && (
              <a
                className="btn btn-sm btn-primary"
                style={{ marginTop: 14 }}
                href={wikiUrl(selected) as string}
                target="_blank"
                rel="noopener noreferrer"
              >
                📖 위키백과에서 더 알아보기
              </a>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

// ===== 페이지 =====
export default function InventorsPage() {
  const [params, setParams] = useSearchParams();
  const gameScores = useAppStore((s) => s.gameScores);
  const bestRecords = useAppStore((s) => s.bestRecords);
  const collected = useAppStore((s) => s.inventorDex);

  const viewParam = params.get('tab') as View | null;
  const view: View = viewParam && (viewParam === 'dex' || GAMES.some((g) => g.key === viewParam)) ? viewParam : 'hub';
  const scope: Scope = params.get('scope') === 'kr' ? 'kr' : 'all';
  const go = (v: View, s: Scope = scope) => {
    const next: Record<string, string> = {};
    if (v !== 'hub') next.tab = v;
    if (s === 'kr') next.scope = 'kr';
    setParams(next);
  };

  const pool = scope === 'kr' ? KOREAN_INVENTORS : INVENTORS;
  const game = GAMES.find((g) => g.key === view);
  const recent = gameScores.filter((s) => s.mode in MODE_LABEL).slice(0, 5);

  return (
    <Section
      title="🧑‍🔬 발명가 게임"
      sub={`세상을 바꾼 진짜 발명가 ${INVENTOR_STATS.total}명 (한국 ${INVENTOR_STATS.korean}명) — 놀면서 만나 보세요!`}
    >
      <div className="row-wrap" style={{ marginBottom: 16 }}>
        <button type="button" className={`chip ${scope === 'all' ? 'selected' : ''}`} onClick={() => go(view, 'all')}>
          🌍 전 세계 발명가
        </button>
        <button type="button" className={`chip ${scope === 'kr' ? 'selected' : ''}`} onClick={() => go(view, 'kr')}>
          🇰🇷 한국 발명가만
        </button>
        <div className="spacer" />
        {view !== 'dex' ? (
          <button type="button" className="btn btn-sm" onClick={() => go('dex')}>
            📖 발명가 도감 ({collected.length}/{INVENTOR_STATS.total})
          </button>
        ) : (
          <button type="button" className="btn btn-sm" onClick={() => go('hub')}>
            🎮 게임 하러 가기
          </button>
        )}
      </div>

      {view === 'hub' && (
        <>
          <div className="grid grid-2">
            {GAMES.map((g) => {
              const best = bestRecords[`${g.key}-${scope}`] ?? 0;
              return (
                <button key={g.key} type="button" className="card game-hub-card" onClick={() => go(g.key)}>
                  <span className="game-hub-ico" style={{ background: g.color }}>{g.icon}</span>
                  <span style={{ flex: 1, textAlign: 'left' }}>
                    <strong style={{ display: 'block', fontSize: 17 }}>{g.title}</strong>
                    <span className="tiny" style={{ display: 'block', marginTop: 2 }}>{g.desc}</span>
                    <span className="badge" style={{ marginTop: 8, background: 'var(--surface-2)', color: 'var(--ink-2)' }}>
                      {best > 0 ? `🏅 내 최고 ${best}${g.unit}` : '아직 기록 없음'}
                    </span>
                  </span>
                  <span style={{ fontSize: 20, color: 'var(--ink-3)' }}>›</span>
                </button>
              );
            })}
          </div>

          <div className="card card-tight" style={{ marginTop: 16 }}>
            <div className="tiny" style={{ fontWeight: 800, marginBottom: 6 }}>📊 최근 기록</div>
            {recent.length === 0 ? (
              <p className="tiny">아직 기록이 없어요. 위에서 게임을 골라 시작해 보세요!</p>
            ) : (
              <div className="col" style={{ gap: 4 }}>
                {recent.map((s) => (
                  <div key={s.id} className="row">
                    <span className="tiny">
                      {MODE_LABEL[s.mode]} · {new Date(s.playedAt).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}
                    </span>
                    <div className="spacer" />
                    <span className="badge" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}>
                      {s.mode === 'timeline' ? `${s.score}연승` : s.mode in { who: 1, whoKr: 1, invention: 1 } ? `${s.score}/${s.total}` : `${s.score}점`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {game && <game.Comp key={`${game.key}-${scope}`} pool={pool} scope={scope} onExit={() => go('hub')} />}
      {view === 'dex' && <DexView scope={scope} />}
    </Section>
  );
}
