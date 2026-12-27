// A sandboxed frame may refuse localStorage. Previews keep the session in memory instead, so they
// also always start signed out. Import this first.
const values = new Map<string, string>()
const memory: Storage = {
  get length() {
    return values.size
  },
  clear: () => values.clear(),
  getItem: (key) => values.get(key) ?? null,
  key: (index) => [...values.keys()][index] ?? null,
  removeItem: (key) => void values.delete(key),
  setItem: (key, value) => void values.set(key, String(value)),
}
Object.defineProperty(window, 'localStorage', { value: memory, configurable: true })
