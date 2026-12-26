import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import usePalette from './usePalette';

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** 라벨까지 하나의 선택 영역으로 제공한다. */
export default function Checkbox({ label, checked, onChange }: CheckboxProps) {
  const colors = usePalette();
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.control,
        {
          backgroundColor: pressed ? colors.accentSoft : 'transparent',
          borderColor: focused ? colors.accent : 'transparent',
        },
      ]}
    >
      <View
        style={[
          styles.box,
          {
            backgroundColor: checked ? colors.accent : colors.surface,
            borderColor: checked ? colors.accent : colors.muted,
          },
        ]}
      >
        {checked && (
          <View style={[styles.check, { borderColor: colors.inverse }]} />
        )}
      </View>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 12,
    padding: 6,
    marginHorizontal: -8,
    borderRadius: 8,
    borderWidth: 2,
  },
  box: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1.5,
  },
  check: {
    width: 7,
    height: 12,
    marginBottom: 3,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
  label: { flex: 1, fontSize: 16 },
});
