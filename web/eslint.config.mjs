import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// テストコード（テスト用のコードを読み込める）
const testFiles = ["**/*.test.{ts,tsx}", "**/*.spec.ts", "e2e/**"];

// supabase/tests は secret key を扱うため、テスト以外から読み込まない。
const testCodePattern = {
  group: ["**/supabase/tests/**"],
  message: "テスト用のコードは、テスト以外から読み込めません。",
};

const supabaseClientMessage =
  "Supabaseへの問い合わせは external/repositories 配下に作成し、そちらを呼び出してください。";

const supabaseClientPaths = [
  { name: "@/lib/supabase/client", message: supabaseClientMessage },
  { name: "@/lib/supabase/server", message: supabaseClientMessage },
];

const supabaseClientPattern = {
  group: ["**/lib/supabase/client", "**/lib/supabase/server"],
  message: supabaseClientMessage,
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  // 同じルールを複数の設定に書くと後のもので上書きされるため、対象ごとにまとめて指定する。
  // Supabaseへの問い合わせは external/repositories 配下に閉じ込め、
  // ページ/コンポーネントから直接呼び出すのを禁止する。
  {
    files: ["**/*.{ts,tsx}"],
    ignores: ["external/**/*.{ts,tsx}", ...testFiles],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: supabaseClientPaths,
          patterns: [supabaseClientPattern, testCodePattern],
        },
      ],
    },
  },
  {
    files: ["external/**/*.{ts,tsx}"],
    ignores: testFiles,
    rules: {
      "no-restricted-imports": ["error", { patterns: [testCodePattern] }],
    },
  },
  // テストにも、Supabaseの呼び出し元の制限はかける
  {
    files: testFiles,
    ignores: ["external/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: supabaseClientPaths, patterns: [supabaseClientPattern] },
      ],
    },
  },
]);

export default eslintConfig;
