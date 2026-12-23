import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  SIGN_IN_DEFAULT_VALUES,
  type SignInFormInput,
  SignInFormSchema,
} from './form';

export function useSignInForm() {
  return useForm<SignInFormInput>({
    defaultValues: SIGN_IN_DEFAULT_VALUES,
    resolver: zodResolver(SignInFormSchema),
  });
}
