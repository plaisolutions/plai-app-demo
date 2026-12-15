// Shapes shared by the API routes and the browser.

export type SessionResponse = {
  /** First name of the user who opened the app, or null if PLai has none. */
  firstName: string | null
  /** Their role in the project: OWNER, ADMIN, MEMBER or VIEWER. */
  role: string
  /** Whether a project admin has set `agent_id` in the app's config. */
  agentConfigured: boolean
}

export type AskRequest = {
  question: string
  /** Continue the same conversation with the agent. */
  threadId?: string
}

export type AskResponse = {
  answer: string
  threadId: string | null
}

export type ApiError = {
  error:
    | "unauthorized"
    | "not_configured"
    | "bad_request"
    | "paused"
    | "agent_error"
    | "plai_unavailable"
  message: string
}
