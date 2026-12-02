import { FIREBASE_CONFIG, isFirebaseConfigured, isValidEmail } from '../config/teacherAuth';

export type TeacherRole = 'owner' | 'admin';

export interface TeacherSignInResult {
  ok: boolean;
  email?: string;
  name?: string;
  role?: TeacherRole;
  /** 사용자에게 보여줄 실패 사유 */
  error?: string;
}

export interface TeacherMember {
  email: string;
  role: TeacherRole;
  addedBy?: string;
  addedAt?: number;
}

// firebase는 교사 로그인·관리 기능을 쓸 때만 내려받는다 (학생 화면 용량에 영향 없음)
async function load() {
  const [{ initializeApp, getApps }, authMod, fs] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore/lite'),
  ]);
  const app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
  return { auth: authMod.getAuth(app), authMod, db: fs.getFirestore(app), fs };
}

type Loaded = Awaited<ReturnType<typeof load>>;

function errorMessage(err: unknown): string {
  const code = (err as { code?: string }).code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return '로그인 창이 닫혔어요. 다시 시도해 주세요.';
  }
  if (code === 'auth/popup-blocked') {
    return '브라우저가 로그인 팝업을 막았어요. 주소창의 팝업 차단을 해제한 뒤 다시 눌러 주세요.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `지금 연 주소(${location.hostname})는 로그인이 허용된 주소가 아니에요. https://invention-ecru.vercel.app 로 접속해서 다시 시도해 주세요. 방금 허용 주소를 추가했다면 이 화면을 새로 고친 뒤(Ctrl+Shift+R) 다시 눌러 주세요.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return '구글 로그인이 아직 켜져 있지 않아요. (운영자: Firebase 인증 > 로그인 방법 > Google 사용 설정)';
  }
  if (code === 'auth/network-request-failed' || code === 'unavailable') {
    return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  }
  if (code === 'permission-denied') {
    return '권한이 없어요. 로그아웃한 뒤 다시 선생님 인증을 해 주세요.';
  }
  return `요청에 실패했어요. (${code || (err instanceof Error ? err.message : '알 수 없는 오류')})`;
}

/** 로그인한 계정의 역할 확인. 아직 관리자가 아무도 없으면 이 계정이 최초 관리자가 된다. */
async function resolveRole(l: Loaded, email: string, name: string): Promise<TeacherRole | null> {
  const { db, fs } = l;
  const ownerRef = fs.doc(db, 'meta', 'owner');
  const owner = await fs.getDoc(ownerRef);
  if (!owner.exists()) {
    try {
      await fs.setDoc(ownerRef, { email, name, createdAt: Date.now() });
      return 'owner';
    } catch {
      // 거의 동시에 다른 사람이 먼저 등록한 경우 → 아래에서 다시 확인
      const again = await fs.getDoc(ownerRef);
      if (again.exists() && again.data().email === email) return 'owner';
    }
  } else if (owner.data().email === email) {
    return 'owner';
  }
  const mine = await fs.getDoc(fs.doc(db, 'teachers', email));
  return mine.exists() ? 'admin' : null;
}

