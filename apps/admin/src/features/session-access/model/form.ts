import { z } from 'zod';

const required = '비밀번호를 입력해 주세요.';
export const SignInFormSchema = z.object({
  password: z.string(required).regex(/\S/, required),
});
export type SignInFormInput = z.input<typeof SignInFormSchema>;
export const SIGN_IN_DEFAULT_VALUES: SignInFormInput = { password: '' };
