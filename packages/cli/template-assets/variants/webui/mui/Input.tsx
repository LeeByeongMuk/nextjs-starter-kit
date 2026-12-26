import InputBase from '@mui/material/InputBase';
import type { ComponentProps } from 'react';

/** 라벨·검증 상태는 소비자가 연결하며 네이티브 입력 속성과 ref를 전달한다. */
export default function Input({
  ref,
  className = '',
  type,
  disabled,
  readOnly,
  ...props
}: ComponentProps<'input'>) {
  return (
    <InputBase
      inputRef={ref}
      fullWidth
      type={type}
      disabled={disabled}
      readOnly={readOnly}
      className="flex"
      slotProps={{
        input: {
          ...props,
          className: `box-border block h-auto min-h-12 w-full rounded border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted placeholder:opacity-100 focus-visible:border-accent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent aria-invalid:border-danger ${className}`,
        },
      }}
    />
  );
}
