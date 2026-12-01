// 발명가 도감 부가 데이터 생성
//   app/src/data/inventorList.ts (직접 큐레이션한 원본)을 읽어서
//   - inventorWiki.json  : 한국어 위키백과에 실제로 있는 문서 제목 (인터넷 필요)
//   를 만든다. 심화 스토리(inventorStories.json)는 직접 고치는 파일이라 건드리지 않는다.
//
// 실행:  node scripts/build-inventor-extras.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'app', 'src', 'data');
const src = readFileSync(join(dataDir, 'inventorList.ts'), 'utf8');

const seeds = [...src.matchAll(/mk\('([a-z]\d+)', '([^']+)', '([^']+)'/g)].map((m) => ({
  id: m[1],
  nameKo: m[2],
  name: m[3],
}));
console.log(`발명가 ${seeds.length}명`);

// 문서 제목이 이름과 다른 경우
const TITLE_OVERRIDE = {
  세종대왕: '조선 세종',
  '디피와 헬먼': '디피-헬먼 키 교환',
  '페이지와 브린': '래리 페이지',
  '루이 다게르': '루이 다게르',
  '개릿 모건': '개릿 모건',
};

async function exists(titles) {
  const url =
    'https://ko.wikipedia.org/w/api.php?action=query&format=json&redirects=1&origin=*&titles=' +
    encodeURIComponent(titles.join('|'));
  const res = await fetch(url, { headers: { 'User-Agent': 'inventor-dex-link-check/1.0' } });
  const data = await res.json();
  const redirects = new Map((data.query.redirects ?? []).map((r) => [r.from, r.to]));
  const normalized = new Map((data.query.normalized ?? []).map((r) => [r.from, r.to]));
  const found = new Set(
    Object.values(data.query.pages)
      .filter((p) => p.missing === undefined)
      .map((p) => p.title),
  );
  const out = {};
  for (const t of titles) {
    const n = normalized.get(t) ?? t;
    const final = redirects.get(n) ?? n;
    if (found.has(final)) out[t] = final;
  }
  return out;
}

const wiki = {};
const wanted = seeds.map((s) => ({ id: s.id, title: TITLE_OVERRIDE[s.nameKo] ?? s.nameKo }));
for (let i = 0; i < wanted.length; i += 40) {
  const chunk = wanted.slice(i, i + 40);
  const hit = await exists(chunk.map((c) => c.title));
  for (const c of chunk) if (hit[c.title]) wiki[c.id] = hit[c.title];
}
const missing = seeds.filter((s) => !wiki[s.id]).map((s) => s.nameKo);
writeFileSync(join(dataDir, 'inventorWiki.json'), JSON.stringify(wiki, null, 1) + '\n');
console.log(`위키 문서 확인: ${Object.keys(wiki).length}명 / 없음: ${missing.join(', ') || '없음'}`);
