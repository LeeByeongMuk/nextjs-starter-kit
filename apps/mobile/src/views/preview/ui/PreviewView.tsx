import { useProjectPreview } from '@features/project-preview';
import { Button, usePalette } from '@frontend-kit/ui-native';
import Screen from '@shared/ui/Screen';
import { Image, StyleSheet, Text, View } from 'react-native';

interface PreviewViewProps {
  onEdit: () => void;
}

/** 검증이 끝난 내용만 새 서비스의 첫 화면에 표시한다. */
export default function PreviewView({ onEdit }: PreviewViewProps) {
  const { project } = useProjectPreview();
  const colors = usePalette();

  return (
    <Screen headerShown>
      <View style={styles.content}>
        <Image
          source={require('@shared/assets/icon.png')}
          accessible={false}
          style={styles.icon}
        />
        <Text
          accessibilityRole="header"
          style={[styles.name, { color: colors.ink }]}
        >
          {project.name}
        </Text>
        {project.showDescription && !!project.description && (
          <Text style={[styles.description, { color: colors.muted }]}>
            {project.description}
          </Text>
        )}
      </View>
      <Button variant="secondary" onPress={onEdit}>
        다시 편집
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
    gap: 16,
  },
  icon: { width: 84, height: 84, borderRadius: 20, marginBottom: 12 },
  name: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  description: { fontSize: 17, lineHeight: 27, textAlign: 'center' },
});
