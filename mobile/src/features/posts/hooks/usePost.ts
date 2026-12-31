import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/external/supabase/client';
import { getPost } from 'shared/external/repositories/postRepository';

// 公開済みの記事を slug で 1 件取得する（見つからなければ null）
export function usePost(slug: string) {
  return useQuery({
    queryKey: ['post', slug],
    queryFn: () => getPost(supabase, slug),
  });
}
