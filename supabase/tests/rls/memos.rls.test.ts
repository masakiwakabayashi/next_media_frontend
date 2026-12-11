import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { adminClient, anonClient, createAuthedClient, TEST_USERS } from '../helpers'

// supabase/migrations/008_create_memos.sql の memos テーブルに対するポリシーを検証する
// - select / insert / update / delete: 管理者が、自分の書いたメモだけ
// - 一般ユーザー・未ログインユーザーは何もできない
//
// 「ほかの人のメモ」は、service-role で author_id を一般ユーザーにして作る
// （テストユーザーに管理者が1人しかいないため）。

describe('memos RLS', () => {
  const createdMemoIds: string[] = []

  let ownMemoId: string
  let othersMemoId: string
  let updateTargetMemoId: string
  let deleteTargetMemoId: string

  async function createFixtureMemo(authorId: string, body: string) {
    const { data, error } = await adminClient
      .from('memos')
      .insert({ author_id: authorId, body })
      .select('id')
      .single()

    if (error || !data) {
      throw new Error(`fixture memo作成に失敗しました: ${error?.message}`)
    }

    createdMemoIds.push(data.id)
    return data.id
  }

  async function getBody(id: string) {
    const { data } = await adminClient.from('memos').select('body').eq('id', id).maybeSingle()
    return data?.body
  }

  beforeAll(async () => {
    ownMemoId = await createFixtureMemo(TEST_USERS.admin.id, 'メモ(RLSテスト・自分)')
    othersMemoId = await createFixtureMemo(TEST_USERS.member.id, 'メモ(RLSテスト・他人)')
    updateTargetMemoId = await createFixtureMemo(TEST_USERS.admin.id, 'メモ(RLSテスト・UPDATE用)')
    deleteTargetMemoId = await createFixtureMemo(TEST_USERS.admin.id, 'メモ(RLSテスト・DELETE用)')
  })

  afterAll(async () => {
    if (createdMemoIds.length === 0) return
    await adminClient.from('memos').delete().in('id', createdMemoIds)
  })

  describe('SELECT', () => {
    it('未ログインユーザーはメモを閲覧できない', async () => {
      const { data } = await anonClient.from('memos').select('id').eq('id', ownMemoId)

      expect(data ?? []).toHaveLength(0)
    })

    it('一般ユーザーは自分が author のメモでも閲覧できない', async () => {
      const client = await createAuthedClient(TEST_USERS.member)
      const { data, error } = await client.from('memos').select('id').eq('id', othersMemoId)

      expect(error).toBeNull()
      expect(data).toHaveLength(0)
    })

    it('管理者ユーザーは自分のメモを閲覧できる', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { data, error } = await client.from('memos').select('id').eq('id', ownMemoId)

      expect(error).toBeNull()
      expect(data).toHaveLength(1)
    })

    it('管理者ユーザーでもほかの人のメモは閲覧できない', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { data, error } = await client.from('memos').select('id').eq('id', othersMemoId)

      expect(error).toBeNull()
      expect(data).toHaveLength(0)
    })
  })

  describe('INSERT', () => {
    it('未ログインユーザーはメモを作成できない', async () => {
      const { error } = await anonClient.from('memos').insert({ body: '未ログイン作成テスト' })

      expect(error).not.toBeNull()
      expect(error?.code).toBe('42501')
    })

    it('一般ユーザーはメモを作成できない', async () => {
      const client = await createAuthedClient(TEST_USERS.member)
      const { error } = await client.from('memos').insert({ body: '一般ユーザー作成テスト' })

      expect(error).not.toBeNull()
      expect(error?.code).toBe('42501')
    })

    it('管理者ユーザーはメモを作成でき、author_id は自分になる', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { data, error } = await client
        .from('memos')
        .insert({ body: '管理者作成テスト' })
        .select('id, author_id')
        .single()

      expect(error).toBeNull()
      expect(data?.author_id).toBe(TEST_USERS.admin.id)

      if (data) createdMemoIds.push(data.id)
    })

    it('管理者ユーザーでもほかの人を author にしたメモは作成できない', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { error } = await client
        .from('memos')
        .insert({ author_id: TEST_USERS.member.id, body: 'なりすまし作成テスト' })

      expect(error).not.toBeNull()
      expect(error?.code).toBe('42501')
    })
  })

  describe('UPDATE', () => {
    it('一般ユーザーはメモを更新できない', async () => {
      const client = await createAuthedClient(TEST_USERS.member)
      const { data, error } = await client
        .from('memos')
        .update({ body: '改ざんされたメモ' })
        .eq('id', othersMemoId)
        .select('id')

      expect(error).toBeNull()
      expect(data).toHaveLength(0)
      expect(await getBody(othersMemoId)).toBe('メモ(RLSテスト・他人)')
    })

    it('管理者ユーザーでもほかの人のメモは更新できない', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { data, error } = await client
        .from('memos')
        .update({ body: '改ざんされたメモ' })
        .eq('id', othersMemoId)
        .select('id')

      expect(error).toBeNull()
      expect(data).toHaveLength(0)
      expect(await getBody(othersMemoId)).toBe('メモ(RLSテスト・他人)')
    })

    it('管理者ユーザーは自分のメモの author_id をほかの人に変えられない', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { error } = await client
        .from('memos')
        .update({ author_id: TEST_USERS.member.id })
        .eq('id', updateTargetMemoId)

      expect(error).not.toBeNull()
      expect(error?.code).toBe('42501')
    })

    it('管理者ユーザーは自分のメモを更新できる', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { data, error } = await client
        .from('memos')
        .update({ body: '更新後のメモ' })
        .eq('id', updateTargetMemoId)
        .select('body')
        .single()

      expect(error).toBeNull()
      expect(data?.body).toBe('更新後のメモ')
    })
  })

  describe('DELETE', () => {
    it('一般ユーザーはメモを削除できない', async () => {
      const client = await createAuthedClient(TEST_USERS.member)
      const { data, error } = await client
        .from('memos')
        .delete()
        .eq('id', othersMemoId)
        .select('id')

      expect(error).toBeNull()
      expect(data).toHaveLength(0)
      expect(await getBody(othersMemoId)).toBe('メモ(RLSテスト・他人)')
    })

    it('管理者ユーザーでもほかの人のメモは削除できない', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { data, error } = await client
        .from('memos')
        .delete()
        .eq('id', othersMemoId)
        .select('id')

      expect(error).toBeNull()
      expect(data).toHaveLength(0)
      expect(await getBody(othersMemoId)).toBe('メモ(RLSテスト・他人)')
    })

    it('管理者ユーザーは自分のメモを削除できる', async () => {
      const client = await createAuthedClient(TEST_USERS.admin)
      const { error } = await client.from('memos').delete().eq('id', deleteTargetMemoId)

      expect(error).toBeNull()
      expect(await getBody(deleteTargetMemoId)).toBeUndefined()
    })
  })
})
