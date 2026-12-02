# 💡 발명 도우미 웹앱

중학교 기술 수업용 발명 주제 발굴 도구. 일상 속 불편을 문제로 발견하고, 발명 아이디어로 키우고, 발명계획서 PDF까지 완성하는 원스톱 웹앱입니다.

**학생용·교사용이 하나의 앱으로 통합되었습니다.** 모두 같은 주소로 접속하고, 선생님은 구글 계정으로 인증하면 교사용 화면이 열립니다.

- 접속 주소: **https://invention-ecru.vercel.app/**
- 예전 교사용 주소(`invention-teacher.vercel.app`)는 저장된 학급 설정을 들고 위 주소로 자동 이동합니다.

## 주요 기능

| 메뉴 | 기능 |
|---|---|
| 🔎 문제 발견 | WHO·WHERE·WHAT 선택 3단계 → 문제 문장 자동 생성, SDGs 연계, 불편 정도 기록 |
| 💡 아이디어 | 발명 10계명 스파크 · SCAMPER 카드 · 랜덤 스파크, 5W1H, 키워드 자동 추출 |
| 🏆 수상작 탐구 | SSI 수상작 1,199작 검색·필터, 상세(10계명 매칭 + 5W1H 분석) |
| 🌏 SDGs | SDG 6·7·11·12·13·14·15 카드 + 관련 수상작 연결 |
| 🃏 카드게임 | 역사 속 발명 카드로 10계명 맞히기 (매칭 / 뒤집기) |
| 🧑‍🔬 발명가 게임 | 실제 발명가 129명(한국 28명) — 🕵️ 발명가 추리 · ⏳ 뭐가 먼저?(연표 대결) · 🧩 짝 맞추기 · ⚡ 60초 스피드 퀴즈 + 📖 발명가 도감(수집) |
| 🚨 오류 신고 | 학생이 잘못된 정보를 학번·이름·화면과 함께 신고 → 구글시트 `공통_오류신고` 시트에 기록 |
| 📜 특허 검색 | 키워드 추천 → KIPRIS·Google Patents 원클릭 |
| 📄 발명계획서 | 폼(진행률) → PDF(`학번이름_발명계획서.pdf`) → 선생님께 전송 |
| 📓 발명 노트 | 자동 저장, 마크다운 내보내기 |
| 🎖️ 내 발명가 | 레벨·XP, 도장 18종, 통계, JSON 백업 |
| 🧑‍🏫 교사용 (인증 필요) | 학급 설정, 저장된 반 전환, 구글시트 연동, 학생 초대 링크·QR, 받은 계획서 보기, 발표 순서, 피드백, 오류 신고 확인, CSV |

## 교사 인증 (구글 로그인)

메뉴 맨 아래 **「🧑‍🏫 선생님이신가요?」** → **Google 계정으로 선생님 인증**.

- **가장 먼저 인증한 계정**이 👑 최초 관리자가 됩니다.
- 그 뒤로는 관리자가 교사용 화면의 **「👥 관리자 관리」**에서 추가한 구글 이메일만 인증됩니다.
- 추가된 관리자도 다른 관리자를 추가·삭제할 수 있고, 최초 관리자는 삭제할 수 없습니다.
- 목록에서 빠진 계정은 다음에 교사용 화면을 열 때 자동으로 닫힙니다.

| 파일 | 역할 |
|---|---|
| [`app/src/config/teacherAuth.ts`](app/src/config/teacherAuth.ts) | Firebase 웹 앱 설정값 (프로젝트 `invention-helper-1cd2`) |
| [`firestore.rules`](firestore.rules) | 권한 규칙 — `meta/owner`(최초 관리자), `teachers/{이메일}`(추가된 관리자) |
| [`app/src/lib/teacherAuth.ts`](app/src/lib/teacherAuth.ts) | 로그인·역할 확인·관리자 추가/삭제 |

규칙을 고쳤다면: `firebase deploy --only firestore:rules`

### Firebase 콘솔에서 해 둘 것 (한 번만)

