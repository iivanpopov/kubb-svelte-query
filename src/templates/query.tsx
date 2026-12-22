import { ast } from "@internals/ast"
import { resolveClientOperation } from "@internals/client"
import {
  buildResponseTypes,
  classifyOperation,
  HookFile,
  resolveHookFile,
} from "@internals/tanstack-query"
import { defineTemplate } from "@kubb/kit"
import { File, Type } from "@kubb/renderer-jsx"

import type { PluginSvelteQuery } from "../types"
import { Query } from "../components/Query.tsx"
import { QueryKey } from "../components/QueryKey.tsx"
import { QueryOptions } from "../components/QueryOptions.tsx"
import {
  buildClientRequestConfigAlias,
  CLIENT_REQUEST_CONFIG_TYPE_NAME,
  resolveFullResultAliasName,
} from "../components/shared.ts"

/**
 * Built-in template for `createQuery` hooks. Emits one `createFoo` hook per GET and QUERY operation
 * (configurable via `query.methods`) plus the matching `fooQueryKey` / `fooQueryOptions` helpers.
 */
export const queryOperation = defineTemplate<PluginSvelteQuery>({
  kind: ast.node.kinds.operation,
  render(node, ctx) {
    if (!ast.http.isOperation(node)) return null
    const { query, mutation, client, hooks } = ctx.options

    const { isQuery, isMutation } = classifyOperation(node, { query, mutation })

    if (!isQuery || isMutation) return null

    const importPath = query ? query.importPath : "@tanstack/svelte-query"

    const contractOp = resolveClientOperation({ node, pluginName: client.pluginName })
    if (!contractOp) return null

    const queryName = ctx.resolver.query.name(node)
    const queryOptionsName = ctx.resolver.query.optionsName(node)
    const queryKeyName = ctx.resolver.query.keyName(node)
    const queryKeyTypeName = ctx.resolver.query.keyTypeName(node)

    const hook = resolveHookFile(node, {
      contractOp,
      keyTypeName: queryKeyTypeName,
      returnType: ctx.options.returnType,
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
          variant="query"
          exportType
        />

        <File.Import names={[{ name: "queryOptions", space: "value" }]} path={importPath} />

        <QueryOptions
          name={queryOptionsName}
          clientName={contractOp.name}
          queryKeyName={queryKeyName}
          queryKeyTypeName={queryKeyTypeName}
          queryKeyTransformer={ctx.options.queryKey}
          node={node}
          tsResolver={tsResolver}
          dataType={resultAlias}
          clientReturnType={contractOp.returnType}
          returnType={hook.returnType}
          typedHeaders={hook.contractOp.typedHeaders}
        />

        {query && hooks && (
          <>
            <File.Import
              names={[
                { name: "createQuery", space: "value" },
                { name: "Accessor", space: "type" },
                { name: "QueryKey", space: "type" },
                { name: "QueryClient", space: "type" },
                { name: "CreateQueryOptions", space: "type" },
              ]}
              path={importPath}
            />
            <Query
              name={queryName}
              queryOptionsName={queryOptionsName}
              queryKeyTypeName={queryKeyTypeName}
              node={node}
              tsResolver={tsResolver}
              dataType={resultAlias}
              returnType={hook.returnType}
              typedHeaders={hook.contractOp.typedHeaders}
            />
          </>
        )}
      </HookFile>
    )
  },
})
