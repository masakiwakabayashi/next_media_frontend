import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../../supabase/tests/helpers'
import type { Database } from '../database/database.types'
import type { PostsCursor, PostsPage } from '../../types/post'
import {
  getPost,
  getPostsByCategoryPage,
  getPostsByTagPage,
  getPostsPage,
} from './postRepository'

// このテストの記事だけを検索で拾うためのキーワード。カテゴリとタグの名前にも使う
const keyword = `kw${randomUUID().replaceAll('-', '')}`

// 管理者は RLS 上は下書きも読めるため、公開済みへの絞り込み漏れを検出できる
let supabase: SupabaseClient<Database>
let authorProfileId: string
let categoryId: string
let tagId: string
const createdPostIds: string[] = []
// 公開済みの記事（新しい順）。後ろの2件は published_at が同じ
let publishedIds: string[]
let publishedSlug: string
let draftSlug: string
let archivedSlug: string

// カテゴリとタグを付けた記事を1件作る
async function createFixturePost({
  status = 'published',
  publishedAt,
  title = keyword,
  content = 'テスト本文',
}: {
  status?: 'draft' | 'published' | 'archived'
  publishedAt: string
  title?: string
  content?: string
}) {
  const { data, error } = await adminClient
    .from('posts')
    .insert({
      author_id: authorProfileId,
      category_id: categoryId,
      title,
      slug: `repo-test-${randomUUID()}`,
      content,
      status,
      // 公開後に下書きへ戻した記事を想定し、公開日時は status に関係なく入れる
      published_at: publishedAt,
    })
    .select('id, slug')
    .single()
  if (error || !data) {
    throw new Error(`fixture post作成に失敗しました: ${error?.message}`)
  }
  createdPostIds.push(data.id)

  const { error: linkError } = await adminClient
    .from('post_tags')
    .insert({ post_id: data.id, tag_id: tagId })
  if (linkError) {
    throw new Error(`fixture post_tag作成に失敗しました: ${linkError.message}`)
  }
  return data
}

beforeAll(async () => {
  supabase = await createAuthedClient(TEST_USERS.admin)

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', TEST_USERS.admin.id)
    .single()
  if (profileError || !profile) {
    throw new Error(`管理者ユーザーのprofileが見つかりません: ${profileError?.message}`)
  }
  authorProfileId = profile.id

  const { data: category, error: categoryError } = await adminClient
    .from('categories')
    .insert({ name: keyword, slug: keyword })
    .select('id')
    .single()
  if (categoryError || !category) {
    throw new Error(`fixture category作成に失敗しました: ${categoryError?.message}`)
  }
  categoryId = category.id

  const { data: tag, error: tagError } = await adminClient
    .from('tags')
    .insert({ name: keyword, slug: keyword })
    .select('id')
    .single()
  if (tagError || !tag) {
    throw new Error(`fixture tag作成に失敗しました: ${tagError?.message}`)
  }
  tagId = tag.id

  const newest = await createFixturePost({
    publishedAt: '2026-01-03T00:00:00Z',
    // 本文の一致を確かめるため、この記事だけキーワードを本文に入れる
    title: 'テスト記事',
    content: `本文の${keyword}です`,
  })
  const sameTimeA = await createFixturePost({ publishedAt: '2026-01-01T00:00:00Z' })
  const sameTimeB = await createFixturePost({ publishedAt: '2026-01-01T00:00:00Z' })
  const draft = await createFixturePost({ status: 'draft', publishedAt: '2026-01-02T00:00:00Z' })
  const archived = await createFixturePost({
    status: 'archived',
    publishedAt: '2026-01-02T00:00:00Z',
  })

  // published_at が同じ記事は id の降順
  publishedIds = [newest.id, ...[sameTimeA.id, sameTimeB.id].sort().reverse()]
  publishedSlug = newest.slug
  draftSlug = draft.slug
  archivedSlug = archived.slug
})

// 1件ずつ最後のページまで読み、記事の id を順に返す
async function readAllIds(
  fetchPage: (cursor: PostsCursor | null) => Promise<PostsPage>
): Promise<string[]> {
  const ids: string[] = []
  let cursor: PostsCursor | null = null
  do {
    const page: PostsPage = await fetchPage(cursor)
    ids.push(...page.posts.map((post) => post.id))
    cursor = page.nextCursor
    // カーソルが進まない不具合があっても終わるようにする
  } while (cursor && ids.length <= 10)
  return ids
}

describe('getPostsPage', () => {
  it('公開済みの記事だけを新しい順に返す', async () => {
    const page = await getPostsPage(supabase, { query: keyword })

    expect(page.posts.map((post) => post.id)).toEqual(publishedIds)
    expect(page.nextCursor).toBeNull()
  })

  it('カーソルで次のページを読むと重複や漏れがない', async () => {
    const ids = await readAllIds((cursor) =>
      getPostsPage(supabase, { query: keyword, cursor, pageSize: 1 })
    )

    expect(ids).toEqual(publishedIds)
  })

  it('検索語にフィルタの記号が含まれていても検索できる', async () => {
    const page = await getPostsPage(supabase, { query: `,"(${keyword})*\\` })

    expect(page.posts.map((post) => post.id)).toEqual(publishedIds)
  })
})

describe('getPostsByCategoryPage', () => {
  it('カテゴリの公開済みの記事だけを返し、次のページも読める', async () => {
    const ids = await readAllIds((cursor) =>
      getPostsByCategoryPage(supabase, { categorySlug: keyword, cursor, pageSize: 1 })
    )

    expect(ids).toEqual(publishedIds)
  })

  it('存在しないカテゴリは空を返す', async () => {
    const page = await getPostsByCategoryPage(supabase, { categorySlug: `none-${keyword}` })

    expect(page).toEqual({ posts: [], nextCursor: null })
  })
})

describe('getPostsByTagPage', () => {
  it('タグの公開済みの記事だけを返し、次のページも読める', async () => {
    const ids = await readAllIds((cursor) =>
      getPostsByTagPage(supabase, { tagSlug: keyword, cursor, pageSize: 1 })
    )

    expect(ids).toEqual(publishedIds)
  })

  it('存在しないタグは空を返す', async () => {
    const page = await getPostsByTagPage(supabase, { tagSlug: `none-${keyword}` })

    expect(page).toEqual({ posts: [], nextCursor: null })
  })
})

describe('getPost', () => {
  it('公開済みの記事を返す', async () => {
    const post = await getPost(supabase, publishedSlug)

    expect(post?.slug).toBe(publishedSlug)
  })

  it('下書きの記事は null を返す', async () => {
    expect(await getPost(supabase, draftSlug)).toBeNull()
  })

  it('アーカイブした記事は null を返す', async () => {
    expect(await getPost(supabase, archivedSlug)).toBeNull()
  })

  it('存在しない slug は null を返す', async () => {
    expect(await getPost(supabase, `none-${keyword}`)).toBeNull()
  })
})

// テストデータの後始末。post_tags の行は cascade で消える
afterAll(async () => {
  if (createdPostIds.length > 0) {
    await adminClient.from('posts').delete().in('id', createdPostIds)
  }
  await adminClient.from('categories').delete().eq('slug', keyword)
  await adminClient.from('tags').delete().eq('slug', keyword)
})
