/**
 * The bend in the glass. Near its edge a thick pane shows what is behind a point further in, so the
 * map stores, for every pixel, how far towards the middle to look (red is x, green is y, 128 is none).
 */
export const BEND = 120

const BEZEL = 64
const SCALE = 0.5

/** Only Chromium runs an SVG filter on the backdrop. Everyone else gets the frosted pane from the CSS. */
export function canRefract(): boolean {
  return /Chrome\//.test(navigator.userAgent) && window.matchMedia('(min-width: 48rem)').matches
}

export function displacementMap(width: number, height: number, radius: number): string | null {
  const canvas = document.createElement('canvas')
  // A pane that is hidden measures zero, and there is nothing to draw.
  if (Math.min(width, height) * SCALE < 1) return null
  canvas.width = Math.round(width * SCALE)
  canvas.height = Math.round(height * SCALE)
  const context = canvas.getContext('2d')
  if (!context) return null

  const image = context.createImageData(canvas.width, canvas.height)
  const halfWidth = width / 2
  const halfHeight = height / 2
  for (let row = 0; row < canvas.height; row++) {
    for (let column = 0; column < canvas.width; column++) {
      const x = (column + 0.5) / SCALE - halfWidth
      const y = (row + 0.5) / SCALE - halfHeight
      // Distance to the edge of a rounded rectangle, and the direction that edge faces.
      const cornerX = Math.abs(x) - (halfWidth - radius)
      const cornerY = Math.abs(y) - (halfHeight - radius)
      const outX = Math.max(cornerX, 0)
      const outY = Math.max(cornerY, 0)
      const reach = Math.hypot(outX, outY)
      const depth = radius - reach - Math.min(Math.max(cornerX, cornerY), 0)
      const faceX = reach > 0 ? outX / reach : cornerX > cornerY ? 1 : 0
      const faceY = reach > 0 ? outY / reach : cornerX > cornerY ? 0 : 1
      const bend = Math.min(Math.max(1 - depth / BEZEL, 0), 1) ** 2.2

      const at = (row * canvas.width + column) * 4
      image.data[at] = 128 - Math.sign(x) * faceX * bend * 127
      image.data[at + 1] = 128 - Math.sign(y) * faceY * bend * 127
      image.data[at + 2] = 128
      image.data[at + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  return canvas.toDataURL()
}
