import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vite-plus'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

const internalAliases = {
  '@internals/ast': path.resolve(rootDir, 'src/internals/ast/src/index.ts'),
  '@internals/client': path.resolve(rootDir, 'src/internals/client/src/index.ts'),
  '@internals/shared/types': path.resolve(rootDir, 'src/internals/shared/src/types.ts'),
  '@internals/shared': path.resolve(rootDir, 'src/internals/shared/src/index.ts'),
  '@internals/tanstack-query': path.resolve(rootDir, 'src/internals/tanstack-query/src/index.ts'),
  '@internals/utils': path.resolve(rootDir, 'src/internals/utils/src/index.ts'),
}

export default defineConfig({
  plugins: [
    {
      name: 'svelte-component-stub-for-tests',
      load(id) {
        if (id.endsWith('.svelte')) {
          return 'export default {}'
        }
      },
    },
  ],
  resolve: {
    alias: internalAliases,
  },
  pack: {
    entry: ['src/index.ts'],
    format: 'esm',
    dts: true,
    clean: true,
    platform: 'node',
    fixedExtension: false,
    alias: internalAliases,
  },
  test: {
    include: ['src/**/*.test.ts'],
    server: {
      deps: {
        inline: ['@tanstack/svelte-query'],
      },
    },
  },
  fmt: {
    printWidth: 100,
    semi: false,
    singleQuote: true,
    ignorePatterns: ['dist/**', 'src/internals/**'],
    sortImports: {
      groups: [
        'type-builtin',
        'builtin',
        'type-external',
        'external',
        ['type-subpath', 'type-internal'],
        ['subpath', 'internal'],
        'type-parent',
        'parent',
        'type-sibling',
        'sibling',
        'type-index',
        'index',
        'unknown',
      ],
    },
  },
  lint: {
    plugins: ['oxc', 'typescript', 'unicorn', 'import'],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    ignorePatterns: ['dist/**', 'src/internals/**'],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    categories: {
      correctness: 'error',
    },
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'typescript/no-empty-object-type': 'error',
      'typescript/no-explicit-any': 'error',
      'typescript/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      'typescript/consistent-type-exports': [
        'error',
        { fixMixedExportsWithInlineTypeSpecifier: false },
      ],
      'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
    },
  },
})
