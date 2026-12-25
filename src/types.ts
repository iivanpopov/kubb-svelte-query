import type { ast } from "@internals/ast"
import type { ClientSelector, ResolvedContractClient } from "@internals/client"
import type { PluginOptions, ResolvedPluginOptions } from "@internals/shared/types"
import type {
  InfiniteConfig,
  MutationConfig,
  QueryConfig,
  KeyTransformer,
} from "@internals/tanstack-query"
import type { PluginType, Resolver, ResolverInput } from "@kubb/kit"

export type { InfiniteConfig, KeyTransformer, Transformer } from "@internals/tanstack-query"

/** Resolver for Svelte Query that provides naming methods for option and key helpers. */
export type ResolverSvelteQuery = Resolver & {
  /** Names for a query operation: its key helpers and options helper. */
  query: {
    keyName: (node: ast.OperationNode) => string
    keyTypeName: (node: ast.OperationNode) => string
    optionsName: (node: ast.OperationNode) => string
  }
  /** Names for an infinite query operation: its key helpers and options helper. */
  infiniteQuery: {
    keyName: (node: ast.OperationNode) => string
    keyTypeName: (node: ast.OperationNode) => string
    optionsName: (node: ast.OperationNode) => string
  }
  /** Names for a mutation operation: its options helper and key helper. */
  mutation: {
    optionsName: (node: ast.OperationNode) => string
    keyName: (node: ast.OperationNode) => string
  }
}

export type QueryKeyTransformer = KeyTransformer
export type MutationKeyTransformer = KeyTransformer

export type PluginSvelteQueryOptions = PluginOptions<PluginSvelteQueryResolvedOptions> & {
  client?: ClientSelector
  returnType?: "data" | "full"
  infinite?: Partial<InfiniteConfig> | false
  queryKey?: QueryKeyTransformer
  query?: Partial<QueryConfig> | false
  mutationKey?: MutationKeyTransformer
  mutation?: Partial<MutationConfig> | false
  resolver?: ResolverInput<ResolverSvelteQuery>
  macros?: ast.Macro[]
}

export type PluginSvelteQueryResolvedOptions =
  ResolvedPluginOptions<PluginSvelteQueryResolvedOptions> & {
    client: ResolvedContractClient
    returnType?: "data" | "full"
    infinite: NonNullable<InfiniteConfig> | false
    queryKey: QueryKeyTransformer | null
    query: NonNullable<Required<QueryConfig>> | false
    mutationKey: MutationKeyTransformer | null
    mutation: NonNullable<Required<MutationConfig>> | false
    resolver: ResolverSvelteQuery
  }

export type PluginSvelteQuery = PluginType<
  "plugin-svelte-query",
  PluginSvelteQueryOptions,
  PluginSvelteQueryResolvedOptions,
  ResolverSvelteQuery
>

declare global {
  // oxlint-disable-next-line typescript/no-namespace -- Kubb augments the global Kubb.PluginRegistry namespace
  namespace Kubb {
    interface PluginRegistry {
      "plugin-svelte-query": PluginSvelteQuery
    }
  }
}
