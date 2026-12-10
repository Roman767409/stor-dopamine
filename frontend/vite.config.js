import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Modules used only by the admin panel (kept out of the shared "app" chunk)
const ADMIN_ONLY = /[\\/]src[\\/](pages[\\/]Admin|components[\\/]Admin|components[\\/]analytics[\\/]|components[\\/]ui[\\/]DatePicker)/

// Pages in their own chunks (src/App.jsx) by the address they open at: when the site is opened
// right on such a page, its code is preloaded together with the main JS instead of after it.
const ROUTE_CHUNKS = [
  ['^/compare/?$', ['pages/ComparePage.jsx']],
  ['^/dashboard/?$', ['pages/DashboardPage.jsx']],
  ['^/extras/?$', ['pages/ExtrasPage.jsx']],
  ['^/admin/?$', ['components/AdminLayout.jsx', 'pages/AdminProductsPage.jsx']],
  ['^/admin/logs/?$', ['components/AdminLayout.jsx', 'pages/AdminLogsPage.jsx']],
  ['^/admin/analytics/?$', ['components/AdminLayout.jsx', 'pages/AdminAnalyticsPage.jsx']],
]

// Production build: a small script at the top of index.html adds <link rel="modulepreload"> for
// - the translation chunk of the saved language ("lang" in localStorage; Polish and Ukrainian
//   are separate chunks, src/i18n), and
// - the chunks of a split page the site is opened on (ROUTE_CHUNKS),
// so they download in parallel with the main JS (the browser would find them only after it ran).
function preloadStartChunks() {
  let base = '/'
  return {
    name: 'preload-start-chunks',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const chunks = Object.values(bundle ?? {}).filter((item) => item.type === 'chunk')
        const byModule = (suffix) => chunks.find((chunk) => chunk.facadeModuleId?.replaceAll('\\', '/').endsWith(`/src/${suffix}`))
        const entry = chunks.find((chunk) => chunk.isEntry)
        // Chunks the main JS already loads (it has modulepreload links of its own)
        const loaded = new Set([entry.fileName, ...entry.imports])
        // A chunk with the chunks it imports, without those of the main JS
        const withImports = (chunk, files = new Set()) => {
          if (!chunk || loaded.has(chunk.fileName) || files.has(chunk.fileName)) return files
          files.add(chunk.fileName)
          for (const name of chunk.imports) withImports(chunks.find((item) => item.fileName === name), files)
          return files
        }
        const languages = {}
        for (const chunk of chunks) {
          const match = chunk.facadeModuleId?.match(/[\\/]locales[\\/](\w+)\.json$/)
          if (match) languages[match[1]] = `${base}${chunk.fileName}`
        }
        const routes = ROUTE_CHUNKS.map(([pattern, modules]) => {
          const files = new Set()
          modules.forEach((module) => withImports(byModule(module), files))
          return [pattern, [...files].map((file) => `${base}${file}`)]
        })
        const script =
          `<script>(function(){function p(f){var l=document.createElement('link');l.rel='modulepreload';` +
          `l.href=f;l.crossOrigin='';document.head.appendChild(l)}` +
          `try{var f=${JSON.stringify(languages)}[localStorage.getItem('lang')];if(f)p(f)}catch(e){}` +
          `var r=${JSON.stringify(routes)};for(var i=0;i<r.length;i++){if(new RegExp(r[i][0]).test(location.pathname)){r[i][1].forEach(p);break}}})()</script>`
        // Early in <head> (an inline script after the stylesheet link would wait for the CSS)
        return html.replace(/(<meta charset="UTF-8" \/>)/, `$1\n    ${script}`)
      },
    },
  }
}

// The FastAPI backend on this machine
const BACKEND_URL = 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadStartChunks()],
  server: {
    // Allows opening the dev server through a VS Code port-forwarding tunnel
    // (https://<id>-5173.<region>.devtunnels.ms); the leading dot covers every subdomain.
    // localhost keeps working as before.
    allowedHosts: ['.devtunnels.ms'],
    // /api/... requests to the dev server are passed to the backend, so a tunnel needs
    // only port 5173. The app uses this when VITE_API_URL is set to an empty string
    // (see .env.local.example); by default it still calls the backend directly.
    proxy: {
      '/api': { target: BACKEND_URL, changeOrigin: true },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // The libraries (React, the router, i18next, axios) in one long-lived chunk: they change
        // less often than the app code, so the browser keeps them cached across deploys
        codeSplitting: {
          groups: [
            { name: 'vendor', test: /[\\/]node_modules[\\/]/ },
            // App code that both the first page and the split pages use (translations, api,
            // the UI kit), with the small bundler runtime: one file instead of a few common chunks.
            // Code only the admin panel uses stays in the admin chunks.
            {
              name: 'app',
              minShareCount: 2,
              test: (id) =>
                id.includes('rolldown/runtime') ||
                (/[\\/]src[\\/]/.test(id) && !ADMIN_ONLY.test(id)),
            },
          ],
        },
      },
    },
  },
  // `npm run preview` (the production build) passes /api/... to the backend the same way
  preview: {
    proxy: {
      '/api': { target: BACKEND_URL, changeOrigin: true },
    },
  },
})