export async function signInTeacherWithGoogle(): Promise<TeacherSignInResult> {
  if (!isFirebaseConfigured()) {
    return { ok: false, error: '교사 로그인이 아직 설정되지 않았어요.' };
  }
  try {
    const l = await load();
    const provider = new l.authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await l.authMod.signInWithPopup(l.auth, provider);
    const email = (cred.user.email ?? '').toLowerCase();
    const name = cred.user.displayName ?? '';
    if (!email || !cred.user.emailVerified) {
      await l.authMod.signOut(l.auth);
      return { ok: false, error: '이메일이 확인되지 않은 계정이에요. 다른 구글 계정으로 시도해 주세요.' };
    }
    const role = await resolveRole(l, email, name);
    if (!role) {
      await l.authMod.signOut(l.auth);
      return {
        ok: false,
        email,
        error: `${email} 은(는) 등록된 선생님 계정이 아니에요. 관리자 선생님께 「교사용 → 👥 관리자 관리」에서 이 이메일을 추가해 달라고 요청하세요.`,
      };
    }
    return { ok: true, email, name, role };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function signOutTeacher(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  try {
    const l = await load();
    await l.authMod.signOut(l.auth);
  } catch {
    /* 이미 로그아웃 상태 */
  }
}

/** 브라우저에 남아 있는 구글 로그인 세션이 복원될 때까지 기다린다 */
async function currentEmail(l: Loaded): Promise<string | null> {
  await l.auth.authStateReady();
  return l.auth.currentUser?.email?.toLowerCase() ?? null;
}

/**
 * 이미 인증된 기기에서 권한이 아직 유효한지 다시 확인.
 * - 'revoked'  : 관리자 목록에서 빠졌다 → 교사 화면을 닫아야 한다
 * - 'unknown'  : 확인할 수 없음(오프라인·세션 만료) → 그대로 둔다
 */
export async function recheckTeacher(): Promise<TeacherRole | 'revoked' | 'unknown'> {
  if (!isFirebaseConfigured()) return 'unknown';
  try {
    const l = await load();
    const email = await currentEmail(l);
    if (!email) return 'unknown';
    const owner = await l.fs.getDoc(l.fs.doc(l.db, 'meta', 'owner'));
    if (owner.exists() && owner.data().email === email) return 'owner';
    const mine = await l.fs.getDoc(l.fs.doc(l.db, 'teachers', email));
    return mine.exists() ? 'admin' : 'revoked';
  } catch {
    return 'unknown';
  }
}

export interface MembersResult {
  ok: boolean;
  members?: TeacherMember[];
  error?: string;
}

export async function listTeachers(): Promise<MembersResult> {
  try {
    const l = await load();
    if (!(await currentEmail(l))) {
      return { ok: false, error: '로그인 세션이 만료됐어요. 로그아웃한 뒤 다시 선생님 인증을 해 주세요.' };
    }
    const [owner, rest] = await Promise.all([
      l.fs.getDoc(l.fs.doc(l.db, 'meta', 'owner')),
      l.fs.getDocs(l.fs.collection(l.db, 'teachers')),
    ]);
    const members: TeacherMember[] = [];
    if (owner.exists()) members.push({ email: String(owner.data().email), role: 'owner' });
    rest.forEach((d) => {
      const v = d.data();
      members.push({ email: d.id, role: 'admin', addedBy: String(v.addedBy ?? ''), addedAt: Number(v.addedAt ?? 0) });
    });
    members.sort((a, b) => (a.role === b.role ? (a.addedAt ?? 0) - (b.addedAt ?? 0) : a.role === 'owner' ? -1 : 1));
    return { ok: true, members };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function addTeacher(emailRaw: string): Promise<{ ok: boolean; error?: string }> {
  const email = emailRaw.trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: '이메일 주소 형식을 확인해 주세요.' };
  try {
    const l = await load();
    const me = await currentEmail(l);
    if (!me) return { ok: false, error: '로그인 세션이 만료됐어요. 로그아웃한 뒤 다시 선생님 인증을 해 주세요.' };
    if (email === me) return { ok: false, error: '이미 인증된 본인 계정이에요.' };
    await l.fs.setDoc(l.fs.doc(l.db, 'teachers', email), { email, addedBy: me, addedAt: Date.now() });
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string }).code ?? '';
    // 이미 있는 문서는 규칙상 수정(update)이 막혀 있어 permission-denied 로 돌아온다
    if (code === 'permission-denied') return { ok: false, error: '이미 등록된 이메일이거나, 추가할 권한이 없어요.' };
    return { ok: false, error: errorMessage(err) };
  }
}

export async function removeTeacher(email: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const l = await load();
    if (!(await currentEmail(l))) {
      return { ok: false, error: '로그인 세션이 만료됐어요. 로그아웃한 뒤 다시 선생님 인증을 해 주세요.' };
    }
    await l.fs.deleteDoc(l.fs.doc(l.db, 'teachers', email.toLowerCase()));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
