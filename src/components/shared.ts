import type { ReturnTypeOption } from "@internals/client"
import type { InfiniteConfig, KeyTransformer, KeyVariant } from "@internals/tanstack-query"
import type { FunctionParameterNode, ResolverTs } from "@kubb/plugin-ts"
import { ast } from "@internals/ast"
import {
  buildClientOptionType,
  getContentTypeInfo,
  getResponseContentTypeInfo,
  requestGroupOrder,
} from "@internals/shared"
import { queryKeyGroupOrder, queryKeyTransformer } from "@internals/tanstack-query"
import { text } from "@kubb/kit"
import { createFunctionParameter } from "@kubb/plugin-ts"

export const CLIENT_REQUEST_CONFIG_TYPE_NAME = "ClientRequestConfig"

const JS_IDENTIFIER_RE = /^[A-Za-z_$][\w$]*$/

export function buildClientRequestConfigAlias(): string {
  return buildClientOptionType()
}

export function buildMutationConfigType(node: ast.OperationNode): string {
  if (ast.http.getRequestGroups(node).hasContentTypeChoice) {
    return `Omit<${CLIENT_REQUEST_CONFIG_TYPE_NAME}, 'contentType'>`
  }

  const request = getContentTypeInfo(node)
  const response = getResponseContentTypeInfo(node)
  const members = [
    request.isMultipleContentTypes ? `request?: ${request.contentTypeUnion}` : null,
    response.isMultipleContentTypes ? `response?: ${response.contentTypeUnion}` : null,
  ].filter(Boolean)

  return members.length
    ? `${CLIENT_REQUEST_CONFIG_TYPE_NAME} & { contentType?: { ${members.join("; ")} } }`
    : CLIENT_REQUEST_CONFIG_TYPE_NAME
}

export function hasRequestParams(node: ast.OperationNode): boolean {
  const groups = ast.http.getRequestGroups(node)
  return requestGroupOrder.some((key) => groups[key])
}

export function resolveParamsVarName(clientName: string): string {
  return clientName === "params" ? "request" : "params"
}

export function resolveQueryKeySegments(
  node: ast.OperationNode,
  transformer: KeyTransformer | null | undefined,
  variant: KeyVariant,
): Array<unknown> {
  return (transformer ?? queryKeyTransformer)({ node, casing: "camelcase", variant })
}

export type QueryKeyBinding = {
  usedGroups: Array<(typeof queryKeyGroupOrder)[number]>
  param: FunctionParameterNode | null
}

/**
 * Computes the minimal destructured parameter for a query key factory:
 *
 * - Only destructures request groups actually referenced in the rendered key segments.
 * - Avoids redundant `Omit<Options, 'headers'>` wrappers unless a required group is excluded or
 *   `headers` itself is required on the operation.
 */
export function resolveQueryKeyBinding(
  node: ast.OperationNode,
  tsResolver: ResolverTs,
  keys: ReadonlyArray<unknown>,
): QueryKeyBinding {
  const groups = ast.http.getRequestGroups(node)
  const strippedKeys = keys.join(" ").replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "")
  const usedGroups = queryKeyGroupOrder.filter(
    (key) => groups[key] && new RegExp(`(?<!\\.)\\b${key}\\b(?!\\s*:)`).test(strippedKeys),
  )

  if (usedGroups.length === 0) {
    return { usedGroups, param: null }
  }

  const optionsName = tsResolver.response.options(node)
  const omittedRequired = queryKeyGroupOrder.filter(
    (key) => groups.required[key] && (!usedGroups.includes(key) || key === "headers"),
  )

  let paramType = optionsName
  if (omittedRequired.length > 0) {
    const omitted = `Omit<${optionsName}, ${omittedRequired.map((key) => `'${key}'`).join(" | ")}>`
    paramType =
      usedGroups.includes("headers") && groups.required.headers
        ? `${omitted} & { headers?: ${optionsName}['headers'] }`
        : omitted
  }

  const isOptional = usedGroups.every((key) => key === "headers" || !groups.required[key])

  return {
    usedGroups,
    param: createFunctionParameter({
      name: `{ ${usedGroups.join(", ")} }`,
      type: paramType,
      optional: false,
      ...(isOptional ? { default: "{}" } : {}),
    }),
  }
}

export function buildParamsParam(
  node: ast.OperationNode,
  tsResolver: ResolverTs,
  name: string,
): FunctionParameterNode | null {
  if (!hasRequestParams(node)) return null
  const groups = ast.http.getRequestGroups(node)
  return createFunctionParameter({
    name,
    type: tsResolver.response.options(node),
    optional: false,
    ...(groups.isOptional ? { default: "{}" } : {}),
  })
}

export function formatPropertyKey(key: string): string {
  return JS_IDENTIFIER_RE.test(key) ? key : JSON.stringify(key)
}

export function formatNestedAccessor(
  param: string | Array<string>,
  accessor: string,
): string | null {
  const parts = Array.isArray(param) ? param : param.split(".")
  if (parts.length === 0 || (parts.length === 1 && parts[0] === "")) return null
  return `${accessor}${parts
    .map((part) => (JS_IDENTIFIER_RE.test(part) ? `?.${part}` : `?.[${text.quote(part)}]`))
    .join("")}`
}

export type ClientCallExprOptions = {
  clientName: string
  paramsName?: string | null
  signal?: boolean
  pageParam?: string
  clientReturnType?: ReturnTypeOption
  returnType?: ReturnTypeOption
}

export function buildClientCallExpr({
  clientName,
  paramsName,
  signal = false,
  pageParam,
  clientReturnType = "full",
  returnType = "data",
}: ClientCallExprOptions): { isAsync: boolean; expr: string } {
  const args = [
    signal ? "signal" : null,
    "...config",
    paramsName ? `...${paramsName}` : null,
    pageParam && paramsName
      ? `query: { ...${paramsName}.query, ${formatPropertyKey(pageParam)}: pageParam }`
      : null,
    "throwOnError: true",
  ].filter((part): part is string => part !== null)

  const call = `${clientName}({ ${args.join(", ")} })`

  if (returnType !== "data" || clientReturnType === "data") {
    return { isAsync: false, expr: call }
  }
  if (clientReturnType === "plain") {
    return { isAsync: true, expr: `(await ${call}).data` }
  }
  return { isAsync: false, expr: `${call}.unwrap()` }
}

export function resolveFullResultAliasName(
  node: ast.OperationNode,
  tsResolver: ResolverTs,
): string {
  return tsResolver.name(`${node.operationId} Result`)
}

export function serializeInitialPageParam(
  initialPageParam: InfiniteConfig["initialPageParam"],
): string {
  if (initialPageParam === undefined) return "0"
  if (
    typeof initialPageParam === "number" ||
    typeof initialPageParam === "boolean" ||
    initialPageParam === null
  ) {
    return String(initialPageParam)
  }
  return JSON.stringify(initialPageParam)
}
