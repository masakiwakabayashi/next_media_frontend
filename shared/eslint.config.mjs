import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  ...tseslint.configs.recommended,
  // supabase/tests は secret key を扱うため、テスト以外から読み込まない。
  {
    files: ["**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/supabase/tests/**"],
              message: "テスト用のコードは、テスト以外から読み込めません。",
            },
          ],
        },
      ],
    },
  },
]);
