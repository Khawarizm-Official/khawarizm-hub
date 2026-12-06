import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

/** Restricts imports so each layer only depends on the layers below it (see the README of each src folder). */
function forbidImports(files, patterns, message) {
  return {
    files,
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }] },
  };
}

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'public/**']),
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-ignore': true, 'ts-expect-error': 'allow-with-description' },
      ],
      'no-console': ['error', { allow: ['error', 'warn'] }],
    },
  },
  { files: ['scripts/**/*.ts'], rules: { 'no-console': 'off' } },
  forbidImports(
    ['src/shared/**/*.{ts,tsx}'],
    ['@/features', '@/features/**', '@/server', '@/server/**', '@/app', '@/app/**'],
    'shared/ must not import from features/, server/ or app/.',
  ),
  forbidImports(
    ['src/server/**/*.{ts,tsx}'],
    ['@/features', '@/features/**', '@/app', '@/app/**'],
    'server/ must not import from features/ or app/.',
  ),
  forbidImports(
    ['src/**/*.client.tsx'],
    ['@/server', '@/server/**'],
    'Browser components must not import server code.',
  ),
  forbidImports(
    ['src/features/**/*.{ts,tsx}', 'src/app/**/*.{ts,tsx}'],
    ['@/features/*/**'],
    "Import another feature only through its index.ts (e.g. '@/features/courses').",
  ),
]);

export default eslintConfig;
