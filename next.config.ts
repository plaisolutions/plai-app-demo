import type { NextConfig } from "next"

const dashboardOrigin = process.env.NEXT_PUBLIC_PLAI_DASHBOARD_ORIGIN

const config: NextConfig = {
  async headers() {
    return [
      {
        // Only the PLai dashboard may show the app in an iframe. Without the
        // variable nobody can, which is safer than letting everyone.
        source: "/embed",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${dashboardOrigin ?? "'none'"}`,
          },
        ],
      },
    ]
  },
}

export default config
