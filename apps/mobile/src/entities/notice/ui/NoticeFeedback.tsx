import { Button, Spinner, usePalette } from '@frontend-kit/ui-native';
import Screen from '@shared/ui/Screen';
import { StyleSheet, Text, View } from 'react-native';

import type { NoticeStatus } from '../model/useNotice';

interface NoticeFeedbackProps {
  status: NoticeStatus;
  action: string;
  onBack: () => void;
  onRetry: () => void;
}

const messages = {
  'invalid-link': [
    '공지 주소가 올바르지 않습니다',
    '주소를 확인하고 목록에서 공지를 선택해 주세요.',
  ],
  unconfigured: [
    '공지 서버가 설정되지 않았습니다',
    'EXPO_PUBLIC_NOTICE_API_URL에 공개 공지 서버 주소를 설정하고 앱을 다시 시작해 주세요.',
  ],
  'not-found': [
    '공지를 찾을 수 없습니다',
    '삭제되었거나 더 이상 공개되지 않는 공지일 수 있습니다.',
  ],
  failed: [
    '공지를 불러오지 못했습니다',
    '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
  ],
  timeout: ['서버 응답이 늦어지고 있습니다', '잠시 후 다시 시도해 주세요.'],
  'invalid-response': [
    '공지 내용을 확인할 수 없습니다',
    '서버에서 올바른 공지 데이터를 받지 못했습니다. 잠시 후 다시 시도해 주세요.',
  ],
};

/** 요청 상태에 맞는 복구 동작을 제공하고 원본 오류와 서버 주소를 노출하지 않는다. */
export default function NoticeFeedback({
  status,
  action,
  onBack,
  onRetry,
}: NoticeFeedbackProps) {
  const colors = usePalette();
  if (status === 'loading')
    return (
      <Screen headerShown>
        <View style={styles.container}>
          <Spinner label="공지를 불러오는 중" />
        </View>
      </Screen>
    );
  const [title, message] = messages[status];
  const retry = ['failed', 'timeout', 'invalid-response'].includes(status);
  return (
    <Screen headerShown>
      <View style={styles.container}>
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[styles.title, { color: colors.ink }]}
        >
          {title}
        </Text>
        <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>
        {retry && <Button onPress={onRetry}>다시 시도</Button>}
        <Button variant={retry ? 'quiet' : 'secondary'} onPress={onBack}>
          {action}
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', gap: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  message: { fontSize: 16, lineHeight: 25, marginBottom: 8 },
});
