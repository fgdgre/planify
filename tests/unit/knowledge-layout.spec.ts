import { describe, expect, it } from 'vitest'
import { placeGroups } from '../../knowledge/tools/layout.mjs'

const groups = [13, 8, 3, 3, 3, 3, 3, 2, 1].map((size, at) => ({ id: `g${at}`, names: Array.from({ length: size }, (_, index) => `g${at}.${index}`) }))
const names = groups.flatMap((group) => group.names)
const links = names.flatMap((name, at) => (at % 2 ? [[name, names[(at * 7) % names.length]!]] : [])) as [string, string][]
const size = { nodeWidth: 138, nodeHeight: 92, padding: 24, title: 34 }

const boxOf = (spots: Map<string, { x: number; y: number }>, items: string[]) => {
  const xs = items.map((name) => spots.get(name)!.x)
  const ys = items.map((name) => spots.get(name)!.y)
  return {
    left: Math.min(...xs) - size.nodeWidth / 2 - size.padding,
    right: Math.max(...xs) + size.nodeWidth / 2 + size.padding,
    top: Math.min(...ys) - size.nodeHeight / 2 - size.padding - size.title,
    bottom: Math.max(...ys) + size.nodeHeight / 2 + size.padding,
  }
}

describe.each([1.9, 1, 0.55])('the map with a shape of %s', (aspect) => {
  const spots = placeGroups(groups, links, { aspect })

  it('places every point once and always in the same way', () => {
    expect([...spots.keys()].sort()).toEqual([...names].sort())
    expect(placeGroups(groups, links, { aspect })).toEqual(spots)
  })

  it('keeps points and groups apart', () => {
    for (const [at, one] of names.entries()) {
      for (const two of names.slice(at + 1)) {
        const a = spots.get(one)!
        const b = spots.get(two)!
        expect(Math.abs(a.x - b.x) >= size.nodeWidth - 1 || Math.abs(a.y - b.y) >= size.nodeHeight - 1).toBe(true)
      }
    }
    const boxes = groups.map((group) => boxOf(spots, group.names))
    for (const [at, a] of boxes.entries()) {
      for (const b of boxes.slice(at + 1)) expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true)
    }
  })

  it('uses the space it gets', () => {
    const whole = boxOf(spots, names)
    const width = Math.max(whole.right - whole.left, (whole.bottom - whole.top) * aspect)
    const used = groups.map((group) => boxOf(spots, group.names)).reduce((sum, box) => sum + (box.right - box.left) * (box.bottom - box.top), 0)

    expect(used / (width * (width / aspect))).toBeGreaterThan(0.5)
  })
})

describe('the map', () => {
  it('works with a single point', () => {
    expect(placeGroups([{ id: 'a', names: ['x'] }], [], {}).size).toBe(1)
  })
})
