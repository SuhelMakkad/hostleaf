import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Flat config for the Worker. No React/Next plugins — this is a plain TypeScript
// Cloudflare Worker. Mirrors the dashboard's unused-vars rule so `_`-prefixed
// args/vars are intentionally ignored.
export default tseslint.config(
  {
    ignores: ['dist/**', '.wrangler/**', 'node_modules/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/consistent-type-definitions': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
    },
  }
);
