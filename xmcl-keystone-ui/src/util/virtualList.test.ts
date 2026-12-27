import { describe, expect, it } from 'vitest'
import { computeVirtualLayout, findVirtualRowIndex, getVirtualRange } from './virtualList'

describe('virtualList', () => {
  const items = ['header', { id: 'a' }, { id: 'b' }, { id: 'c' }, 'header-2', { id: 'd' }]

  it('computes deterministic offsets with smaller section headers', () => {
    const layout = computeVirtualLayout(items, 90, 40)
    expect(layout.heights).toEqual([40, 90, 90, 90, 40, 90])
    expect(layout.offsets).toEqual([0, 40, 130, 220, 310, 350, 440])
    expect(layout.total).toBe(440)
  })

  it('handles an empty list', () => {
    const layout = computeVirtualLayout([], 90, 40)
    expect(layout).toEqual({ offsets: [0], heights: [], total: 0 })
    expect(findVirtualRowIndex(layout.offsets, 100)).toBe(0)
    expect(getVirtualRange(layout, 0, 600, 400)).toEqual({ start: 0, end: 0 })
  })

  it('finds the row containing an offset', () => {
    const { offsets } = computeVirtualLayout(items, 90, 40)
    expect(findVirtualRowIndex(offsets, -20)).toBe(0)
    expect(findVirtualRowIndex(offsets, 0)).toBe(0)
    expect(findVirtualRowIndex(offsets, 39)).toBe(0)
    expect(findVirtualRowIndex(offsets, 40)).toBe(1)
    expect(findVirtualRowIndex(offsets, 129)).toBe(1)
    expect(findVirtualRowIndex(offsets, 130)).toBe(2)
    expect(findVirtualRowIndex(offsets, 439)).toBe(5)
    expect(findVirtualRowIndex(offsets, 9999)).toBe(5)
  })

  it('covers the viewport plus overscan', () => {
    const layout = computeVirtualLayout(items, 90, 40)
    // viewport 180px at top with 90px overscan -> rows 0..3
    expect(getVirtualRange(layout, 0, 180, 90)).toEqual({ start: 0, end: 4 })
    // scrolled to the bottom: end is clamped to the item count
    expect(getVirtualRange(layout, 260, 180, 90)).toEqual({ start: 2, end: 6 })
    // fully scrolled past the end still renders the last row
    expect(getVirtualRange(layout, 5000, 180, 90)).toEqual({ start: 5, end: 6 })
  })

  it('keeps the range stable for offsets inside the same row', () => {
    const layout = computeVirtualLayout(items, 90, 40)
    const a = getVirtualRange(layout, 100, 200, 100)
    const b = getVirtualRange(layout, 110, 200, 100)
    expect(a).toEqual(b)
  })
})
