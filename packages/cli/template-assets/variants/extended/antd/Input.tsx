'use client';

import { Input as AntInput, type InputRef } from 'antd';
import { type ComponentProps, useImperativeHandle, useRef } from 'react';

/** React Hook Form의 초점과 선택 동작에 실제 입력 요소를 제공한다. */
export default function Input({
  className = '',
  ref,
  size,
  ...props
}: ComponentProps<'input'>) {
  const handle = useRef<InputRef>(null);
  useImperativeHandle(ref, () => {
    const input = handle.current?.input;
    if (!input) throw new Error('입력 요소를 찾을 수 없습니다.');
    return input;
  }, []);
  return (
    <AntInput
      {...props}
      ref={handle}
      htmlSize={size}
      className={`block min-h-12 w-full rounded border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-muted hover:border-accent focus:border-accent focus:shadow-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent aria-invalid:border-danger ${className}`}
    />
  );
}
