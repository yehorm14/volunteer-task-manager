import { createContext, useContext, useEffect } from 'react'

/** Moves the light across the room: 0 when nothing is finished, 1 when everything is. */
export const LightContext = createContext<(share: number) => void>(() => undefined)

export function useLight(share: number) {
  const setLight = useContext(LightContext)
  useEffect(() => setLight(share), [setLight, share])
}
