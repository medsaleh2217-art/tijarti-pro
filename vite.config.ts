import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

function googleSiteVerificationPlugin(): Plugin {
  return {
    name: 'google-site-verification-meta',
    transformIndexHtml(html) {
      const token = (process.env.VITE_GOOGLE_SITE_VERIFICATION ?? '').trim()
      if (!token) return html
      const escaped = token.replace(/"/g, '&quot;')
      return html.replace(
        '</head>',
        `    <meta name="google-site-verification" content="${escaped}" />\n  </head>`,
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), googleSiteVerificationPlugin()],
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
})
