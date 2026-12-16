/**
 * The app's manifest: how PLai learns the app's name, the page to open in the
 * iframe and the settings a project admin fills in. An organization admin adds
 * the app to PLai by pasting this URL (`https://<your-domain>/.well-known/plai-app.json`).
 *
 * `iframe_url` is resolved against the origin the request came to, so the same
 * code serves the right URL on your domain and on preview deployments. PLai
 * requires it to be on the manifest's origin.
 *
 * The answer must be the same bytes on every request: PLai fetches the manifest
 * again when the admin confirms and adds the app only if it has not changed.
 *
 * From `@plaisolutions/app-client` 0.2.0, `defineManifest` type-checks this
 * object and `resolveManifest(manifest, origin)` does what `GET` does here.
 */
const manifest = {
  manifest_version: 1,
  name: "Ask an Agent",
  description: "Ask one of your project's agents a question.",
  category: "PRODUCTIVITY",
  iframe_url: "/embed",
  developer: { name: "PLai Solutions", url: "https://plaisolutions.com" },
  config: [
    {
      key: "agent_id",
      label: "Agent",
      type: "string",
      required: true,
      description: "Id or slug of the agent of this project that answers the questions.",
    },
  ],
} as const

export function GET(request: Request) {
  const origin = new URL(request.url).origin
  return Response.json({ ...manifest, iframe_url: new URL(manifest.iframe_url, origin).toString() })
}
