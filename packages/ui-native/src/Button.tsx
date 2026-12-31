import { type ComponentProps, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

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

/** 처리 중에는 중복 입력을 막고 원래 동작의 이름을 유지한다. */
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
  const foreground =
    variant === 'quiet' || variant === 'secondary'
      ? colors.accent
      : colors.inverse;
  const background = {
    primary: colors.accent,
    secondary: colors.accentSoft,
    danger: colors.danger,
    quiet: 'transparent',
  };

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={children}
      accessibilityState={{ disabled: blocked, busy }}
      disabled={blocked}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button,
        variant === 'quiet' && styles.quiet,
        {
          backgroundColor: background[variant],
          borderColor: focused ? colors.ink : 'transparent',
          opacity: blocked ? 0.55 : pressed ? 0.75 : 1,
        },
      ]}
    >
      {busy ? (
        <Spinner color={foreground} label={children} />
      ) : (
        <Text style={[styles.label, { color: foreground }]}>{children}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 2,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quiet: { paddingHorizontal: 6, minHeight: 48 },
  label: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
