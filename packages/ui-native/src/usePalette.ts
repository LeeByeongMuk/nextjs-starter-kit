import { palette } from '@frontend-kit/tokens';
import { useColorScheme } from 'react-native';

/** 시스템 테마가 정해지지 않은 경우에는 밝은 팔레트를 사용한다. */
export default function usePalette() {
  return palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
