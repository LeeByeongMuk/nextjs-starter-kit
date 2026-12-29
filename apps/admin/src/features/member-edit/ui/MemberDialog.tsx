import { type Member, memberApi, saveMember } from '@entities/member';
import { Button, Dialog, toast } from '@frontend-kit/ui';
import { AdminApiError, isApiMode, useReadOnly } from '@shared/api/admin';
import { useRequest } from '@shared/api/useRequest';
import { useRef } from 'react';
import { FormProvider } from 'react-hook-form';

import type { MemberFormInput } from '../model/form';
import useMemberForm from '../model/useMemberForm';
import MemberForm, { MemberDetails } from './MemberForm';

interface MemberDialogProps {
  open: boolean;
  creating: boolean;
  member?: Member;
  onClose: () => void;
  onSaved: (id: string, members?: Member[]) => void;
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

  const requestId = useRef<string | undefined>(undefined);
  const run = useRequest();
  const server = isApiMode();
  const readOnly = useReadOnly();

  function duplicate() {
    methods.setError(
      'email',
      { message: '이미 등록된 이메일입니다. 다른 이메일을 입력해 주세요.' },
      { shouldFocus: true }
    );
  }

  function stale() {
    methods.setError('root', {
      message: server
        ? '회원 정보가 변경되었습니다. 창을 닫고 다시 열어 최신 정보를 확인해 주세요.'
        : '다른 탭에서 회원 정보가 바뀌었습니다. 새로고침한 뒤 다시 확인해 주세요.',
    });
  }

  function handleSave(fields: MemberFormInput) {
    toast.dismiss();
    return run(
      async () => {
        if (!server) return saveMember(fields, member);
        if (creating) requestId.current ??= crypto.randomUUID();
        const { id } = await memberApi.save(fields, member, requestId.current);
        return { status: 'saved', id, members: undefined } as const;
      },
      next => {
        if (next.status === 'stale') return stale();
        if (next.status === 'duplicate') return duplicate();
        onSaved(next.id, next.members);
        toast.success(
          creating ? '회원을 등록했습니다.' : '회원 정보를 저장했습니다.'
        );
        onClose();
      },
      error => {
        if (error instanceof AdminApiError) {
          if (error.code === 'duplicate') return duplicate();
          if (error.code === 'stale' || error.status === 404) return stale();
        }
        methods.setError('root', {
          message: server
            ? '저장하지 못했습니다. 서버 연결을 확인한 뒤 다시 시도해 주세요.'
            : '저장하지 못했습니다. 브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요.',
        });
      }
    );
  }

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
            ? server
              ? '가상 회원 정보를 입력하세요. 서버를 다시 시작하면 변경 사항이 사라집니다.'
              : '가상 회원 정보를 입력하세요. 이 브라우저에만 저장됩니다.'
            : `회원 번호 ${member?.id} · 가입일 ${member?.joinedAt}`
      }
    >
      {missing ? (
        <div className="mt-6 flex justify-end">
          <Button onClick={onClose}>목록으로 돌아가기</Button>
        </div>
      ) : readOnly && member ? (
        <MemberDetails member={member} onClose={onClose} />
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
