import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';

import usePalette from './usePalette';

interface ToastProps {
  message: string;
  onDismiss: () => void;
}

/** 별도 조작이 필요 없는 완료 알림을 읽어 주고 잠시 뒤 닫는다. */
export default function Toast({ message, onDismiss }: ToastProps) {
  const colors = usePalette();

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
    const timeout = setTimeout(onDismiss, 3500);
    return () => clearTimeout(timeout);
  }, [message, onDismiss]);

  return (
    <Text
      accessibilityRole="alert"
      style={[
        styles.toast,
        { color: colors.paper, backgroundColor: colors.ink },
      ]}
    >
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  toast: {
    alignSelf: 'center',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    fontSize: 15,
    lineHeight: 22,
  },
});
