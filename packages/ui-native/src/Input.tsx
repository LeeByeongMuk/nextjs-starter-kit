import { type ComponentProps, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import usePalette from './usePalette';

interface InputProps extends ComponentProps<typeof TextInput> {
  label: string;
  error?: string;
}

/** 라벨과 검증 메시지를 입력 필드에 연결한다. */
export default function Input({
  label,
  error,
  onFocus,
  onBlur,
  style,
  accessibilityHint,
  ...props
}: InputProps) {
  const colors = usePalette();
  const [focused, setFocused] = useState(false);
  const borderColor = error
    ? colors.danger
    : focused
      ? colors.accent
      : colors.muted;

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        accessibilityHint={error ?? accessibilityHint}
        placeholderTextColor={colors.muted}
        selectionColor={colors.accent}
        onFocus={event => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={event => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          { borderColor, color: colors.ink, backgroundColor: colors.surface },
          (focused || !!error) && styles.highlight,
          style,
        ]}
      />
      {error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.error, { color: colors.danger }]}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

/** 여러 줄을 입력할 때 첫 줄부터 표시한다. */
export function Textarea({ style, ...props }: InputProps) {
  return (
    <Input
      {...props}
      multiline
      textAlignVertical="top"
      style={[styles.textarea, style]}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: 9 },
  label: { fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 52,
    fontSize: 17,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  highlight: { borderWidth: 2, paddingHorizontal: 14, paddingVertical: 12 },
  textarea: { minHeight: 104 },
  error: { fontSize: 14, lineHeight: 21 },
});
