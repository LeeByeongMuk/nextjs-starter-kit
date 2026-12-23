import { deletePost, type Post } from '@entities/post';
import { Button, ConfirmDialog, toast } from '@frontend-kit/ui';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';

interface DeletePostButtonProps {
  post: Post;
  onDeleted: (remaining: Post[]) => void;
}

/** 삭제에 실패하면 상세 창에 오류를 남겨 다시 시도할 수 있게 한다. */
export default function DeletePostButton({
  post,
  onDeleted,
}: DeletePostButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);

  function handleDelete() {
    setConfirming(false);
    toast.dismiss();
    let remaining: Post[];
    try {
      remaining = deletePost(post);
    } catch {
      setFailed(true);
      return;
    }
    onDeleted(remaining);
    toast.success('게시글을 삭제했습니다.');
  }

  return (
    <div>
      {failed && (
        <p role="alert" className="mb-2 text-sm text-danger">
          게시글을 삭제하지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.
        </p>
      )}
      <Button
        variant="secondary"
        className="inline-flex items-center gap-1.5 text-danger max-sm:px-2.5"
        onClick={() => setConfirming(true)}
      >
        <Trash2 aria-hidden size={16} />
        삭제
      </Button>
      <ConfirmDialog
        open={confirming}
        title="게시글을 삭제할까요?"
        description={`‘${post.title}’ 글을 삭제하면 복구할 수 없습니다.`}
        confirmLabel="삭제"
        onCancel={() => setConfirming(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
