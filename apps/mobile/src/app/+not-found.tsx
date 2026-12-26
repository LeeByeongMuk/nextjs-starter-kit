import Notice from '@shared/ui/Notice';
import { useRouter } from 'expo-router';

export default function NotFoundRoute() {
  const router = useRouter();

  return (
    <Notice
      title="화면을 찾을 수 없습니다"
      message="주소를 확인하거나 편집 화면으로 이동해 주세요."
      action="편집 화면으로"
      onPress={() => router.dismissTo('/')}
    />
  );
}
