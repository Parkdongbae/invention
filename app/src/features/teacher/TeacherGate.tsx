import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from '../../components/ui';
import { useAppStore } from '../../store/useAppStore';
import { isFirebaseConfigured } from '../../config/teacherAuth';
import { recheckTeacher, signInTeacherWithGoogle, signOutTeacher } from '../../lib/teacherAuth';
import type { TeacherExport } from '../../types';

const TeacherPage = lazy(() => import('./TeacherPage'));

const IMPORT_KEY = 'invention-helper-teacher-import';

/** 예전 교사용 주소가 넘겨준 설정 묶음(base64url JSON)을 해석 */
function decodeImport(token: string): TeacherExport | null {
  try {
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const o = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    if (!o || typeof o !== 'object') return null;
    return o as TeacherExport;
  } catch {
    return null;
  }
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.1 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.700 7.100-17.100z" />
      <path fill="#FBBC05" d="M10.500 28.600A14.500 14.500 0 0 1 9.500 24c0-1.600.300-3.100.800-4.600l-7.900-6.200A24 24 0 0 0 0 24c0 3.900.900 7.500 2.600 10.800l7.900-6.200z" />
      <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.200-5.600c-2.100 1.400-4.900 2.300-8.700 2.300-6.300 0-11.600-4.100-13.500-9.900l-7.900 6.200C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}

export default function TeacherGate() {
  const teacherAuth = useAppStore((s) => s.teacherAuth);
  const setTeacherAuth = useAppStore((s) => s.setTeacherAuth);
  const importTeacherData = useAppStore((s) => s.importTeacherData);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasImport, setHasImport] = useState(() => sessionStorage.getItem(IMPORT_KEY) !== null);

  // 예전 교사용 주소에서 넘어온 설정은 주소창에서 바로 지우고 잠시 보관
  useEffect(() => {
    const token = params.get('import');
    if (!token) return;
    if (decodeImport(token)) {
      sessionStorage.setItem(IMPORT_KEY, token);
      setHasImport(true);
    }
    setParams({}, { replace: true });
  }, [params, setParams]);

  // 인증된 뒤에만 실제로 가져온다
  useEffect(() => {
    if (!teacherAuth) return;
    const token = sessionStorage.getItem(IMPORT_KEY);
    if (!token) return;
    sessionStorage.removeItem(IMPORT_KEY);
    setHasImport(false);
    const data = decodeImport(token);
    if (data) {
      importTeacherData(data);
      toast('예전 교사용 주소의 학급 설정을 가져왔어요!', '📦');
    }
  }, [teacherAuth, importTeacherData]);

  // 이미 인증된 기기라도, 관리자 목록에서 빠졌으면 교사 화면을 닫는다
  const authedEmail = teacherAuth?.email;
  useEffect(() => {
    if (!authedEmail || import.meta.env.DEV) return;
    let alive = true;
    void recheckTeacher().then((r) => {
      if (!alive || r !== 'revoked') return;
      void signOutTeacher();
      setTeacherAuth(null);
      setError('이 계정은 관리자 목록에서 빠져 교사용 화면을 더 이상 열 수 없어요.');
    });
    return () => {
      alive = false;
    };
  }, [authedEmail, setTeacherAuth]);

  if (teacherAuth) {
    return (
      <Suspense fallback={<div className="page-loading"><span className="spin">💡</span> 불러오는 중...</div>}>
        <TeacherPage />
      </Suspense>
    );
  }

  const configured = isFirebaseConfigured();

  async function login() {
    setBusy(true);
    setError(null);
    const res = await signInTeacherWithGoogle();
    setBusy(false);
    if (res.ok && res.email) {
      setTeacherAuth({ email: res.email, name: res.name ?? '', verifiedAt: Date.now(), role: res.role });
      toast(res.role === 'owner' ? '최초 관리자로 등록됐어요!' : '선생님 인증이 완료됐어요!', '🧑‍🏫');
    } else {
      setError(res.error ?? '로그인에 실패했어요.');
    }
  }

  return (
    <div style={{ maxWidth: 520, margin: '24px auto' }}>
      <div className="card center" style={{ padding: '36px 28px' }}>
        <div style={{ fontSize: 52 }}>🧑‍🏫</div>
        <h2 style={{ fontSize: 22, fontWeight: 800, margin: '8px 0 6px' }}>선생님 인증</h2>
        <p className="muted" style={{ marginBottom: 18 }}>
          교사용 화면(학급 설정·받은 계획서·발표 순서·피드백)은
          <br />
          <strong>관리자로 등록된 구글 계정</strong>으로 로그인한 선생님만 볼 수 있어요.
        </p>

        {hasImport && (
          <p className="badge" style={{ background: 'var(--mint-soft)', color: '#0f766e', marginBottom: 14 }}>
            📦 예전 교사용 주소의 학급 설정이 준비돼 있어요 — 로그인하면 자동으로 가져옵니다
          </p>
        )}

        <button
          className="btn btn-lg"
          style={{ width: '100%', justifyContent: 'center', background: '#fff', gap: 10 }}
          onClick={login}
          disabled={busy || !configured}
        >
          <GoogleMark />
          {busy ? '로그인 창을 확인해 주세요…' : 'Google 계정으로 선생님 인증'}
        </button>

        {!configured && (
          <p className="tiny" style={{ marginTop: 12, color: 'var(--danger)', fontWeight: 700 }}>
            ⚠️ 교사 로그인이 아직 설정되지 않았어요.
          </p>
        )}
        {error && (
          <p
            className="card card-tight"
            style={{ marginTop: 12, background: 'var(--accent-soft)', borderColor: 'var(--accent)', fontSize: 13.5, textAlign: 'left' }}
            role="alert"
          >
            ⚠️ {error}
          </p>
        )}

        <p className="tiny" style={{ marginTop: 16 }}>
          등록되지 않은 계정은 들어올 수 없어요. 관리자 선생님께 이메일 추가를 요청하세요.
        </p>

        {import.meta.env.DEV && (
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 12 }}
            onClick={() => setTeacherAuth({ email: 'dev@localhost', name: '개발용', verifiedAt: Date.now(), role: 'owner' })}
          >
            🛠️ (개발 서버 전용) 인증 건너뛰기
          </button>
        )}
      </div>

      <div className="center" style={{ marginTop: 14 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/')}>
          ← 학생 화면으로 돌아가기
        </button>
      </div>
    </div>
  );
}
