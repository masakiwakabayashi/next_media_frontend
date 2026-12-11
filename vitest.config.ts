import { defineConfig } from 'vitest/config'
import * as dotenv from 'dotenv'
import * as path from 'path'

// ローカル Supabase に接続するテスト（RLS テストと shared の読み取りクエリのテスト）の設定。
// Web のユニットテストは web/vitest.config.ts を使う。
// 接続先はローカル Supabase。値は web/.env.test から読む（CI では環境変数で渡す）
dotenv.config({ path: path.resolve(__dirname, 'web/.env.test') })

export default defineConfig({
  test: {
    include: ['supabase/tests/**/*.test.ts', 'shared/src/**/*.test.ts'],
    environment: 'node',
  },
})
