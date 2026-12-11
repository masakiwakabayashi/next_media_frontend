import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import { createTag, deleteTag, updateTag } from './tagRepository'

// ブラウザ用クライアントは、ログイン済みのクライアントに差し替える
const browser = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/client', () => ({
  get supabase() {
    return browser.client
  },
}))

const prefix = `repo-test-${randomUUID()}`

async function findTag(slug: string) {
  const { data } = await adminClient.from('tags').select('id, name').eq('slug', slug).maybeSingle()
  return data
}

beforeAll(async () => {
  browser.client = await createAuthedClient(TEST_USERS.admin)
})

describe('createTag', () => {
  it('タグを作成する', async () => {
    const slug = `${prefix}-create`

    expect(await createTag({ name: slug, slug })).toEqual({ error: null })
    expect(await findTag(slug)).toMatchObject({ name: slug })
  })

  it('slug が重複する場合はエラーを返す', async () => {
    const slug = `${prefix}-duplicate`
    await createTag({ name: slug, slug })

    const { error } = await createTag({ name: `${slug}-2`, slug })

    expect(error).toBeTruthy()
  })
})

describe('updateTag', () => {
  it('タグを更新する', async () => {
    const slug = `${prefix}-update`
    await createTag({ name: slug, slug })
    const tag = await findTag(slug)

    expect(await updateTag(tag!.id, { name: `${slug}-renamed`, slug })).toEqual({ error: null })
    expect(await findTag(slug)).toMatchObject({ name: `${slug}-renamed` })
  })
})

describe('deleteTag', () => {
  it('タグを削除する', async () => {
    const slug = `${prefix}-delete`
    await createTag({ name: slug, slug })
    const tag = await findTag(slug)

    expect(await deleteTag(tag!.id)).toEqual({ error: null })
    expect(await findTag(slug)).toBeNull()
  })

  it('id の形式が不正な場合はエラーを返す', async () => {
    const { error } = await deleteTag('invalid-id')

    expect(error).toBeTruthy()
  })
})

afterAll(async () => {
  await adminClient.from('tags').delete().like('slug', `${prefix}%`)
})
