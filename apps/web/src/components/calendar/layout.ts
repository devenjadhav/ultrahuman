export interface TimedItem {
  start: number
  end: number
}
interface Node<T> {
  item: T
  start: number
  end: number
  parent?: Node<T>
  next?: Node<T>
  children: Node<T>[]
  depth: number
  x: number
  baseWidth: number
}
export function dayLayout<T extends TimedItem>(items: T[]) {
  const nodes: Node<T>[] = items.map((item) => ({
    item,
    start: item.start,
    end: Math.max(item.end, item.start + 15),
    children: [],
    depth: 1,
    x: 0,
    baseWidth: 100,
  }))
  const sorted = nodes.sort((a, b) => a.start - b.start || b.end - a.end)
  const render: Node<T>[] = [],
    todo = [...sorted]
  while (todo.length) {
    let node = todo.shift()!
    render.push(node)
    for (let i = 0; i < todo.length; ) {
      const next = todo[i]!
      if (node.end <= next.start) {
        node.next = next
        render.push(next)
        node = next
        todo.splice(i, 1)
      } else i++
    }
  }
  const pool = new Set(sorted)
  for (const node of render) {
    let after = node.start
    pool.delete(node)
    for (const child of pool) {
      if (child.start >= node.end) break
      if (child.start < after) continue
      node.children.push(child)
      child.parent = node
      pool.delete(child)
      after = child.end
    }
  }
  for (let i = 0; i < render.length; i++) {
    const node = render[i]!,
      child = node.children[0]
    if (
      node.parent ||
      node.children.length !== 1 ||
      child!.children.length ||
      child!.end - child!.start <= node.end - node.start
    )
      continue
    const j = render.indexOf(child!)
    render[i] = child!
    render[j] = node
    child!.parent = undefined
    child!.children = [node]
    node.children = []
    node.parent = child
  }
  for (const n of [...render].reverse())
    n.depth = 1 + Math.max(0, ...n.children.map((c) => c.depth))
  return render.map((n) => {
    const p = n.parent
    let tight = !!p && Math.abs(p.start - n.start) >= 30
    for (let ancestor = p; tight && ancestor; ancestor = ancestor.parent)
      if (
        ancestor.next &&
        (ancestor.next.start < n.end ||
          Math.abs(ancestor.next.start - n.start) < 30)
      )
        tight = false
    n.x = p ? Math.min(90, p.x + (tight ? 5 : p.baseWidth)) : 0
    n.baseWidth = p
      ? Math.min(
          p.baseWidth + (tight ? p.baseWidth - 5 : 0),
          (95 - p.x) / n.depth,
        )
      : 100 / n.depth
    const width = Math.min(
      100 - n.x,
      Math.max(
        100 / 3,
        !p || n.children.length ? n.baseWidth * 1.7 : 100 - n.x,
      ),
    )
    const top = Math.round((n.start * 44) / 60),
      height = Math.min(
        1054 - top,
        Math.max(Math.floor(((n.end - n.start) * 44) / 60) - 1, 11),
      )
    return { item: n.item, left: n.x, width, top, height }
  })
}
