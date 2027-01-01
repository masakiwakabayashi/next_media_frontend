import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { adminClient, createAuthedClient, TEST_USERS } from '../../../supabase/tests/helpers'
import type { CreatePostData } from '@/types/post'
import {
  attachTagsToPost,
  createPost,
  updatePost,
  updatePostTags,
  uploadPostImage,
} from './postRepository'

// ブラウザ用クライアントは、ログイン済みのクライアントに差し替える
const browser = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/client', () => ({
  get supabase() {
    return browser.client
  },
}))

const prefix = `repo-test-${randomUUID()}`
const tagSlugs = [`${prefix}-tag1`, `${prefix}-tag2`]

let admin: Awaited<ReturnType<typeof createAuthedClient>>
let authorProfileId: string
let tagIds: string[]
const uploadedPaths: string[] = []

function postData(slug: string): CreatePostData {
  return {
    author_id: authorProfileId,
    category_id: null,
    title: 'テスト記事',
    slug,
    content: 'テスト本文',
    image_path: null,
    status: 'draft',
    published_at: null,
  } as CreatePostData
}

async function createFixturePost(name: string) {
  const { data, error } = await createPost(admin, postData(`${prefix}-${name}`))
  if (error || !data) {
    throw new Error(`fixture post作成に失敗しました: ${error}`)
  }
  return data.id
}

async function findTagIds(postId: string) {
  const { data } = await adminClient.from('post_tags').select('tag_id').eq('post_id', postId)
  return (data ?? []).map((row) => row.tag_id).sort()
}

beforeAll(async () => {
  admin = await createAuthedClient(TEST_USERS.admin)
  browser.client = admin

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', TEST_USERS.admin.id)
    .single()
  if (profileError || !profile) {
    throw new Error(`管理者ユーザーのprofileが見つかりません: ${profileError?.message}`)
  }
  authorProfileId = profile.id

  const { data: tags, error: tagError } = await adminClient
    .from('tags')
    .insert(tagSlugs.map((slug) => ({ name: slug, slug })))
    .select('id')
  if (tagError || !tags) {
    throw new Error(`fixture tag作成に失敗しました: ${tagError?.message}`)
  }
  tagIds = tags.map((tag) => tag.id).sort()
})

describe('createPost', () => {
  it('記事を作成して id を返す', async () => {
    const slug = `${prefix}-create`

    const { data, error } = await createPost(admin, postData(slug))

    expect(error).toBeNull()
    const { data: row } = await adminClient.from('posts').select('id').eq('slug', slug).single()
    expect(data?.id).toBe(row?.id)
  })

  it('slug が重複する場合はエラーを返す', async () => {
    await createFixturePost('duplicate')

    const { data, error } = await createPost(admin, postData(`${prefix}-duplicate`))

    expect(data).toBeNull()
    expect(error).toBeTruthy()
  })
})

describe('updatePost', () => {
  it('指定した項目を更新する', async () => {
    const id = await createFixturePost('update')

    expect(await updatePost(id, { title: '更新後' })).toEqual({ error: null })
    const { data } = await adminClient.from('posts').select('title').eq('id', id).single()
    expect(data?.title).toBe('更新後')
  })

  it('id の形式が不正な場合はエラーを返す', async () => {
    const { error } = await updatePost('invalid-id', { title: '更新後' })

    expect(error).toBeTruthy()
  })
})

describe('attachTagsToPost', () => {
  it('記事にタグを付ける', async () => {
    const id = await createFixturePost('attach')

    expect(await attachTagsToPost(admin, id, tagIds)).toEqual({ error: null })
    expect(await findTagIds(id)).toEqual(tagIds)
  })
})

describe('updatePostTags', () => {
  it('タグを渡したものに入れ替え、空なら全て外す', async () => {
    const id = await createFixturePost('retag')
    await attachTagsToPost(admin, id, [tagIds[0]])

    expect(await updatePostTags(id, [tagIds[1]])).toEqual({ error: null })
    expect(await findTagIds(id)).toEqual([tagIds[1]])

    expect(await updatePostTags(id, [])).toEqual({ error: null })
    expect(await findTagIds(id)).toEqual([])
  })
})

describe('uploadPostImage', () => {
  it('originals/posts/ に原本をアップロードし、変換後の posts/*.webp を返す', async () => {
    const file = new File(['repo-test'], 'photo.png', { type: 'image/png' })

    const { path, error } = await uploadPostImage(file)
    const originalPath = path?.replace(/^posts\/(.+)\.webp$/, 'originals/posts/$1.png')
    if (originalPath) uploadedPaths.push(originalPath)

    expect(error).toBeNull()
    expect(path).toMatch(/^posts\/[0-9a-f-]+\.webp$/)
    const { data } = await adminClient.storage.from('post-images').download(originalPath!)
    expect(await data?.text()).toBe('repo-test')
  })
})

// post_tags の行は cascade で消える
afterAll(async () => {
  await adminClient.from('posts').delete().like('slug', `${prefix}%`)
  await adminClient.from('tags').delete().in('slug', tagSlugs)
  if (uploadedPaths.length > 0) {
    await adminClient.storage.from('post-images').remove(uploadedPaths)
  }
})
