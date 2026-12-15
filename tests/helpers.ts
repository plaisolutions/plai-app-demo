import { vi } from "vitest"

export const API = "https://plai.test"

export const session = {
  app_id: "app-1",
  project_id: "project-1",
  user_id: "user-1",
  org_id: "org-1",
  role: "MEMBER",
  config: { agent_id: "support-agent", database_url: "postgres://secret" },
}

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>

/** Fake PLai API: one handler per path, everything else is a 404. */
export function mockPlai(handlers: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input)
    const path = url.startsWith(API) ? url.slice(API.length) : url
    const handler = handlers[path]
    return handler ? handler(url, init) : new Response("not found", { status: 404 })
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

export function bearer(init: RequestInit | undefined): string | null {
  return new Headers(init?.headers).get("Authorization")
}

export function request(path: string, body: unknown, token: string | null = "app-session") {
  return new Request(`https://demo.test${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })
}

/** Load a route with a fresh module graph, so the PLai client reads the stubbed env. */
export async function loadRoute<T>(path: string): Promise<T> {
  vi.resetModules()
  vi.stubEnv("PLAI_API_URL", API)
  return (await import(path)) as T
}
