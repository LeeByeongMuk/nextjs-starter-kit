'use client';

import { Button as AntButton } from 'antd';
import type { ComponentProps } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    'min-h-12 border-0 bg-accent px-5 py-3 text-base leading-[1.7] text-inverse enabled:hover:bg-accent-hover',
  secondary:
    'min-h-11 border border-line bg-transparent px-5 py-2 text-sm text-ink enabled:hover:border-accent enabled:hover:text-accent',
  danger:
    'min-h-11 border-0 bg-danger px-5 py-2 text-sm text-inverse enabled:hover:bg-danger/90',
};

/** HTML의 동작과 Ant Design의 표시 유형을 독립적으로 적용한다. */
export default function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  color,
  style,
  ...props
}: ButtonProps) {
  return (
    <AntButton
      {...props}
      htmlType={type}
      type={variant === 'secondary' ? 'default' : 'primary'}
      danger={variant === 'danger'}
      style={color ? { color, ...style } : style}
      className={`h-auto rounded font-semibold shadow-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60 ${variants[variant]} ${className}`}
    />
  );
}
