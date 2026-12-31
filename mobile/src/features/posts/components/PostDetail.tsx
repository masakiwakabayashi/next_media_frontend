import { Stack } from 'expo-router';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { formatDate } from 'shared/utils/formatDate';
import { Image } from '@/components/Image';
import { usePost } from '../hooks/usePost';

const webUrl = process.env.EXPO_PUBLIC_WEB_URL;

export function PostDetail({ slug }: { slug: string }) {
  const { data: post, isPending, isError, refetch } = usePost(slug);

  if (isPending) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  if (isError) {
    return (
      <View className="flex-1 items-center justify-center gap-3 p-6">
        <Text className="text-zinc-900 dark:text-zinc-100">記事を読み込めませんでした</Text>
        <Text className="text-blue-500" onPress={() => refetch()}>
          再読み込み
        </Text>
      </View>
    );
  }

  if (!post) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text className="text-zinc-900 dark:text-zinc-100">記事が見つかりませんでした</Text>
      </View>
    );
  }

  return (
    // 半透明のヘッダーの下に内容が潜り込まないようにする（iOS）
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-3 p-4">
      <Stack.Screen
        options={{
          title: '',
          // Web の記事 URL を OS の共有シートで共有する
          headerRight: webUrl
            ? () => (
                <Pressable onPress={() => Share.share({ message: post.title, url: `${webUrl}/posts/${post.slug}` })}>
                  <Text className="text-blue-500">共有</Text>
                </Pressable>
              )
            : undefined,
        }}
      />
      {post.image_url && (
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
        {post.published_at && <Text className="text-xs text-zinc-500">{formatDate(post.published_at)}</Text>}
      </View>
      <Text className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">{post.title}</Text>
      {post.post_tags.length > 0 && (
        <View className="flex-row flex-wrap gap-2">
          {post.post_tags.map((pt) => (
            <Text key={pt.tag.id} className="text-sm text-zinc-500">
              #{pt.tag.name}
            </Text>
          ))}
        </View>
      )}
      {/* 本文はプレーンテキスト。改行はそのまま表示される */}
      <Text className="text-base leading-7 text-zinc-800 dark:text-zinc-200">{post.content}</Text>
      {post.google_maps_url && (
        <Text className="text-blue-500" onPress={() => Linking.openURL(post.google_maps_url!)}>
          Googleマップで見る
        </Text>
      )}
      {post.author && (
        <View className="mt-4 flex-row items-center gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          {post.author.avatar_url && (
            <Image source={{ uri: post.author.avatar_url }} className="size-12 rounded-full" />
          )}
          <View className="flex-1 gap-0.5">
            <Text className="font-semibold text-zinc-900 dark:text-zinc-100">{post.author.display_name}</Text>
            {post.author.bio && <Text className="text-sm text-zinc-600 dark:text-zinc-400">{post.author.bio}</Text>}
          </View>
        </View>
      )}
    </ScrollView>
  );
}
