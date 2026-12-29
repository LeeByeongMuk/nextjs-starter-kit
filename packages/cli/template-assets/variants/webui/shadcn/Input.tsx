import type { ComponentProps } from 'react';

/** 라벨·검증 상태는 소비자가 연결하며 네이티브 입력 속성과 ref를 전달한다. */
export default function Input({
  className = '',
  type,
  ...props
}: ComponentProps<'input'>) {
  return (
    <input
      {...props}
      type={type}
      data-slot="input"
      className={`block min-h-12 w-full min-w-0 rounded border border-input bg-surface px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive ${className}`}
    />
  );
}
