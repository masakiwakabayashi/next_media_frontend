import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import AdminMemosPage from './page'
import { getMemos } from '@/external/repositories/memoRepository.server'
import type { Memo } from '@/types/memo'

vi.mock('@/external/repositories/memoRepository.server', () => ({
  getMemos: vi.fn(),
}))
vi.mock('@/features/memos/components/MemoManager', () => ({
  default: ({ initialMemos }: { initialMemos: unknown }) => (
    <div data-testid="memo-manager">{JSON.stringify(initialMemos)}</div>
  ),
}))

const memos: Memo[] = [
  {
    id: 'm1',
    body: '駅前のラーメン屋',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

describe('AdminMemosPage', () => {
  it('取得したメモをMemoManagerに渡す', async () => {
    vi.mocked(getMemos).mockResolvedValue(memos)

    const jsx = await AdminMemosPage()
    render(jsx)

    expect(screen.getByRole('heading', { name: 'メモ' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← ダッシュボードへ' })).toHaveAttribute(
      'href',
      '/admin'
    )
    expect(JSON.parse(screen.getByTestId('memo-manager').textContent ?? '[]')).toEqual(memos)
  })
})
