import { usePalette } from '@frontend-kit/ui-native';
import type { PropsWithChildren, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ScreenProps extends PropsWithChildren {
  headerShown?: boolean;
  wide?: boolean;
  footer?: ReactNode;
}

/** 네이티브 헤더와 안전 영역의 상단 여백이 겹치지 않게 한다. */
export default function Screen({
  children,
  headerShown = false,
  wide = false,
  footer,
}: ScreenProps) {
  const colors = usePalette();

  return (
    <SafeAreaView
      edges={headerShown ? ['bottom', 'left', 'right'] : undefined}
      style={[styles.fill, { backgroundColor: colors.paper }]}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === 'ios' ? 'interactive' : 'on-drag'
          }
        >
          <View style={[styles.content, wide && styles.wide]}>{children}</View>
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { width: '100%', maxWidth: 600, flexGrow: 1, padding: 24 },
  wide: { maxWidth: 960, justifyContent: 'center' },
  footer: { paddingHorizontal: 24, paddingBottom: 12 },
});
