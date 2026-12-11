import { defineConfig } from 'vitest/config'
import * as dotenv from 'dotenv'
import * as path from 'path'

// ローカル Supabase に接続するテスト（RLS テストと、shared / web の repositories のテスト）の設定。
// それ以外の Web のユニットテストは web/vitest.config.ts を使う。
// 接続先はローカル Supabase。値は web/.env.test から読む（CI では環境変数で渡す）
dotenv.config({ path: path.resolve(__dirname, 'web/.env.test') })

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'web'),
      // server-only は Next.js に同梱されているもので代用する（テストでは何もしない）
      'server-only': path.resolve(__dirname, 'web/node_modules/next/dist/compiled/server-only/empty.js'),
    },
  },
  test: {
    include: [
      'supabase/tests/**/*.test.ts',
      'shared/src/**/*.test.ts',
      'web/external/repositories/**/*.test.ts',
    ],
    environment: 'node',
    // 同じ DB を使い、件数を数えるテストもあるため、ファイルは1つずつ実行する
    fileParallelism: false,
  },
})
