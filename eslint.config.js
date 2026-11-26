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
    // The core must stay free of SDKs and adapter code (see AGENTS.md).
    files: ['src/core/**/*.ts', 'src/ports/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@slack/*', '@microsoft/*', 'better-sqlite3', 'pg', 'dotenv'],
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
    rules: {
      'no-restricted-imports': [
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
            },
          ],
        },
      ],
    },
  },
  prettier,
);
