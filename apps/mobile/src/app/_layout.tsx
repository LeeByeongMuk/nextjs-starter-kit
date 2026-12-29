import { ProjectProvider } from '@features/project-preview';
import { usePalette } from '@frontend-kit/ui-native';
import Loading from '@shared/ui/Loading';
import Notice from '@shared/ui/Notice';
import { type ErrorBoundaryProps, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Suspense } from 'react';

export const unstable_settings = {
  anchor: 'index',
  screenErrorBoundary: ErrorBoundary,
};

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Notice
      title="화면을 불러오지 못했습니다"
      message="잠시 후 다시 시도해 주세요."
      action="다시 시도"
      onPress={retry}
    />
  );
}

export default function RootLayout() {
  const colors = usePalette();

  return (
    <ProjectProvider>
      <StatusBar style="auto" />
      <Suspense fallback={<Loading />}>
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: colors.paper },
            headerStyle: { backgroundColor: colors.paper },
            headerTintColor: colors.ink,
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen
            name="index"
            options={{ headerShown: false, title: '편집' }}
          />
          <Stack.Screen
            name="preview"
            options={{ title: '미리보기', headerBackTitle: '편집' }}
          />
          <Stack.Screen
            name="board"
            options={{ title: '공지 홈', headerBackTitle: '편집' }}
          />
          <Stack.Screen
            name="notices/index"
            options={{ title: '공지사항', headerBackTitle: '편집' }}
          />
          <Stack.Screen
            name="notices/[id]"
            options={{
              title: '공지 상세',
              headerBackButtonDisplayMode: 'minimal',
            }}
          />
          <Stack.Screen name="+not-found" options={{ headerShown: false }} />
        </Stack>
      </Suspense>
    </ProjectProvider>
  );
}
