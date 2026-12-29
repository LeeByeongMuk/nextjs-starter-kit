import { NoticeDetailView } from '@views/notice-detail';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';

/** 상세 주소로 바로 들어와도 목록을 열 수 있다. */
export default function NoticeDetailRoute() {
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id: string | string[] }>();
  function onList() {
    const state = navigation.getState();
    if (state && state.routes[state.index - 1]?.name === 'notices/index')
      router.back();
    else router.replace('/notices');
  }
  return <NoticeDetailView id={id} onList={onList} />;
}
