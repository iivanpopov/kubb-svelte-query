import path from "node:path"
import { fileURLToPath } from "node:url"

import { oxfmt } from "@iivanpopov/oxfmt"
import { oxlint } from "@iivanpopov/oxlint"
import { defineConfig } from "vite-plus"

const rootDir = path.dirname(fileURLToPath(import.meta.url))

const internalAliases = {
  "@internals/ast": path.resolve(rootDir, "src/internals/ast/src/index.ts"),
  "@internals/client": path.resolve(rootDir, "src/internals/client/src/index.ts"),
  "@internals/shared/types": path.resolve(rootDir, "src/internals/shared/src/types.ts"),
  "@internals/shared": path.resolve(rootDir, "src/internals/shared/src/index.ts"),
  "@internals/tanstack-query": path.resolve(rootDir, "src/internals/tanstack-query/src/index.ts"),
  "@internals/utils": path.resolve(rootDir, "src/internals/utils/src/index.ts"),
}

export default defineConfig({
  plugins: [
    {
      name: "svelte-component-stub-for-tests",
      load(id) {
        if (id.endsWith(".svelte")) {
          return "export default {}"
        }
      },
    },
  ],
  resolve: {
    alias: internalAliases,
  },
  pack: {
    entry: ["src/index.ts"],
    format: "esm",
    dts: true,
    clean: true,
    platform: "node",
    fixedExtension: false,
    alias: internalAliases,
  },
  test: {
    include: ["src/**/*.test.ts"],
    server: {
      deps: {
        inline: ["@tanstack/svelte-query"],
      },
    },
  },
  fmt: oxfmt({
    ignorePatterns: ["src/internals/**"],
  }),
  lint: oxlint({
    vitePlus: true,
    vitest: true,
    node: true,
    ignorePatterns: ["src/internals/**"],
    overrides: [
      {
        files: ["src/index.ts", "src/plugin.ts"],
        rules: {
          "import/no-default-export": "off",
        },
      },
    ],
  }),
})
