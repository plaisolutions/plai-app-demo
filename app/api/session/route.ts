import { getSessionToken, PlaiAppApiError } from "@plaisolutions/app-client/server"
import type { ApiError, SessionResponse } from "@/lib/api-types"
import { plai } from "@/lib/plai"

/**
 * Who opened the app. The browser calls it with the app session token in
 * `Authorization: Bearer`. It never returns the app's config: that may hold
 * secrets and stays on the server.
 */
export async function POST(request: Request) {
  const token = getSessionToken(request)
  try {
    const session = await plai().verifySession(token)
    if (!session || !token) {
      return Response.json(
        { error: "unauthorized", message: "Invalid or expired session." } satisfies ApiError,
        { status: 401 },
      )
    }
    const user = await plai().getUser(token)
    const agentId = session.config.agent_id
    return Response.json({
      firstName: user.first_name,
      role: session.role,
      agentConfigured: typeof agentId === "string" && agentId.trim() !== "",
    } satisfies SessionResponse)
  } catch (error) {
    if (!(error instanceof PlaiAppApiError)) throw error
    console.error("[session] PLai API error", error.status, error.message)
    return Response.json(
      { error: "plai_unavailable", message: "Could not reach PLai. Try again in a moment." } satisfies ApiError,
      { status: 502 },
    )
  }
}
