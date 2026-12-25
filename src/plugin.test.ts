import { execFileSync } from "node:child_process"
import fs from "node:fs"
import { createRequire } from "node:module"
import os from "node:os"
import path from "node:path"

import { adapterOas } from "@kubb/adapter-oas"
import { pluginClient } from "@kubb/plugin-client"
import { pluginFetch } from "@kubb/plugin-fetch"
import { pluginTs } from "@kubb/plugin-ts"
import { createKubb } from "kubb"
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test"

import { pluginSvelteQuery } from "./index.ts"

const require = createRequire(import.meta.url)
const svelteQueryDir = path.dirname(require.resolve("@tanstack/svelte-query/package.json"))
const svelteDir = path.dirname(require.resolve("svelte/package.json"))
const svelteQueryTypesPath = path.resolve(svelteQueryDir, "dist/index.d.ts")
const tscBin = path.resolve(
  path.dirname(require.resolve("typescript/package.json")),
  "../../.bin/tsc",
)

const testSpec = {
  openapi: "3.0.3",
  info: { title: "Test API", version: "1.0.0" },
  components: {
    schemas: {
      User: {
        type: "object",
        required: ["id", "name"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          parent: { $ref: "#/components/schemas/User" },
          children: { type: "array", items: { $ref: "#/components/schemas/User" } },
        },
      },
    },
  },
  paths: {
    "/me": {
      get: {
        operationId: "getMe",
        responses: {
          "200": {
            description: "Current user",
            content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } },
          },
        },
      },
    },
    "/items": {
      get: {
        operationId: "listItems",
        parameters: [
          { name: "tag", in: "query", required: false, schema: { type: "string" } },
          { name: "cursor", in: "query", required: false, schema: { type: "number" } },
        ],
        responses: {
          "200": {
            description: "Items list",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["items"],
                  properties: {
                    items: { type: "array", items: { $ref: "#/components/schemas/User" } },
                    nextCursor: { type: "number" },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        operationId: "createItem",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: {
                  name: { type: "string" },
                  count: { type: "number" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["id"],
                  properties: { id: { type: "string" } },
                },
              },
            },
          },
        },
      },
    },
    "/items/{id}": {
      get: {
        operationId: "getItemById",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
          { name: "include", in: "query", required: false, schema: { type: "string" } },
          { name: "x-trace", in: "header", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "Item",
            headers: {
              "x-request-id": { schema: { type: "string" } },
            },
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/User" } },
            },
          },
        },
      },
    },
    "/ping": {
      post: {
        operationId: "pingServer",
        responses: {
          "204": { description: "No content" },
        },
      },
    },
    "/upload": {
      post: {
        operationId: "uploadData",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["payload"],
                properties: { payload: { type: "string" } },
              },
            },
            "text/plain": {
              schema: { type: "string" },
            },
          },
        },
        responses: {
          "200": {
            description: "Uploaded",
            content: {
              "application/json": {
                schema: { type: "object", properties: { ok: { type: "boolean" } } },
              },
            },
          },
        },
      },
    },
  },
}

let typecheckSeq = 0

const typecheckFiles = (files: string[]): string[] => {
  const tsconfigPath = path.join(tempRoot, `tsconfig.check.${++typecheckSeq}.json`)
  fs.writeFileSync(
    tsconfigPath,
    JSON.stringify({
      compilerOptions: {
        target: "ESNext",
        module: "ESNext",
        moduleResolution: "bundler",
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        allowImportingTsExtensions: true,
        paths: {
          "@tanstack/svelte-query": [svelteQueryTypesPath],
        },
      },
      files,
    }),
  )

  try {
    execFileSync(tscBin, ["--noEmit", "-p", tsconfigPath], {
      cwd: tempRoot,
      encoding: "utf8",
      stdio: "pipe",
    })
    return []
  } catch (error) {
    const execError = error as { stdout?: string; stderr?: string }
    const output = `${execError.stdout ?? ""}\n${execError.stderr ?? ""}`.trim()
    return output
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
  }
}

