import { ConfirmDialog, toast } from '@frontend-kit/ui';
import { useReadOnly } from '@shared/api/admin';
import { LogOut } from 'lucide-react';
import { useContext, useRef, useState } from 'react';

import { LogoutContext } from '../model/useSession';

export default function LogoutButton() {
  const logout = useContext(LogoutContext);
  const readOnly = useReadOnly();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function handleLogout() {
    if (pending.current || !logout) return;
    pending.current = true;
    setOpen(false);
    setBusy(true);
    toast.dismiss();
    try {
      await logout();
    } catch {
      toast.error(
        '로그아웃하지 못했습니다. 서버 연결을 확인한 뒤 다시 시도해 주세요.'
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-disabled={busy}
        onClick={() => !busy && setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded text-sm text-muted hover:text-accent"
      >
        <LogOut size={16} aria-hidden />
        {busy ? '로그아웃 중…' : '로그아웃'}
      </button>
      <ConfirmDialog
        open={open}
        title="로그아웃할까요?"
        description={
          readOnly
            ? '같은 브라우저의 다른 탭에서도 로그아웃됩니다.'
            : '이 탭에서 저장하지 않은 내용은 사라집니다. 다른 탭도 로그아웃되며 해당 탭의 게시글 초안은 관리자로 다시 로그인하면 복원됩니다.'
        }
        confirmLabel="로그아웃"
        onConfirm={handleLogout}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
