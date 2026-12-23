import type { ComponentProps } from 'react';

/** 라벨·검증 상태는 소비자가 연결하며 네이티브 입력 속성과 ref를 전달한다. */
export default function Input({
  className = '',
  ...props
}: ComponentProps<'input'>) {
  return (
    <input
      {...props}
      className={`block min-h-12 w-full rounded border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted ${className}`}
    />
  );
}
