import { Button } from '@frontend-kit/ui';

interface Props {
  buttonText: string;
  disabled?: boolean;
}

/** 인증 폼의 제출 동작을 제공한다. */
export default function ButtonBox({ buttonText, disabled }: Props) {
  return (
    <Button
      type="submit"
      disabled={disabled}
      className="flex w-full items-center justify-center"
    >
      {buttonText}
    </Button>
  );
}
