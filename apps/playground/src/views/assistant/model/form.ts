import { z } from 'zod';

function plainText(label: string, limit: number) {
  const required = `${label}을 입력해 주세요.`;
  return z
    .string(required)
    .regex(/\S/, required)
    .refine(
      text => text.length <= limit,
      `${label}은 ${limit}자까지 입력해 주세요.`
    )
    .refine(
      text => !/[<>]|\b(?:javascript|data)\s*:/i.test(text),
      '태그와 실행 코드를 제외하고 일반 텍스트로 입력해 주세요.'
    );
}

/** 승인과 A2UI에 전달할 공지의 텍스트만 허용한다. */
export const DraftFormSchema = z.strictObject({
  title: plainText('제목', 100).refine(
    text => !/[\r\n]/.test(text),
    '제목은 한 줄로 입력해 주세요.'
  ),
  body: plainText('본문', 20_000),
});

/** 게시나 실행 지시를 담지 않는 편집 값. */
export type DraftFormInput = z.input<typeof DraftFormSchema>;
