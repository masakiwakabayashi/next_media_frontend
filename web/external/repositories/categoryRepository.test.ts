import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { getCategories, getCategoryBySlug } from './categoryRepository'

// サーバー用クライアントは Cookie が必要なため、ログイン済みのクライアントに差し替える
const server = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => server.client,
}))

const slug = `repo-test-${randomUUID()}`

beforeAll(async () => {
  server.client = await createAuthedClient(TEST_USERS.member)

  const { error } = await adminClient.from('categories').insert({ name: slug, slug })
  if (error) {
    throw new Error(`fixture category作成に失敗しました: ${error.message}`)
  }
})

// クエリの内容は shared 側のテストで確認しているため、ここではつながりだけを確認する
describe('getCategories', () => {
  it('ログインユーザーのクライアントでカテゴリを返す', async () => {
    const categories = await getCategories()

    expect(categories.map((category) => category.slug)).toContain(slug)
  })
})

describe('getCategoryBySlug', () => {
  it('slug が一致するカテゴリを返す', async () => {
    expect(await getCategoryBySlug(slug)).toMatchObject({ slug })
  })
})

afterAll(async () => {
  await adminClient.from('categories').delete().eq('slug', slug)
})
