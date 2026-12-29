import { HomeView } from '@views/home';
import { useRouter } from 'expo-router';

export default function HomeRoute() {
  const router = useRouter();
  return (
    <HomeView
      onPreview={() => router.navigate('/preview')}
      onNotices={() => router.navigate('/notices')}
      onBoard={() => router.navigate('/board')}
    />
  );
}
