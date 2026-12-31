import { type ComponentRef, useRef } from 'react';
import {
  AccessibilityInfo,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import Button from './Button';
import usePalette from './usePalette';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Android 뒤로 가기와 스크린 리더의 닫기 동작은 취소로 처리한다. */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const colors = usePalette();
  const heading = useRef<ComponentRef<typeof Text>>(null);

  return (
    <Modal
      testID="confirm-dialog"
      visible={open}
      transparent
      onRequestClose={onCancel}
      onShow={() => {
        if (heading.current) {
          AccessibilityInfo.sendAccessibilityEvent?.(heading.current, 'focus');
        }
      }}
    >
      <View style={styles.overlay}>
        <View
          testID="confirm-panel"
          accessibilityViewIsModal
          onAccessibilityEscape={onCancel}
          style={[styles.dialog, { backgroundColor: colors.surface }]}
        >
          <ScrollView contentContainerStyle={styles.body}>
            <Text
              ref={heading}
              accessibilityRole="header"
              style={[styles.title, { color: colors.ink }]}
            >
              {title}
            </Text>
            <Text style={[styles.description, { color: colors.muted }]}>
              {description}
            </Text>
            <View style={styles.actions}>
              <Button variant="secondary" onPress={onCancel}>
                취소
              </Button>
              <Button variant="danger" onPress={onConfirm}>
                {confirmLabel}
              </Button>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 21, 22, 0.56)',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    maxHeight: '90%',
    maxWidth: 420,
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  body: { padding: 24, gap: 12 },
  title: { fontSize: 21, fontWeight: '700' },
  description: { fontSize: 16, lineHeight: 24 },
  actions: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'flex-end',
  },
});
