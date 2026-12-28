import { useState, type CSSProperties, type ReactNode } from 'react'
import { LightContext } from './light'

const WINDOWS = [0, 540]
const COLUMNS = [0, 232]
const ROWS = [0, 296, 592]

/** The wall and the window light behind every screen. It only moves when `light` changes. */
export default function Room({ children }: { children: ReactNode }) {
  const [light, setLight] = useState(0)
  return (
    <LightContext.Provider value={setLight}>
      <div className="focus" style={{ '--light': light } as CSSProperties}>
        <div className="room" aria-hidden="true">
          <svg className="room-light" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="room-sun" gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="760" y2="860">
                <stop offset="0" stopColor="#d9dc8a" />
                <stop offset="0.5" stopColor="#93b96d" />
                <stop offset="1" stopColor="#3f8560" />
              </linearGradient>
            </defs>
            <g transform="matrix(1 0.24 -0.42 0.98 470 -120)">
              {WINDOWS.map((wx) =>
                COLUMNS.map((cx) =>
                  ROWS.map((y) => (
                    <rect key={`${wx}-${cx}-${y}`} x={wx + cx} y={y} width="212" height="276" fill="url(#room-sun)" />
                  ))
                )
              )}
            </g>
          </svg>
        </div>
        {children}
      </div>
    </LightContext.Provider>
  )
}
