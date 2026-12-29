import { Slot } from '@radix-ui/react-slot';
import type { ComponentProps } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  asChild?: boolean;
}

const variants = {
  primary: {
    name: 'default',
    style:
      'min-h-12 bg-primary px-5 py-3 text-primary-foreground enabled:hover:bg-accent-hover',
  },
  secondary: {
    name: 'outline',
    style:
      'min-h-11 border border-input px-5 py-2 text-sm enabled:hover:border-primary enabled:hover:text-primary',
  },
  danger: {
    name: 'destructive',
    style:
      'min-h-11 bg-destructive px-5 py-2 text-sm text-inverse enabled:hover:bg-destructive/90',
  },
};

/** 기본 동작은 type="button"이며 네이티브 버튼 속성과 ref를 전달한다. */
export default function Button({
  variant = 'primary',
  asChild = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      {...props}
      type={asChild ? undefined : type}
      data-slot="button"
      data-variant={variants[variant].name}
      data-size="default"
      className={`inline-flex items-center justify-center gap-2 rounded font-semibold disabled:cursor-wait disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0 ${variants[variant].style} ${className}`}
    />
  );
}
