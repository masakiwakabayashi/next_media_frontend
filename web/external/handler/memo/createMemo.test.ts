import { describe, it, expect, vi, beforeEach } from 'vitest'
import { revalidatePath } from 'next/cache'
import { createMemoAction } from './createMemo'
import { createMemo } from '@/external/repositories/memoRepository.server'
import type { Memo } from '@/types/memo'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: vi.fn().mockResolvedValue({}),
}))
vi.mock('@/external/repositories/memoRepository.server', () => ({
  createMemo: vi.fn(),
}))

const savedMemo: Memo = {
  id: '6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b',
  body: '駅前のラーメン屋',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockReset()
  vi.mocked(createMemo).mockReset().mockResolvedValue({ data: savedMemo, error: null })
})

describe('createMemoAction', () => {
  it('前後の空白を除いた本文でメモを作成する', async () => {
    const result = await createMemoAction({ body: '  駅前のラーメン屋\n' })

    expect(result).toEqual({ data: savedMemo, error: null })
    expect(createMemo).toHaveBeenCalledWith(expect.anything(), '駅前のラーメン屋')
    expect(revalidatePath).toHaveBeenCalledWith('/admin/memos')
  })

  it('空白だけの場合はバリデーションエラーを返す', async () => {
    const result = await createMemoAction({ body: '   ' })

    expect(result).toEqual({ data: null, error: 'メモを入力してください' })
    expect(createMemo).not.toHaveBeenCalled()
  })

  it('2000文字を超える場合はバリデーションエラーを返す', async () => {
    const result = await createMemoAction({ body: 'あ'.repeat(2001) })

    expect(result).toEqual({ data: null, error: 'メモは2000文字以内で入力してください' })
    expect(createMemo).not.toHaveBeenCalled()
  })

  it('作成に失敗した場合はエラーを返し、再検証しない', async () => {
    vi.mocked(createMemo).mockResolvedValue({ data: null, error: 'insert failed' })

    const result = await createMemoAction({ body: '駅前のラーメン屋' })

    expect(result).toEqual({ data: null, error: 'insert failed' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
