import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { BEND, canRefract, displacementMap } from './refraction'
import { useKeepFocus } from './useKeepFocus'

interface Lens {
  width: number
  height: number
  map: string
}

/** Measures the glass and keeps its displacement map in step with its size. */
function useLens() {
  const glass = useRef<HTMLDivElement>(null)
  const [lens, setLens] = useState<Lens | null>(null)

  useEffect(() => {
    const element = glass.current
    if (!element || !canRefract()) return
    let timer = 0
    const measure = () => {
      const width = element.offsetWidth
      const height = element.offsetHeight
      const map = displacementMap(width, height, parseFloat(getComputedStyle(element).borderTopLeftRadius))
      if (map) setLens({ width, height, map })
    }
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(measure, 80)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [])

  return { glass, lens }
}

interface PaneProps {
  children: ReactNode
  labelledBy: string
  ref?: Ref<HTMLElement>
}

/** The one piece of glass on every screen. Its text sits above the material, never inside the filter. */
export default function Pane({ children, labelledBy, ref }: PaneProps) {
  const { glass, lens } = useLens()
  useKeepFocus(glass)
  return (
    <section className="pane" ref={ref} tabIndex={-1} aria-labelledby={labelledBy}>
      <div
        ref={glass}
        className="pane-glass"
        aria-hidden="true"
        style={lens ? ({ '--lens': 'url(#pane-lens)' } as CSSProperties) : undefined}
      />
      {lens && (
        <svg className="pane-filter" aria-hidden="true">
          <filter
            id="pane-lens"
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
            x="0"
            y="0"
            width={lens.width}
            height={lens.height}
          >
            <feImage href={lens.map} x="0" y="0" width={lens.width} height={lens.height} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={BEND} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <div className="pane-content">{children}</div>
    </section>
  )
}
