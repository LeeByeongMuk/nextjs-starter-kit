import { HomeView } from '@views/home';
import { NoticeLink } from '@views/notices';

/** 시작 화면에서 이름 미리보기와 공지 목록을 제공한다. */
export default function Page() {
  return (
    <>
      <HomeView />
      <NoticeLink />
    </>
  );
}