1. [Authentication → 로그인 방법](https://console.firebase.google.com/project/invention-helper-1cd2/authentication/providers) → **Google 사용 설정**
2. [Authentication → 설정 → 승인된 도메인](https://console.firebase.google.com/project/invention-helper-1cd2/authentication/settings) → `invention-ecru.vercel.app` 추가
3. 곧바로 앱에서 선생님 인증을 해서 **최초 관리자 자리를 먼저 차지**하기

> 최초 관리자를 바꾸려면 Firebase 콘솔의 Firestore에서 `meta/owner` 문서를 지운 뒤 새 계정으로 먼저 인증하면 됩니다.
>
> ⚠️ 이 인증은 교사용 화면의 출입문입니다. 학생이 제출한 데이터 자체는 각 교사의 구글시트에 있고,
> 그 시트의 웹앱 URL은 교사 기기에만 저장됩니다.

## 실행 방법

```bash
cd app
npm install
npm run dev       # 개발 서버 (http://localhost:5173) — 교사 인증 건너뛰기 버튼이 보입니다
npm run build     # 배포용 빌드 → dist/
npm run preview   # 빌드 결과 미리보기 (http://localhost:4173)
```

## 배포

`app/dist/` 폴더만 정적 호스팅에 올리면 됩니다 (`base: './'`, Hash 라우팅 — 서버 설정 불필요).

| 저장소 | 내용 | Vercel |
|---|---|---|
| `Parkdongbae/invention` | 소스 (이 저장소) | — |
| `Parkdongbae/invention-stu` | `app/dist` 빌드 결과 | `invention-ecru.vercel.app` (통합 앱) |
| `Parkdongbae/invention-teacher` | 이동 안내 페이지 | `invention-teacher.vercel.app` → 통합 앱으로 이동 |

`invention-stu` 저장소에 빌드 결과를 푸시하면 Vercel이 자동 배포합니다.

학생 데이터는 **각 기기 브라우저(LocalStorage)에 저장**됩니다. 백업은 프로필 페이지의 "모든 데이터 내보내기(JSON)".

## 구글시트 연동 + 학생 연결 흐름 (교사)

1. [sheets.new](https://sheets.new)에서 시트 생성 → 확장 프로그램 → **Apps Script**
2. 교사용 화면의 스크립트를 복사·붙여넣기 → 배포(웹앱, 액세스: 모든 사용자)
3. 웹앱 URL을 교사용 설정에 붙여넣고 저장 → 🔌 연결 테스트
4. **🔗 학생 초대 링크 · QR** 카드가 자동 생성됨 — 학생은 링크 클릭(또는 QR 스캔) → 「우리 반에 연결하기」 한 번
5. 학생이 「📨 선생님께 보내기」 → 시트 `{학급코드}_data`에 자동 기록
6. 교사용 **📥 받은 발명계획서** → 「🔄 구글시트에서 불러오기」로 모든 학생 제출물 확인

## 사용 설명서

| 구분 | 파일 |
|---|---|
| 🎒 학생용 | `발명도우미_사용설명서_학생용.pdf` (앱 홈 화면에도 내장) |
| 🧑‍🏫 교사용 | `발명도우미_사용설명서_교사용.pdf` (교사용 대시보드 상단 링크) |

원본: `manual/student.html`, `manual/teacher.html` — 수정 후 Edge headless로 PDF 재생성:

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --no-pdf-header-footer --print-to-pdf="$PWD\app\public\manual-teacher.pdf" "file:///$($PWD -replace '\\','/')/manual/teacher.html"
```

## 데이터

- **SSI 수상작** 1,199작: `node scripts/parse-ssi.mjs` (`inven10.md` + `5w1h.md` → `app/src/data/ssiAwards.json`)
- **발명가 도감** 129명: [`app/src/data/inventorList.ts`](app/src/data/inventorList.ts)를 직접 고칩니다.
  - 수록 기준: **구체적인 발명품·기술·방법을 직접 만든 사람만.** 경영자·정치인·순수 이론가·가상 인물은 싣지 않습니다.
  - `summary`·`hint`에는 본인 이름을 쓰지 않습니다 (퀴즈 단서로 그대로 쓰임).
  - 사람을 추가·삭제한 뒤 `node scripts/build-inventor-extras.mjs` 를 실행하면 한국어 위키백과에 실제로 있는 문서만 링크로 연결됩니다.
  - 심화 스토리: `app/src/data/inventorStories.json`
  - 예전 자동 생성 원본(`inventors_with_flags_education.md`, `inventors_detailed_10.md`)은 참고용으로만 남겨 두었습니다.

## 기술 스택

React 18 · TypeScript(strict) · Vite 5 · zustand(persist) · react-router-dom v6(Hash) · Firebase Auth + Firestore(구글 로그인·관리자 목록, 교사 인증 시에만 로드) · jsPDF + html2canvas · qrcode · WebAudio(효과음)
