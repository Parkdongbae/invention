import { FIREBASE_CONFIG, isFirebaseConfigured, isTeacherEmail } from '../config/teacherAuth';

export interface TeacherSignInResult {
  ok: boolean;
  email?: string;
  name?: string;
  /** 사용자에게 보여줄 실패 사유 */
  error?: string;
}

// firebase는 교사 로그인 버튼을 누를 때만 내려받는다 (학생 화면 용량에 영향 없음)
async function loadAuth() {
  const [{ initializeApp, getApps }, authMod] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);
  const app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
  return { auth: authMod.getAuth(app), authMod };
}

export async function signInTeacherWithGoogle(): Promise<TeacherSignInResult> {
  if (!isFirebaseConfigured()) {
    return { ok: false, error: '교사 로그인이 아직 설정되지 않았어요. (운영자: Firebase 설정값을 넣어 주세요)' };
  }
  try {
    const { auth, authMod } = await loadAuth();
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await authMod.signInWithPopup(auth, provider);
    const email = cred.user.email ?? '';
    if (!cred.user.emailVerified || !isTeacherEmail(email)) {
      await authMod.signOut(auth);
      return {
        ok: false,
        email,
        error: `${email || '이 계정'} 은(는) 교사용으로 인정되는 교육기관 이메일이 아니에요. 학교·교육청 구글 계정으로 다시 로그인해 주세요.`,
      };
    }
    return { ok: true, email, name: cred.user.displayName ?? '' };
  } catch (err) {
    const code = (err as { code?: string }).code ?? '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, error: '로그인 창이 닫혔어요. 다시 시도해 주세요.' };
    }
    if (code === 'auth/popup-blocked') {
      return { ok: false, error: '브라우저가 로그인 팝업을 막았어요. 주소창의 팝업 차단을 해제한 뒤 다시 눌러 주세요.' };
    }
    if (code === 'auth/unauthorized-domain') {
      return { ok: false, error: '이 주소는 로그인 허용 도메인에 등록되지 않았어요. (운영자: Firebase 인증 > 설정 > 승인된 도메인에 추가)' };
    }
    if (code === 'auth/network-request-failed') {
      return { ok: false, error: '인터넷 연결을 확인한 뒤 다시 시도해 주세요.' };
    }
    return { ok: false, error: `로그인에 실패했어요. (${code || (err instanceof Error ? err.message : '알 수 없는 오류')})` };
  }
}

export async function signOutTeacher(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  try {
    const { auth, authMod } = await loadAuth();
    await authMod.signOut(auth);
  } catch {
    /* 이미 로그아웃 상태 */
  }
}
