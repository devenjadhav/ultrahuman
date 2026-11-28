// Superhuman's _computeKeys keeps overlapping rows and reuses the slots that
// just left the rendered window (page.js 358540–358549).
export function rowKeys(
  previous: ReadonlyMap<string, number>,
  ids: string[],
  focusedId?: string,
) {
  const visible = new Set(ids)
  const free: number[] = []
  let next = 0
  for (const [id, key] of previous) {
    next = Math.max(next, key + 1)
    if (!visible.has(id) && id !== focusedId) free.push(key)
  }
  let slot = 0
  const keys = new Map<string, number>()
  for (const id of ids) {
    const existing = previous.get(id)
    keys.set(id, existing ?? free[slot++] ?? next++)
  }
  return keys
}
