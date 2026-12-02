import { useCallback, useEffect, useState } from 'react';
import { ConfirmButton, toast } from '../../components/ui';
import { useAppStore } from '../../store/useAppStore';
import { addTeacher, listTeachers, removeTeacher, type TeacherMember } from '../../lib/teacherAuth';

/** 교사용 화면에 들어올 수 있는 계정(관리자) 목록 관리 */
export default function TeacherAdmins() {
  const auth = useAppStore((s) => s.teacherAuth);
  const [members, setMembers] = useState<TeacherMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const res = await listTeachers();
    if (res.ok && res.members) {
      setMembers(res.members);
      setError(null);
    } else {
      setError(res.error ?? '목록을 불러오지 못했어요.');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function add() {
    if (busy || !email.trim()) return;
    setBusy(true);
    const res = await addTeacher(email);
    setBusy(false);
    if (res.ok) {
      toast(`${email.trim().toLowerCase()} 을(를) 관리자로 추가했어요.`, '👥');
      setEmail('');
      void refresh();
    } else {
      toast(res.error ?? '추가하지 못했어요.', '⚠️');
    }
  }

  async function remove(target: string) {
    const res = await removeTeacher(target);
    if (res.ok) {
      toast(`${target} 을(를) 관리자에서 뺐어요.`, '🧹');
      void refresh();
    } else {
      toast(res.error ?? '삭제하지 못했어요.', '⚠️');
    }
  }

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="row" style={{ marginBottom: 6 }}>
        <strong>👥 관리자 관리</strong>
        <div className="spacer" />
        <button className="btn btn-ghost btn-sm" onClick={() => void refresh()}>🔄 새로고침</button>
      </div>
      <p className="tiny" style={{ marginBottom: 12 }}>
        교사용 화면은 <strong>여기에 등록된 구글 계정만</strong> 열 수 있어요. 함께 쓰실 선생님의 구글 이메일을
        추가하면, 그 선생님도 「선생님 인증」으로 들어올 수 있습니다.
      </p>

      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <input
          className="input"
          type="email"
          placeholder="추가할 선생님의 구글 이메일"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void add();
          }}
        />
        <button className="btn btn-primary btn-sm" style={{ flexShrink: 0 }} disabled={busy || !email.trim()} onClick={() => void add()}>
          {busy ? '추가 중…' : '➕ 관리자 추가'}
        </button>
      </div>

      {error && (
        <p className="tiny" style={{ color: 'var(--danger)', fontWeight: 700 }} role="alert">⚠️ {error}</p>
      )}
      {!error && members === null && <p className="tiny">불러오는 중…</p>}
      {members && (
        <div className="col" style={{ gap: 6 }}>
          {members.map((m) => {
            const isMe = m.email === auth?.email;
            return (
              <div key={m.email} className="card card-tight row" style={{ background: 'var(--surface-2)', gap: 8 }}>
                <span style={{ fontSize: 18 }}>{m.role === 'owner' ? '👑' : '🧑‍🏫'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {m.email} {isMe && <span className="tiny">(나)</span>}
                  </div>
                  <div className="tiny">
                    {m.role === 'owner' ? '최초 관리자 · 삭제할 수 없어요' : `관리자 · ${m.addedBy || '?'} 님이 추가`}
                  </div>
                </div>
                {m.role === 'admin' && !isMe && (
                  <ConfirmButton className="btn btn-sm" message="정말 뺄까요?" onConfirm={() => void remove(m.email)}>
                    빼기
                  </ConfirmButton>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
