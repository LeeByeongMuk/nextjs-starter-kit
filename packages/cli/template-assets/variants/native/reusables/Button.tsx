import { type ComponentProps, useState } from 'react';
import { Pressable, Text } from 'react-native';

import Spinner from './Spinner';
import usePalette from './usePalette';

interface ButtonProps {
  children: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'quiet';
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  ref?: ComponentProps<typeof Pressable>['ref'];
}

const buttonVariants = {
  primary: 'min-h-[52px] rounded-md px-5',
  secondary: 'min-h-[52px] rounded-md px-5',
  danger: 'min-h-12 rounded-md px-4',
  quiet: 'min-h-12 rounded-md px-2',
};

/** Reusables의 버튼 변형에 기기 테마와 처리 중 상태를 연결한다. */
export default function Button({
  children,
  variant = 'primary',
  onPress,
  disabled = false,
  busy = false,
  ref,
}: ButtonProps) {
  const colors = usePalette();
  const [focused, setFocused] = useState(false);
  const blocked = disabled || busy;
  const background = {
    primary: colors.accent,
    secondary: colors.accentSoft,
    danger: colors.danger,
    quiet: 'transparent',
  };
  const foreground =
    variant === 'quiet' || variant === 'secondary'
      ? colors.accent
      : colors.inverse;

  return (
    <Pressable
      ref={ref}
      role="button"
      accessibilityLabel={children}
      accessibilityState={{ disabled: blocked, busy }}
      disabled={blocked}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={`shrink-0 flex-row items-center justify-center gap-2 border-2 py-3 active:opacity-75 ${buttonVariants[variant]} ${blocked ? 'opacity-50' : ''}`}
      style={{
        backgroundColor: background[variant],
        borderColor: focused ? colors.ink : 'transparent',
      }}
    >
      {busy ? (
        <Spinner color={foreground} label={children} />
      ) : (
        <Text
          className="shrink text-center text-base font-medium"
          style={{ color: foreground }}
        >
          {children}
        </Text>
      )}
    </Pressable>
  );
}
