// Builds one design preview as a single HTML file: DESIGN=desk npm run build:design
// `DESIGN=desk npx vite --config vite.designs.config.ts --port 5181` serves it while working.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const design = process.env.DESIGN
if (!design) throw new Error('Set DESIGN to a folder in src/designs')

export default defineConfig({
  root: `src/designs/${design}`,
  plugins: [react(), viteSingleFile()],
  cacheDir: `../../../node_modules/.vite-${design}`,
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify('https://preview.invalid'),
    'import.meta.env.VITE_DEMO_ENABLED': JSON.stringify('true'),
  },
  build: { outDir: `../../../dist-designs/${design}`, emptyOutDir: true, target: 'es2022' },
})
