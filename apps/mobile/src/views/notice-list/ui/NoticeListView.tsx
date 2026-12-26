import { NoticeFeedback, NoticeRow, useNoticeList } from '@entities/notice';
import { noticePageCount } from '@frontend-kit/core/notices';
import { Button, usePalette } from '@frontend-kit/ui-native';
import Screen from '@shared/ui/Screen';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

interface NoticeListViewProps {
  page?: string | string[];
  onPage: (page: number) => void;
  onOpen: (id: string) => void;
  onHome: () => void;
}

/** 페이지와 목록의 항목을 함께 표시하고 상세로 이동한다. */
export default function NoticeListView({
  page,
  onPage,
  onOpen,
  onHome,
}: NoticeListViewProps) {
  const colors = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const { state, refresh } = useNoticeList(page);
  if (state.status !== 'ready') {
    const reset =
      state.status === 'invalid-link' ||
      (state.status === 'not-found' && page !== undefined && page !== '1');
    return (
      <NoticeFeedback
        status={state.status}
        action={reset ? '첫 페이지 보기' : '편집 화면으로'}
        onBack={reset ? () => onPage(1) : onHome}
        onRetry={refresh}
      />
    );
  }
  const { items, total, page: current } = state.data;
  const pages = noticePageCount(total);
  return (
    <Screen key={current} headerShown>
      <View style={styles.toolbar}>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.count, { color: colors.ink }]}
        >
          전체 {total}건
        </Text>
        <Button variant="quiet" onPress={refresh}>
          새로고침
        </Button>
      </View>
      {items.length ? (
        items.map(item => (
          <NoticeRow key={item.id} item={item} onOpen={onOpen} />
        ))
      ) : (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.empty, { color: colors.muted }]}
        >
          아직 공개된 공지가 없습니다.
        </Text>
      )}
      {pages > 1 && (
        <View style={[styles.pagination, { borderColor: colors.line }]}>
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.page, { color: colors.muted }]}
          >
            {current} / {pages} 페이지
          </Text>
          <View
            style={width / fontScale < 340 ? styles.stacked : styles.actions}
          >
            <View style={styles.control}>
              <Button
                variant="secondary"
                disabled={current === 1}
                onPress={() => onPage(current - 1)}
              >
                이전 페이지
              </Button>
            </View>
            <View style={styles.control}>
              <Button
                variant="secondary"
                disabled={current === pages}
                onPress={() => onPage(current + 1)}
              >
                다음 페이지
              </Button>
            </View>
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  count: { fontSize: 17, fontWeight: '600' },
  empty: {
    fontSize: 17,
    lineHeight: 26,
    paddingVertical: 48,
    textAlign: 'center',
  },
  pagination: { borderTopWidth: 1, paddingTop: 20, gap: 12 },
  page: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 12 },
  stacked: { gap: 12 },
  control: { flexGrow: 1, flexShrink: 1 },
});
