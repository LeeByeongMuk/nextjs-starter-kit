import { AssistantView, draftModel } from '@views/assistant';

export const metadata = { title: '공지 초안 도우미' };

export default function AssistantPage() {
  return <AssistantView model={draftModel()} />;
}
