import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import globals from 'globals'
import { defineConfig } from 'eslint/config'

// This package isolates the parser's supported TS 6 peer; app typechecking stays on TS 7.
export default defineConfig(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/dist-server/**', '**/.runtime/**', 'qa/fixtures/runtime-*/**'] },
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] },
  },
)
