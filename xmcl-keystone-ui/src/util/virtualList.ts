/**
 * Pure layout math for the fixed-row virtual list used by the market sidebar.
 *
 * Unlike Vuetify's `v-virtual-scroll`, the market list knows every row height
 * up front (rows are fixed height, section headers use a smaller fixed height).
 * Deterministic offsets mean mounting/unmounting rows while scrolling never
 * shifts the content under the cursor and never causes scroll jumps.
 */

export interface VirtualLayout {
  /** `offsets[i]` is the top position of row `i`; `offsets[count]` is the total height. */
  offsets: number[]
  /** Height of each row. */
  heights: number[]
  /** Total height of all rows. */
  total: number
}

export function getVirtualRowHeight(item: unknown, itemHeight: number, headerHeight: number): number {
  return typeof item === 'string' ? headerHeight : itemHeight
}

export function computeVirtualLayout(
  items: readonly unknown[],
  itemHeight: number,
  headerHeight: number,
): VirtualLayout {
  const count = items.length
  const offsets = new Array<number>(count + 1)
  const heights = new Array<number>(count)
  let total = 0
  for (let i = 0; i < count; i++) {
    offsets[i] = total
    const height = getVirtualRowHeight(items[i], itemHeight, headerHeight)
    heights[i] = height
    total += height
  }
  offsets[count] = total
  return { offsets, heights, total }
}

/**
 * Index of the last row whose top offset is `<= y` (binary search).
 * Returns 0 for an empty layout or `y` above the first row.
 */
export function findVirtualRowIndex(offsets: readonly number[], y: number): number {
  const count = offsets.length - 1
  if (count <= 0) return 0
  if (y <= offsets[0]) return 0
  if (y >= offsets[count - 1]) return count - 1
  let low = 0
  let high = count - 1
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (offsets[mid] <= y) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return low
}

/**
 * Half-open `[start, end)` range of rows to render for the given scroll window,
 * extended by `overscan` pixels on both sides so fast wheel/trackpad scrolling
 * never shows blank gaps.
 */
export function getVirtualRange(
  layout: VirtualLayout,
  scrollTop: number,
  viewportHeight: number,
  overscan: number,
): { start: number; end: number } {
  const count = layout.heights.length
  if (count === 0) return { start: 0, end: 0 }
  const safeOverscan = Math.max(0, overscan)
  const top = Math.max(0, scrollTop - safeOverscan)
  const bottom = Math.max(top, scrollTop + Math.max(0, viewportHeight) + safeOverscan)
  const start = Math.min(count - 1, Math.max(0, findVirtualRowIndex(layout.offsets, top)))
  const end = Math.min(count, Math.max(start + 1, findVirtualRowIndex(layout.offsets, bottom) + 1))
  return { start, end }
}
