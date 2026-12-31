import { useLocalSearchParams } from 'expo-router';
import { PostDetail } from '@/features/posts/components/PostDetail';

export default function PostScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <PostDetail slug={slug} />;
}
