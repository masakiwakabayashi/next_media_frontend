'use server'

import { revalidatePath } from 'next/cache'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { updateMemo } from '@/external/repositories/memoRepository.server'
import { updateMemoSchema } from '@/external/schemas/memoSchema'
import type { Memo } from '@/types/memo'

// 自分のメモ以外の update は memos の RLS で対象外になる。
export async function updateMemoAction(
  input: unknown
): Promise<{ data: Memo | null; error: string | null }> {
  const parsed = updateMemoSchema.safeParse(input)

  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? '入力内容が不正です' }
  }

  const supabase = await createServerSupabaseClient()
  const result = await updateMemo(supabase, parsed.data.id, parsed.data.body)

  if (result.error) {
    return result
  }

  revalidatePath('/admin/memos')

  return result
}
