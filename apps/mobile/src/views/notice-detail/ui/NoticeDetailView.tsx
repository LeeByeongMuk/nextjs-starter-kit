import { formatNoticeDate, NoticeFeedback, useNotice } from '@entities/notice';
import { Button, usePalette } from '@frontend-kit/ui-native';
import Screen from '@shared/ui/Screen';
import { StyleSheet, Text, View } from 'react-native';

interface NoticeDetailViewProps {
  id: string | string[];
  onList: () => void;
}

/** 공지 본문을 서식이나 링크로 해석하지 않고 선택 가능한 텍스트로 표시한다. */
export default function NoticeDetailView({
  id,
  onList,
}: NoticeDetailViewProps) {
  const colors = usePalette();
  const { state, refresh } = useNotice(id);
  if (state.status !== 'ready')
    return (
      <NoticeFeedback
        status={state.status}
        action="공지 목록으로"
        onBack={onList}
        onRetry={refresh}
      />
    );
  const { title, updatedAt, body } = state.data;
  return (
    <Screen headerShown>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.ink }]}
      >
        {title}
      </Text>
      <View style={[styles.toolbar, { borderColor: colors.line }]}>
        <Text style={[styles.date, { color: colors.muted }]}>
          {formatNoticeDate(updatedAt)}
        </Text>
        <Button variant="quiet" onPress={refresh}>
          새로고침
        </Button>
      </View>
      <Text selectable style={[styles.body, { color: colors.ink }]}>
        {body}
      </Text>
      <Button variant="secondary" onPress={onList}>
        공지 목록으로
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  date: { fontSize: 15, lineHeight: 22 },
  body: {
    fontSize: 17,
    lineHeight: 28,
    marginTop: 24,
    marginBottom: 36,
    flexGrow: 1,
  },
});
