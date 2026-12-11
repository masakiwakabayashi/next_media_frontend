import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import type { CreateCollectionData } from '@/types/collection'
import {
  attachPostsToCollection,
  createCollection,
  getCollection,
  getCollectionForEdit,
  getCollections,
} from './collectionRepository'

// サーバー用クライアントは Cookie が必要なため、ログイン済みのクライアントに差し替える
const server = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => server.client,
}))

const prefix = `repo-test-${randomUUID()}`

let admin: Awaited<ReturnType<typeof createAuthedClient>>
// [公開済み, 下書き]
let postIds: string[]

function collectionData(slug: string, status: 'draft' | 'published'): CreateCollectionData {
  return {
    title: slug,
    slug,
    description: null,
    image_path: null,
    status,
    published_at: new Date().toISOString(),
  }
}

async function createFixtureCollection(name: string, status: 'draft' | 'published') {
  const slug = `${prefix}-${name}`
  const { data, error } = await createCollection(admin, collectionData(slug, status))
  if (error || !data) {
    throw new Error(`fixture collection作成に失敗しました: ${error}`)
  }
  return { id: data.id, slug }
}

beforeAll(async () => {
  admin = await createAuthedClient(TEST_USERS.admin)
  server.client = admin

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
      (['published', 'draft'] as const).map((status) => ({
        author_id: profile.id,
        title: 'テスト記事',
        slug: `${prefix}-post-${status}`,
        content: 'テスト本文',
        status,
        published_at: new Date().toISOString(),
      }))
    )
    .select('id, status')
  if (postError || !posts) {
    throw new Error(`fixture post作成に失敗しました: ${postError?.message}`)
  }
  postIds = [
    posts.find((post) => post.status === 'published')!.id,
    posts.find((post) => post.status === 'draft')!.id,
  ]
})

// クエリの内容は shared 側のテストで確認しているため、ここではつながりだけを確認する
describe('getCollections / getCollection', () => {
  it('公開済みの特集と記事を返す', async () => {
    const { id, slug } = await createFixtureCollection('read', 'published')
    await attachPostsToCollection(admin, id, postIds)

    expect((await getCollections()).map((collection) => collection.slug)).toContain(slug)
    const { posts } = await getCollection(slug)
    expect(posts.map((post) => post.id)).toEqual([postIds[0]])
  })
})

describe('createCollection', () => {
  it('slug が重複する場合はエラーを返す', async () => {
    const { slug } = await createFixtureCollection('duplicate', 'draft')

    const { data, error } = await createCollection(admin, collectionData(slug, 'draft'))

    expect(data).toBeNull()
    expect(error).toBeTruthy()
  })
})

describe('attachPostsToCollection / getCollectionForEdit', () => {
  it('下書きの特集を、下書きを含む記事と表示順で返す', async () => {
    const { id, slug } = await createFixtureCollection('edit', 'draft')
    const reversed = [...postIds].reverse()

    expect(await attachPostsToCollection(admin, id, reversed)).toEqual({ error: null })

    const collection = await getCollectionForEdit(slug)
    expect(collection).toMatchObject({ id, status: 'draft' })
    expect(collection?.posts.map((post) => post.id)).toEqual(reversed)
  })

  it('同じ記事を重ねて追加するとエラーを返す', async () => {
    const { id } = await createFixtureCollection('conflict', 'draft')

    const { error } = await attachPostsToCollection(admin, id, [postIds[0], postIds[0]])

    expect(error).toBeTruthy()
  })

  it('存在しない slug は null を返す', async () => {
    expect(await getCollectionForEdit(`${prefix}-none`)).toBeNull()
  })
})

// collection_posts の行は cascade で消える
afterAll(async () => {
  await adminClient.from('collections').delete().like('slug', `${prefix}%`)
  await adminClient.from('posts').delete().like('slug', `${prefix}%`)
})
