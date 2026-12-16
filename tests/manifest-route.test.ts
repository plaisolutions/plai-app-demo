import { describe, expect, it } from "vitest"
import { GET } from "@/app/.well-known/plai-app.json/route"

const URL_ON = (origin: string) => new Request(`${origin}/.well-known/plai-app.json`)

describe("GET /.well-known/plai-app.json", () => {
  it("serves the manifest as JSON, with the embed page on the request's origin", async () => {
    const res = GET(URL_ON("https://ask.example.com"))

    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toMatch(/^application\/json/)
    const manifest = await res.json()
    expect(manifest).toMatchObject({
      manifest_version: 1,
      name: "Ask an Agent",
      category: "PRODUCTIVITY",
      iframe_url: "https://ask.example.com/embed",
    })
    expect(manifest.config).toEqual([
      expect.objectContaining({ key: "agent_id", type: "string", required: true }),
    ])
  })

  it("follows the deployment it is served from", async () => {
    const manifest = await GET(URL_ON("https://preview-123.example.dev")).json()

    expect(manifest.iframe_url).toBe("https://preview-123.example.dev/embed")
  })

  it("answers the same bytes every time, so PLai can compare it with the preview", async () => {
    const first = await GET(URL_ON("https://ask.example.com")).text()
    const second = await GET(URL_ON("https://ask.example.com")).text()

    expect(second).toBe(first)
  })
})
