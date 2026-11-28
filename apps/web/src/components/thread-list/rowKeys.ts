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
  let overlap = 0
  for (const [id, key] of previous) {
    next = Math.max(next, key + 1)
    if (visible.has(id)) overlap++
    else if (id !== focusedId) free.push(key)
  }
  // On a small upward scroll, recycling the old tail for the new prefix
  // makes React move every retained sibling behind it. Insert the shorter
  // prefix instead, keeping the overlapping DOM (and its focus) in place.
  const firstRetained = overlap ? ids.findIndex(id => previous.has(id)) : 0
  // For a longer prefix, also protect a control that still owns DOM focus.
  const retainsFocus = focusedId !== undefined && visible.has(focusedId)
  const freshPrefixLength = firstRetained < overlap || retainsFocus ? firstRetained : 0
  let slot = 0
  const keys = new Map<string, number>()
  for (const id of ids) {
    if (keys.size < freshPrefixLength) keys.set(id, next++)
    else keys.set(id, previous.get(id) ?? free[slot++] ?? next++)
  }
  return keys
}
