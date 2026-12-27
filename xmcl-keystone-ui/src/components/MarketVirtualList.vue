<template>
  <div
    ref="containerEl"
    class="market-virtual-list"
    @scroll.passive="onScroll"
  >
    <div
      ref="spacerEl"
      class="market-virtual-list__spacer"
      :style="{ height: totalHeight + 'px' }"
    >
      <div
        v-for="row in visibleRows"
        :key="row.key"
        class="market-virtual-list__row"
        :class="{ 'market-virtual-list__row--header': row.isHeader }"
        :style="{ transform: `translate3d(0, ${row.top}px, 0)`, height: row.height + 'px' }"
        role="presentation"
      >
        <slot
          :item="row.item"
          :index="row.index"
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computeVirtualLayout, findVirtualRowIndex, getVirtualRange } from '@/util/virtualList'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

const props = withDefaults(defineProps<{
  items: readonly unknown[]
  itemHeight: number
  headerHeight?: number
  /** Extra pixels rendered above/below the viewport for smooth fast scrolling. */
  overscan?: number
  getKey?: (item: any, index: number) => string | number
}>(), {
  headerHeight: 40,
  overscan: 480,
  getKey: undefined,
})

const emit = defineEmits<{
  (event: 'scroll', e: Event): void
}>()

const containerEl = ref<HTMLElement | null>(null)
const spacerEl = ref<HTMLElement | null>(null)

const scrollTop = ref(0)
const viewportHeight = ref(0)
/** Offset of the row container inside the scroll viewport (top padding). */
const markerOffset = ref(0)
/** Topmost row at the current scroll position, used to keep position on resize. */
const anchorIndex = ref(0)
const range = shallowRef({ start: 0, end: 0 })

const layout = computed(() => computeVirtualLayout(props.items, props.itemHeight, props.headerHeight))
const totalHeight = computed(() => layout.value.total)

function defaultKey(item: any, index: number): string | number {
  if (item && typeof item === 'object') {
    if ('id' in item && item.id !== null && item.id !== undefined) return `id:${item.id}`
    if ('name' in item && 'projects' in item) return `group:${item.name}`
  }
  return typeof item === 'string' ? `header:${item}` : `idx:${index}`
}

const visibleRows = computed(() => {
  const { start, end } = range.value
  const { offsets, heights } = layout.value
  const getKey = props.getKey ?? defaultKey
  const rows: {
    key: string | number
    item: any
    index: number
    top: number
    height: number
    isHeader: boolean
  }[] = []
  for (let i = start; i < end; i++) {
    const item = props.items[i]
    rows.push({
      key: getKey(item, i),
      item,
      index: i,
      top: offsets[i],
      height: heights[i],
      isHeader: typeof item === 'string',
    })
  }
  return rows
})

function updateRange() {
  const viewport = viewportHeight.value || containerEl.value?.clientHeight || 0
  const top = scrollTop.value - markerOffset.value
  const next = getVirtualRange(layout.value, top, viewport, props.overscan)
  if (next.start !== range.value.start || next.end !== range.value.end) {
    range.value = next
  }
  const count = layout.value.heights.length
  if (count > 0) {
    anchorIndex.value = Math.min(count - 1, Math.max(0, findVirtualRowIndex(layout.value.offsets, top)))
  }
}

function onScroll(e: Event) {
  const el = containerEl.value
  if (el) scrollTop.value = el.scrollTop
  updateRange()
  emit('scroll', e)
}

let resizeObserver: ResizeObserver | undefined

function measure() {
  const el = containerEl.value
  if (!el) return
  viewportHeight.value = el.clientHeight
  markerOffset.value = spacerEl.value?.offsetTop ?? 0
  scrollTop.value = el.scrollTop
  updateRange()
}

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measure())
    if (containerEl.value) resizeObserver.observe(containerEl.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = undefined
})

// A new search/filter/sort produces a different first row. Reset to the top in
// that case, but keep the position when the next page is appended at the end.
const firstKey = computed(() => {
  if (props.items.length === 0) return ''
  const getKey = props.getKey ?? defaultKey
  return String(getKey(props.items[0], 0))
})

watch(firstKey, (next, prev) => {
  if (!prev || !next || next === prev) return
  const el = containerEl.value
  if (!el) return
  el.scrollTop = 0
  scrollTop.value = 0
  anchorIndex.value = 0
  updateRange()
})

// Keep the scroll offset valid after the list shrinks or grows.
watch(totalHeight, async () => {
  await nextTick()
  const el = containerEl.value
  if (!el) return
  if (scrollTop.value !== el.scrollTop) scrollTop.value = el.scrollTop
  updateRange()
})

// Row height changes (dense toggle): keep the same topmost row in view.
watch(() => props.itemHeight, () => {
  const el = containerEl.value
  if (!el) return
  const { offsets, heights } = layout.value
  if (heights.length === 0) return
  const target = offsets[Math.min(anchorIndex.value, heights.length - 1)] ?? 0
  el.scrollTop = target + markerOffset.value
  scrollTop.value = el.scrollTop
  updateRange()
}, { flush: 'post' })
</script>

<style scoped>
.market-virtual-list {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  max-height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 4px 0 4px;
  box-sizing: border-box;
}

.market-virtual-list__spacer {
  position: relative;
  width: 100%;
}

.market-virtual-list__row {
  position: absolute;
  top: 0;
  left: 6px;
  right: 0;
  overflow: hidden;
  contain: layout paint style;
}

.market-virtual-list__row--header {
  display: flex;
  align-items: center;
}

.market-virtual-list__row--header :deep(.v-list-subheader) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding-top: 0;
  padding-bottom: 0;
}
</style>
