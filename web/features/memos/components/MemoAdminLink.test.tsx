import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import MemoAdminLink from './MemoAdminLink'
import { useAuth } from '@/contexts/AuthProvider'

vi.mock('@/contexts/AuthProvider', () => ({
  useAuth: vi.fn(),
}))

describe('MemoAdminLink', () => {
  it('管理者でない場合は何も表示しない', () => {
    vi.mocked(useAuth).mockReturnValue({
      isAdmin: false,
    } as ReturnType<typeof useAuth>)

    const { container } = render(<MemoAdminLink />)

    expect(container).toBeEmptyDOMElement()
  })

  it('管理者の場合はメモページへのリンクを表示する', () => {
    vi.mocked(useAuth).mockReturnValue({
      isAdmin: true,
    } as ReturnType<typeof useAuth>)

    render(<MemoAdminLink />)

    expect(screen.getByRole('link', { name: 'メモ' })).toHaveAttribute('href', '/admin/memos')
  })
})
