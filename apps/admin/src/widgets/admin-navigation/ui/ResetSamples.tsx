import { ConfirmDialog, toast } from '@frontend-kit/ui';
import { removeCollection } from '@shared/lib/collection';
import { DatabaseBackup } from 'lucide-react';
import { useState } from 'react';

export default function ResetSamples() {
  const [open, setOpen] = useState(false);

  function reset() {
    setOpen(false);
    toast.dismiss();
    try {
      removeCollection('members');
      removeCollection('posts');
      removeCollection('board');
    } catch {
      toast.error(
        '초기화하지 못했습니다. 브라우저의 저장 권한을 확인해 주세요.'
      );
      return;
    }
    toast.success('예제 데이터를 초기화했습니다.', {
      survivesNavigation: true,
    });
    window.location.replace('/members');
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded text-sm text-muted hover:text-accent"
      >
        <DatabaseBackup size={16} aria-hidden />
        예제 초기화
      </button>
      <ConfirmDialog
        open={open}
        title="예제를 초기화할까요?"
        description="이 브라우저에서 변경한 회원, 게시글, 공지 홈이 모두 사라지고 처음 상태로 돌아갑니다. 이 작업은 되돌릴 수 없습니다."
        confirmLabel="초기화"
        onConfirm={reset}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
