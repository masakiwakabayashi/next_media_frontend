'use server'

import { revalidatePath } from 'next/cache'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { createMemo } from '@/external/repositories/memoRepository.server'
import { createMemoSchema } from '@/external/schemas/memoSchema'
import type { Memo } from '@/types/memo'

// 管理者以外の insert は memos の RLS で拒否される。
export async function createMemoAction(
  input: unknown
): Promise<{ data: Memo | null; error: string | null }> {
  const parsed = createMemoSchema.safeParse(input)

  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? '入力内容が不正です' }
  }

  const supabase = await createServerSupabaseClient()
  const result = await createMemo(supabase, parsed.data.body)

  if (result.error) {
    return result
  }

  revalidatePath('/admin/memos')

  return result
}
