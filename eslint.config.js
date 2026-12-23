// Lint rules for `npm run check`.
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'checks/', '.wrangler/', 'dist/', 'docs/records/'] },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { sourceType: 'module', globals: { ...globals.serviceworker } } },
  { files: ['eslint.config.js', 'scripts/**/*.mjs', 'prelive/**/*.mjs'], languageOptions: { sourceType: 'module', globals: { ...globals.node } } },
];
