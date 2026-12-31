import { Skeleton, Spinner } from '@frontend-kit/ui-native';
import { StyleSheet, View } from 'react-native';

import Screen from './Screen';

export default function Loading() {
  return (
    <Screen>
      <View style={styles.content}>
        <Skeleton width="60%" height={36} />
        <Skeleton />
        <Skeleton width="80%" />
        <Spinner label="화면을 불러오는 중" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingVertical: 16 },
});
