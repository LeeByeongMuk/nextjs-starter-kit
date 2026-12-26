import { ProjectForm } from '@features/project-preview';
import { Button, Toast, usePalette } from '@frontend-kit/ui-native';
import Screen from '@shared/ui/Screen';
import { useCallback, useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

interface HomeViewProps {
  onPreview: () => void;
  onNotices: () => void;
  onBoard: () => void;
}

/** 연결된 서버 없이 이름과 소개를 편집한다. */
export default function HomeView({
  onPreview,
  onNotices,
  onBoard,
}: HomeViewProps) {
  const colors = usePalette();
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= 760;
  const compact = !wide && height < 700;
  const [resetCount, setResetCount] = useState(0);
  const dismiss = useCallback(() => setResetCount(0), []);

  return (
    <Screen
      wide={wide}
      footer={
        resetCount > 0 && (
          <Toast
            key={resetCount}
            message="처음 상태로 돌아왔습니다."
            onDismiss={dismiss}
          />
        )
      }
    >
      <View style={wide && styles.columns}>
        <View
          style={[
            styles.intro,
            wide && styles.sidebar,
            compact && styles.compact,
          ]}
        >
          <View style={styles.navigation}>
            {!compact && (
              <Image
                source={require('@shared/assets/icon.png')}
                accessible={false}
                style={styles.icon}
              />
            )}
            <Button variant="quiet" onPress={onNotices}>
              공지사항
            </Button>
            <Button variant="quiet" onPress={onBoard}>
              공지 홈
            </Button>
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.ink }]}
          >
            첫 화면 만들기
          </Text>
          <Text style={[styles.hint, { color: colors.muted }]}>
            서비스 이름과 소개를 적어 주세요.{'\n'}
            앱을 다시 시작하면 초기화됩니다.
          </Text>
        </View>
        <View style={wide && styles.editor}>
          <ProjectForm
            onPreview={() => {
              dismiss();
              onPreview();
            }}
            onReset={() => setResetCount(count => count + 1)}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 48 },
  sidebar: { width: '36%', paddingTop: 0 },
  editor: { flex: 1 },
  intro: { paddingTop: 16, marginBottom: 36, gap: 12 },
  compact: { paddingTop: 0, marginBottom: 20, gap: 6 },
  navigation: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  icon: { width: 48, height: 48, borderRadius: 12 },
  title: { fontSize: 32, fontWeight: '700', letterSpacing: -0.8 },
  hint: { fontSize: 16, lineHeight: 25 },
});
