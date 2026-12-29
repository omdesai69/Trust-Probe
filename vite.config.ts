import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { approveModule } from './scripts/static-policy.mjs'

export default defineConfig({
  base: '/Trust-Probe/',
  plugins: [react(), tailwindcss(), {
    name: 'review-static-entries',
    apply: 'build',
    generateBundle(_, bundle) {
      const root = process.cwd().replaceAll('\\', '/') + '/'
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        const role = chunk.isEntry ? chunk.name : 'runtime'
        for (const id of Object.keys(chunk.modules)) {
          const path = id.replaceAll('\\', '/').replace(root, '')
          approveModule(role, path)
        }
      }
    },
    transformIndexHtml(html, ctx) {
      if (!ctx.path.endsWith('workspace.html')) return html
      const policy = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'"
      return html.replace('<head>', '<head>\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '">')
    }
  }],
  build: {
    sourcemap: false, emptyOutDir: true,
    rolldownOptions: {
      input: { index: 'index.html', workspace: 'workspace.html' },
      output: { chunkFileNames: 'assets/runtime-[hash].js' }
    }
  }
})
