import { useInfiniteQuery } from '@tanstack/react-query';
import { supabase } from '@/external/supabase/client';
import { getPostsPage } from 'shared/external/repositories/postRepository';
import type { PostsCursor } from 'shared/types/post';

// 公開済みの記事を、新しい順に無限スクロールで取得する
export function usePostsInfinite() {
  return useInfiniteQuery({
    queryKey: ['posts'],
    queryFn: ({ pageParam }) => getPostsPage(supabase, { cursor: pageParam }),
    initialPageParam: null as PostsCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}
