import { type Member, saveMember } from '@entities/member';
import { Button, Dialog, toast } from '@frontend-kit/ui';
import { FormProvider } from 'react-hook-form';

import type { MemberFormInput } from '../model/form';
import useMemberForm from '../model/useMemberForm';
import MemberForm from './MemberForm';

interface MemberDialogProps {
  open: boolean;
  creating: boolean;
  member?: Member;
  onClose: () => void;
  onSaved: (members: Member[]) => void;
}

/** 회원 정보 저장이 실패해도 대화상자에 입력값을 남겨 재시도할 수 있게 한다. */
export function MemberDialog({
  open,
  creating,
  member,
  onClose,
  onSaved,
}: MemberDialogProps) {
  const methods = useMemberForm(open, member);
  const missing = !creating && !member;

  const handleSave = (fields: MemberFormInput) => {
    toast.dismiss();
    let next;
    try {
      next = saveMember(fields, member);
    } catch {
      methods.setError('root', {
        message:
          '저장하지 못했습니다. 브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요.',
      });
      return;
    }
    if (next.status === 'stale') {
      methods.setError('root', {
        message:
          '다른 탭에서 회원 정보가 바뀌었습니다. 새로고침한 뒤 다시 확인해 주세요.',
      });
      return;
    }
    if (next.status === 'duplicate') {
      methods.setError(
        'email',
        { message: '이미 등록된 이메일입니다. 다른 이메일을 입력해 주세요.' },
        { shouldFocus: true }
      );
      return;
    }
    onSaved(next.members);
    toast.success(
      creating ? '회원을 등록했습니다.' : '회원 정보를 저장했습니다.'
    );
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        missing
          ? '회원을 찾을 수 없습니다'
          : creating
            ? '회원 등록'
            : '회원 상세'
      }
      description={
        missing
          ? '목록에서 회원을 다시 선택해 주세요.'
          : creating
            ? '가상 회원 정보를 입력하세요. 이 브라우저에만 저장됩니다.'
            : `회원 번호 ${member?.id} · 가입일 ${member?.joinedAt}`
      }
    >
      {missing ? (
        <div className="mt-6 flex justify-end">
          <Button onClick={onClose}>목록으로 돌아가기</Button>
        </div>
      ) : (
        <FormProvider {...methods}>
          <MemberForm
            creating={creating}
            onSave={handleSave}
            onClose={onClose}
          />
        </FormProvider>
      )}
    </Dialog>
  );
}
