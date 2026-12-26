import { type ComponentProps, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import usePalette from './usePalette';

interface InputProps extends ComponentProps<typeof TextInput> {
  label: string;
  error?: string;
}

/** Reusables 입력에 라벨과 오류를 연결하고 큰 글자에 맞춰 높이를 늘린다. */
export default function Input({
  label,
  error,
  onFocus,
  onBlur,
  accessibilityHint,
  style,
  className,
  ...props
}: InputProps) {
  const colors = usePalette();
  const [focused, setFocused] = useState(false);
  const borderColor = error
    ? colors.danger
    : focused
      ? colors.accent
      : colors.muted;
  const height = props.multiline ? 'min-h-[104px]' : 'min-h-[52px]';

  return (
    <View className="gap-2">
      <Text className="text-[15px] font-semibold" style={{ color: colors.ink }}>
        {label}
      </Text>
      <TextInput
        {...props}
        className={`w-full min-w-0 rounded-md px-3 py-3 text-base ${height} ${props.editable === false ? 'opacity-50' : ''} ${className ?? ''}`}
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
          {
            borderColor,
            borderWidth: focused || error ? 2 : 1,
            color: colors.ink,
            backgroundColor: colors.surface,
          },
          style,
        ]}
      />
      {error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="text-sm leading-[21px]"
          style={{ color: colors.danger }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

/** 여러 줄을 입력할 때 첫 줄부터 표시한다. */
export function Textarea(props: InputProps) {
  return <Input {...props} multiline textAlignVertical="top" />;
}
