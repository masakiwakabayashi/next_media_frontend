import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { getTagBySlug, getTagOptions, getTags } from './tagRepository.server'

// サーバー用クライアントは Cookie が必要なため、ログイン済みのクライアントに差し替える
const server = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => server.client,
}))

const prefix = `repo-test-${randomUUID()}`
// 名前順の確認のため、後ろになる方を先に作る
const slugs = [`${prefix}-b`, `${prefix}-a`]

beforeAll(async () => {
  server.client = await createAuthedClient(TEST_USERS.admin)

  const { error } = await adminClient.from('tags').insert(slugs.map((slug) => ({ name: slug, slug })))
  if (error) {
    throw new Error(`fixture tag作成に失敗しました: ${error.message}`)
  }
})

// getTags と getTagBySlug のクエリは shared 側のテストで確認している
describe('getTags / getTagBySlug', () => {
  it('ログインユーザーのクライアントでタグを返す', async () => {
    expect((await getTags()).map((tag) => tag.slug)).toEqual(expect.arrayContaining(slugs))
    expect(await getTagBySlug(slugs[0])).toMatchObject({ slug: slugs[0] })
  })
})

describe('getTagOptions', () => {
  it('タグを名前順に返す', async () => {
    const options = await getTagOptions()
    const created = options.filter((tag) => tag.slug.startsWith(prefix))

    expect(created.map((tag) => tag.slug)).toEqual([`${prefix}-a`, `${prefix}-b`])
  })
})

afterAll(async () => {
  await adminClient.from('tags').delete().in('slug', slugs)
})
