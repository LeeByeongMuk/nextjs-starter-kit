import { StyleSheet, View, type ViewStyle } from 'react-native';

import usePalette from './usePalette';

interface SkeletonProps {
  width?: ViewStyle['width'];
  height?: number;
}

/** 불러올 콘텐츠 자리를 확보하고 보조 기술의 탐색에서는 제외한다. */
export default function Skeleton({
  width = '100%',
  height = 20,
}: SkeletonProps) {
  const colors = usePalette();

  return (
    <View
      accessible={false}
      style={[
        styles.block,
        { width, height, backgroundColor: colors.skeleton },
      ]}
    />
  );
}

const styles = StyleSheet.create({ block: { borderRadius: 8 } });
