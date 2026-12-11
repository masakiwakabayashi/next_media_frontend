import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { getDashboardStats, type DashboardStats } from './adminRepository'

// サーバー用クライアントは Cookie が必要なため、ログイン済みのクライアントに差し替える
const server = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => server.client,
}))

const prefix = `repo-test-${randomUUID()}`

// データを追加する前の件数
let before: DashboardStats

beforeAll(async () => {
  server.client = await createAuthedClient(TEST_USERS.admin)
  before = await getDashboardStats()

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', TEST_USERS.admin.id)
    .single()
  if (profileError || !profile) {
    throw new Error(`管理者ユーザーのprofileが見つかりません: ${profileError?.message}`)
  }

  const results = await Promise.all([
    adminClient.from('posts').insert(
      (['published', 'draft', 'archived'] as const).map((status) => ({
        author_id: profile.id,
        title: 'テスト記事',
        slug: `${prefix}-${status}`,
        content: 'テスト本文',
        status,
      }))
    ),
    adminClient.from('categories').insert({ name: prefix, slug: prefix }),
    adminClient.from('tags').insert({ name: prefix, slug: prefix }),
  ])
  const failed = results.find((result) => result.error)
  if (failed) {
    throw new Error(`fixtureの作成に失敗しました: ${failed.error?.message}`)
  }
})

describe('getDashboardStats', () => {
  it('公開済み・下書き・カテゴリ・タグの件数を返す', async () => {
    // アーカイブした記事はどの件数にも含まれない
    expect(await getDashboardStats()).toEqual({
      publishedCount: before.publishedCount + 1,
      draftCount: before.draftCount + 1,
      categoryCount: before.categoryCount + 1,
      tagCount: before.tagCount + 1,
    })
  })
})

afterAll(async () => {
  await adminClient.from('posts').delete().like('slug', `${prefix}%`)
  await adminClient.from('categories').delete().eq('slug', prefix)
  await adminClient.from('tags').delete().eq('slug', prefix)
})
