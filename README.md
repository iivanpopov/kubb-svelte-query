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

Enable `svelteQuery` in `kubb.config.ts`:

```ts
import { defineConfig } from "@iivanpopov/kubb"

export default defineConfig({
  input: "./openapi.json",
  svelteQuery: true,
})
```

## Options and Output

- The plugin emits `queryOptions`, `infiniteQueryOptions`, `mutationOptions`, `queryKey`, and `mutationKey` helpers for `@tanstack/svelte-query` v6 (`createQuery(() => fooQueryOptions(...))`, `createInfiniteQuery(() => fooInfiniteQueryOptions(...))`, `createMutation(() => fooMutationOptions(...))`).
- Set `returnType` to `"data"` or `"full"` to match your client plugin.
- Configure `group`, `output`, `infinite`, `resolver`, and `macros` as in other Kubb v5 query plugins.

## License

ISC
