import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../../supabase/tests/helpers'
import type { Database } from '../database/database.types'
import { getCollection, getCollections } from './collectionRepository'

type Status = 'draft' | 'published' | 'archived'

// 管理者は RLS 上は下書きも読めるため、公開済みへの絞り込み漏れを検出できる
let supabase: SupabaseClient<Database>
let authorProfileId: string
const createdPostIds: string[] = []
const createdCollectionIds: string[] = []
let publishedSlug: string
let draftSlug: string
let archivedSlug: string
// 公開済みの記事（特集内の表示順）
let publishedPostIds: string[]

async function createFixturePost(status: Status) {
  const { data, error } = await adminClient
    .from('posts')
    .insert({
      author_id: authorProfileId,
      title: 'テスト記事',
      slug: `repo-test-${randomUUID()}`,
      content: 'テスト本文',
      status,
      // 公開後に下書きへ戻した記事を想定し、公開日時は status に関係なく入れる
      published_at: new Date().toISOString(),
    })
    .select('id')
    .single()
  if (error || !data) {
    throw new Error(`fixture post作成に失敗しました: ${error?.message}`)
  }
  createdPostIds.push(data.id)
  return data.id
}

async function createFixtureCollection(status: Status) {
  const slug = `repo-test-${randomUUID()}`
  const { data, error } = await adminClient
    .from('collections')
    .insert({ title: slug, slug, status, published_at: new Date().toISOString() })
    .select('id, slug')
    .single()
  if (error || !data) {
    throw new Error(`fixture collection作成に失敗しました: ${error?.message}`)
  }
  createdCollectionIds.push(data.id)
  return data
}

beforeAll(async () => {
  supabase = await createAuthedClient(TEST_USERS.admin)

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', TEST_USERS.admin.id)
    .single()
  if (profileError || !profile) {
    throw new Error(`管理者ユーザーのprofileが見つかりません: ${profileError?.message}`)
  }
  authorProfileId = profile.id

  const first = await createFixturePost('published')
  const draft = await createFixturePost('draft')
  const archived = await createFixturePost('archived')
  const second = await createFixturePost('published')
  publishedPostIds = [first, second]

  const published = await createFixtureCollection('published')
  publishedSlug = published.slug
  draftSlug = (await createFixtureCollection('draft')).slug
  archivedSlug = (await createFixtureCollection('archived')).slug

  const { error: linkError } = await adminClient.from('collection_posts').insert(
    [first, draft, archived, second].map((postId, position) => ({
      collection_id: published.id,
      post_id: postId,
      position,
    }))
  )
  if (linkError) {
    throw new Error(`fixture collection_post作成に失敗しました: ${linkError.message}`)
  }
})

describe('getCollections', () => {
  it('公開済みの特集だけを返す', async () => {
    const slugs = (await getCollections(supabase)).map((collection) => collection.slug)

    expect(slugs).toContain(publishedSlug)
    expect(slugs).not.toContain(draftSlug)
    expect(slugs).not.toContain(archivedSlug)
  })
})

describe('getCollection', () => {
  it('特集内の公開済みの記事だけを表示順に返す', async () => {
    const { collection, posts } = await getCollection(supabase, publishedSlug)

    expect(collection?.slug).toBe(publishedSlug)
    expect(posts.map((post) => post.id)).toEqual(publishedPostIds)
  })

  it('下書きの特集は返さない', async () => {
    expect(await getCollection(supabase, draftSlug)).toEqual({ collection: null, posts: [] })
  })

  it('アーカイブした特集は返さない', async () => {
    expect(await getCollection(supabase, archivedSlug)).toEqual({ collection: null, posts: [] })
  })
})

// テストデータの後始末。collection_posts の行は cascade で消える
afterAll(async () => {
  if (createdCollectionIds.length > 0) {
    await adminClient.from('collections').delete().in('id', createdCollectionIds)
  }
  if (createdPostIds.length > 0) {
    await adminClient.from('posts').delete().in('id', createdPostIds)
  }
})
