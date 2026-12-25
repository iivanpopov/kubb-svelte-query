import type { ast } from "@internals/ast"
import type { CallReturnTypeProps, KeyTransformer } from "@internals/tanstack-query"
import type { ResolverTs } from "@kubb/plugin-ts"
import type { KubbReactNode } from "@kubb/renderer-jsx"
import { buildResponseTypes } from "@internals/tanstack-query"
import { createFunctionParameter, createFunctionParameters, functionPrinter } from "@kubb/plugin-ts"
import { Function } from "@kubb/renderer-jsx"

import {
  buildClientCallExpr,
  buildParamsParam,
  CLIENT_REQUEST_CONFIG_TYPE_NAME,
  resolveParamsVarName,
  resolveQueryKeyBinding,
  resolveQueryKeySegments,
} from "./shared.ts"

export type QueryOptionsProps = {
  name: string
  clientName: string
  queryKeyName: string
  queryKeyTypeName: string
  queryKeyTransformer: KeyTransformer | null | undefined
  node: ast.OperationNode
  tsResolver: ResolverTs
  dataType?: string
} & CallReturnTypeProps

const declarationPrinter = functionPrinter({ mode: "declaration" })

export const QueryOptions = ({
  name,
  clientName,
  node,
  tsResolver,
  queryKeyName,
  queryKeyTypeName,
  queryKeyTransformer,
  dataType,
  clientReturnType,
  returnType,
  typedHeaders,
}: QueryOptionsProps): KubbReactNode => {
  const { TData: resolvedTData, TError } = buildResponseTypes(node, tsResolver, {
    returnType,
    typedHeaders,
  })
  const TData = dataType ?? resolvedTData

  const paramsVar = resolveParamsVarName(clientName)
  const requestParam = buildParamsParam(node, tsResolver, paramsVar)
  const keys = resolveQueryKeySegments(node, queryKeyTransformer, "query")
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

  const { isAsync, expr } = buildClientCallExpr({
    clientName,
    paramsName: requestParam ? paramsVar : null,
    signal: true,
    clientReturnType,
    returnType,
  })

  const queryKeyCall =
    hasKeyParams && requestParam ? `${queryKeyName}(${paramsVar})` : `${queryKeyName}()`
  const asyncPrefix = isAsync ? "async " : ""

  return (
    <Function.Arrow name={name} export params={paramsSignature} singleLine>
      {`queryOptions<${TData}, ${TError}, ${TData}, ${queryKeyTypeName}>({
  queryKey: ${queryKeyCall},
  queryFn: ${asyncPrefix}({ signal }) => ${expr},
})`}
    </Function.Arrow>
  )
}
