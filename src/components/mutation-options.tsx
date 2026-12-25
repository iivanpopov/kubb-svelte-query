import type { ast } from "@internals/ast"
import type { CallReturnTypeProps } from "@internals/tanstack-query"
import type { ResolverTs } from "@kubb/plugin-ts"
import type { KubbReactNode } from "@kubb/renderer-jsx"
import { buildResponseTypes, resolveMutationRequestType } from "@internals/tanstack-query"
import { createFunctionParameter, createFunctionParameters, functionPrinter } from "@kubb/plugin-ts"
import { Function } from "@kubb/renderer-jsx"

import { buildClientCallExpr, buildMutationConfigType, hasRequestParams } from "./shared.ts"

export type MutationOptionsProps = {
  name: string
  clientName: string
  mutationKeyName: string
  node: ast.OperationNode
  tsResolver: ResolverTs
  dataType?: string
} & CallReturnTypeProps

const declarationPrinter = functionPrinter({ mode: "declaration" })

export const MutationOptions = ({
  name,
  clientName,
  node,
  tsResolver,
  mutationKeyName,
  dataType,
  clientReturnType,
  returnType,
  typedHeaders,
}: MutationOptionsProps): KubbReactNode => {
  const { TData: resolvedTData, TError } = buildResponseTypes(node, tsResolver, {
    returnType,
    typedHeaders,
  })
  const TData = dataType ?? resolvedTData
  const TRequest = resolveMutationRequestType(node, tsResolver)
  const hasParams = hasRequestParams(node)

  const paramsNode = createFunctionParameters({
    params: [
      createFunctionParameter({
        name: "config",
        type: buildMutationConfigType(node),
        default: "{}",
      }),
    ],
  })
  const paramsSignature = declarationPrinter.print(paramsNode) ?? ""

  const { isAsync, expr } = buildClientCallExpr({
    clientName,
    paramsName: hasParams ? "variables" : null,
    signal: false,
    clientReturnType,
    returnType,
  })

  const argBinding = hasParams ? "variables" : ""
  const asyncPrefix = isAsync ? "async " : ""

  return (
    <Function.Arrow
      name={name}
      export
      params={paramsSignature}
      generics={["TContext = unknown"]}
      singleLine
    >
      {`mutationOptions<${TData}, ${TError}, ${TRequest}, TContext>({
  mutationKey: ${mutationKeyName}(),
  mutationFn: ${asyncPrefix}(${argBinding}) => ${expr},
})`}
    </Function.Arrow>
  )
}
