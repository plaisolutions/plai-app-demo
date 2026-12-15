"use client"

import { isInIframe } from "@plaisolutions/app-client"
import { usePlaiHost } from "@plaisolutions/app-client/react"
import { type FormEvent, type ReactNode, useEffect, useState, useSyncExternalStore } from "react"
import type { ApiError, AskResponse, SessionResponse } from "@/lib/api-types"

// How long to wait for the dashboard to send the session token.
const TOKEN_WAIT_MS = 10_000

type Message = { role: "question" | "answer"; text: string }

const noSubscription = () => () => {}

/** `true` inside an iframe, `false` outside, `null` while rendering on the server. */
function useEmbedded(): boolean | null {
  return useSyncExternalStore(noSubscription, isInIframe, () => null)
}

export function AskAgent() {
  const host = usePlaiHost({
    hostOrigin: process.env.NEXT_PUBLIC_PLAI_DASHBOARD_ORIGIN,
    toggleDarkClass: true,
  })
  const { ready, loading, sessionToken, requestFreshToken } = host

  const embedded = useEmbedded()
  const [tokenTimedOut, setTokenTimedOut] = useState(false)
  const [session, setSession] = useState<SessionResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [threadId, setThreadId] = useState<string | undefined>()
  const [question, setQuestion] = useState("")
  const [busy, setBusy] = useState(false)

  // Tell the dashboard the app has loaded.
  useEffect(() => ready(), [ready])

  // The dashboard sends the token shortly after load; stop waiting after a while.
  useEffect(() => {
    if (sessionToken) return
    const timer = setTimeout(() => setTokenTimedOut(true), TOKEN_WAIT_MS)
    return () => clearTimeout(timer)
  }, [sessionToken])

  /**
   * POST to one of this app's API routes with the session token. If the
   * session expired, ask the dashboard for a fresh token and try once more.
   */
  async function callApi(path: string, body?: unknown): Promise<Response> {
    const send = (token: string) =>
      fetch(path, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      })
    const res = await send(sessionToken)
    if (res.status !== 401) return res
    const fresh = await requestFreshToken()
    return fresh && fresh !== sessionToken ? send(fresh) : res
  }

  // Once there is a token, find out who opened the app.
  useEffect(() => {
    if (!sessionToken || session) return
    let cancelled = false
    callApi("/api/session")
      .then(async (res) => {
        const data = (await res.json()) as SessionResponse | ApiError
        if (cancelled) return
        if ("error" in data) setError(data.message)
        else setSession(data)
      })
      .catch(() => !cancelled && setError("Could not start the app."))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per token, not per render
  }, [sessionToken, session])

  async function ask(event: FormEvent) {
    event.preventDefault()
    const text = question.trim()
    if (!text || busy) return
    setBusy(true)
    setError(null)
    setMessages((m) => [...m, { role: "question", text }])
    setQuestion("")
    loading() // the dashboard shows the app as busy
    try {
      const res = await callApi("/api/ask", { question: text, threadId })
      const data = (await res.json()) as AskResponse | ApiError
      if ("error" in data) {
        setError(data.message)
      } else {
        setMessages((m) => [...m, { role: "answer", text: data.answer }])
        if (data.threadId) setThreadId(data.threadId)
      }
    } catch {
      setError("Could not reach the app's server.")
    } finally {
      setBusy(false)
      ready()
    }
  }

  if (!host.themeReady || embedded === null) return null

  if (!embedded) {
    return (
      <Shell>
        <div className="notice">
          This page only works inside PLai. Open the app from a project in the PLai dashboard.
        </div>
      </Shell>
    )
  }

  if (!sessionToken) {
    return (
      <Shell>
        <div className={tokenTimedOut ? "notice error" : "notice"}>
          {tokenTimedOut
            ? "PLai did not send a session. Close the app and open it again."
            : "Connecting to PLai…"}
        </div>
      </Shell>
    )
  }

  if (!session) {
    return <Shell>{error ? <div className="notice error">{error}</div> : <p className="muted">Loading…</p>}</Shell>
  }

  return (
    <Shell subtitle={`Hi ${session.firstName ?? "there"} · ${session.role.toLowerCase()} in this project`}>
      {!session.agentConfigured ? (
        <div className="notice">
          No agent is set for this app yet. A project admin can set <code>agent_id</code> in the
          app&apos;s configuration in PLai.
        </div>
      ) : (
        <>
          <div className="messages" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`message ${m.role}`}>
                <span className="label">{m.role === "question" ? "You" : "Agent"}</span>
                {m.text}
              </div>
            ))}
            {busy && <p className="muted">The agent is thinking…</p>}
          </div>
          {error && <div className="notice error">{error}</div>}
          <form onSubmit={ask}>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask the agent something…"
              aria-label="Question"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
            />
            <button type="submit" disabled={busy || !question.trim()}>
              Ask
            </button>
          </form>
        </>
      )}
    </Shell>
  )
}

function Shell({ subtitle, children }: { subtitle?: string; children: ReactNode }) {
  return (
    <main>
      <h1>Ask an Agent</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
      {children}
    </main>
  )
}
