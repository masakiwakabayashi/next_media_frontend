import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../../supabase/tests/helpers'
import type { Database } from '../database/database.types'
import { getCategories, getCategoryBySlug } from './categoryRepository'

const prefix = `repo-test-${randomUUID()}`
// 名前順の確認のため、後ろになる方を先に作る
const slugs = [`${prefix}-b`, `${prefix}-a`]

let supabase: SupabaseClient<Database>

beforeAll(async () => {
  supabase = await createAuthedClient(TEST_USERS.member)

  const { error } = await adminClient
    .from('categories')
    .insert(slugs.map((slug) => ({ name: slug, slug })))
  if (error) {
    throw new Error(`fixture category作成に失敗しました: ${error.message}`)
  }
})

describe('getCategories', () => {
  it('カテゴリを名前順に返す', async () => {
    const categories = await getCategories(supabase)
    const created = categories.filter((category) => category.slug.startsWith(prefix))

    expect(created.map((category) => category.slug)).toEqual([`${prefix}-a`, `${prefix}-b`])
  })
})

describe('getCategoryBySlug', () => {
  it('slug が一致するカテゴリを返す', async () => {
    const category = await getCategoryBySlug(supabase, slugs[0])

    expect(category).toMatchObject({ name: slugs[0], slug: slugs[0] })
  })

  it('存在しない slug は null を返す', async () => {
    expect(await getCategoryBySlug(supabase, `${prefix}-none`)).toBeNull()
  })
})

afterAll(async () => {
  await adminClient.from('categories').delete().in('slug', slugs)
})
