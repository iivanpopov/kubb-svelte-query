export { default, pluginSvelteQuery, pluginSvelteQueryName } from "./plugin.ts"
export { resolverSvelteQuery } from "./resolvers/resolver-svelte-query.ts"
export {
  definePageParam,
  mutationKeyTransformer,
  queryKeyTransformer,
} from "@internals/tanstack-query"
export type { PageParamFn } from "@internals/tanstack-query"
export type {
  PluginSvelteQuery,
  ResolverSvelteQuery,
  KeyTransformer,
  Transformer,
} from "./types.ts"
