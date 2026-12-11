import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { createMemo, deleteMemo, getMemos, updateMemo } from './memoRepository.server'

// サーバー用クライアントは Cookie が必要なため、ログイン済みのクライアントに差し替える
const server = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => server.client,
}))

const prefix = `repo-test-${randomUUID()}`

let admin: Awaited<ReturnType<typeof createAuthedClient>>

async function createFixtureMemo(name: string) {
  const { data, error } = await createMemo(admin, `${prefix}-${name}`)
  if (error || !data) {
    throw new Error(`fixture memo作成に失敗しました: ${error}`)
  }
  return data
}

beforeAll(async () => {
  admin = await createAuthedClient(TEST_USERS.admin)
  server.client = admin
})

describe('createMemo / getMemos', () => {
  it('作成したメモを新しい順に返す', async () => {
    const older = await createFixtureMemo('older')
    const newer = await createFixtureMemo('newer')

    const ids = (await getMemos()).map((memo) => memo.id)

    expect(ids.indexOf(newer.id)).toBeGreaterThanOrEqual(0)
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id))
  })

  it('空白だけの本文はエラーを返す', async () => {
    const { data, error } = await createMemo(admin, '   ')

    expect(data).toBeNull()
    expect(error).toBeTruthy()
  })
})

describe('updateMemo', () => {
  it('本文を更新する', async () => {
    const memo = await createFixtureMemo('update')

    const { data, error } = await updateMemo(admin, memo.id, `${prefix}-updated`)

    expect(error).toBeNull()
    expect(data?.body).toBe(`${prefix}-updated`)
  })

  it('対象がない場合はエラーを返す', async () => {
    expect(await updateMemo(admin, randomUUID(), '本文')).toEqual({
      data: null,
      error: 'メモが見つかりません',
    })
  })
})

describe('deleteMemo', () => {
  it('メモを削除し、もう一度削除するとエラーを返す', async () => {
    const memo = await createFixtureMemo('delete')

    expect(await deleteMemo(admin, memo.id)).toEqual({ error: null })
    expect(await deleteMemo(admin, memo.id)).toEqual({ error: 'メモが見つかりません' })
  })
})

afterAll(async () => {
  await adminClient.from('memos').delete().like('body', `${prefix}%`)
})
