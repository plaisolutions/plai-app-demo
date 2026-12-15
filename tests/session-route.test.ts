import { afterEach, describe, expect, it, vi } from "vitest"
import { loadRoute, mockPlai, request, session } from "./helpers"

type Route = typeof import("@/app/api/session/route")

describe("POST /api/session", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("returns who opened the app, without the app's config", async () => {
    mockPlai({
      "/apps/session/verify": () => Response.json(session),
      "/apps/session/user": () =>
        Response.json({ id: "user-1", email: "ana@example.com", first_name: "Ana", last_name: null }),
    })
    const { POST } = await loadRoute<Route>("@/app/api/session/route")

    const res = await POST(request("/api/session", {}))

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ firstName: "Ana", role: "MEMBER", agentConfigured: true })
    expect(JSON.stringify(body)).not.toContain("postgres://")
  })

  it("answers 401 without a token", async () => {
    mockPlai({})
    const { POST } = await loadRoute<Route>("@/app/api/session/route")

    const res = await POST(request("/api/session", {}, null))

    expect(res.status).toBe(401)
  })
})
