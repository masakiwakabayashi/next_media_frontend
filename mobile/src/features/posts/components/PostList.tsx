import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { usePostsInfinite } from '../hooks/usePostsInfinite';
import { PostCard } from './PostCard';

export function PostList() {
  const { data, isPending, isError, isRefetching, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } =
    usePostsInfinite();
  const posts = useMemo(() => data?.pages.flatMap((page) => page.posts) ?? [], [data]);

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

  return (
    <FlashList
      data={posts}
      // 半透明のヘッダーの下に内容が潜り込まないようにする（iOS）
      contentInsetAdjustmentBehavior="automatic"
      keyExtractor={(post) => post.id}
      renderItem={({ item }) => <PostCard post={item} />}
      // 引っ張って更新。ページ読み込み中のスピナーと区別する
      refreshing={isRefetching && !isFetchingNextPage}
      onRefresh={() => refetch()}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) fetchNextPage();
      }}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        <View className="items-center p-6">
          <Text className="text-zinc-900 dark:text-zinc-100">記事はまだありません</Text>
        </View>
      }
      ListFooterComponent={isFetchingNextPage ? <ActivityIndicator className="p-4" /> : null}
    />
  );
}
