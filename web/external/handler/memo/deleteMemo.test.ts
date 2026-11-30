import { describe, it, expect, vi, beforeEach } from 'vitest'
import { revalidatePath } from 'next/cache'
import { deleteMemoAction } from './deleteMemo'
import { deleteMemo } from '@/external/repositories/memoRepository.server'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: vi.fn().mockResolvedValue({}),
}))
vi.mock('@/external/repositories/memoRepository.server', () => ({
  deleteMemo: vi.fn(),
}))

const MEMO_ID = '6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b'

beforeEach(() => {
  vi.mocked(revalidatePath).mockReset()
  vi.mocked(deleteMemo).mockReset().mockResolvedValue({ error: null })
})

describe('deleteMemoAction', () => {
  it('メモを削除する', async () => {
    const result = await deleteMemoAction({ id: MEMO_ID })

    expect(result).toEqual({ error: null })
    expect(deleteMemo).toHaveBeenCalledWith(expect.anything(), MEMO_ID)
    expect(revalidatePath).toHaveBeenCalledWith('/admin/memos')
  })

  it('IDが不正な場合はエラーを返す', async () => {
    const result = await deleteMemoAction({ id: 'not-a-uuid' })

    expect(result).toEqual({ error: 'メモの指定が不正です' })
    expect(deleteMemo).not.toHaveBeenCalled()
  })

  it('削除に失敗した場合はエラーを返し、再検証しない', async () => {
    vi.mocked(deleteMemo).mockResolvedValue({ error: 'メモが見つかりません' })

    const result = await deleteMemoAction({ id: MEMO_ID })

    expect(result).toEqual({ error: 'メモが見つかりません' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
