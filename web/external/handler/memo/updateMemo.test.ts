import { describe, it, expect, vi, beforeEach } from 'vitest'
import { revalidatePath } from 'next/cache'
import { updateMemoAction } from './updateMemo'
import { updateMemo } from '@/external/repositories/memoRepository.server'
import type { Memo } from '@/types/memo'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: vi.fn().mockResolvedValue({}),
}))
vi.mock('@/external/repositories/memoRepository.server', () => ({
  updateMemo: vi.fn(),
}))

const MEMO_ID = '6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b'

const savedMemo: Memo = {
  id: MEMO_ID,
  body: '駅前のラーメン屋',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockReset()
  vi.mocked(updateMemo).mockReset().mockResolvedValue({ data: savedMemo, error: null })
})

describe('updateMemoAction', () => {
  it('メモを更新する', async () => {
    const result = await updateMemoAction({ id: MEMO_ID, body: '駅前のラーメン屋' })

    expect(result).toEqual({ data: savedMemo, error: null })
    expect(updateMemo).toHaveBeenCalledWith(expect.anything(), MEMO_ID, '駅前のラーメン屋')
    expect(revalidatePath).toHaveBeenCalledWith('/admin/memos')
  })

  it('IDが不正な場合はエラーを返す', async () => {
    const result = await updateMemoAction({ id: 'not-a-uuid', body: '駅前のラーメン屋' })

    expect(result).toEqual({ data: null, error: 'メモの指定が不正です' })
    expect(updateMemo).not.toHaveBeenCalled()
  })

  it('空の場合はバリデーションエラーを返す', async () => {
    const result = await updateMemoAction({ id: MEMO_ID, body: '' })

    expect(result).toEqual({ data: null, error: 'メモを入力してください' })
    expect(updateMemo).not.toHaveBeenCalled()
  })

  it('更新に失敗した場合はエラーを返し、再検証しない', async () => {
    vi.mocked(updateMemo).mockResolvedValue({ data: null, error: 'メモが見つかりません' })

    const result = await updateMemoAction({ id: MEMO_ID, body: '駅前のラーメン屋' })

    expect(result).toEqual({ data: null, error: 'メモが見つかりません' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
