// server-side only: ログインユーザーのセッション（Cookie）を引き継ぎ、RLS を適用した状態で memos を読み書きする。
// memos の RLS は「管理者が自分の書いたメモだけ」に絞っているため、ここでは author_id で絞り込まない。
// メモは web の管理画面だけで使うので shared には置かない。
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from 'shared/external/database/database.types'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import type { Memo } from '@/types/memo'

const MEMO_SELECT = 'id, body, created_at, updated_at'

// 新しい順に一覧を返す
export async function getMemos(): Promise<Memo[]> {
  const supabase = await createServerSupabaseClient()
  const { data, error } = await supabase
    .from('memos')
    .select(MEMO_SELECT)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching memos:', error)
    return []
  }

  return data || []
}

// 以下は Server Action（external/handler/memo）から、呼び出し元の
// セッションを引き継いだ supabase クライアントを受け取って書き込む。
// author_id は DB の既定値（auth.uid()）で決まるため渡さない。

export async function createMemo(
  supabase: SupabaseClient<Database>,
  body: string
): Promise<{ data: Memo | null; error: string | null }> {
  const { data, error } = await supabase
    .from('memos')
    .insert({ body })
    .select(MEMO_SELECT)
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  return { data, error: null }
}

// RLS で対象外の行は更新されず、エラーにもならないため、
// 1件も更新されなかった場合は「見つからない」として扱う。
export async function updateMemo(
  supabase: SupabaseClient<Database>,
  id: string,
  body: string
): Promise<{ data: Memo | null; error: string | null }> {
  const { data, error } = await supabase
    .from('memos')
    .update({ body })
    .eq('id', id)
    .select(MEMO_SELECT)
    .maybeSingle()

  if (error) {
    return { data: null, error: error.message }
  }

  if (!data) {
    return { data: null, error: 'メモが見つかりません' }
  }

  return { data, error: null }
}

export async function deleteMemo(
  supabase: SupabaseClient<Database>,
  id: string
): Promise<{ error: string | null }> {
  const { data, error } = await supabase
    .from('memos')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) {
    return { error: error.message }
  }

  if (!data || data.length === 0) {
    return { error: 'メモが見つかりません' }
  }

  return { error: null }
}
