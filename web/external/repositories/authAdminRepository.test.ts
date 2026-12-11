import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { getAuthUserStatuses, inviteUser } from './authAdminRepository'

// secret key のクライアントは、テスト用のものに差し替える
vi.mock('@/lib/supabase/server', async () => {
  const { adminClient } = await import('../../../supabase/tests/helpers')
  return { supabaseAdmin: adminClient }
})

const prefix = `repo-test-${randomUUID()}`
const bannedEmail = `${prefix}-banned@example.com`
const invitedEmail = `${prefix}-invited@example.com`
const createdUserIds: string[] = []

async function findUser(email: string) {
  const { data } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 200 })
  return data.users.find((user) => user.email === email)
}

beforeAll(async () => {
  const { data, error } = await adminClient.auth.admin.createUser({
    email: bannedEmail,
    password: randomUUID(),
    email_confirm: true,
  })
  if (error || !data.user) {
    throw new Error(`fixture user作成に失敗しました: ${error?.message}`)
  }
  createdUserIds.push(data.user.id)

  const { error: banError } = await adminClient.auth.admin.updateUserById(data.user.id, {
    ban_duration: '1h',
  })
  if (banError) {
    throw new Error(`fixture userのBANに失敗しました: ${banError.message}`)
  }
})

describe('getAuthUserStatuses', () => {
  it('ユーザーごとのメールアドレス・BAN・管理者の状態を返す', async () => {
    const statuses = await getAuthUserStatuses()

    expect(statuses.get(createdUserIds[0])).toEqual({
      email: bannedEmail,
      banned: true,
      isAdmin: false,
    })
    expect(statuses.get(TEST_USERS.admin.id)).toMatchObject({ banned: false, isAdmin: true })
  })
})

// 招待メールはローカルの Mailpit に届く（外部には送られない）
describe('inviteUser', () => {
  it('表示名を付けてユーザーを招待する', async () => {
    const result = await inviteUser(invitedEmail, '招待ユーザー', 'http://localhost:3000')

    const user = await findUser(invitedEmail)
    if (user) createdUserIds.push(user.id)
    expect(result).toEqual({ error: null })
    expect(user?.user_metadata.full_name).toBe('招待ユーザー')
  })

  it('登録済みのメールアドレスはエラーを返す', async () => {
    const { error } = await inviteUser(TEST_USERS.admin.email, null, 'http://localhost:3000')

    expect(error).toBeTruthy()
  })
})

// profile はユーザーを削除しても残るため、先に消す
afterAll(async () => {
  for (const id of createdUserIds) {
    await adminClient.from('profiles').delete().eq('user_id', id)
    await adminClient.auth.admin.deleteUser(id)
  }
})
