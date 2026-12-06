import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['build/', 'build-e2e/', 'build-e2e-offline/', 'dist/', 'coverage/', 'public/', 'node_modules/', 'test-results/', 'playwright-report/', 'remote/'] },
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
  // tests reach into the page through window.ride (typed in src/state.ts, but the page's types are not the tests')
  { files: ['e2e/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
);
