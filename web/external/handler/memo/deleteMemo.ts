'use server'

import { revalidatePath } from 'next/cache'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { deleteMemo } from '@/external/repositories/memoRepository.server'
import { deleteMemoSchema } from '@/external/schemas/memoSchema'

// 自分のメモ以外の delete は memos の RLS で対象外になる。
export async function deleteMemoAction(input: unknown): Promise<{ error: string | null }> {
  const parsed = deleteMemoSchema.safeParse(input)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? '入力内容が不正です' }
  }

  const supabase = await createServerSupabaseClient()
  const result = await deleteMemo(supabase, parsed.data.id)

  if (result.error) {
    return result
  }

  revalidatePath('/admin/memos')

  return result
}
