const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// モバイルは記事の表示のみ。管理者がログインすると RLS 上は書き込めてしまうため、
// 書き込みのコードを入れないことで守る。
// rpc() で書き込み用の関数を呼ぶなど、ここで検出できないものはレビューで確認する。
const message =
  'モバイルは表示のみです。書き込み（DB・Storage）は Web アプリで行ってください。';

const noWriteSelectors = [
  // DB への書き込み
  'CallExpression[callee.property.name=/^(insert|update|delete|upsert)$/]',
  // Storage への書き込み
  'CallExpression[callee.property.name=/^(upload|uploadToSignedUrl|createSignedUploadUrl)$/]',
  // remove などは名前が一般的なので、storage.from(...) に続くものだけを対象にする
  'CallExpression[callee.property.name=/^(remove|move|copy)$/][callee.object.callee.object.property.name="storage"]',
];

module.exports = defineConfig([
  globalIgnores(['dist/*', '.expo/*', 'expo-env.d.ts']),
  expoConfig,
  {
    rules: {
      'no-restricted-syntax': [
        'error',
        ...noWriteSelectors.map((selector) => ({ selector, message })),
      ],
    },
  },
  // supabase/tests は secret key を扱うため、テスト以外から読み込まない。
  {
    files: ['**/*.{ts,tsx,js}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/supabase/tests/**'],
              message: 'テスト用のコードは、テスト以外から読み込めません。',
            },
          ],
        },
      ],
    },
  },
]);
