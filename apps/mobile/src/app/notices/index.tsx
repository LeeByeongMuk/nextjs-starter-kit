import { NoticeListView } from '@views/notice-list';
import { useLocalSearchParams, useRouter } from 'expo-router';

/** 목록의 페이지를 주소에 남겨 상세 화면에서 돌아올 때 복원한다. */
export default function NoticeListRoute() {
  const router = useRouter();
  const { page } = useLocalSearchParams<{ page?: string | string[] }>();
  return (
    <NoticeListView
      page={page}
      onPage={next => router.setParams({ page: String(next) })}
      onOpen={id => router.push({ pathname: '/notices/[id]', params: { id } })}
      onHome={() => router.dismissTo('/')}
    />
  );
}
