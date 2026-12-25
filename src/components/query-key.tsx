import type { ast } from "@internals/ast"
import type { KeyTransformer, KeyVariant } from "@internals/tanstack-query"
import type { ResolverTs } from "@kubb/plugin-ts"
import type { KubbReactNode } from "@kubb/renderer-jsx"
import { createFunctionParameters, functionPrinter } from "@kubb/plugin-ts"
import { Function, Type } from "@kubb/renderer-jsx"

import { resolveQueryKeyBinding, resolveQueryKeySegments } from "./shared.ts"

export interface QueryKeyProps {
  name: string
  typeName: string
  node: ast.OperationNode
  tsResolver: ResolverTs
  transformer: KeyTransformer | null | undefined
  variant?: KeyVariant
  exportType?: boolean
}

const declarationPrinter = functionPrinter({ mode: "declaration" })

export const QueryKey = ({
  name,
  typeName,
  node,
  tsResolver,
  transformer,
  variant = "query",
  exportType,
}: QueryKeyProps): KubbReactNode => {
  const keys = resolveQueryKeySegments(node, transformer, variant)
  const { param } = resolveQueryKeyBinding(node, tsResolver, keys)
  const paramsNode = createFunctionParameters({ params: param ? [param] : [] })
  const paramsSignature = declarationPrinter.print(paramsNode) ?? ""

  return (
    <>
      <Function.Arrow name={name} export params={paramsSignature} singleLine>
        {`[${keys.join(", ")}] as const`}
      </Function.Arrow>
      <Type name={typeName} export={exportType}>{`ReturnType<typeof ${name}>`}</Type>
    </>
  )
}
