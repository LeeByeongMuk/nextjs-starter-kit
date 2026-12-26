import { NoticeFeedback, NoticeRow, useBoard } from '@entities/notice';
import {
  type BlockProps,
  boardSpec,
  defaultBoard,
} from '@frontend-kit/core/board';
import type { NoticeSummary } from '@frontend-kit/core/notices';
import { Button, usePalette } from '@frontend-kit/ui-native';
import type { Spec } from '@json-render/core';
import {
  type ComponentRegistry,
  type ComponentRenderProps,
  JSONUIProvider,
  Renderer,
} from '@json-render/react-native';
import Screen from '@shared/ui/Screen';
import { createContext, useContext } from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface BoardViewProps {
  onHome: () => void;
  onList: () => void;
  onOpen: (id: string) => void;
}

const Navigation = createContext<BoardViewProps | null>(null);

function useBoardNavigation() {
  const value = useContext(Navigation);
  if (!value) throw new Error('공지 홈 경로가 필요합니다.');
  return value;
}

function Board({ element, children }: ComponentRenderProps<{ title: string }>) {
  const colors = usePalette();
  return (
    <View style={styles.board}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.ink }]}
      >
        {element.props.title}
      </Text>
      {children}
    </View>
  );
}

function Message({
  element,
}: ComponentRenderProps<BlockProps<'banner'> | BlockProps<'text'>>) {
  const colors = usePalette();
  const block = element.props;
  const accent = block.kind === 'banner' && block.tone === 'accent';
  return (
    <View
      style={accent && [styles.banner, { backgroundColor: colors.accentSoft }]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: colors.ink }]}
      >
        {block.heading}
      </Text>
      <Text style={[styles.body, { color: colors.ink }]}>{block.body}</Text>
    </View>
  );
}

function Notices({
  element,
}: ComponentRenderProps<BlockProps<'notices'> & { items: NoticeSummary[] }>) {
  const { onOpen } = useBoardNavigation();
  const colors = usePalette();
  const { heading, items } = element.props;
  return (
    <View>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: colors.ink }]}
      >
        {heading}
      </Text>
      {items.length ? (
        items.map(item => (
          <NoticeRow key={item.id} item={item} onOpen={onOpen} />
        ))
      ) : (
        <Text style={[styles.body, { color: colors.muted }]}>
          아직 공개된 공지가 없습니다.
        </Text>
      )}
    </View>
  );
}

function Destination({ element }: ComponentRenderProps<BlockProps<'link'>>) {
  const { onHome, onList } = useBoardNavigation();
  const { destination, label } = element.props;
  return (
    <Button onPress={destination === 'home' ? onHome : onList}>{label}</Button>
  );
}

const registry = {
  board: Board,
  banner: Message,
  text: Message,
  notices: Notices,
  link: Destination,
} satisfies ComponentRegistry;

/** 게시한 구성의 네 가지 요소만 네이티브 화면에 연결한다. */
export default function BoardView(navigation: BoardViewProps) {
  const colors = usePalette();
  const { state, refresh } = useBoard();
  if (state.status !== 'ready' && state.status !== 'unconfigured') {
    return (
      <NoticeFeedback
        status={state.status}
        action="공지 목록"
        onBack={navigation.onList}
        onRetry={refresh}
      />
    );
  }
  const preview = state.status === 'unconfigured';
  const spec: Spec = boardSpec(
    state.status === 'ready'
      ? state.data
      : { ...defaultBoard, notices: { page: 1, total: 0, items: [] } }
  );
  return (
    <Screen headerShown>
      <View style={styles.board}>
        {preview && (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.body, { color: colors.muted }]}
          >
            기본 구성 미리보기입니다. 공지 서버를 연결하면 게시된 내용이
            표시됩니다.
          </Text>
        )}
        <Navigation.Provider value={navigation}>
          <JSONUIProvider registry={registry}>
            <Renderer spec={spec} registry={registry} includeStandard={false} />
          </JSONUIProvider>
        </Navigation.Provider>
        {!preview && (
          <Button variant="quiet" onPress={refresh}>
            새로고침
          </Button>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  board: { gap: 24 },
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  banner: { borderRadius: 14, padding: 20 },
  heading: { fontSize: 21, fontWeight: '600', marginBottom: 10 },
  body: { fontSize: 17, lineHeight: 28 },
});
