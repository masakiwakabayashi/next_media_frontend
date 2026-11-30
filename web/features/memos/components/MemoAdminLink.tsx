'use client'

import Link from 'next/link'
import { useAuth } from '@/contexts/AuthProvider'

// 管理者にだけ、メモページへのリンクを表示する（一般ユーザーには何も表示しない）
// 幅は下にある検索欄（入力欄 + 検索ボタン）全体と同じにしている。
export default function MemoAdminLink() {
  const { isAdmin } = useAuth()

  if (!isAdmin) return null

  return (
    <Link
      href="/admin/memos"
      className="mb-6 block w-full rounded-lg bg-zinc-900 px-4 py-2 text-center text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
    >
      メモ
    </Link>
  )
}
