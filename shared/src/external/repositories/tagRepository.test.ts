import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../../supabase/tests/helpers'
import type { Database } from '../database/database.types'
import { getTagBySlug, getTags } from './tagRepository'

const prefix = `repo-test-${randomUUID()}`
// 名前順の確認のため、後ろになる方を先に作る。記事を付けるのは usedSlug だけ
const usedSlug = `${prefix}-b`
const unusedSlug = `${prefix}-a`

let supabase: SupabaseClient<Database>
let postId: string

beforeAll(async () => {
  supabase = await createAuthedClient(TEST_USERS.member)

  const { data: tags, error: tagError } = await adminClient
    .from('tags')
    .insert([usedSlug, unusedSlug].map((slug) => ({ name: slug, slug })))
    .select('id, slug')
  if (tagError || !tags) {
    throw new Error(`fixture tag作成に失敗しました: ${tagError?.message}`)
  }

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', TEST_USERS.admin.id)
    .single()
  if (profileError || !profile) {
    throw new Error(`管理者ユーザーのprofileが見つかりません: ${profileError?.message}`)
  }

  // 下書きを記事数に含めるかは未定のため、公開済みの記事だけで確認する
  const { data: post, error: postError } = await adminClient
    .from('posts')
    .insert({
      author_id: profile.id,
      title: 'テスト記事',
      slug: prefix,
      content: 'テスト本文',
      status: 'published',
      published_at: new Date().toISOString(),
    })
    .select('id')
    .single()
  if (postError || !post) {
    throw new Error(`fixture post作成に失敗しました: ${postError?.message}`)
  }
  postId = post.id

  const { error: linkError } = await adminClient
    .from('post_tags')
    .insert({ post_id: postId, tag_id: tags.find((tag) => tag.slug === usedSlug)!.id })
  if (linkError) {
    throw new Error(`fixture post_tag作成に失敗しました: ${linkError.message}`)
  }
})

describe('getTags', () => {
  it('タグを名前順に、記事数を付けて返す', async () => {
    const tags = await getTags(supabase)
    const created = tags.filter((tag) => tag.slug.startsWith(prefix))

    expect(created.map((tag) => [tag.slug, tag.postCount])).toEqual([
      [unusedSlug, 0],
      [usedSlug, 1],
    ])
  })
})

describe('getTagBySlug', () => {
  it('slug が一致するタグを返す', async () => {
    const tag = await getTagBySlug(supabase, usedSlug)

    expect(tag).toMatchObject({ name: usedSlug, slug: usedSlug })
  })

  it('存在しない slug は null を返す', async () => {
    expect(await getTagBySlug(supabase, `${prefix}-none`)).toBeNull()
  })
})

// post_tags の行は cascade で消える
afterAll(async () => {
  if (postId) {
    await adminClient.from('posts').delete().eq('id', postId)
  }
  await adminClient.from('tags').delete().in('slug', [usedSlug, unusedSlug])
})
