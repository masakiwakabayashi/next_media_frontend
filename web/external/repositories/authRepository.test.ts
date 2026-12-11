import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { adminClient } from '../../../supabase/tests/helpers'
import {
  exchangeCodeForSession,
  getSession,
  onAuthStateChange,
  requestPasswordReset,
  signInWithPassword,
  signOut,
  updatePassword,
  verifyEmailOtp,
} from './authRepository'

// ブラウザ用クライアントは、テストごとの未ログインのクライアントに差し替える
const browser = vi.hoisted(() => ({ client: undefined as unknown }))
vi.mock('@/lib/supabase/client', () => ({
  get supabase() {
    return browser.client
  },
}))

function createSignedOutClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  )
}

// ログアウトやパスワード変更が他のテストに影響しないように、専用のユーザーを作る
const email = `repo-test-${randomUUID()}@example.com`
const password = randomUUID()
let userId: string

beforeAll(async () => {
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user) {
    throw new Error(`fixture user作成に失敗しました: ${error?.message}`)
  }
  userId = data.user.id
})

beforeEach(() => {
  browser.client = createSignedOutClient()
})

describe('signInWithPassword / getSession / signOut', () => {
  it('ログインするとセッションができ、ログアウトすると消える', async () => {
    expect(await signInWithPassword(email, password)).toEqual({ error: null })
    expect((await getSession())?.user.id).toBe(userId)

    await signOut()
    expect(await getSession()).toBeNull()
  })

  it('パスワードが違う場合はエラーを返す', async () => {
    const { error } = await signInWithPassword(email, 'wrong-password')

    expect(error).toBeTruthy()
    expect(await getSession()).toBeNull()
  })
})

describe('onAuthStateChange', () => {
  it('状態の変化を通知し、解除した後は通知しない', async () => {
    const callback = vi.fn()
    const unsubscribe = onAuthStateChange(callback)

    await signInWithPassword(email, password)
    expect(callback).toHaveBeenCalledWith('SIGNED_IN', expect.anything())

    unsubscribe()
    callback.mockClear()
    await signOut()
    expect(callback).not.toHaveBeenCalled()
  })
})

describe('verifyEmailOtp', () => {
  it('正しいトークンならセッションができる', async () => {
    const { data } = await adminClient.auth.admin.generateLink({ type: 'recovery', email })
    const client = createSignedOutClient()

    const result = await verifyEmailOtp(client, {
      type: 'recovery',
      token_hash: data.properties!.hashed_token,
    })

    expect(result).toEqual({ error: null })
    expect((await client.auth.getSession()).data.session?.user.id).toBe(userId)
  })

  it('不正なトークンはエラーを返す', async () => {
    const { error } = await verifyEmailOtp(createSignedOutClient(), {
      type: 'recovery',
      token_hash: 'invalid',
    })

    expect(error).toBeTruthy()
  })
})

// 成功する場合はブラウザでの PKCE の流れが必要なため、失敗する場合だけを確認する
describe('exchangeCodeForSession', () => {
  it('不正なコードはエラーを返す', async () => {
    const { error } = await exchangeCodeForSession(createSignedOutClient(), 'invalid')

    expect(error).toBeTruthy()
  })
})

// メールはローカルの Mailpit に届く（外部には送られない）
describe('requestPasswordReset', () => {
  it('再設定メールを依頼できる', async () => {
    // 同じユーザーへのメールは間隔を空ける必要がある（config.toml の max_frequency = "1s"）
    await new Promise((resolve) => setTimeout(resolve, 1100))
    vi.stubGlobal('window', { location: { origin: 'http://localhost:3000' } })

    expect(await requestPasswordReset(email)).toEqual({ error: null })

    vi.unstubAllGlobals()
  })
})

describe('updatePassword', () => {
  it('未ログインではエラーを返す', async () => {
    const { error } = await updatePassword(randomUUID())

    expect(error).toBeTruthy()
  })

  it('ログイン中のユーザーのパスワードを変更する', async () => {
    const newPassword = randomUUID()
    await signInWithPassword(email, password)

    expect(await updatePassword(newPassword)).toEqual({ error: null })

    browser.client = createSignedOutClient()
    expect(await signInWithPassword(email, newPassword)).toEqual({ error: null })
  })
})

// profile はユーザーを削除しても残るため、先に消す
afterAll(async () => {
  if (!userId) return
  await adminClient.from('profiles').delete().eq('user_id', userId)
  await adminClient.auth.admin.deleteUser(userId)
})
