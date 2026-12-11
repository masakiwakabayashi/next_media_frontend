import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { getAuthors, getUserProfiles } from './profileRepository.server'

// サーバー用クライアントは Cookie が必要なため、ログイン済みのクライアントに差し替える
const server = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => server.client,
}))

const displayName = `repo-test-${randomUUID()}`
let userId: string

beforeAll(async () => {
  server.client = await createAuthedClient(TEST_USERS.admin)

  // profile はトリガーで作られる
  const { data, error } = await adminClient.auth.admin.createUser({
    email: `${displayName}@example.com`,
    password: randomUUID(),
    email_confirm: true,
    user_metadata: { full_name: displayName },
  })
  if (error || !data.user) {
    throw new Error(`fixture user作成に失敗しました: ${error?.message}`)
  }
  userId = data.user.id
})

describe('getUserProfiles', () => {
  it('新しく作られた順に返す', async () => {
    const profiles = await getUserProfiles()

    expect(profiles[0]).toMatchObject({ user_id: userId, display_name: displayName })
  })
})

describe('getAuthors', () => {
  it('著者の選択肢として id と表示名を返す', async () => {
    const authors = await getAuthors()

    expect(authors).toContainEqual({ id: expect.any(String), display_name: displayName })
  })
})

// profile はユーザーを削除しても残るため、先に消す
afterAll(async () => {
  if (!userId) return
  await adminClient.from('profiles').delete().eq('user_id', userId)
  await adminClient.auth.admin.deleteUser(userId)
})
