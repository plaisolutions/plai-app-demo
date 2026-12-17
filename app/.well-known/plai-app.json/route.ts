import { defineManifest, resolveManifest } from "@plaisolutions/app-client"

/**
 * The app's manifest: how PLai learns the app's name, the page to open in the
 * iframe and the settings a project admin fills in. An organization admin adds
 * the app to PLai by pasting this URL (`https://<your-domain>/.well-known/plai-app.json`).
 *
 * `defineManifest` type-checks it. `iframe_url` is a path here: `resolveManifest`
 * makes it absolute on the origin the request came to, so the same code serves
 * the right URL on your domain and on preview deployments. PLai requires it to
 * be on the manifest's origin.
 *
 * The answer must be the same bytes on every request: PLai fetches the manifest
 * again when the admin confirms and adds the app only if it has not changed.
 */
const manifest = defineManifest({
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
})

export function GET(request: Request) {
  return Response.json(resolveManifest(manifest, new URL(request.url).origin))
}
