import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { bearer, loadRoute, mockPlai, request, session } from "./helpers"

type Route = typeof import("@/app/api/ask/route")

const verifyOk = () => Response.json(session)
const projectToken = () => Response.json({ token: "project-token" })

describe("POST /api/ask", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("asks the configured agent with the user's project token", async () => {
    const fetchMock = mockPlai({
      "/apps/session/verify": verifyOk,
      "/apps/session/project-token": projectToken,
      "/agents/support-agent/invoke": () =>
        Response.json({ success: true, data: "42", thread_id: "thread-1" }),
    })
    const { POST } = await loadRoute<Route>("@/app/api/ask/route")

    const res = await POST(request("/api/ask", { question: " What is the answer? " }))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ answer: "42", threadId: "thread-1" })
    const [, verifyInit] = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/verify"))!
    expect(bearer(verifyInit)).toBe("Bearer app-session")
    const [, invokeInit] = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/invoke"))!
    expect(bearer(invokeInit)).toBe("Bearer project-token")
    expect(JSON.parse(String(invokeInit?.body))).toEqual({
      input: "What is the answer?",
      enable_streaming: false,
    })
  })

  it("never returns the project token or the app's config", async () => {
    mockPlai({
      "/apps/session/verify": verifyOk,
      "/apps/session/project-token": projectToken,
      "/agents/support-agent/invoke": () => Response.json({ success: true, data: { ok: true } }),
    })
    const { POST } = await loadRoute<Route>("@/app/api/ask/route")

    const text = await (await POST(request("/api/ask", { question: "hi" }))).text()

    expect(text).not.toContain("project-token")
    expect(text).not.toContain("postgres://")
  })

  it("rejects an expired session without calling the agent", async () => {
    const fetchMock = mockPlai({ "/apps/session/verify": () => new Response("", { status: 401 }) })
    const { POST } = await loadRoute<Route>("@/app/api/ask/route")

    const res = await POST(request("/api/ask", { question: "hi" }))

    expect(res.status).toBe(401)
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/invoke"))).toBe(false)
  })

  it("explains when no agent is configured", async () => {
    mockPlai({ "/apps/session/verify": () => Response.json({ ...session, config: {} }) })
    const { POST } = await loadRoute<Route>("@/app/api/ask/route")

    const res = await POST(request("/api/ask", { question: "hi" }))

    expect(res.status).toBe(409)
    expect(await res.json()).toMatchObject({ error: "not_configured" })
  })

  it("rejects an empty question", async () => {
    mockPlai({})
    const { POST } = await loadRoute<Route>("@/app/api/ask/route")

    const res = await POST(request("/api/ask", { question: "   " }))

    expect(res.status).toBe(400)
  })

  it("reports a paused run and a failed one", async () => {
    let reply: unknown = { success: false, paused: true, data: null }
    mockPlai({
      "/apps/session/verify": verifyOk,
      "/apps/session/project-token": projectToken,
      "/agents/support-agent/invoke": () => Response.json(reply),
    })
    const { POST } = await loadRoute<Route>("@/app/api/ask/route")

    expect(await (await POST(request("/api/ask", { question: "hi" }))).json()).toMatchObject({
      error: "paused",
    })
    reply = { success: false, error: "Model unavailable" }
    expect(await (await POST(request("/api/ask", { question: "hi" }))).json()).toMatchObject({
      error: "agent_error",
      message: "Model unavailable",
    })
  })

  it("says PLai is unavailable when it fails, not that the session expired", async () => {
    mockPlai({ "/apps/session/verify": () => new Response("", { status: 503 }) })
    const { POST } = await loadRoute<Route>("@/app/api/ask/route")

    const res = await POST(request("/api/ask", { question: "hi" }))

    expect(res.status).toBe(502)
    expect(await res.json()).toMatchObject({ error: "plai_unavailable" })
  })
})
