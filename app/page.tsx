export default function Home() {
  return (
    <main>
      <h1>Ask an Agent</h1>
      <p className="muted">A minimal PLai App.</p>
      <div className="notice">
        <p>
          This app runs inside the PLai dashboard: PLai opens <code>/embed</code> in an iframe and
          hands it a session for the user who opened it.
        </p>
        <p>
          Opened on its own, there is no session to work with. See the repository&apos;s README to
          register it and open it from a PLai project.
        </p>
      </div>
    </main>
  )
}
