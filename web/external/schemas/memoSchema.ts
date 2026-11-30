import { z } from 'zod'

// DB の check 制約（前後の空白を除いて 1〜2000 文字）と合わせている
export const MEMO_BODY_MAX_LENGTH = 2000

export const memoBodySchema = z
  .string()
  .trim()
  .min(1, 'メモを入力してください')
  .max(MEMO_BODY_MAX_LENGTH, `メモは${MEMO_BODY_MAX_LENGTH}文字以内で入力してください`)

export const createMemoSchema = z.object({
  body: memoBodySchema,
})

const memoIdSchema = z.uuid('メモの指定が不正です')

export const updateMemoSchema = z.object({
  id: memoIdSchema,
  body: memoBodySchema,
})

export const deleteMemoSchema = z.object({
  id: memoIdSchema,
})
