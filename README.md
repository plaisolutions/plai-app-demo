# Ask an Agent: a PLai App demo

A small, complete **PLai App**: a web app that opens inside the PLai dashboard
and lets the person who opened it ask one of their project's agents a
question.

It is built with Next.js (App Router) and
[`@plaisolutions/app-client`](https://www.npmjs.com/package/@plaisolutions/app-client),
and it is meant to be read: one page, two API routes, and comments where
something is not obvious. Use it as a starting point for your own app.

## What a PLai App is

A PLai App is your own web app, hosted wherever you like. PLai shows it in an
iframe inside a project and tells it who opened it:

- **No login of your own.** PLai vouches for the user with an *app session
  token*: your server checks it with PLai and gets the user, their role in the
  project and the app's configuration for that project.
- **Act on behalf of the user.** Your server can exchange the session token for
  the user's project token and call the PLai API with the user's own
  permissions (here: invoke an agent).
- **Per-project configuration.** A project admin fills in the fields your app
  needs (here: which agent to ask) when they set the app up.

## How it works

```mermaid
sequenceDiagram
    participant D as PLai dashboard
    participant B as This app (browser, /embed)
    participant S as This app (server, /api/*)
    participant P as PLai API

    D->>B: opens /embed?instanceId=…&theme=… in an iframe
    B->>D: app:request-token (postMessage)
    D->>B: host:token { token }
    B->>S: POST /api/session  (Authorization: Bearer <session token>)
    S->>P: POST /apps/session/verify
    P-->>S: user, project, role, config
    S-->>B: first name, role, "agent configured?"
    B->>S: POST /api/ask { question }  (Bearer <session token>)
    S->>P: POST /apps/session/project-token
    S->>P: POST /agents/{agent_id}/invoke  (Bearer <project token>)
    P-->>S: the agent's answer
    S-->>B: { answer, threadId }
```

1. The dashboard loads `/embed` in an iframe. The URL carries only an
   `instanceId` and the current `theme`. **The session token is never in the
   URL**, so it never ends up in logs or browser history.
2. `usePlaiHost()` asks the dashboard for the token (`app:request-token`) and
   receives it over `postMessage` (`host:token`). It also follows the
   dashboard's light/dark theme and reports the app's state (ready, busy).
3. The browser calls this app's own API routes with the token in
   `Authorization: Bearer`.
4. The server verifies the token with PLai on every request. Only then does it
   read the app's configuration (`agent_id`), get the user's project token and
   invoke the agent.
5. The session lasts one hour. The dashboard refreshes it while the app is
   open; if a request still gets a 401, the app asks the dashboard for a fresh
   token and retries once.

## What lives where

| | Browser | Server |
| --- | --- | --- |
| App session token | ✅ in memory, sent as Bearer to `/api/*` | ✅ verified on every request |
| App config (`agent_id`, and any secrets you add) | ❌ | ✅ |
| User's project token | ❌ never | ✅ only to call the PLai API |

The project token is the user's long-lived token for the project, with their
full permissions. Keep it on the server and do not store it.

## Project structure

```text
app/
  embed/page.tsx        the page PLai opens in the iframe
  embed/ask-agent.tsx   the UI: talks to the dashboard and to /api/*
  api/session/route.ts  who opened the app (never returns the config)
  api/ask/route.ts      verify → read agent_id → project token → invoke
  .well-known/plai-app.json/route.ts   the app's manifest
  page.tsx              what you see if you open the app outside PLai
lib/
  plai.ts               the PLai server client (server only)
  api-types.ts          shapes shared by the routes and the browser
next.config.ts          only the PLai dashboard may frame /embed
tests/                  route tests against a fake PLai API
```

## Getting the app into PLai

### 1. Register it

The app describes itself in its **manifest**, served at
`/.well-known/plai-app.json`
([`app/.well-known/plai-app.json/route.ts`](app/.well-known/plai-app.json/route.ts)):
its name, description, category, the embed page and the settings a project
admin fills in (here, `agent_id`). The embed page's URL is built from the
origin the request came to, because PLai requires it to be on the manifest's
origin. Check yours with:

```bash
curl https://<your-domain>/.well-known/plai-app.json
```

PLai is adding self-service registration: an organization admin will paste that
URL in PLai, review what the manifest declares and add the app. The package
documentation describes
[the manifest contract](https://github.com/plaisolutions/ui/tree/main/packages/app-client#the-app-manifest).

Until that is available in the dashboard, ask the PLai team to register your
app. Send them your manifest URL, or these values:

| Field | Value for this demo |
| --- | --- |
| `name` | `Ask an Agent` |
| `description` | `Ask one of your project's agents a question.` |
| `category` | one of `ANALYTICS`, `PRODUCTIVITY`, `COMMUNICATION`, `INTEGRATION`, `ORGANIZATION`, `OTHER` |
| `iframe_url` | the full URL of your embed page, e.g. `https://ask-agent.example.com/embed` |
| `icon_url` | optional, an image URL |
| `default_config` | `{ "agent_id": "" }` |

`default_config` is the configuration form: PLai shows one field per key when
a project admin sets the app up, and guesses the input type from the value
(string, number, boolean). Keys whose name contains `key`, `secret`, `token`,
`password` or `credential` are shown as password fields.

The PLai team then makes the app available to the organizations that should
see it.

### 2. Set it up in a project

A project admin opens **Apps** in the project, configures the app (here, sets
`agent_id` to the id or slug of an agent of that project) and activates it.

When the app is installed, PLai shows a **service key** once. This demo does not
use it: it is for server-to-server calls without a user, such as one of the
project's agents calling your app through an HTTP tool. The package
documentation explains
[how the service key works and when to use it](https://github.com/plaisolutions/ui/tree/main/packages/app-client#calls-without-a-user-the-service-key).

### 3. Open it

Any member of the project can now open the app from **Apps**. Every role can
invoke agents, viewers included, so everyone can use this demo.

## Configuration

Copy `.env.example` to `.env.local` and fill in:

| Variable | Where it is used | Value |
| --- | --- | --- |
| `PLAI_API_URL` | server | base URL of the PLai API, no trailing slash |
| `NEXT_PUBLIC_PLAI_DASHBOARD_ORIGIN` | browser and headers | origin of the PLai dashboard, e.g. `https://dashboard.example.com` |

`NEXT_PUBLIC_PLAI_DASHBOARD_ORIGIN` does two jobs:

- `usePlaiHost({ hostOrigin })` only accepts messages from that origin and only
  posts to it.
- `next.config.ts` sends `Content-Security-Policy: frame-ancestors <origin>` on
  `/embed`, so no other site can frame the app. If the variable is missing the
  header is `frame-ancestors 'none'` and the app cannot be framed at all.

Ask the PLai team for the two URLs of the environment you work against.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # route tests, no PLai needed
npm run lint
npm run typecheck
npm run build
```

Opened directly, the app only shows a notice: it needs PLai's session to do
anything. To try it for real it must be opened from the dashboard, which means:

- **It needs a public HTTPS URL.** The dashboard is served over HTTPS and
  browsers block an `http://localhost` iframe inside it. For local
  development, expose your dev server through an HTTPS tunnel (for example
  `cloudflared` or `ngrok`) and have that URL registered as a separate
  development app.
- **It must be served from exactly the registered origin.** The dashboard sends
  the token only to the origin of the registered `iframe_url`. If your host
  redirects (apex to `www`, `http` to `https`, a preview URL to a custom
  domain), the app never gets a token.

### Deploying

Any Node.js host that runs Next.js works (Vercel, Render, Fly.io, your own
server). Set the two environment variables, deploy, and make sure the URL you
registered answers `/embed` directly with a 200.

## Things to know about the iframe

- PLai loads the app with
  `sandbox="allow-scripts allow-forms allow-same-origin allow-downloads"` and
  `allow="microphone; clipboard-write"`. There is **no `allow-popups`** and no
  top-level navigation: links that open new windows or navigate the top page
  will not work.
- The app runs as a third-party iframe, where browsers often block cookies.
  Do not rely on cookies or server sessions: send the session token with each
  request, as this demo does.
- Wait for `themeReady` before rendering: the dashboard keeps the iframe hidden
  until the app reports its theme is applied, which avoids a flash of the wrong
  theme.

## Troubleshooting

| What you see | Likely cause |
| --- | --- |
| "Connecting to PLai…" then "PLai did not send a session" | The page is served from a different origin than the registered `iframe_url` (a redirect, or another domain), or `NEXT_PUBLIC_PLAI_DASHBOARD_ORIGIN` does not match the dashboard. |
| The iframe is blank or refuses to load | `frame-ancestors` does not include the dashboard's origin, or the app is served over plain `http`. |
| "No agent is set for this app yet" | A project admin has not set `agent_id` in the app's configuration. |
| "PLai could not find the agent …" | `agent_id` is not the id or slug of an agent in that project. |
| "The agent is waiting for someone to approve one of its actions" | The agent called a tool that needs approval. The run continues once someone decides in PLai. |
| "Could not reach PLai" | `PLAI_API_URL` is wrong, or the PLai API is down. The server log has the status. |

## Where to go next

- **Package documentation:**
  [`@plaisolutions/app-client`](https://www.npmjs.com/package/@plaisolutions/app-client)
  covers every helper, the full message protocol and the service key.
- **Streaming:** invoke the agent with `enable_streaming: true` and forward the
  server-sent events to the browser to show the answer as it is written.
- **More context:** the session gives you `project_id`, `user_id` and `role`.
  Use them to scope your own data, and `role` to decide what each user can do.

## License

[MIT](LICENSE)
