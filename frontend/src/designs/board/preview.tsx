import { mountPreview } from '../preview/mountPreview'
import Design from './Design'

// The page around the preview picks what to compare: postMessage({ look: 'lanes', palette: 'meadow' }).
window.addEventListener('message', (event: MessageEvent<{ look?: string; palette?: string } | null>) => {
  if (event.source !== window.parent) return
  const { look, palette } = event.data ?? {}
  if (look) document.documentElement.dataset.look = look
  if (palette) document.documentElement.dataset.palette = palette
})

mountPreview(Design)
