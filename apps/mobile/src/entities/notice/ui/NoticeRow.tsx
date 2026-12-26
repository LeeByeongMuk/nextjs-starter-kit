import type { NoticeSummary } from '@frontend-kit/core/notices';
import { usePalette } from '@frontend-kit/ui-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { formatNoticeDate } from '../lib/formatNoticeDate';

interface NoticeRowProps {
  item: NoticeSummary;
  onOpen: (id: string) => void;
}

/** 공지 목록과 공지 홈에서 사용하는 상세 링크다. */
export default function NoticeRow({ item, onOpen }: NoticeRowProps) {
  const colors = usePalette();
  const [focused, setFocused] = useState(false);
  const date = formatNoticeDate(item.updatedAt);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={item.title}
      accessibilityHint={date + '한 공지 열기'}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => onOpen(item.id)}
      style={({ pressed }) => [
        styles.row,
        { borderTopColor: colors.line },
        (pressed || focused) && { backgroundColor: colors.accentSoft },
      ]}
    >
      <Text style={[styles.title, { color: colors.accent }]}>{item.title}</Text>
      <Text style={[styles.date, { color: colors.muted }]}>{date}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: 1, minHeight: 72, paddingVertical: 16, gap: 6 },
  title: { fontSize: 18, lineHeight: 26, fontWeight: '600' },
  date: { fontSize: 15, lineHeight: 22 },
});
