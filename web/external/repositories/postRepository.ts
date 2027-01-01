import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'
import type { CreatePostData } from '@/types/post'

// 読み取り（サーバーコンポーネントから利用）は postRepository.server.ts を参照。
// このファイルはクライアントコンポーネントから呼ばれる書き込み系のみを持つ。
// 型定義は types/post.ts に集約している。

export async function updatePost(id: string, data: Partial<CreatePostData>): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('posts')
    .update(data)
    .eq('id', id)

  if (error) {
    return { error: error.message }
  }

  return { error: null }
}

export async function updatePostTags(postId: string, tagIds: string[]): Promise<{ error: string | null }> {
  const { error: deleteError } = await supabase
    .from('post_tags')
    .delete()
    .eq('post_id', postId)

  if (deleteError) {
    return { error: deleteError.message }
  }

  if (tagIds.length > 0) {
    const postTags = tagIds.map((tagId) => ({ post_id: postId, tag_id: tagId }))
    const { error: insertError } = await supabase.from('post_tags').insert(postTags)

    if (insertError) {
      return { error: insertError.message }
    }
  }

  return { error: null }
}

// 原本は originals/posts/ に保存する。Webhook で画像サービスが起動し、
// 長辺1280pxの WebP を posts/<名前>.webp に作る（非同期なのでアップロード直後は無いことがある）。
// 戻り値の path は記事の image_path に保存する値（変換後の WebP のキー）。
export async function uploadPostImage(file: File): Promise<{ path: string | null; error: string | null }> {
  const extension = file.name.split('.').pop()
  const name = crypto.randomUUID()
  const originalPath = `originals/posts/${name}${extension ? `.${extension}` : ''}`

  const { error: uploadError } = await supabase.storage.from('post-images').upload(originalPath, file)

  if (uploadError) {
    return { path: null, error: uploadError.message }
  }

  return { path: `posts/${name}.webp`, error: null }
}

export async function createPost(
  supabase: SupabaseClient,
  data: CreatePostData
): Promise<{ data: { id: string } | null; error: string | null }> {
  const { data: post, error } = await supabase
    .from('posts')
    .insert(data)
    .select('id')
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: post, error: null }
}

export async function attachTagsToPost(
  supabase: SupabaseClient,
  postId: string,
  tagIds: string[]
): Promise<{ error: string | null }> {
  const postTags = tagIds.map((tagId) => ({
    post_id: postId,
    tag_id: tagId,
  }))

  const { error } = await supabase.from('post_tags').insert(postTags)

  if (error) {
    return { error: error.message }
  }

  return { error: null }
}
