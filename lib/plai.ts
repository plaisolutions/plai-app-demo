import "server-only"

import { type AppServerClient, createAppServerClient } from "@plaisolutions/app-client/server"

let client: AppServerClient | null = null

/** Base URL of the PLai API, from `PLAI_API_URL`. */
export function plaiApiUrl(): string {
  const url = process.env.PLAI_API_URL
  if (!url) throw new Error("PLAI_API_URL is not set")
  return url.replace(/\/+$/, "")
}

/** One PLai server client for the whole app. */
export function plai(): AppServerClient {
  client ??= createAppServerClient({ apiUrl: plaiApiUrl() })
  return client
}
