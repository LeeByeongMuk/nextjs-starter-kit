import { ActivityIndicator } from 'react-native';

import usePalette from './usePalette';

interface SpinnerProps {
  label?: string;
  color?: string;
}

/** 대기 중인 작업의 이름을 스크린 리더에 전달한다. */
export default function Spinner({
  label = '불러오는 중',
  color,
}: SpinnerProps) {
  const colors = usePalette();

  return (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      color={color ?? colors.accent}
    />
  );
}
