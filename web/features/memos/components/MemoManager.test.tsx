import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import MemoManager from './MemoManager'
import { useRouter } from 'next/navigation'
import { createMemoAction } from '@/external/handler/memo/createMemo'
import { updateMemoAction } from '@/external/handler/memo/updateMemo'
import { deleteMemoAction } from '@/external/handler/memo/deleteMemo'
import type { Memo } from '@/types/memo'

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}))
vi.mock('@/external/handler/memo/createMemo', () => ({
  createMemoAction: vi.fn(),
}))
vi.mock('@/external/handler/memo/updateMemo', () => ({
  updateMemoAction: vi.fn(),
}))
vi.mock('@/external/handler/memo/deleteMemo', () => ({
  deleteMemoAction: vi.fn(),
}))

const refresh = vi.fn()

function memo(id: string, body: string): Memo {
  return {
    id,
    body,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  }
}

const initialMemos = [memo('m1', '駅前のラーメン屋'), memo('m2', '商店街のパン屋')]

beforeEach(() => {
  refresh.mockClear()
  vi.mocked(useRouter).mockReturnValue({ refresh } as unknown as ReturnType<typeof useRouter>)
  vi.mocked(createMemoAction).mockReset()
  vi.mocked(updateMemoAction).mockReset()
  vi.mocked(deleteMemoAction).mockReset()
})

describe('MemoManager', () => {
  it('メモの一覧と件数を表示する', () => {
    render(<MemoManager initialMemos={initialMemos} />)

    expect(screen.getByText('メモ一覧（2件）')).toBeInTheDocument()
    expect(screen.getByText('駅前のラーメン屋')).toBeInTheDocument()
    expect(screen.getByText('商店街のパン屋')).toBeInTheDocument()
  })

  it('メモがない場合はその旨を表示する', () => {
    render(<MemoManager initialMemos={[]} />)

    expect(screen.getByText('メモがありません')).toBeInTheDocument()
  })

  it('空白だけのときは追加ボタンを押せない', () => {
    render(<MemoManager initialMemos={[]} />)

    fireEvent.change(screen.getByLabelText('新しいメモ'), { target: { value: '   ' } })

    expect(screen.getByRole('button', { name: '追加' })).toBeDisabled()
  })

  it('メモを追加すると一覧の先頭に表示し、入力欄を空にする', async () => {
    vi.mocked(createMemoAction).mockResolvedValue({
      data: memo('m3', '新しいお店'),
      error: null,
    })
    render(<MemoManager initialMemos={initialMemos} />)

    fireEvent.change(screen.getByLabelText('新しいメモ'), { target: { value: '新しいお店' } })
    fireEvent.click(screen.getByRole('button', { name: '追加' }))

    await waitFor(() => expect(screen.getByText('メモ一覧（3件）')).toBeInTheDocument())
    expect(createMemoAction).toHaveBeenCalledWith({ body: '新しいお店' })
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('新しいお店')
    expect(screen.getByLabelText('新しいメモ')).toHaveValue('')
    expect(refresh).toHaveBeenCalled()
  })

  it('追加に失敗した場合はエラーを表示し、入力内容を残す', async () => {
    vi.mocked(createMemoAction).mockResolvedValue({ data: null, error: 'insert failed' })
    render(<MemoManager initialMemos={[]} />)

    fireEvent.change(screen.getByLabelText('新しいメモ'), { target: { value: '新しいお店' } })
    fireEvent.click(screen.getByRole('button', { name: '追加' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('insert failed')
    expect(screen.getByLabelText('新しいメモ')).toHaveValue('新しいお店')
  })

  it('メモを編集して保存すると、一覧の内容を更新する', async () => {
    vi.mocked(updateMemoAction).mockResolvedValue({
      data: memo('m1', '駅前のラーメン屋（火曜定休）'),
      error: null,
    })
    render(<MemoManager initialMemos={initialMemos} />)

    fireEvent.click(screen.getAllByRole('button', { name: '編集' })[0])
    const textarea = screen.getByLabelText('メモを編集')
    expect(textarea).toHaveValue('駅前のラーメン屋')

    fireEvent.change(textarea, { target: { value: '駅前のラーメン屋（火曜定休）' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(screen.queryByLabelText('メモを編集')).not.toBeInTheDocument())
    expect(screen.getByText('駅前のラーメン屋（火曜定休）')).toBeInTheDocument()
    expect(updateMemoAction).toHaveBeenCalledWith({ id: 'm1', body: '駅前のラーメン屋（火曜定休）' })
  })

  it('編集をキャンセルすると元の表示に戻る', () => {
    render(<MemoManager initialMemos={initialMemos} />)

    fireEvent.click(screen.getAllByRole('button', { name: '編集' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }))

    expect(screen.queryByLabelText('メモを編集')).not.toBeInTheDocument()
    expect(updateMemoAction).not.toHaveBeenCalled()
  })

  it('削除は確認してから実行し、一覧から取り除く', async () => {
    vi.mocked(deleteMemoAction).mockResolvedValue({ error: null })
    render(<MemoManager initialMemos={initialMemos} />)

    fireEvent.click(screen.getAllByRole('button', { name: '削除' })[0])
    expect(deleteMemoAction).not.toHaveBeenCalled()
    expect(screen.getByText('削除しますか？')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '削除する' }))

    await waitFor(() => expect(screen.queryByText('駅前のラーメン屋')).not.toBeInTheDocument())
    expect(deleteMemoAction).toHaveBeenCalledWith({ id: 'm1' })
    expect(screen.getByText('メモ一覧（1件）')).toBeInTheDocument()
  })

  it('削除に失敗した場合はエラーを表示し、メモを残す', async () => {
    vi.mocked(deleteMemoAction).mockResolvedValue({ error: 'メモが見つかりません' })
    render(<MemoManager initialMemos={initialMemos} />)

    fireEvent.click(screen.getAllByRole('button', { name: '削除' })[0])
    fireEvent.click(screen.getByRole('button', { name: '削除する' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('メモが見つかりません')
    expect(screen.getByText('駅前のラーメン屋')).toBeInTheDocument()
  })
})
