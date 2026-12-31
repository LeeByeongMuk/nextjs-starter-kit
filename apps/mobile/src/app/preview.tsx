import { PreviewView } from '@views/preview';
import { useRouter } from 'expo-router';

export default function PreviewRoute() {
  const router = useRouter();
  return <PreviewView onEdit={() => router.dismissTo('/')} />;
}
