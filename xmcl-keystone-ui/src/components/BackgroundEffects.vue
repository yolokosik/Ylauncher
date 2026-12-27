<template>
  <canvas
    ref="canvas"
    class="background-effects absolute inset-0 h-full w-full pointer-events-none"
    aria-hidden="true"
  />
</template>

<script lang="ts" setup>
import { kSettingsState } from '@/composables/setting'
import { injection } from '@/util/inject'

interface Snowflake {
  x: number
  y: number
  size: number
  vy: number
  sway: number
  swaySpeed: number
  alpha: number
}
interface Raindrop {
  x: number
  y: number
  length: number
  vy: number
  alpha: number
}
interface LightningPoint {
  x: number
  y: number
}
interface Bolt {
  points: LightningPoint[]
  alpha: number
}

const { state } = injection(kSettingsState)
const mode = computed(() => state.value?.backgroundEffects ?? 'none')

const canvas = ref<HTMLCanvasElement | null>(null)
let ctx: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let dpr = 1
let snowflakes: Snowflake[] = []
let raindrops: Raindrop[] = []
let bolts: Bolt[] = []
let flashAlpha = 0
let nextBoltAt = 0
let lastTime = 0
let running = false
let frame = 0
let resizeObserver: ResizeObserver | null = null

function randomRange(min: number, max: number) {
  return min + Math.random() * (max - min)
}
function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
function now() {
  return performance.now()
}

function seed() {
  const area = width * height
  snowflakes = []
  raindrops = []
  bolts = []
  const flakeCount = Math.round(clamp(area / 24000, 30, 140))
  const dropCount = Math.round(clamp(area / 13000, 40, 220))
  for (let i = 0; i < flakeCount; i++) {
    snowflakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: randomRange(1.2, 3.2) * dpr,
      vy: randomRange(22, 55) * dpr,
      sway: randomRange(0, Math.PI * 2),
      swaySpeed: randomRange(0.8, 2.2) * dpr,
      alpha: randomRange(0.45, 0.95),
    })
  }
  for (let i = 0; i < dropCount; i++) {
    raindrops.push({
      x: Math.random() * width,
      y: Math.random() * height,
      length: randomRange(10, 26) * dpr,
      vy: randomRange(540, 820) * dpr,
      alpha: randomRange(0.3, 0.7),
    })
  }
  nextBoltAt = now() + randomRange(800, 3500)
}

function resize() {
  const el = canvas.value
  if (!el) return
  const parent = el.parentElement
  dpr = Math.max(1, Math.min(2, (window as any).devicePixelRatio || 1))
  const nextWidth = Math.max(1, Math.round((parent?.clientWidth || window.innerWidth) * dpr))
  const nextHeight = Math.max(1, Math.round((parent?.clientHeight || window.innerHeight) * dpr))
  if (nextWidth === width && nextHeight === height) {
    if (!ctx) ctx = el.getContext('2d')
    return
  }
  width = nextWidth
  height = nextHeight
  el.width = width
  el.height = height
  ctx = el.getContext('2d')
  seed()
}

function makeBolt(): Bolt {
  const startX = Math.random() * width
  const maxY = height * randomRange(0.22, 0.5)
  const segments = Math.round(randomRange(7, 12))
  const points: LightningPoint[] = [{ x: startX, y: 0 }]
  let x = startX
  let y = 0
  const spread = Math.max(8, maxY * 0.06) * dpr
  for (let i = 0; i < segments; i++) {
    const segmentY = (maxY - y) * randomRange(0.18, 0.4)
    x += randomRange(-spread, spread)
    y += Math.max(2, segmentY)
    points.push({ x, y })
  }
  return { points, alpha: 1 }
}

function strokeBolt(bolt: Bolt) {
  if (!ctx) return
  const pts = bolt.points
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.stroke()
}

function drawBolts() {
  if (!ctx) return
  for (const bolt of bolts) {
    if (bolt.alpha <= 0) continue
    ctx.strokeStyle = 'rgba(190,205,255,1)'
    ctx.lineWidth = 6 * dpr
    ctx.globalAlpha = clamp(bolt.alpha * 0.45, 0, 1)
    strokeBolt(bolt)
    ctx.strokeStyle = 'rgba(235,240,255,1)'
    ctx.lineWidth = 2 * dpr
    ctx.globalAlpha = clamp(bolt.alpha, 0, 1)
    strokeBolt(bolt)
  }
  ctx.globalAlpha = 1
}

function update(dt: number) {
  const m = mode.value
  const wind = Math.sin(now() / 900) * 34 * dpr
  for (const f of snowflakes) {
    f.sway += f.swaySpeed * dt
    f.y += f.vy * dt
    f.x += (Math.sin(f.sway) * 26 + wind) * dt
    if (f.y > height + 10) {
      f.y = -10
      f.x = Math.random() * width
    }
    if (f.x > width + 14) f.x = -14
    else if (f.x < -14) f.x = width + 14
  }
  for (const r of raindrops) {
    r.y += r.vy * dt
    if (r.y > height + r.length) {
      r.y = -r.length
      r.x = Math.random() * width
    }
  }
  if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 3.2)
  for (const b of bolts) b.alpha = Math.max(0, b.alpha - dt * 4)
  bolts = bolts.filter((b) => b.alpha > 0)
  if (m === 'storm') {
    const t = now()
    if (t >= nextBoltAt) {
      bolts.push(makeBolt())
      flashAlpha = randomRange(0.28, 0.42)
      nextBoltAt = t + randomRange(2200, 7600)
    }
  }
}

function draw() {
  if (!ctx) return
  const m = mode.value
  ctx.clearRect(0, 0, width, height)
  if (m === 'snow') {
    ctx.fillStyle = '#ffffff'
    for (const f of snowflakes) {
      ctx.globalAlpha = f.alpha
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  } else if (m === 'rain' || m === 'storm') {
    ctx.strokeStyle = 'rgba(168,196,235,1)'
    ctx.lineWidth = Math.max(1, dpr * 0.9)
    for (const r of raindrops) {
      ctx.globalAlpha = r.alpha
      ctx.beginPath()
      ctx.moveTo(r.x, r.y)
      ctx.lineTo(r.x - r.length * 0.14, r.y - r.length)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    if (m === 'storm') drawBolts()
  }
  if (flashAlpha > 0) {
    ctx.globalAlpha = flashAlpha
    ctx.fillStyle = 'rgba(214,226,255,1)'
    ctx.fillRect(0, 0, width, height)
    ctx.globalAlpha = 1
  }
}

function tick(t: number) {
  if (!running) return
  if (mode.value === 'none') {
    running = false
    return
  }
  const dt = Math.min(0.05, Math.max(0, (t - lastTime) / 1000))
  lastTime = t
  update(dt)
  draw()
  frame = requestAnimationFrame(tick)
}

function start() {
  if (running || mode.value === 'none') return
  running = true
  lastTime = performance.now()
  if (ctx) ctx.clearRect(0, 0, width, height)
  frame = requestAnimationFrame(tick)
}

function stop() {
  running = false
  if (frame) cancelAnimationFrame(frame)
  frame = 0
  if (ctx) ctx.clearRect(0, 0, width, height)
}

watch(mode, (m) => {
  if (m === 'none') stop()
  else start()
}, { immediate: true })

onMounted(() => {
  resize()
  const parent = canvas.value?.parentElement
  if (parent) {
    resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(parent)
  }
  if (mode.value !== 'none') start()
})

onUnmounted(() => {
  stop()
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>