import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['build/', 'dist/', 'coverage/', 'public/', 'node_modules/', 'test-results/', 'playwright-report/', 'remote/'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-restricted-properties': ['error',
        { property: 'innerHTML', message: 'Build DOM nodes, or set textContent.' },
        { property: 'outerHTML', message: 'Build DOM nodes, or set textContent.' },
        { property: 'insertAdjacentHTML', message: 'Build DOM nodes, or set textContent.' }],
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-restricted-imports': ['error', { patterns: [{ group: ['@supabase/*'], message: 'Only src/net/client.ts talks to Supabase.' }] }],
    },
  },
  { files: ['src/net/client.ts'], rules: { 'no-restricted-imports': 'off' } },
  // shortcut: the old inline script, moved as it was. M4 splits it into modules and drops this block.
  { files: ['src/main.ts'], rules: { 'no-empty': 'off', 'no-restricted-properties': 'off', '@typescript-eslint/ban-ts-comment': 'off',
    '@typescript-eslint/no-unused-vars': 'off', '@typescript-eslint/no-unused-expressions': 'off' } },
  // tests reach into the page through window.ride, which has no type until M4 documents it
  { files: ['e2e/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
);
