export const placeGroups = (groups, links, { aspect = 1.6, nodeWidth = 138, nodeHeight = 92, gap = 30, padding = 24, title = 34 } = {}) => {
  const groupOf = new Map(groups.flatMap(({ id, names }) => names.map((name) => [name, id])))

  const rowsFor = (names, columns) => {
    const rows = []
    for (let at = 0; at < names.length; at += columns) rows.push(names.slice(at, at + columns))
    return rows
  }

  const shapesOf = ({ id, names }) => {
    const shapes = []
    for (let columns = 1; columns <= Math.min(names.length, 6); columns += 1) {
      const rows = rowsFor(names, columns)
      const w = Math.min(columns, names.length) * nodeWidth + padding * 2
      const h = rows.length * nodeHeight + padding * 2 + title
      const ratio = w / h
      if (names.length > 1 && (ratio > 3.4 || ratio < 0.55)) continue
      const spots = rows.flatMap((row, line) => row.map((name, at) => ({ name, x: (at - (row.length - 1) / 2) * nodeWidth, y: (line - (rows.length - 1) / 2) * nodeHeight + title / 2 })))
      shapes.push({ id, w, h, spots })
    }
    return shapes
  }

  const options = groups.map(shapesOf)
  const area = options.reduce((sum, shapes) => sum + Math.min(...shapes.map(({ w, h }) => (w + gap) * (h + gap))), 0)

  const between = new Map()
  for (const [from, to] of links) {
    const pair = [groupOf.get(from), groupOf.get(to)].sort()
    if (pair[0] && pair[1] && pair[0] !== pair[1]) between.set(pair.join('|'), (between.get(pair.join('|')) ?? 0) + 1)
  }
  const pull = (one, two) => between.get([one, two].sort().join('|')) ?? 0

  const pack = (order, limit) => {
    const placed = []
    let corners = [{ x: 0, y: 0 }]
    for (const index of order) {
      let best = null
      for (const shape of options[index]) {
        for (const corner of corners) {
          const box = { ...shape, left: corner.x, top: corner.y, right: corner.x + shape.w, bottom: corner.y + shape.h }
          if (box.right > limit) continue
          if (placed.some((other) => box.left < other.right + gap && other.left < box.right + gap && box.top < other.bottom + gap && other.top < box.bottom + gap)) continue
          const far = placed.reduce((sum, other) => sum + pull(shape.id, other.id) * Math.hypot(box.left + box.right - other.left - other.right, box.top + box.bottom - other.top - other.bottom), 0)
          const cost = box.bottom * 1.2 + box.right * 0.15 + far * 0.02
          if (!best || cost < best.cost) best = { ...box, cost }
        }
      }
      if (!best) return null
      placed.push(best)
      corners = [...corners, { x: best.right + gap, y: best.top }, { x: best.left, y: best.bottom + gap }, { x: best.right + gap, y: 0 }, { x: 0, y: best.bottom + gap }]
    }
    return placed
  }

  const bySize = groups.map((_, index) => index).sort((one, two) => groups[two].names.length - groups[one].names.length || one - two)
  const orders = bySize.flatMap((_, turn) => {
    const [first, ...rest] = bySize
    const turned = [...rest.slice(turn), ...rest.slice(0, turn)]
    return [[first, ...turned], [...turned, first]]
  })

  let winner = null
  for (const order of orders) {
    for (let step = 0; step < 14; step += 1) {
      const placed = pack(order, Math.sqrt(area * aspect) * (0.85 + step * 0.06))
      if (!placed) continue
      const w = Math.max(...placed.map(({ right }) => right))
      const h = Math.max(...placed.map(({ bottom }) => bottom))
      const width = Math.max(w, h * aspect)
      const far = placed.reduce((sum, one, at) => sum + placed.slice(at + 1).reduce((more, two) => more + pull(one.id, two.id) * Math.hypot(one.left + one.right - two.left - two.right, one.top + one.bottom - two.top - two.bottom), 0), 0)
      const cost = width * (1 + (0.12 * far) / (width * Math.max(1, links.length)))
      if (!winner || cost < winner.cost) winner = { placed, cost, w, h }
    }
  }

  return new Map(winner.placed.flatMap(({ left, right, top, bottom, spots }) =>
    spots.map(({ name, x, y }) => [name, { x: Math.round((left + right) / 2 + x - winner.w / 2), y: Math.round((top + bottom) / 2 + y - winner.h / 2) }])))
}
