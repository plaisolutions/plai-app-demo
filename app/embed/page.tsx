import { AskAgent } from "./ask-agent"

// Served inside the PLai dashboard's iframe. The session token arrives from the
// dashboard over postMessage after the page loads, so nothing here is
// user-specific at render time.
export default function EmbedPage() {
  return <AskAgent />
}
