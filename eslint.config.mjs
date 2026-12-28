import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier';
import checkFile from 'eslint-plugin-check-file';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Written by `supabase start` — bundled edge-runtime code, minified, not ours to lint.
    // Without this, running the local stack fails `pnpm lint`, which is a CI gate.
    'supabase/.temp/**',
    'supabase/.branches/**',
    // Git-ignored audit evidence: screenshots and the throwaway scripts that produced them.
    'audit-captures/**',
    // Playwright output: bundled report and trace viewers.
    'e2e/.results/**',
    'e2e/.report/**',
  ]),
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // A leading underscore names a value on purpose left unused: a field dropped from a row with
      // `const { secret: _secret, ...rest } = row`, or a parameter a signature requires.
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
        },
      ],
    },
  },
  // Enforce kebab-case for TS/TSX files and folders
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'check-file': checkFile,
    },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        {
          'src/**/*.{ts,tsx}': 'KEBAB_CASE',
        },
        {
          ignoreMiddleExtensions: true, // allows *.test.ts
        },
      ],
      'check-file/folder-naming-convention': [
        'error',
        {
          // kebab-case for all folders, excluding Next.js dynamic [id] and route groups (frontend)
          'src/**/!(*[*]*|*(*)*)/': 'KEBAB_CASE',
        },
      ],
    },
  },
  // No hard-coded sizes on the shared components that take token keys: the TSX half of
  // stylelint's nessi/no-literal-values. `<Skeleton height={240} />` is a pixel value the token
  // map already names (`height="dimension-sm"`); see the token map in
  // src/components/indicators/skeleton/index.tsx. Tests may still exercise the numeric form.
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/**/__tests__/**', 'src/**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'JSXOpeningElement[name.name=/^Skeleton(Text|Circle)?$/] > JSXAttribute[name.name=/^(width|height|size)$/] > JSXExpressionContainer > Literal[raw=/^[0-9]/]',
          message:
            'A numeric size on a Skeleton is a hard-coded pixel value. Use a token key (thumb-xl, dimension-sm, spacing-700, …) from the token map in src/components/indicators/skeleton/index.tsx.',
        },
      ],
    },
  },
  // Barrels of components with stylesheets ship every member to the page: a CSS-module import is a
  // side effect, so nothing behind the barrel is tree-shaken. `{ Button } from
  // '@/components/controls'` put Input, Select, Tabs, Pagination and react-hook-form into the
  // listing page's first load (perf diagnosis 2026-12-09); `{ FlagTrigger } from
  // '@/features/flags'` put the report sheet's yup schema on listing, shop and member pages.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/__tests__/**', 'src/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/components/controls',
              message: "Import the component itself: '@/components/controls/button'.",
            },
            {
              name: '@/features/flags',
              importNames: ['FlagTrigger', 'FlagBottomSheet'],
              message: "Import the component itself: '@/features/flags/components/flag-trigger'.",
            },
            {
              name: '@/components/media/doodle',
              message: "Import the drawing itself: '@/components/media/doodle/cart'.",
            },
          ],
        },
      ],
    },
  },
  // Enforce kebab-case for SCSS files (uses processor since ESLint can't parse SCSS)
  {
    files: ['src/**/*.scss'],
    processor: 'check-file/eslint-processor-check-file',
    plugins: {
      'check-file': checkFile,
    },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        {
          'src/**/*.scss': 'KEBAB_CASE',
        },
        {
          ignoreMiddleExtensions: true, // allows *.module.scss
        },
      ],
    },
  },
]);

export default eslintConfig;
