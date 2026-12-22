import type { ast } from "@internals/ast"
import type { HookResultProps } from "@internals/tanstack-query"
import type { ResolverTs } from "@kubb/plugin-ts"
import type { KubbReactNode } from "@kubb/renderer-jsx"
import { buildOperationComments } from "@internals/shared"
import { buildResponseTypes, resolveMutationRequestType } from "@internals/tanstack-query"
import { createFunctionParameter, createFunctionParameters, functionPrinter } from "@kubb/plugin-ts"
import { Function } from "@kubb/renderer-jsx"

import { buildMutationConfigType } from "./shared.ts"

export type MutationProps = {
  name: string
  mutationOptionsName: string
  node: ast.OperationNode
  tsResolver: ResolverTs
  dataType?: string
} & HookResultProps

const declarationPrinter = functionPrinter({ mode: "declaration" })

export function Mutation({
  name,
  mutationOptionsName,
  node,
  tsResolver,
  dataType,
  returnType,
  typedHeaders,
}: MutationProps): KubbReactNode {
  const { TData: resolvedTData, TError } = buildResponseTypes(node, tsResolver, {
    returnType,
    typedHeaders,
  })
  const TData = dataType ?? resolvedTData
  const TRequest = resolveMutationRequestType(node, tsResolver)
  const generics = [TData, TError, TRequest, "TContext"].join(", ")

  const paramsNode = createFunctionParameters({
    params: [
      createFunctionParameter({
        name: "options",
        type: `Accessor<{ mutation?: CreateMutationOptions<${generics}>; client?: ${buildMutationConfigType(node)} }>`,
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
      params={paramsSignature}
      JSDoc={{ comments: buildOperationComments(node) }}
      generics={["TContext = unknown"]}
      singleLine
    >
      {`createMutation(() => {
  const { mutation, client } = options?.() ?? {}
  return { ...${mutationOptionsName}<TContext>(client), ...mutation }
}, queryClient)`}
    </Function.Arrow>
  )
}
