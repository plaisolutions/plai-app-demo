import { getSessionToken, PlaiAppApiError } from "@plaisolutions/app-client/server"
import type { ApiError, AskRequest, AskResponse } from "@/lib/api-types"
import { plai, plaiApiUrl } from "@/lib/plai"

const MAX_QUESTION_LENGTH = 4000

/** What `POST /agents/{agent_id}/invoke` answers when streaming is off. */
type InvokeResponse = {
  success: boolean
  error?: string | null
  data?: unknown
  thread_id?: string | null
  /** A tool is waiting for someone's approval: `data` is empty for now. */
  paused?: boolean
}

function fail(error: ApiError["error"], message: string, status: number) {
  return Response.json({ error, message } satisfies ApiError, { status })
}

function parseBody(body: unknown): AskRequest | null {
  if (!body || typeof body !== "object") return null
  const { question, threadId } = body as Record<string, unknown>
  if (typeof question !== "string" || !question.trim()) return null
  if (question.length > MAX_QUESTION_LENGTH) return null
  if (threadId !== undefined && typeof threadId !== "string") return null
  return { question: question.trim(), threadId }
}

/**
 * Sends the user's question to the agent set in the app's config, on behalf
 * of that user:
 *
 * 1. verify the app session token the browser sent;
 * 2. read `agent_id` from the app's config (server side only);
 * 3. exchange the session token for the user's project token;
 * 4. invoke the agent with that project token.
 *
 * The project token acts with the user's own permissions and never leaves
 * this server.
 */
export async function POST(request: Request) {
  const token = getSessionToken(request)

  let body: AskRequest | null
  try {
    body = parseBody(await request.json())
  } catch {
    body = null
  }
  if (!body) {
    return fail("bad_request", `Send a question of up to ${MAX_QUESTION_LENGTH} characters.`, 400)
  }

  try {
    const session = await plai().verifySession(token)
    if (!session || !token) return fail("unauthorized", "Invalid or expired session.", 401)

    const agentId = session.config.agent_id
    if (typeof agentId !== "string" || !agentId.trim()) {
      return fail(
        "not_configured",
        "No agent is set for this app. A project admin must set agent_id in the app's configuration.",
        409,
      )
    }

    const projectToken = await plai().exchangeProjectToken(token)
    const res = await fetch(`${plaiApiUrl()}/agents/${encodeURIComponent(agentId.trim())}/invoke`, {
      method: "POST",
      headers: { Authorization: `Bearer ${projectToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        input: body.question,
        thread_id: body.threadId,
        enable_streaming: false,
      }),
      cache: "no-store",
    })

    if (!res.ok) {
      const detail = await res.text()
      console.error("[ask] agent invocation failed", res.status, detail)
      if (res.status === 404) {
        return fail("agent_error", `PLai could not find the agent "${agentId}" in this project.`, 502)
      }
      return fail("agent_error", `PLai could not run the agent (HTTP ${res.status}).`, 502)
    }

    const result = (await res.json()) as InvokeResponse
    if (result.paused) {
      return fail("paused", "The agent is waiting for someone to approve one of its actions.", 409)
    }
    if (!result.success) {
      return fail("agent_error", result.error || "The agent could not answer.", 502)
    }

    const answer =
      typeof result.data === "string" ? result.data : JSON.stringify(result.data ?? "", null, 2)
    return Response.json({ answer, threadId: result.thread_id ?? null } satisfies AskResponse)
  } catch (error) {
    if (!(error instanceof PlaiAppApiError)) throw error
    if (error.status === 403) {
      return fail("unauthorized", "You are no longer a member of this project.", 403)
    }
    console.error("[ask] PLai API error", error.status, error.message)
    return fail("plai_unavailable", "Could not reach PLai. Try again in a moment.", 502)
  }
}
