import type { HookResultProps, InfiniteConfig } from "@internals/tanstack-query"
import type { FunctionParameterNode, ResolverTs } from "@kubb/plugin-ts"
import type { KubbReactNode } from "@kubb/renderer-jsx"
import { ast } from "@internals/ast"
import { buildOperationComments } from "@internals/shared"
import { buildResponseTypes, resolvePageParamType } from "@internals/tanstack-query"
import { createFunctionParameter, createFunctionParameters, functionPrinter } from "@kubb/plugin-ts"
import { Function } from "@kubb/renderer-jsx"

import { CLIENT_REQUEST_CONFIG_TYPE_NAME, hasRequestParams } from "./shared.ts"

export type QueryProps = {
  name: string
  queryOptionsName: string
  queryKeyTypeName: string
  node: ast.OperationNode
  tsResolver: ResolverTs
  dataType?: string
  /** Emits the `createInfiniteQuery` variant of the hook instead of `createQuery`. */
  infinite?: Pick<InfiniteConfig, "initialPageParam" | "queryParam">
} & HookResultProps

const declarationPrinter = functionPrinter({ mode: "declaration" })

function buildParamsAccessor(
  node: ast.OperationNode,
  tsResolver: ResolverTs,
): { param: FunctionParameterNode; isOptional: boolean } | null {
  if (!hasRequestParams(node)) return null

  const { isOptional } = ast.http.getRequestGroups(node)
  const optionsName = tsResolver.response.options(node)

  return {
    isOptional,
    param: createFunctionParameter({
      name: "params",
      type: `Accessor<${optionsName}>`,
      optional: isOptional,
    }),
  }
}

export function Query({
  name,
  queryKeyTypeName,
  queryOptionsName,
  node,
  tsResolver,
  dataType,
  infinite,
  returnType,
  typedHeaders,
}: QueryProps): KubbReactNode {
  const { TData: resolvedTData, TError } = buildResponseTypes(node, tsResolver, {
    returnType,
    typedHeaders,
  })
  const TData = dataType ?? resolvedTData
  const optionsName = infinite ? "CreateInfiniteQueryOptions" : "CreateQueryOptions"
  const hookName = infinite ? "createInfiniteQuery" : "createQuery"

  const pageParamType = infinite
    ? resolvePageParamType(node, {
        resolver: tsResolver,
        initialPageParam: infinite.initialPageParam,
        queryParam: infinite.queryParam,
      }).pageParamType
    : null

  const generics = infinite
    ? [
        `TData = InfiniteData<${TData}>`,
        `TQueryKey extends QueryKey = ${queryKeyTypeName}`,
        `TPageParam = ${pageParamType}`,
      ]
    : [`TData = ${TData}`, `TQueryKey extends QueryKey = ${queryKeyTypeName}`]

  const optionsGenerics = infinite
    ? [TData, TError, "TData", "TQueryKey", "TPageParam"]
    : [TData, TError, "TData", "TQueryKey"]
  const observerOptionsType = `${optionsName}<${optionsGenerics.join(", ")}>`

  const requestParam = buildParamsAccessor(node, tsResolver)
  const queryOptionsArgs = requestParam
    ? `${requestParam.isOptional ? "params?.()" : "params()"}, client`
    : "client"

  const paramsNode = createFunctionParameters({
    params: [
      ...(requestParam ? [requestParam.param] : []),
      createFunctionParameter({
        name: "options",
        type: `Accessor<{ query?: Partial<${observerOptionsType}>; client?: ${CLIENT_REQUEST_CONFIG_TYPE_NAME} }>`,
        optional: true,
      }),
      createFunctionParameter({
        name: "queryClient",
        type: "Accessor<QueryClient>",
        optional: true,
      }),
    ],
  })
  const paramsSignature = declarationPrinter.print(paramsNode) ?? ""

  return (
    <Function.Arrow
      name={name}
      export
      generics={generics.join(", ")}
      params={paramsSignature}
      JSDoc={{ comments: buildOperationComments(node) }}
      singleLine
    >
      {`${hookName}(() => {
  const { query, client } = options?.() ?? {}
  return { ...${queryOptionsName}(${queryOptionsArgs}), ...query } as unknown as ${observerOptionsType}
}, queryClient)`}
    </Function.Arrow>
  )
}
