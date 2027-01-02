// Lint rules for `npm run check`.
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'checks/', 'packages/*/checks/', '.wrangler/', 'dist/', 'docs/records/'] },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { sourceType: 'module', globals: { ...globals.serviceworker } } },
  { files: ['eslint.config.js', 'scripts/**/*.mjs', 'packages/*/{scripts,old-paths}/**/*.mjs', 'prelive/**/*.mjs'], languageOptions: { sourceType: 'module', globals: { ...globals.node } } },
  { files: ['docs/templates/load-test.js'], languageOptions: { sourceType: 'module', globals: { __ENV: 'readonly' } } },
  { files: ['scripts/roses/page.js', 'scripts/page/questions.js', 'scripts/{budget,ecosystem,figures,norms,outside-reviews,pages,quality,questions,risks,role-questions}/page.js'], languageOptions: { sourceType: 'script', globals: { ...globals.browser } } },
  { files: ['scripts/page/questions.js'], rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^(questionPage|sourceLine|onPage)$' }] } },
  { files: ['scripts/{budget,ecosystem,figures,norms,outside-reviews,pages,quality,questions,risks,role-questions}/page.js'], languageOptions: { globals: { $: 'readonly', D: 'readonly', esc: 'readonly', md: 'readonly', many: 'readonly', questionPage: 'readonly', sourceLine: 'readonly', onPage: 'readonly' } } },
];
