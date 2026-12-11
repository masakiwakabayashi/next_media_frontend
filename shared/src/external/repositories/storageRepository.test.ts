import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  adminClient,
  anonClient,
  createAuthedClient,
  TEST_USERS,
} from '../../../../supabase/tests/helpers'
import type { Database } from '../database/database.types'
import { attachImageUrls } from './storageRepository'

const BUCKET = 'post-images'
const objectKey = `repo-test/${randomUUID()}.png`

let supabase: SupabaseClient<Database>

beforeAll(async () => {
  supabase = await createAuthedClient(TEST_USERS.member)

  const { error } = await adminClient.storage
    .from(BUCKET)
    .upload(objectKey, new Blob(['repo-test'], { type: 'image/png' }))
  if (error) {
    throw new Error(`fixture画像のアップロードに失敗しました: ${error.message}`)
  }
})

describe('attachImageUrls', () => {
  it('Storage のキーには取得できる署名付きURLを付ける', async () => {
    const [item] = await attachImageUrls(supabase, [{ image_path: objectKey }])

    expect(item.image_path).toBe(objectKey)
    const response = await fetch(item.image_url!)
    expect(response.ok).toBe(true)
    expect(await response.text()).toBe('repo-test')
  })

  it('同じキーを持つ要素には、どちらにもURLを付ける', async () => {
    const items = await attachImageUrls(supabase, [
      { image_path: objectKey },
      { image_path: objectKey },
    ])

    expect(items[0].image_url).toBeTruthy()
    expect(items[1].image_url).toBe(items[0].image_url)
  })

  it.each(['/images/sample.png', 'https://example.com/a.png', 'data:image/png;base64,AA=='])(
    '署名の不要なパス %s はそのまま返す',
    async (path) => {
      const [item] = await attachImageUrls(supabase, [{ image_path: path }])

      expect(item.image_url).toBe(path)
    }
  )

  it('image_path が null なら image_url も null にする', async () => {
    const [item] = await attachImageUrls(supabase, [{ image_path: null }])

    expect(item.image_url).toBeNull()
  })

  it('存在しないキーは null にする', async () => {
    const [item] = await attachImageUrls(supabase, [{ image_path: `${objectKey}.none` }])

    expect(item.image_url).toBeNull()
  })

  it('未ログインではURLを発行できず null にする', async () => {
    const [item] = await attachImageUrls(anonClient, [{ image_path: objectKey }])

    expect(item.image_url).toBeNull()
  })

  it('空の配列は空の配列を返す', async () => {
    expect(await attachImageUrls(supabase, [])).toEqual([])
  })
})

afterAll(async () => {
  await adminClient.storage.from(BUCKET).remove([objectKey])
})
