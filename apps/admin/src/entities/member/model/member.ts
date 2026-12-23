import { readCollection, saveCollection } from '@shared/lib/collection';
import { z } from 'zod';

import { samples } from './samples';

const role = z.enum(['admin', 'editor', 'member'], '역할을 선택해 주세요.');
const status = z.enum(
  ['active', 'pending', 'suspended'],
  '상태를 선택해 주세요.'
);

/** 목록과 편집 화면에 사용하는 회원 역할 */
export const roleLabels = {
  admin: '관리자',
  editor: '편집자',
  member: '일반 회원',
};

/** 실제 계정 권한과 무관한 예제 회원 상태 */
export const statusLabels = {
  active: '활성',
  pending: '대기',
  suspended: '정지',
};

/** 회원 정보 중 등록과 수정이 가능한 필드 */
export const MemberFieldsSchema = z.object({
  name: z
    .string('이름을 입력해 주세요.')
    .regex(/\S/, '이름을 입력해 주세요.')
    .refine(value => value.length <= 30, '이름은 30자 이내로 입력해 주세요.'),
  email: z
    .string('이메일을 입력해 주세요.')
    .regex(/\S/, '이메일을 입력해 주세요.')
    .pipe(z.email('이메일 형식을 확인해 주세요.')),
  role,
  status,
});

/** 상세 조회와 저장소가 공유하는 회원 레코드 */
export const MemberSchema = MemberFieldsSchema.extend({
  id: z
    .string()
    .regex(/^[1-9]\d*$/)
    .refine(value => Number.isSafeInteger(Number(value))),
  joinedAt: z.iso.date(),
});

/** 회원 목록과 상세 화면이 공유하는 가상 회원 */
export type Member = z.infer<typeof MemberSchema>;

const MembersSchema = z
  .array(MemberSchema)
  .refine(
    members =>
      new Set(members.map(member => member.id)).size === members.length &&
      new Set(members.map(member => member.email.toLowerCase())).size ===
        members.length
  );

/** 브라우저에 저장된 회원을 읽고 첫 방문에는 예제 명단을 제공한다. */
export function readMembers() {
  return readCollection('members', MembersSchema, samples);
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 다른 탭에서 바꾼 정보나 초기화 후 재사용한 ID에 덮어쓰지 않는다. */
export function saveMember(
  fields: z.infer<typeof MemberFieldsSchema>,
  original?: Member
) {
  const members = readMembers();
  const id = original?.id;
  if (original) {
    const latest = members.find(member => member.id === id);
    if (
      !latest ||
      latest.name !== original.name ||
      latest.email !== original.email ||
      latest.role !== original.role ||
      latest.status !== original.status ||
      latest.joinedAt !== original.joinedAt
    )
      return { status: 'stale' } as const;
  }
  if (
    members.some(
      member =>
        member.id !== id &&
        member.email.toLowerCase() === fields.email.toLowerCase()
    )
  )
    return { status: 'duplicate' } as const;
  const next = id
    ? members.map(member =>
        member.id === id ? { ...member, ...fields } : member
      )
    : [
        {
          ...fields,
          id: String(
            members.reduce(
              (max, member) => Math.max(max, Number(member.id)),
              0
            ) + 1
          ),
          joinedAt: today(),
        },
        ...members,
      ];
  const checked = MembersSchema.parse(next);
  saveCollection('members', checked);
  return { status: 'saved', members: checked } as const;
}