const runGenerate = async (
  root: string,
  plugins: NonNullable<Parameters<typeof createKubb>[0]["plugins"]>,
  spec: object = testSpec,
) => {
  const kubb = createKubb({
    root,
    input: JSON.stringify(spec),
    output: { path: "./generated", clean: true },
    adapter: adapterOas(),
    plugins,
  })
  return kubb.generate({ lockfile: false })
}

let tempRoot: string
let fullOutRoot: string

beforeAll(async () => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "plugin-svelte-query-test-"))
  fs.mkdirSync(path.join(tempRoot, "node_modules/@tanstack"), { recursive: true })
  fs.symlinkSync(svelteQueryDir, path.join(tempRoot, "node_modules/@tanstack/svelte-query"), "dir")
  fs.symlinkSync(svelteDir, path.join(tempRoot, "node_modules/svelte"), "dir")
  fullOutRoot = path.join(tempRoot, "main")
  fs.mkdirSync(fullOutRoot, { recursive: true })

  const result = await runGenerate(fullOutRoot, [
    pluginTs(),
    pluginFetch(),
    pluginSvelteQuery({
      infinite: { queryParam: "cursor", nextParam: "nextCursor", initialPageParam: 0 },
    }),
  ])
  if (!result.success) {
    throw new Error(`Generation failed: ${JSON.stringify(result, null, 2)}`)
  }
})

