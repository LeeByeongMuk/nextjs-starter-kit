import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';

import usePalette from './usePalette';

interface InputProps extends Omit<
  ComponentProps<typeof TextInput>,
  'error' | 'label'
> {
  label: string;
  error?: string;
}

/** 큰 글자에서도 라벨과 오류가 잘리지 않도록 입력란 밖에 표시한다. */
export default function Input({
  label,
  error,
  accessibilityHint,
  style,
  ...props
}: InputProps) {
  const colors = usePalette();

  return (
    <View style={styles.field}>
      <Text variant="titleSmall" style={{ color: colors.ink }}>
        {label}
      </Text>
      <TextInput
        {...props}
        mode="outlined"
        accessibilityLabel={label}
        accessibilityHint={error ?? accessibilityHint}
        error={!!error}
        textColor={colors.ink}
        placeholderTextColor={colors.muted}
        selectionColor={colors.accent}
        outlineColor={colors.muted}
        activeOutlineColor={colors.accent}
        theme={{ colors: { error: colors.danger } }}
        contentStyle={[styles.input, props.multiline && styles.textarea]}
        style={[{ backgroundColor: colors.surface }, style]}
      />
      {error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          variant="bodyMedium"
          style={{ color: colors.danger }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

/** 여러 줄의 소개를 입력한다. */
export function Textarea(props: InputProps) {
  return <Input {...props} multiline />;
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: { height: 'auto', minHeight: 56, fontSize: 17 },
  textarea: { minHeight: 104 },
});
