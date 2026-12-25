import { resolveOperationName } from "@internals/shared"
import { createMutationResolver, createQueryResolver } from "@internals/tanstack-query"
import { createResolver, operationKey } from "@kubb/kit"

import type { PluginSvelteQuery } from "../types.ts"

/**
 * Default resolver used by `@iivanpopov/kubb-svelte-query`. Decides the names and file paths for
 * generated query/mutation option and key helpers.
 */
export const resolverSvelteQuery = createResolver<PluginSvelteQuery>({
  pluginName: "plugin-svelte-query",
  name: resolveOperationName,
  query: createQueryResolver("", ""),
  infiniteQuery: createQueryResolver("Infinite", ""),
  mutation: {
    ...createMutationResolver(""),
    optionsName(node) {
      const name = `${this.name(node.operationId)}MutationOptions`
      return this.resolveName({ key: operationKey(node, "mutation", "optionsName"), name })
    },
  },
})
