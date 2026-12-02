/**
 * 교사 인증 설정 (Firebase)
 *
 * 웹용 Firebase 설정값은 공개되어도 되는 값이라 저장소에 그대로 둡니다.
 * 실제 권한은 Firestore 보안 규칙(firestore.rules)이 지킵니다.
 *
 * 교사 권한 규칙
 *  - 가장 먼저 구글 인증을 한 계정이 「최초 관리자」가 됩니다.
 *  - 그 뒤에는 관리자가 교사용 화면의 「👥 관리자 관리」에서 추가한 이메일만 인증됩니다.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBvJKQ95CK0aJFlbqlQpbCyXugB9Bf3_dg',
  authDomain: 'invention-helper-1cd2.firebaseapp.com',
  projectId: 'invention-helper-1cd2',
  appId: '1:337677028708:web:0782d94c5897b90c087e71',
};

export const isFirebaseConfigured = (): boolean => FIREBASE_CONFIG.apiKey.trim().length > 0;

export function isValidEmail(raw: string): boolean {
  return /^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(raw.trim());
}
