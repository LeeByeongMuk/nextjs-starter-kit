import MuiButton from '@mui/material/Button';
import type { ComponentProps } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    'min-h-12 bg-accent px-5 py-3 text-base text-inverse enabled:hover:bg-accent-hover',
  secondary:
    'min-h-11 border border-line px-5 py-2 text-sm text-ink enabled:hover:border-accent enabled:hover:text-accent',
  danger:
    'min-h-11 bg-danger px-5 py-2 text-sm text-inverse enabled:hover:bg-danger/90',
};

/** 기본 동작은 type="button"이며 네이티브 버튼 속성과 ref를 전달한다. */
export default function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <MuiButton
      {...props}
      type={type}
      color={variant === 'danger' ? 'error' : 'primary'}
      variant={variant === 'secondary' ? 'outlined' : 'contained'}
      disableElevation
      disableRipple
      className={`min-w-0 rounded font-semibold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60 ${variants[variant]} ${className}`}
    />
  );
}
