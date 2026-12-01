import { INVENTOR_CATS, INVENTOR_SEEDS, type InventorCat, type InventorSeed } from './inventorList';
import storiesRaw from './inventorStories.json';
import wikiRaw from './inventorWiki.json';

export { INVENTOR_CATS };
export type { InventorCat };

export interface InventorStorySection {
  title: string;
  text: string;
}

export interface Inventor extends InventorSeed {
  isKorean: boolean;
  /** 한국어 위키백과 문서 제목 (실제로 있는 문서만) */
  wiki?: string;
  /** 심화 스토리 */
  story?: InventorStorySection[];
}

const STORIES = storiesRaw as Record<string, InventorStorySection[]>;
const WIKI = wikiRaw as Record<string, string>;

export const INVENTORS: Inventor[] = INVENTOR_SEEDS.map((s) => ({
  ...s,
  isKorean: s.kr === true,
  wiki: WIKI[s.id],
  story: STORIES[s.id],
}));

export const KOREAN_INVENTORS = INVENTORS.filter((i) => i.isKorean);

export const INVENTOR_STATS = {
  total: INVENTORS.length,
  korean: KOREAN_INVENTORS.length,
  withStory: INVENTORS.filter((i) => i.story).length,
};

export function inventorById(id: string): Inventor | undefined {
  return INVENTORS.find((i) => i.id === id);
}

export function wikiUrl(inv: Inventor): string | null {
  if (!inv.wiki) return null;
  return `https://ko.wikipedia.org/wiki/${encodeURIComponent(inv.wiki.replace(/ /g, '_'))}`;
}

/** 대표 발명 연도 표시: 1434년 · 1450년경 · 기원전 250년경 */
export function yearLabel(inv: Inventor): string {
  const y = inv.itemYear;
  if (y < 0) return `기원전 ${-y}년경`;
  return `${y}년${inv.approx ? '경' : ''}`;
}

/** 시대 단서: "15세기" · "기원전 3세기" */
export function centuryLabel(inv: Inventor): string {
  const y = inv.itemYear;
  if (y < 0) return `기원전 ${Math.ceil(-y / 100)}세기`;
  return `${Math.ceil(y / 100)}세기`;
}

export function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 오답 보기 n명 뽑기.
 * - 같은 발명을 두고 겨룬 사람(group)은 제외 → 정답이 둘이 되는 일을 막는다
 * - 같은 분야에서 절반쯤 뽑아 너무 쉽지 않게 한다
 */
export function pickDistractors(answer: Inventor, pool: readonly Inventor[], n = 3): Inventor[] {
  const others = pool.filter(
    (i) => i.id !== answer.id && !(answer.group && i.group === answer.group),
  );
  const sameCat = shuffle(others.filter((i) => i.cat === answer.cat)).slice(0, Math.ceil(n / 2));
  const rest = shuffle(others.filter((i) => !sameCat.includes(i)));
  return [...sameCat, ...rest].slice(0, n);
}
