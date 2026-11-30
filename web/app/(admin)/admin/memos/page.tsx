import { Metadata } from 'next'
import Link from 'next/link'
import MemoManager from '@/features/memos/components/MemoManager'
import { getMemos } from '@/external/repositories/memoRepository.server'

export const metadata: Metadata = {
  title: 'メモ',
}

export default async function AdminMemosPage() {
  const memos = await getMemos()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">メモ</h1>
        <Link
          href="/admin"
          className="text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
        >
          ← ダッシュボードへ
        </Link>
      </div>

      <MemoManager initialMemos={memos} />
    </div>
  )
}
