import { Button, usePalette } from '@frontend-kit/ui-native';
import { StyleSheet, Text, View } from 'react-native';

import Screen from './Screen';

interface NoticeProps {
  title: string;
  message: string;
  action: string;
  onPress: () => void;
}

/** 원본 오류와 경로를 노출하지 않고 다음 동작을 안내한다. */
export default function Notice({
  title,
  message,
  action,
  onPress,
}: NoticeProps) {
  const colors = usePalette();

  return (
    <Screen>
      <View style={styles.notice}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.ink }]}
        >
          {title}
        </Text>
        <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>
        <Button onPress={onPress}>{action}</Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { flexGrow: 1, justifyContent: 'center', gap: 16 },
  title: { fontWeight: '700', fontSize: 24 },
  message: { fontSize: 16, lineHeight: 24, marginBottom: 12 },
});
