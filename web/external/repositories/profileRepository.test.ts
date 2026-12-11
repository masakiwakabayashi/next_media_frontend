import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient } from '../../../supabase/tests/helpers'
import { getDisplayName, updateDisplayName } from './profileRepository'

// ブラウザ用クライアントは、ログイン済みのクライアントに差し替える
const browser = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/client', () => ({
  get supabase() {
    return browser.client
  },
}))

// seed のユーザーの名前を書き換えないように、専用のユーザーを作る
const name = `repo-test-${randomUUID()}`
const credentials = { id: '', email: `${name}@example.com`, password: randomUUID() }

beforeAll(async () => {
  const { data, error } = await adminClient.auth.admin.createUser({
    email: credentials.email,
    password: credentials.password,
    email_confirm: true,
    user_metadata: { full_name: name },
  })
  if (error || !data.user) {
    throw new Error(`fixture user作成に失敗しました: ${error?.message}`)
  }
  credentials.id = data.user.id
  browser.client = await createAuthedClient(
    credentials as unknown as Parameters<typeof createAuthedClient>[0]
  )
})

describe('getDisplayName', () => {
  it('表示名を返す', async () => {
    expect(await getDisplayName(credentials.id)).toBe(name)
  })

  it('profile がない場合は null を返す', async () => {
    expect(await getDisplayName(randomUUID())).toBeNull()
  })
})

describe('updateDisplayName', () => {
  it('自分の表示名を更新する', async () => {
    expect(await updateDisplayName(credentials.id, `${name}-renamed`)).toEqual({ error: null })
    expect(await getDisplayName(credentials.id)).toBe(`${name}-renamed`)
  })
})

// profile はユーザーを削除しても残るため、先に消す
afterAll(async () => {
  if (!credentials.id) return
  await adminClient.from('profiles').delete().eq('user_id', credentials.id)
  await adminClient.auth.admin.deleteUser(credentials.id)
})
