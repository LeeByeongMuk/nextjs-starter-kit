import type { Member } from '@entities/member';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import {
  MEMBER_DEFAULT_VALUES,
  type MemberFormInput,
  MemberFormSchema,
} from './form';

/** 열 때마다 현재 선택한 회원의 값으로 입력과 오류를 초기화한다. */
export default function useMemberForm(open: boolean, member?: Member) {
  const methods = useForm<MemberFormInput>({
    defaultValues: MEMBER_DEFAULT_VALUES,
    resolver: zodResolver(MemberFormSchema),
  });
  const { reset } = methods;
  useEffect(() => {
    if (open)
      reset(member ? MemberFormSchema.parse(member) : MEMBER_DEFAULT_VALUES);
  }, [member, open, reset]);
  return methods;
}
