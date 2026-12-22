# @iivanpopov/kubb-svelte-query

This package is a [Kubb v5](https://kubb.dev) plugin for [`@tanstack/svelte-query`](https://tanstack.com/query/latest/docs/framework/svelte/overview) v6 and Svelte 5 runes. It works with `@kubb/plugin-fetch`, `@kubb/plugin-axios`, `@kubb/plugin-ky`, `@kubb/plugin-client`, and `@iivanpopov/kubb`.

## Install

```bash
pnpm add -D @iivanpopov/kubb-svelte-query kubb
pnpm add @tanstack/svelte-query
```

## Usage

### Use with Kubb

Add `pluginSvelteQuery` to `kubb.config.ts`:

```ts
import { pluginSvelteQuery } from "@iivanpopov/kubb-svelte-query"
import { adapterOas } from "@kubb/adapter-oas"
import { pluginFetch } from "@kubb/plugin-fetch"
import { pluginTs } from "@kubb/plugin-ts"
import { defineConfig } from "kubb"

export default defineConfig({
  input: "./openapi.json",
  output: { path: "./gen/api", clean: true },
  adapter: adapterOas(),
  plugins: [pluginTs(), pluginFetch(), pluginSvelteQuery()],
})
```

### Use with `@iivanpopov/kubb`

Pass `pluginSvelteQuery` in the `plugins` array:

```ts
import { defineConfig } from "@iivanpopov/kubb"
import { pluginSvelteQuery } from "@iivanpopov/kubb-svelte-query"

export default defineConfig({
  input: "./openapi.json",
  plugins: [
    pluginSvelteQuery({
      output: { path: "./queries.ts", mode: "file" },
    }),
  ],
})
```

## Options and Output

- With `hooks: false` (default), the plugin emits `queryOptions`, `infiniteQueryOptions`, `mutationOptions`, `queryKey`, and `mutationKey` helpers.
- Set `hooks: true` to emit Svelte 5 `create*` hooks (`createQuery`, `createInfiniteQuery`, and `createMutation`).
- Set `returnType` to `"data"` or `"full"` to match your client plugin.
- Configure `group`, `output`, `infinite`, `resolver`, and `macros` as in other Kubb v5 query plugins.

## License

ISC
