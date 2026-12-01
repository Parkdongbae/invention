/**
 * 교사 인증 설정
 *
 * 1) FIREBASE_CONFIG — Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹)에서 복사한 값.
 *    (웹용 Firebase 설정값은 공개되어도 되는 값이라 저장소에 그대로 둡니다.)
 *    apiKey가 비어 있으면 교사 로그인 화면에 「설정 필요」 안내가 표시됩니다.
 *
 * 2) 교사로 인정할 이메일 규칙 — 아래 목록만 고치면 됩니다.
 */
export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
};

/** 이 도메인(또는 그 하위 도메인)으로 끝나는 구글 계정을 교사로 인정 */
export const TEACHER_EMAIL_DOMAINS: string[] = [
  'korea.kr', // 공직자 통합메일
  'go.kr', // 시도교육청 (sen.go.kr, goe.go.kr, gne.go.kr …)
  'es.kr', // 초등학교
  'ms.kr', // 중학교
  'hs.kr', // 고등학교
  'sc.kr', // 각종학교·특수학교
];

/** 도메인과 상관없이 교사로 인정할 이메일 (소문자로 적기) */
export const TEACHER_EMAIL_ALLOWLIST: string[] = [];

/**
 * 학교 구글 워크스페이스에서 학생 계정도 같은 도메인을 쓰는 경우,
 * 학생 계정의 아이디(@ 앞부분) 규칙을 정규식으로 적으면 교사 인증에서 제외됩니다.
 * 예) 학생 아이디가 숫자로 시작하면  /^\d/   ·   s로 시작하고 숫자가 이어지면  /^s\d+/
 */
export const STUDENT_ID_PATTERNS: RegExp[] = [];

export const isFirebaseConfigured = (): boolean => FIREBASE_CONFIG.apiKey.trim().length > 0;

export function isTeacherEmail(emailRaw: string): boolean {
  const email = emailRaw.trim().toLowerCase();
  const at = email.lastIndexOf('@');
  if (at <= 0) return false;
  if (TEACHER_EMAIL_ALLOWLIST.includes(email)) return true;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (STUDENT_ID_PATTERNS.some((re) => re.test(local))) return false;
  return TEACHER_EMAIL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}
