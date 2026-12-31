import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import type { PostSummary } from 'shared/types/post';
import { formatDate } from 'shared/utils/formatDate';
import { Image } from '@/components/Image';

function truncate(content: string, maxLength = 100): string {
  return content.length <= maxLength ? content : `${content.slice(0, maxLength)}...`;
}

export function PostCard({ post }: { post: PostSummary }) {
  return (
    <Link href={{ pathname: '/posts/[slug]', params: { slug: post.slug } }} asChild>
      <Pressable className="mx-4 my-2 gap-2 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        {post.image_url && (
          // 署名付き URL は取得のたびに変わるため、image_path をキャッシュのキーにする
          <Image
            source={{ uri: post.image_url, cacheKey: post.image_path ?? undefined }}
            className="aspect-video w-full rounded-lg bg-zinc-200 dark:bg-zinc-800"
            contentFit="cover"
          />
        )}
        <View className="flex-row items-center gap-2">
          {post.category && (
            <Text className="overflow-hidden rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              {post.category.name}
            </Text>
          )}
          {post.published_at && (
            <Text className="text-xs text-zinc-500">{formatDate(post.published_at)}</Text>
          )}
        </View>
        <Text className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{post.title}</Text>
        <Text className="text-sm text-zinc-600 dark:text-zinc-400">{truncate(post.content)}</Text>
        {post.post_tags.length > 0 && (
          <View className="flex-row flex-wrap gap-1.5">
            {post.post_tags.map((pt) => (
              <Text key={pt.tag.id} className="text-xs text-zinc-500">
                #{pt.tag.name}
              </Text>
            ))}
          </View>
        )}
      </Pressable>
    </Link>
  );
}
