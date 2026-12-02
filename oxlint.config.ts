import { defineConfig } from 'oxlint';

// Elm-level strictness, after github.com/ronanyeah/effect-ui-vite: no escape hatches from the type checker.
export default defineConfig({
  ignorePatterns: ['vendor/seedbed/engine.js', 'out/**', 'dist/**', '.generated/**', 'public/**'],
  rules: {
    'typescript/no-explicit-any': 'error',
    'typescript/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
    'typescript/no-non-null-assertion': 'error',
    'typescript/ban-ts-comment': 'error',
  },
});
