import type { TemplateContext } from "@kubb/kit"
import { ast } from "@internals/ast"
import { resolveClientOperation, resolveOperationTypes } from "@internals/client"
import {
  buildResponseTypes,
  classifyOperation,
  getDefaultPageParamsWarning,
  HookFile,
  matchesInfinite,
  resolveHookFile,
  resolvePageParamType,
} from "@internals/tanstack-query"
import { defineTemplate } from "@kubb/kit"
import { File, Type } from "@kubb/renderer-jsx"

import type { PluginSvelteQuery } from "../types"
import { InfiniteQueryOptions } from "../components/infinite-query-options.tsx"
import { QueryKey } from "../components/query-key.tsx"
import {
  buildClientRequestConfigAlias,
  CLIENT_REQUEST_CONFIG_TYPE_NAME,
  resolveFullResultAliasName,
} from "../components/shared.ts"

const matchesInfiniteQuery = (
  node: ast.OperationNode,
  ctx: TemplateContext<PluginSvelteQuery>,
): boolean => {
  if (!ast.http.isOperation(node)) return false
  const { query, mutation, infinite } = ctx.options

  const { isQuery, isMutation } = classifyOperation(node, { query, mutation })
  const infiniteOptions = infinite && typeof infinite === "object" ? infinite : null
  if (!isQuery || isMutation || !infiniteOptions) return false

  return matchesInfinite(node, infiniteOptions)
}

/**
 * Built-in template for infinite query helpers. Enabled when `pluginSvelteQuery({ infinite: { ... }
 * })`.
 */
export const infiniteQueryOperation = defineTemplate<PluginSvelteQuery>({
  kind: ast.node.kinds.operation,
  render(node, ctx) {
    if (!matchesInfiniteQuery(node, ctx)) return null
    if (!ast.http.isOperation(node)) return null
    const { query, infinite, client } = ctx.options

    const infiniteOptions = infinite && typeof infinite === "object" ? infinite : null
    if (!infiniteOptions) return null

    const pageParamsWarning = getDefaultPageParamsWarning(node, infiniteOptions)
    if (pageParamsWarning) ctx.warn(pageParamsWarning)

    const importPath = query ? query.importPath : "@tanstack/svelte-query"

    const contractOp = resolveClientOperation({ node, pluginName: client.pluginName })
    if (!contractOp) return null

    const queryOptionsName = ctx.resolver.infiniteQuery.optionsName(node)
    const queryKeyName = ctx.resolver.infiniteQuery.keyName(node)
    const queryKeyTypeName = ctx.resolver.infiniteQuery.keyTypeName(node)

    const hook = resolveHookFile(node, {
      variant: "Infinite",
      contractOp,
      returnType: ctx.options.returnType,
      keyTypeName: queryKeyTypeName,
      extraTypeNames: [
        resolvePageParamType(node, {
          resolver: resolveOperationTypes().resolver,
          initialPageParam: infiniteOptions.initialPageParam,
          queryParam: infiniteOptions.queryParam,
        }).queryParamsTypeName,
      ],
    })
    const { tsResolver } = hook

    const isFullReturn = hook.returnType !== "data"
    const resultAlias = isFullReturn ? resolveFullResultAliasName(node, tsResolver) : undefined
    const fullResultType = isFullReturn
      ? buildResponseTypes(node, tsResolver, {
          returnType: hook.returnType,
          typedHeaders: hook.contractOp.typedHeaders,
        }).TData
      : undefined

    return (
      <HookFile hook={hook}>
        <Type name={CLIENT_REQUEST_CONFIG_TYPE_NAME}>{buildClientRequestConfigAlias()}</Type>
        {resultAlias && fullResultType && <Type name={resultAlias}>{fullResultType}</Type>}

        <QueryKey
          name={queryKeyName}
          typeName={queryKeyTypeName}
          node={node}
          tsResolver={tsResolver}
          transformer={ctx.options.queryKey}
          variant="infiniteQuery"
          exportType
        />

        <File.Import
          names={[
            { name: "infiniteQueryOptions", space: "value" },
            { name: "InfiniteData", space: "type" },
          ]}
          path={importPath}
        />

        <InfiniteQueryOptions
          name={queryOptionsName}
          clientName={contractOp.name}
          queryKeyName={queryKeyName}
          queryKeyTypeName={queryKeyTypeName}
          queryKeyTransformer={ctx.options.queryKey}
          node={node}
          tsResolver={tsResolver}
          dataType={resultAlias}
          cursorParam={infiniteOptions.cursorParam}
          nextParam={infiniteOptions.nextParam}
          previousParam={infiniteOptions.previousParam}
          getNextPageParam={infiniteOptions.getNextPageParam}
          getPreviousPageParam={infiniteOptions.getPreviousPageParam}
          initialPageParam={infiniteOptions.initialPageParam}
          hasExplicitInitialPageParam={infiniteOptions.hasExplicitInitialPageParam}
          queryParam={infiniteOptions.queryParam}
          clientReturnType={contractOp.returnType}
          returnType={hook.returnType}
          typedHeaders={hook.contractOp.typedHeaders}
        />
      </HookFile>
    )
  },
})
