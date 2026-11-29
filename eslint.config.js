import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // The demo app is plain Node JavaScript with no build step, so it needs Node's globals declared.
    files: ['demo-app/**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly', fetch: 'readonly', URL: 'readonly' },
    },
  },
  {
    // The shop page runs in the browser, so it uses the browser's globals instead.
    files: ['demo-app/public/**/*.js', 'demo-app/public/**/*.mjs'],
    languageOptions: {
      globals: {
        document: 'readonly',
        Node: 'readonly',
        fetch: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
      },
    },
  },
  {
    // The core must stay free of SDKs and adapter code (see AGENTS.md).
    files: ['src/core/**/*.ts', 'src/ports/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@slack/*', '@microsoft/*', 'node:sqlite', 'better-sqlite3', 'pg', 'dotenv'],
              message: 'No SDKs in core or ports.',
            },
            {
              group: ['**/adapters/**', '**/config/**', '**/app'],
              message: 'Core and ports must not import adapters, config or app.',
            },
          ],
        },
      ],
    },
  },
  {
    // Adapters talk to each other only through the core, so its rules (like approvals) can't be skipped.
    files: ['src/adapters/**/*.ts'],
    ignores: ['src/adapters/**/*.test.ts'],
    rules: {
      // The typescript-eslint version so an adapter can still import the Core type it is handed.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\./(?!\\.\\./)',
              message: 'An adapter must not import another adapter; go through the core.',
            },
            {
              regex: '^\\.\\./\\.\\./(core/(?!types(/|$))|app(\\.js)?$)',
              message: 'Adapters may import only core/types, ports and config.',
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
  {
    // Adapter tests may use real core output (like the help reply) as fixtures, but still not other adapters.
    files: ['src/adapters/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\./(?!\\.\\./)',
              message: 'An adapter must not import another adapter; go through the core.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
