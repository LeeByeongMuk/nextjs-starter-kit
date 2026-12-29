import { BoardView } from '@views/board';
import { useRouter } from 'expo-router';

/** 게시된 링크는 목록, 시작 화면, 공개 상세 경로로만 전환한다. */
export default function BoardRoute() {
  const router = useRouter();
  return (
    <BoardView
      onHome={() => router.dismissTo('/')}
      onList={() => router.navigate('/notices')}
      onOpen={id => router.push({ pathname: '/notices/[id]', params: { id } })}
    />
  );
}
