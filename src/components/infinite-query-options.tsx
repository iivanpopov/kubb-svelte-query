import type { ast } from "@internals/ast"
import type { CallReturnTypeProps, InfiniteConfig, KeyTransformer } from "@internals/tanstack-query"
import type { ResolverTs } from "@kubb/plugin-ts"
import type { KubbReactNode } from "@kubb/renderer-jsx"
import { buildResponseTypes, resolvePageParamType } from "@internals/tanstack-query"
import { text } from "@kubb/kit"
import { createFunctionParameter, createFunctionParameters, functionPrinter } from "@kubb/plugin-ts"
import { Function } from "@kubb/renderer-jsx"

import {
  buildClientCallExpr,
  buildParamsParam,
  CLIENT_REQUEST_CONFIG_TYPE_NAME,
  formatNestedAccessor,
  resolveParamsVarName,
  resolveQueryKeyBinding,
  resolveQueryKeySegments,
  serializeInitialPageParam,
} from "./shared.ts"

export type InfiniteQueryOptionsProps = {
  name: string
  clientName: string
  queryKeyName: string
  queryKeyTypeName: string
  queryKeyTransformer: KeyTransformer | null | undefined
  node: ast.OperationNode
  tsResolver: ResolverTs
  dataType?: string
  initialPageParam: InfiniteConfig["initialPageParam"]
  hasExplicitInitialPageParam?: boolean
  cursorParam: InfiniteConfig["cursorParam"]
  nextParam: InfiniteConfig["nextParam"]
  previousParam: InfiniteConfig["previousParam"]
  getNextPageParam?: InfiniteConfig["getNextPageParam"]
  getPreviousPageParam?: InfiniteConfig["getPreviousPageParam"]
  queryParam: InfiniteConfig["queryParam"]
} & CallReturnTypeProps

const declarationPrinter = functionPrinter({ mode: "declaration" })

export const InfiniteQueryOptions = ({
  name,
  clientName,
  queryKeyName,
  queryKeyTypeName,
  queryKeyTransformer,
  node,
  tsResolver,
  dataType,
  initialPageParam,
  hasExplicitInitialPageParam,
  cursorParam,
  nextParam,
  previousParam,
  getNextPageParam,
  getPreviousPageParam,
  queryParam,
  clientReturnType,
  returnType,
  typedHeaders,
}: InfiniteQueryOptionsProps): KubbReactNode => {
  const { TData: resolvedTData, TError } = buildResponseTypes(node, tsResolver, {
    returnType,
    typedHeaders,
  })
  const TData = dataType ?? resolvedTData
  const dataSuffix = returnType === "data" ? "" : ".data"

  const { queryParamsTypeName, pageParamType } = resolvePageParamType(node, {
    resolver: tsResolver,
    initialPageParam,
    queryParam,
  })

  const paramsVar = resolveParamsVarName(clientName)
  const requestParam = buildParamsParam(node, tsResolver, paramsVar)
  const keys = resolveQueryKeySegments(node, queryKeyTransformer, "infiniteQuery")
  const hasKeyParams = resolveQueryKeyBinding(node, tsResolver, keys).param !== null

  const paramsNode = createFunctionParameters({
    params: [
      ...(requestParam ? [requestParam] : []),
      createFunctionParameter({
        name: "config",
        type: CLIENT_REQUEST_CONFIG_TYPE_NAME,
        default: "{}",
      }),
    ],
  })
  const paramsSignature = declarationPrinter.print(paramsNode) ?? ""

  const pageParam = queryParam && queryParamsTypeName ? queryParam : undefined
  const { isAsync, expr } = buildClientCallExpr({
    clientName,
    paramsName: requestParam ? paramsVar : null,
    signal: true,
    pageParam,
    clientReturnType,
    returnType,
  })

  const initialPageParamLiteral = serializeInitialPageParam(initialPageParam)
  const serializedGetNextPageParam =
    typeof getNextPageParam === "function" ? getNextPageParam.toString() : getNextPageParam
  const getNextPageParamExpr = (() => {
    if (serializedGetNextPageParam) return `getNextPageParam: ${serializedGetNextPageParam}`
    if (nextParam) {
      return `getNextPageParam: (lastPage) => ${formatNestedAccessor(nextParam, `lastPage${dataSuffix}`)}`
    }
    if (cursorParam) {
      return `getNextPageParam: (lastPage) => lastPage${dataSuffix}[${text.quote(cursorParam)}]`
    }
    return `getNextPageParam: (lastPage, _allPages, lastPageParam) => Array.isArray(lastPage${dataSuffix}) && lastPage${dataSuffix}.length === 0 ? undefined : lastPageParam + 1`
  })()

  const serializedGetPreviousPageParam =
    typeof getPreviousPageParam === "function"
      ? getPreviousPageParam.toString()
      : getPreviousPageParam
  const defaultPreviousThreshold = hasExplicitInitialPageParam ? initialPageParamLiteral : "1"
  const getPreviousPageParamExpr = (() => {
    if (serializedGetPreviousPageParam) {
      return `getPreviousPageParam: ${serializedGetPreviousPageParam}`
    }
    if (previousParam) {
      return `getPreviousPageParam: (firstPage) => ${formatNestedAccessor(previousParam, `firstPage${dataSuffix}`)}`
    }
    if (cursorParam) {
      return `getPreviousPageParam: (firstPage) => firstPage${dataSuffix}[${text.quote(cursorParam)}]`
    }
    if (serializedGetNextPageParam || nextParam) return null
    return `getPreviousPageParam: (_firstPage, _allPages, firstPageParam) => firstPageParam <= ${defaultPreviousThreshold} ? undefined : firstPageParam - 1`
  })()

  const extraOptions = [
    `initialPageParam: ${initialPageParamLiteral}`,
    getNextPageParamExpr,
    getPreviousPageParamExpr,
  ].filter(Boolean)

  const queryKeyCall =
    hasKeyParams && requestParam ? `${queryKeyName}(${paramsVar})` : `${queryKeyName}()`
  const queryFnArgs = pageParam ? "{ signal, pageParam }" : "{ signal }"
  const asyncPrefix = isAsync ? "async " : ""

  return (
    <Function.Arrow name={name} export params={paramsSignature} singleLine>
      {`infiniteQueryOptions<${TData}, ${TError}, InfiniteData<${TData}>, ${queryKeyTypeName}, ${pageParamType}>({
  queryKey: ${queryKeyCall},
  queryFn: ${asyncPrefix}(${queryFnArgs}) => ${expr},
  ${extraOptions.join(",\n  ")},
})`}
    </Function.Arrow>
  )
}
