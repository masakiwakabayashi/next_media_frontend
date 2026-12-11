import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { updateCollection, updateCollectionPosts } from './collectionRepository.client'

// ブラウザ用クライアントは、ログイン済みのクライアントに差し替える
const browser = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/client', () => ({
  get supabase() {
    return browser.client
  },
}))

const prefix = `repo-test-${randomUUID()}`

let collectionId: string
let postIds: string[]

async function findPostIds() {
  const { data } = await adminClient
    .from('collection_posts')
    .select('post_id')
    .eq('collection_id', collectionId)
    .order('position')
  return (data ?? []).map((row) => row.post_id)
}

beforeAll(async () => {
  browser.client = await createAuthedClient(TEST_USERS.admin)

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', TEST_USERS.admin.id)
    .single()
  if (profileError || !profile) {
    throw new Error(`管理者ユーザーのprofileが見つかりません: ${profileError?.message}`)
  }

  const { data: posts, error: postError } = await adminClient
    .from('posts')
    .insert(
      [1, 2].map((number) => ({
        author_id: profile.id,
        title: 'テスト記事',
        slug: `${prefix}-post-${number}`,
        content: 'テスト本文',
        status: 'published' as const,
        published_at: new Date().toISOString(),
      }))
    )
    .select('id')
  if (postError || !posts) {
    throw new Error(`fixture post作成に失敗しました: ${postError?.message}`)
  }
  postIds = posts.map((post) => post.id)

  const { data: collection, error: collectionError } = await adminClient
    .from('collections')
    .insert({ title: prefix, slug: prefix, status: 'draft' })
    .select('id')
    .single()
  if (collectionError || !collection) {
    throw new Error(`fixture collection作成に失敗しました: ${collectionError?.message}`)
  }
  collectionId = collection.id
})

describe('updateCollection', () => {
  it('特集を更新する', async () => {
    const result = await updateCollection(collectionId, {
      title: '更新後',
      slug: prefix,
      description: '説明',
      image_path: null,
      status: 'draft',
      published_at: null,
    })

    expect(result).toEqual({ error: null })
    const { data } = await adminClient
      .from('collections')
      .select('title, description')
      .eq('id', collectionId)
      .single()
    expect(data).toEqual({ title: '更新後', description: '説明' })
  })
})

describe('updateCollectionPosts', () => {
  it('渡した順に記事を入れ替え、空なら全て外す', async () => {
    expect(await updateCollectionPosts(collectionId, postIds)).toEqual({ error: null })
    expect(await findPostIds()).toEqual(postIds)

    const reversed = [...postIds].reverse()
    expect(await updateCollectionPosts(collectionId, reversed)).toEqual({ error: null })
    expect(await findPostIds()).toEqual(reversed)

    expect(await updateCollectionPosts(collectionId, [])).toEqual({ error: null })
    expect(await findPostIds()).toEqual([])
  })

  it('id の形式が不正な場合はエラーを返す', async () => {
    const { error } = await updateCollectionPosts('invalid-id', postIds)

    expect(error).toBeTruthy()
  })
})

// collection_posts の行は cascade で消える
afterAll(async () => {
  await adminClient.from('collections').delete().eq('slug', prefix)
  await adminClient.from('posts').delete().like('slug', `${prefix}%`)
})