afterAll(() => {
  if (tempRoot && fs.existsSync(tempRoot)) {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
})

describe("Type-level checks", () => {
  it("Should typecheck all generated files without errors or TS2589 recursion on recursive OpenAPI schemas", () => {
    const queriesDir = path.join(fullOutRoot, "generated/queries")
    const queryFiles = fs
      .readdirSync(queriesDir)
      .filter((f) => f.endsWith(".ts"))
      .map((f) => path.join(queriesDir, f))

    expect(queryFiles.length).toBeGreaterThan(0)
    const errors = typecheckFiles(queryFiles)
    expect(errors).toEqual([])
  })

  it("Should work directly with createQuery, createInfiniteQuery, and createMutation via exported *Options helpers", () => {
    const usageFile = path.join(fullOutRoot, "generated/usage-queries.test-d.ts")
    fs.writeFileSync(
      usageFile,
      `import { createQuery, createInfiniteQuery, createMutation } from '@tanstack/svelte-query'
import type { InfiniteData } from '@tanstack/svelte-query'
import {
  getMeQueryOptions,
  listItemsQueryOptions,
  listItemsInfiniteQueryOptions,
  getItemByIdQueryOptions,
  createItemMutationOptions,
  pingServerMutationOptions,
} from './queries/index.ts'

const me = createQuery(() => getMeQueryOptions())
const _meName: string | undefined = me.data?.name

const itemsDefault = createQuery(() => listItemsQueryOptions())
const _itemsCount: number | undefined = itemsDefault.data?.items.length

const itemsFiltered = createQuery(() => listItemsQueryOptions({ query: { tag: 'active' } }))
const _itemsFilteredCount: number | undefined = itemsFiltered.data?.items.length

const itemById = createQuery(() => getItemByIdQueryOptions({ path: { id: '42' }, query: { include: 'parent' } }))
const _itemTitle: string | undefined = itemById.data?.name

// @ts-expect-error required params must not be omitted
getItemByIdQueryOptions()

// @ts-expect-error path.id must be string, not number
getItemByIdQueryOptions({ path: { id: 123 } })

const inf = createInfiniteQuery(() => listItemsInfiniteQueryOptions({ query: { tag: 'v1' } }))
const _pages: InfiniteData<{ items: Array<unknown>; nextCursor?: number }> | undefined = inf.data

const m = createMutation(() => createItemMutationOptions())
m.mutate({ body: { name: 'ok', count: 1 } })

// @ts-expect-error body.name is required and must be string
m.mutate({ body: { count: 1 } })

// @ts-expect-error mutateAsync rejects invalid body shape
m.mutateAsync({ body: { name: 123 } })

const ping = createMutation(() => pingServerMutationOptions())
ping.mutate(undefined)

void [_meName, _itemsCount, _itemsFilteredCount, _itemTitle, _pages]
`,
    )

    const errors = typecheckFiles([usageFile])
    expect(errors).toEqual([])
  })

  it("Should expose full RequestResult types when returnType full is enabled", async () => {
    const fullResultRoot = path.join(tempRoot, "full-result")
    await runGenerate(fullResultRoot, [
      pluginTs(),
      pluginFetch({ returnType: "full" }),
      pluginSvelteQuery({ returnType: "full" }),
    ])

    const usageFile = path.join(fullResultRoot, "generated/usage-full.test-d.ts")
    fs.writeFileSync(
      usageFile,
      `import { createQuery } from '@tanstack/svelte-query'
import { getItemByIdQueryOptions } from './queries/index.ts'

const q = createQuery(() => getItemByIdQueryOptions({ path: { id: '1' } }))
const _userName: string | undefined = q.data?.data.name
const _status: number | undefined = q.data?.response.status
const _reqId: string | null | undefined = q.data?.headers.get('x-request-id')

void [_userName, _status, _reqId]
`,
    )

    const errors = typecheckFiles([usageFile])
    expect(errors).toEqual([])
  })
})

describe("Runtime behavior of generated modules", () => {
  it("Should build distinct query, infinite query, and mutation keys and preserve falsy request bodies", async () => {
    const {
      getMeQueryKey,
      listItemsQueryKey,
      listItemsInfiniteQueryKey,
      getItemByIdQueryKey,
      createItemMutationKey,
    } = await import(path.join(fullOutRoot, "generated/queries/index.ts"))

    expect(getMeQueryKey()).toEqual([{ url: "/me" }])
    expect(listItemsQueryKey()).toEqual([{ url: "/items" }])
    expect(listItemsQueryKey({ query: { tag: "a" } })).toEqual([{ url: "/items" }, { tag: "a" }])
    expect(listItemsInfiniteQueryKey({ query: { tag: "a" } })).toEqual([
      { url: "/items", infinite: true },
      { tag: "a" },
    ])
    expect(getItemByIdQueryKey({ path: { id: "42" } })).toEqual([
      { url: "/items/:id", params: { id: "42" } },
    ])
    expect(createItemMutationKey()).toEqual([{ url: "/items" }])

    // Falsy body preservation check on a spec with primitive body
    const falsyRoot = path.join(tempRoot, "falsy-body")
    await runGenerate(falsyRoot, [pluginTs(), pluginFetch(), pluginSvelteQuery()], {
      openapi: "3.0.3",
      info: { title: "Falsy", version: "1.0.0" },
      paths: {
        "/search": {
          get: {
            operationId: "searchWithBody",
            requestBody: {
              required: false,
              content: { "application/json": { schema: { type: "number" } } },
            },
            responses: {
              "200": {
                description: "OK",
                content: { "application/json": { schema: { type: "string" } } },
              },
            },
          },
        },
      },
    })
    const { searchWithBodyQueryKey } = await import(
      path.join(falsyRoot, "generated/queries/searchWithBody.ts")
    )
    expect(searchWithBodyQueryKey({ body: 0 })).toEqual([{ url: "/search" }, 0])
    expect(searchWithBodyQueryKey({})).toEqual([{ url: "/search" }])
  })

  it("Should execute queryOptions().queryFn against mocked fetch with interpolated path, query params, headers, AbortSignal, and error propagation", async () => {
    const { getItemByIdQueryOptions } = await import(
      path.join(fullOutRoot, "generated/queries/getItemById.ts")
    )

    const calls: Array<{
      url: string
      method: string
      headers: Headers
      signal?: AbortSignal | null
    }> = []
    const originalFetch = globalThis.fetch

    try {
      globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const req = input instanceof Request ? input : new Request(input, init)
        calls.push({ url: req.url, method: req.method, headers: req.headers, signal: req.signal })
        if (req.url.includes("fail")) {
          return Promise.resolve(Response.json({ message: "Not Found" }, { status: 404 }))
        }
        return Promise.resolve(Response.json({ id: "42", name: "Alice" }, { status: 200 }))
      }

      const controller = new AbortController()
      const opts = getItemByIdQueryOptions(
        { path: { id: "42" }, query: { include: "parent" }, headers: { "x-trace": "trace-1" } },
        { baseURL: "http://localhost" },
      )
      const data = await opts.queryFn!({
        queryKey: opts.queryKey,
        signal: controller.signal,
        meta: undefined,
      })

      expect(data).toEqual({ id: "42", name: "Alice" })
      expect(calls[0]?.url).toContain("/items/42")
      expect(calls[0]?.url).toContain("include=parent")
      expect(calls[0]?.signal?.aborted).toBe(false)
      controller.abort()
      expect(calls[0]?.signal?.aborted).toBe(true)
      expect(calls[0]?.headers.get("x-trace")).toBe("trace-1")

      const failController = new AbortController()
      const failOpts = getItemByIdQueryOptions(
        { path: { id: "fail" } },
        { baseURL: "http://localhost" },
      )
      await expect(
        failOpts.queryFn!({
          queryKey: failOpts.queryKey,
          signal: failController.signal,
          meta: undefined,
        }),
      ).rejects.toBeDefined()
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("Should pass pageParam into infiniteQueryOptions().queryFn and compute next cursor via getNextPageParam", async () => {
    const { listItemsInfiniteQueryOptions } = await import(
      path.join(fullOutRoot, "generated/queries/listItemsInfinite.ts")
    )

    const requestedUrls: string[] = []
    const originalFetch = globalThis.fetch

    try {
      globalThis.fetch = (input: RequestInfo | URL) => {
        let url: string
        if (typeof input === "string") {
          url = input
        } else if (input instanceof URL) {
          url = input.toString()
        } else {
          url = input.url
        }
        requestedUrls.push(url)
        return Promise.resolve(
          Response.json({ items: [{ id: "1", name: "One" }], nextCursor: 3 }, { status: 200 }),
        )
      }

      const opts = listItemsInfiniteQueryOptions(
        { query: { tag: "news" } },
        { baseURL: "http://localhost" },
      )
      const page = await opts.queryFn!({
        queryKey: opts.queryKey,
        pageParam: 2,
        direction: "forward",
        signal: new AbortController().signal,
      })

      expect(requestedUrls[0]).toContain("tag=news")
      expect(requestedUrls[0]).toContain("cursor=2")
      expect(page).toEqual({ items: [{ id: "1", name: "One" }], nextCursor: 3 })
      expect(opts.getNextPageParam({ items: [], nextCursor: 5 }, [], 0, [])).toBe(5)
      expect(opts.getNextPageParam({ items: [] }, [], 0, [])).toBeUndefined()
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("Should execute mutationOptions().mutationFn for mutations with body, without body, and with multiple content types", async () => {
    const { createItemMutationOptions } = await import(
      path.join(fullOutRoot, "generated/queries/createItem.ts")
    )
    const { pingServerMutationOptions } = await import(
      path.join(fullOutRoot, "generated/queries/pingServer.ts")
    )
    const { uploadDataMutationOptions } = await import(
      path.join(fullOutRoot, "generated/queries/uploadData.ts")
    )

    const requests: Array<{
      url: string
      method: string
      body: string
      contentType: string | null
    }> = []
    const originalFetch = globalThis.fetch

    try {
      globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = input instanceof Request ? input : new Request(input, init)
        const body = req.body ? await req.clone().text() : ""
        requests.push({
          url: req.url,
          method: req.method,
          body,
          contentType: req.headers.get("content-type"),
        })
        if (req.url.endsWith("/ping")) {
          return new Response(null, { status: 204 })
        }
        if (req.url.endsWith("/upload")) {
          return Response.json({ ok: true }, { status: 200 })
        }
        return Response.json({ id: "item-1" }, { status: 201 })
      }

      const created = await createItemMutationOptions({ baseURL: "http://localhost" }).mutationFn!(
        { body: { name: "Widget", count: 3 } },
        {},
      )
      expect(created).toEqual({ id: "item-1" })
      expect(requests[0]?.method).toBe("POST")
      expect(requests[0]?.body).toBe(JSON.stringify({ name: "Widget", count: 3 }))

      await pingServerMutationOptions({ baseURL: "http://localhost" }).mutationFn!(undefined, {})
      expect(requests[1]?.url).toContain("/ping")
      expect(requests[1]?.method).toBe("POST")

      const uploaded = await uploadDataMutationOptions({ baseURL: "http://localhost" }).mutationFn!(
        { body: "raw-text", contentType: "text/plain" },
        {},
      )
      expect(uploaded).toEqual({ ok: true })
      expect(requests[2]?.contentType).toContain("text/plain")
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})

describe("Plugin configuration behavior", () => {
  it("Should emit only options/key helpers with clean filenames and never emit create* wrappers", async () => {
    const defaultRoot = path.join(tempRoot, "cfg-default")
    await runGenerate(defaultRoot, [pluginTs(), pluginFetch(), pluginSvelteQuery()])

    const files = fs.readdirSync(path.join(defaultRoot, "generated/queries")).toSorted()
    expect(files).toContain("getMe.ts")
    expect(files).toContain("createItem.ts")
    expect(files).not.toContain("createGetMe.ts")

    const getMeContent = fs.readFileSync(
      path.join(defaultRoot, "generated/queries/getMe.ts"),
      "utf8",
    )
    expect(getMeContent).toContain("export const getMeQueryKey")
    expect(getMeContent).toContain("export const getMeQueryOptions")
    expect(getMeContent).not.toContain("export const createGetMe")
    expect(getMeContent).not.toContain("createQuery")
    expect(fs.existsSync(path.join(fullOutRoot, "generated/.kubb/withQueryKey.ts"))).toBe(false)
  })

  it("Should emit infinite query option helpers whenever infinite is enabled and operation has queryParam", () => {
    const files = fs.readdirSync(path.join(fullOutRoot, "generated/queries"))
    expect(files).toContain("listItemsInfinite.ts")
    expect(files).not.toContain("getMeInfinite.ts")

    const infiniteContent = fs.readFileSync(
      path.join(fullOutRoot, "generated/queries/listItemsInfinite.ts"),
      "utf8",
    )
    expect(infiniteContent).toContain("export const listItemsInfiniteQueryOptions")
    expect(infiniteContent).not.toContain("createInfiniteQuery")
  })

  it("Should respect query false, mutation false, custom methods, importPath, key transformers, and resolver overrides", async () => {
    const customRoot = path.join(tempRoot, "cfg-custom")
    await runGenerate(customRoot, [
      pluginTs(),
      pluginFetch(),
      pluginSvelteQuery({
        query: { methods: ["GET", "POST"], importPath: "custom-svelte-query" },
        mutation: false,
        queryKey: ({ node }) => [JSON.stringify(node.operationId)],
        resolver: {
          query: {
            optionsName: (node) => `custom${node.operationId}Options`,
          },
        },
      }),
    ])

    const files = fs.readdirSync(path.join(customRoot, "generated/queries"))
    // POST /ping was reclassified as query because query.methods includes POST and mutation is false
    expect(files).toContain("pingServer.ts")
    const pingContent = fs.readFileSync(
      path.join(customRoot, "generated/queries/pingServer.ts"),
      "utf8",
    )
    expect(pingContent).toContain("from 'custom-svelte-query'")
    expect(pingContent).toContain('["pingServer"] as const')
    expect(pingContent).toContain("export const custompingServerOptions")
  })

  it("Should fail with invalidPluginOptions when returnType full is combined with a client returning data", async () => {
    const invalidRoot = path.join(tempRoot, "cfg-invalid")
    const kubb = createKubb({
      root: invalidRoot,
      input: JSON.stringify(testSpec),
      output: { path: "./generated", clean: true },
      adapter: adapterOas(),
      plugins: [
        pluginTs(),
        pluginFetch({ returnType: "data" }),
        pluginSvelteQuery({ returnType: "full" }),
      ],
    })

    const output = await kubb.safeBuild()
    const errorDiagnostics = output.diagnostics.filter((d) => d.severity === "error")
    expect(errorDiagnostics.length).toBeGreaterThan(0)
    expect(errorDiagnostics[0]?.message).toContain("returnType")
  })

  it("Should work with @kubb/plugin-client and @iivanpopov/kubb/client in single-file mode", async () => {
    const clientRoot = path.join(tempRoot, "cfg-ofetch-client")
    const result = await runGenerate(clientRoot, [
      pluginTs({ output: { path: "./types.ts", mode: "file" } }),
      pluginClient({
        output: { path: "./client.ts", mode: "file" },
        importPath: "@iivanpopov/kubb/client",
        returnType: "data",
      }),
      pluginSvelteQuery({
        output: { path: "./queries.ts", mode: "file" },
      }),
    ])

    expect(result.success).toBe(true)
    const queriesContent = fs.readFileSync(path.join(clientRoot, "generated/queries.ts"), "utf8")
    expect(queriesContent).toContain("from '@tanstack/svelte-query'")
    expect(queriesContent).toContain("getMeQueryOptions")
    expect(queriesContent).toContain("createItemMutationOptions")
    expect(queriesContent.match(/type ClientRequestConfig =/g)).toHaveLength(1)
    expect(queriesContent).not.toContain("Omit<ListItemsOptions, 'headers'>")
    expect(queriesContent).not.toContain("Omit<GetItemByIdOptions, 'headers'>")
    expect(queriesContent).not.toContain("async ({ signal })")
    expect(queriesContent).not.toContain("async(_)")
  })

  it("Should handle required headers, URL path collisions with group names, and operationId named params cleanly", async () => {
    const edgeRoot = path.join(tempRoot, "cfg-edge")
    const edgeSpec = {
      openapi: "3.0.3",
      info: { title: "Edge API", version: "1.0.0" },
      paths: {
        "/headers": {
          get: {
            operationId: "getHeaders",
            parameters: [
              { name: "x-opt", in: "header", required: false, schema: { type: "string" } },
            ],
            responses: {
              "200": {
                description: "OK",
                content: { "application/json": { schema: { type: "string" } } },
              },
            },
          },
        },
        "/secret/{id}": {
          get: {
            operationId: "getSecret",
            parameters: [
              { name: "id", in: "path", required: true, schema: { type: "string" } },
              { name: "x-api-key", in: "header", required: true, schema: { type: "string" } },
            ],
            responses: {
              "200": {
                description: "Secret",
                content: { "application/json": { schema: { type: "string" } } },
              },
            },
          },
        },
        "/params": {
          get: {
            operationId: "params",
            parameters: [{ name: "q", in: "query", required: false, schema: { type: "string" } }],
            responses: {
              "200": {
                description: "Params",
                content: { "application/json": { schema: { type: "string" } } },
              },
            },
          },
        },
      },
    }

    const result = await runGenerate(
      edgeRoot,
      [pluginTs(), pluginFetch(), pluginSvelteQuery()],
      edgeSpec,
    )
    expect(result.success).toBe(true)

    const headersFile = fs.readFileSync(
      path.join(edgeRoot, "generated/queries/getHeaders.ts"),
      "utf8",
    )
    expect(headersFile).toContain(
      "export const getHeadersQueryKey = () => [{ url: '/headers' }] as const",
    )

    const secretFile = fs.readFileSync(
      path.join(edgeRoot, "generated/queries/getSecret.ts"),
      "utf8",
    )
    expect(secretFile).toContain(
      "export const getSecretQueryKey = ({ path }: Omit<GetSecretOptions, 'headers'>)",
    )

    const paramsFile = fs.readFileSync(path.join(edgeRoot, "generated/queries/params.ts"), "utf8")
    expect(paramsFile).toContain("request: ParamsOptions = {}")

    const queryFiles = fs
      .readdirSync(path.join(edgeRoot, "generated/queries"))
      .filter((f) => f.endsWith(".ts"))
      .map((f) => path.join(edgeRoot, "generated/queries", f))
    expect(typecheckFiles(queryFiles)).toEqual([])
  })
})
