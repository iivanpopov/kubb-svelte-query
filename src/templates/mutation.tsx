import { ast } from "@internals/ast"
import { resolveClientOperation } from "@internals/client"
import {
  buildResponseTypes,
  classifyOperation,
  HookFile,
  MutationKey,
  resolveHookFile,
} from "@internals/tanstack-query"
import { defineTemplate } from "@kubb/kit"
import { File, Type } from "@kubb/renderer-jsx"

import type { PluginSvelteQuery } from "../types"
import { MutationOptions } from "../components/mutation-options.tsx"
import {
  buildClientRequestConfigAlias,
  CLIENT_REQUEST_CONFIG_TYPE_NAME,
  resolveFullResultAliasName,
} from "../components/shared.ts"

/**
 * Built-in template for mutation helpers. Emits `fooMutationKey` and `fooMutationOptions` per
 * POST/PUT/DELETE operation (configurable via `mutation.methods`).
 */
export const mutationOperation = defineTemplate<PluginSvelteQuery>({
  kind: ast.node.kinds.operation,
  render(node, ctx) {
    if (!ast.http.isOperation(node)) return null
    const { query, mutation, client } = ctx.options

    const { isMutation } = classifyOperation(node, { query, mutation })

    if (!isMutation) return null

    const importPath = mutation ? mutation.importPath : "@tanstack/svelte-query"

    const contractOp = resolveClientOperation({ node, pluginName: client.pluginName })
    if (!contractOp) return null

    const mutationOptionsName = ctx.resolver.mutation.optionsName(node)
    const mutationKeyName = ctx.resolver.mutation.keyName(node)

    const hook = resolveHookFile(node, {
      variant: "mutation",
      contractOp,
      returnType: ctx.options.returnType,
    })

    const isFullReturn = hook.returnType !== "data"
    const resultAlias = isFullReturn ? resolveFullResultAliasName(node, hook.tsResolver) : undefined
    const fullResultType = isFullReturn
      ? buildResponseTypes(node, hook.tsResolver, {
          returnType: hook.returnType,
          typedHeaders: hook.contractOp.typedHeaders,
        }).TData
      : undefined

    return (
      <HookFile hook={hook}>
        <Type name={CLIENT_REQUEST_CONFIG_TYPE_NAME}>{buildClientRequestConfigAlias()}</Type>
        {resultAlias && fullResultType && <Type name={resultAlias}>{fullResultType}</Type>}

        <MutationKey name={mutationKeyName} node={node} transformer={ctx.options.mutationKey} />

        <File.Import names={[{ name: "mutationOptions", space: "value" }]} path={importPath} />

        <MutationOptions
          name={mutationOptionsName}
          clientName={contractOp.name}
          mutationKeyName={mutationKeyName}
          node={node}
          tsResolver={hook.tsResolver}
          dataType={resultAlias}
          clientReturnType={contractOp.returnType}
          returnType={hook.returnType}
          typedHeaders={hook.contractOp.typedHeaders}
        />
      </HookFile>
    )
  },
})
