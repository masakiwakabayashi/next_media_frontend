import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import {
  getDraftPostForEdit,
  getDraftPosts,
  getPost,
  getPostMetaBySlug,
  getPostOptions,
  getPostsByCategoryPage,
  getPostsByTagPage,
  getPostsPage,
  getPublishedPostForEdit,
} from './postRepository.server'

// サーバー用クライアントは Cookie が必要なため、ログイン済みのクライアントに差し替える
const server = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => server.client,
}))

// このテストの記事だけを拾うためのキーワード。カテゴリとタグの名前にも使う
const keyword = `kw${randomUUID().replaceAll('-', '')}`
const publishedSlug = `repo-test-${randomUUID()}`
const draftSlug = `repo-test-${randomUUID()}`

let categoryId: string
let tagId: string
let publishedId: string
let draftId: string

beforeAll(async () => {
  server.client = await createAuthedClient(TEST_USERS.admin)

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', TEST_USERS.admin.id)
    .single()
  if (profileError || !profile) {
    throw new Error(`管理者ユーザーのprofileが見つかりません: ${profileError?.message}`)
  }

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

  const common = {
    author_id: profile.id,
    category_id: categoryId,
    title: keyword,
    content: 'テスト本文',
    published_at: '2026-01-01T00:00:00Z',
  }
  const { data: posts, error: postError } = await adminClient
    .from('posts')
    .insert([
      { ...common, slug: publishedSlug, status: 'published' as const },
      { ...common, slug: draftSlug, status: 'draft' as const },
    ])
    .select('id, slug')
  if (postError || !posts) {
    throw new Error(`fixture post作成に失敗しました: ${postError?.message}`)
  }
  publishedId = posts.find((post) => post.slug === publishedSlug)!.id
  draftId = posts.find((post) => post.slug === draftSlug)!.id

  const { error: linkError } = await adminClient
    .from('post_tags')
    .insert([publishedId, draftId].map((postId) => ({ post_id: postId, tag_id: tagId })))
  if (linkError) {
    throw new Error(`fixture post_tag作成に失敗しました: ${linkError.message}`)
  }
})

// クエリの内容は shared 側のテストで確認しているため、ここではつながりだけを確認する
describe('公開済み記事の読み取り', () => {
  it('一覧・カテゴリ別・タグ別は公開済みの記事を返す', async () => {
    const pages = await Promise.all([
      getPostsPage({ query: keyword }),
      getPostsByCategoryPage({ categorySlug: keyword }),
      getPostsByTagPage({ tagSlug: keyword }),
    ])

    for (const page of pages) {
      expect(page.posts.map((post) => post.id)).toEqual([publishedId])
    }
  })

  it('getPost は公開済みの記事を返す', async () => {
    expect(await getPost(publishedSlug)).toMatchObject({ id: publishedId })
  })
})

describe('getPostMetaBySlug', () => {
  it('公開済みの記事のメタデータを返す', async () => {
    expect(await getPostMetaBySlug(publishedSlug)).toEqual({
      title: keyword,
      content: 'テスト本文',
      image_path: null,
    })
  })

  it('下書きは null を返す', async () => {
    expect(await getPostMetaBySlug(draftSlug)).toBeNull()
  })
})

describe('getDraftPostForEdit', () => {
  it('下書きの記事をタグ付きで返す', async () => {
    const post = await getDraftPostForEdit(draftSlug)

    expect(post).toMatchObject({ id: draftId, status: 'draft', category_id: categoryId })
    expect(post?.post_tags.map((postTag) => postTag.tag.id)).toEqual([tagId])
  })

  it('公開済みの記事は null を返す', async () => {
    expect(await getDraftPostForEdit(publishedSlug)).toBeNull()
  })
})

describe('getPublishedPostForEdit', () => {
  it('公開済みの記事を返す', async () => {
    expect(await getPublishedPostForEdit(publishedSlug)).toMatchObject({
      id: publishedId,
      status: 'published',
    })
  })

  it('下書きは null を返す', async () => {
    expect(await getPublishedPostForEdit(draftSlug)).toBeNull()
  })
})

describe('getPostOptions', () => {
  it('公開済みの記事だけを選択肢にする', async () => {
    const ids = (await getPostOptions()).map((option) => option.id)

    expect(ids).toContain(publishedId)
    expect(ids).not.toContain(draftId)
  })
})

describe('getDraftPosts', () => {
  it('下書きの記事だけを返す', async () => {
    const ids = (await getDraftPosts()).map((post) => post.id)

    expect(ids).toContain(draftId)
    expect(ids).not.toContain(publishedId)
  })
})

// post_tags の行は cascade で消える
afterAll(async () => {
  await adminClient.from('posts').delete().in('slug', [publishedSlug, draftSlug])
  await adminClient.from('categories').delete().eq('slug', keyword)
  await adminClient.from('tags').delete().eq('slug', keyword)
})
