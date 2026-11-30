'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createMemoAction } from '@/external/handler/memo/createMemo'
import { updateMemoAction } from '@/external/handler/memo/updateMemo'
import { deleteMemoAction } from '@/external/handler/memo/deleteMemo'
import { MEMO_BODY_MAX_LENGTH } from '@/external/schemas/memoSchema'
import type { Memo } from '@/types/memo'

type Props = {
  initialMemos: Memo[]
}

type EditState = {
  id: string
  body: string
}

const textareaClassName =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'

export default function MemoManager({ initialMemos }: Props) {
  const router = useRouter()
  const [memos, setMemos] = useState(initialMemos)
  const [newBody, setNewBody] = useState('')
  const [editState, setEditState] = useState<EditState | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)

    const { data, error: err } = await createMemoAction({ body: newBody })
    setIsSubmitting(false)

    if (err || !data) {
      setError(err ?? 'メモの作成に失敗しました')
      return
    }

    setMemos((prev) => [data, ...prev])
    setNewBody('')
    router.refresh()
  }

  async function handleUpdate(e: FormEvent) {
    e.preventDefault()
    if (!editState) return
    setError(null)
    setIsSubmitting(true)

    const { data, error: err } = await updateMemoAction(editState)
    setIsSubmitting(false)

    if (err || !data) {
      setError(err ?? 'メモの更新に失敗しました')
      return
    }

    setMemos((prev) => prev.map((memo) => (memo.id === data.id ? data : memo)))
    setEditState(null)
    router.refresh()
  }

  async function handleDelete(id: string) {
    setError(null)
    setIsSubmitting(true)

    const { error: err } = await deleteMemoAction({ id })
    setIsSubmitting(false)
    setDeleteTargetId(null)

    if (err) {
      setError(err)
      return
    }

    setMemos((prev) => prev.filter((memo) => memo.id !== id))
    router.refresh()
  }

  return (
    <div className="space-y-8">
      {/* 新規作成フォーム */}
      <div className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <form onSubmit={handleCreate} className="space-y-3">
          <label
            htmlFor="new-memo"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            新しいメモ
          </label>
          <textarea
            id="new-memo"
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            required
            rows={4}
            maxLength={MEMO_BODY_MAX_LENGTH}
            className={textareaClassName}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 dark:text-zinc-500">
              {newBody.length} / {MEMO_BODY_MAX_LENGTH}
            </span>
            <button
              type="submit"
              disabled={isSubmitting || newBody.trim() === ''}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {isSubmitting ? '保存中...' : '追加'}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {/* メモ一覧 */}
      <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            メモ一覧（{memos.length}件）
          </h2>
        </div>

        {memos.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-zinc-400">メモがありません</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {memos.map((memo) =>
              editState?.id === memo.id ? (
                <li key={memo.id} className="px-6 py-4">
                  <form onSubmit={handleUpdate} className="space-y-3">
                    <textarea
                      aria-label="メモを編集"
                      value={editState.body}
                      onChange={(e) => setEditState({ ...editState, body: e.target.value })}
                      required
                      rows={4}
                      maxLength={MEMO_BODY_MAX_LENGTH}
                      className={textareaClassName}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditState(null)}
                        className="rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        キャンセル
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting || editState.body.trim() === ''}
                        className="rounded border border-zinc-900 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                      >
                        保存
                      </button>
                    </div>
                  </form>
                </li>
              ) : (
                <li key={memo.id} className="space-y-2 px-6 py-4">
                  <p className="whitespace-pre-wrap break-words text-sm text-zinc-800 dark:text-zinc-200">
                    {memo.body}
                  </p>
                  <div className="flex items-center justify-between gap-4">
                    <time
                      dateTime={memo.created_at}
                      className="text-xs text-zinc-400 dark:text-zinc-500"
                    >
                      {formatDateTime(memo.created_at)}
                    </time>
                    {deleteTargetId === memo.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-red-600 dark:text-red-400">
                          削除しますか？
                        </span>
                        <button
                          onClick={() => setDeleteTargetId(null)}
                          className="rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                        >
                          キャンセル
                        </button>
                        <button
                          onClick={() => handleDelete(memo.id)}
                          disabled={isSubmitting}
                          className="rounded bg-red-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          削除する
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setDeleteTargetId(null)
                            setEditState({ id: memo.id, body: memo.body })
                          }}
                          className="rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                        >
                          編集
                        </button>
                        <button
                          onClick={() => {
                            setEditState(null)
                            setDeleteTargetId(memo.id)
                          }}
                          className="rounded border border-red-200 px-2 py-0.5 text-xs text-red-500 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                        >
                          削除
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              )
            )}
          </ul>
        )}
      </div>
    </div>
  )
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}
