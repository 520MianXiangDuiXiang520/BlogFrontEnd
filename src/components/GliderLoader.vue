<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDark } from '@vueuse/core'

const props = defineProps({
  size: {
    type: Number,
    default: 240
  },
  label: {
    type: String,
    default: ''
  }
})

const isDark = useDark()
const canvasRef = ref(null)
const generation = ref(0)

// Exact 3x3 glider orientation matching dark-logo.png & sun-logo.png:
// [1, 0, 0]
// [0, 1, 1]
// [1, 1, 0]
// Under Conway's Game of Life (B3/S23), this glider translates (+1, +1) every 4 generations.
const GRID_SIZE = 7
const INITIAL_CELLS = [
  [2, 2],
  [3, 3],
  [4, 3],
  [2, 4],
  [3, 4]
]

const STEP_DURATION_MS = 460
const TRANSITION_RATIO = 0.56

const PHRASES = [
  'seeding glider…',
  'evolving cells…',
  'gliding forward…',
  'forming pattern…'
]

const statusText = computed(() => {
  if (props.label) {
    return props.label
  }
  const phrase = PHRASES[generation.value % PHRASES.length]
  return `gen ${generation.value} · ${phrase}`
})

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0))
}

function createInitialGrid() {
  const grid = createEmptyGrid()
  for (const [x, y] of INITIAL_CELLS) {
    grid[y][x] = 1
  }
  return grid
}

// Pure Conway's Game of Life step (B3/S23) on a toroidal grid
function stepGameOfLife(grid) {
  const next = createEmptyGrid()
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      let neighbors = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue
          const nx = (x + dx + GRID_SIZE) % GRID_SIZE
          const ny = (y + dy + GRID_SIZE) % GRID_SIZE
          neighbors += grid[ny][nx]
        }
      }
      if (grid[y][x] === 1) {
        next[y][x] = neighbors === 2 || neighbors === 3 ? 1 : 0
      } else {
        next[y][x] = neighbors === 3 ? 1 : 0
      }
    }
  }
  return next
}

function clamp01(t) {
  return Math.max(0, Math.min(1, t))
}

function easeOutCubic(t) {
  const u = 1 - clamp01(t)
  return 1 - u * u * u
}

function easeOutBack(t) {
  const c1 = 1.35
  const c3 = c1 + 1
  const u = clamp01(t) - 1
  return 1 + c3 * u * u * u + c1 * u * u
}

function getPalette(dark) {
  if (dark) {
    return {
      paper: '#14181f',
      paperVignette: 'rgba(132, 162, 212, 0.05)',
      gridLine: 'rgba(132, 162, 212, 0.11)',
      gridDot: 'rgba(132, 162, 212, 0.22)',
      cellFill: '#eef3fa',
      cellBorn: '#9dc0f5',
      cellStroke: 'rgba(255, 255, 255, 0.16)',
      bornGlow: 'rgba(132, 162, 212, 0.34)',
      trailRgb: '132, 162, 212'
    }
  }
  return {
    paper: '#fbf8f2',
    paperVignette: 'rgba(123, 93, 43, 0.045)',
    gridLine: 'rgba(123, 93, 43, 0.10)',
    gridDot: 'rgba(123, 93, 43, 0.22)',
    cellFill: '#7B5D2B',
    cellBorn: '#9a7538',
    cellStroke: 'rgba(72, 52, 20, 0.22)',
    bornGlow: 'rgba(154, 117, 56, 0.28)',
    trailRgb: '123, 93, 43'
  }
}

let rafId = 0
let stepStartMs = 0
let prevGrid = createInitialGrid()
let currGrid = createInitialGrid()
let trail = createEmptyGrid()
let reducedMotion = false

function advanceGeneration(now) {
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (currGrid[y][x] === 1) {
        trail[y][x] = 1
      } else {
        trail[y][x] *= 0.62
        if (trail[y][x] < 0.04) trail[y][x] = 0
      }
    }
  }
  prevGrid = currGrid
  currGrid = stepGameOfLife(currGrid)
  generation.value += 1
  stepStartMs = now
}

function drawRoundedCell(ctx, cx, cy, size, radius) {
  const half = size / 2
  const r = Math.min(radius, half)
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(cx - half, cy - half, size, size, r)
  } else {
    ctx.rect(cx - half, cy - half, size, size)
  }
}

function render(now) {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = props.size
  const H = props.size
  const targetW = Math.round(W * dpr)
  const targetH = Math.round(H * dpr)
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }

  const pal = getPalette(isDark.value)
  const stepMs = reducedMotion ? STEP_DURATION_MS * 1.5 : STEP_DURATION_MS

  if (!stepStartMs) {
    stepStartMs = now
  }
  const elapsed = now - stepStartMs
  if (elapsed >= stepMs) {
    advanceGeneration(now)
  }

  const rawT = clamp01((now - stepStartMs) / (stepMs * TRANSITION_RATIO))
  const transT = reducedMotion ? clamp01(rawT) : easeOutCubic(rawT)
  const bornScale = reducedMotion ? 1 : 0.36 + 0.64 * easeOutBack(rawT)

  ctx.save()
  ctx.scale(dpr, dpr)

  // Soft paper canvas backdrop
  ctx.fillStyle = pal.paper
  ctx.fillRect(0, 0, W, H)

  const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.08, W * 0.5, H * 0.5, W * 0.72)
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(1, pal.paperVignette)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Grid geometry
  const pad = Math.round(W * 0.1)
  const boardSize = W - pad * 2
  const pitch = boardSize / GRID_SIZE
  const gap = Math.max(2.5, pitch * 0.13)
  const cellSize = pitch - gap
  const radius = Math.max(1.5, cellSize * 0.08)

  // Subtle architectural grid lines & intersection dots
  ctx.strokeStyle = pal.gridLine
  ctx.lineWidth = 1
  for (let i = 0; i <= GRID_SIZE; i++) {
    const p = Math.round(pad + i * pitch) + 0.5
    ctx.beginPath()
    ctx.moveTo(p, pad)
    ctx.lineTo(p, pad + boardSize)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(pad, p)
    ctx.lineTo(pad + boardSize, p)
    ctx.stroke()
  }

  ctx.fillStyle = pal.gridDot
  for (let y = 0; y <= GRID_SIZE; y++) {
    for (let x = 0; x <= GRID_SIZE; x++) {
      ctx.beginPath()
      ctx.arc(pad + x * pitch, pad + y * pitch, 1, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Draw fading ghost trails first
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tr = trail[y][x]
      if (tr <= 0.02) continue
      const isNowAlive = currGrid[y][x] === 1
      const wasAlive = prevGrid[y][x] === 1
      if (isNowAlive || wasAlive) continue

      const cx = pad + (x + 0.5) * pitch
      const cy = pad + (y + 0.5) * pitch
      const decayAlpha = tr * (1 - 0.32 * transT) * (isDark.value ? 0.22 : 0.16)
      const ghostSize = cellSize * (0.74 + 0.16 * tr)

      ctx.save()
      ctx.fillStyle = `rgba(${pal.trailRgb}, ${decayAlpha.toFixed(3)})`
      drawRoundedCell(ctx, cx, cy, ghostSize, radius)
      ctx.fill()
      ctx.restore()
    }
  }

  // Draw active / transitioning glider cells
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const prev = prevGrid[y][x]
      const curr = currGrid[y][x]
      if (prev === 0 && curr === 0) continue

      const cx = pad + (x + 0.5) * pitch
      const cy = pad + (y + 0.5) * pitch

      if (prev === 1 && curr === 1) {
        // Surviving cell (2 or 3 neighbors)
        const pulse = reducedMotion ? 1 : 1 + 0.025 * Math.sin(rawT * Math.PI)
        const s = cellSize * pulse
        ctx.save()
        ctx.fillStyle = pal.cellFill
        drawRoundedCell(ctx, cx, cy, s, radius)
        ctx.fill()
        ctx.strokeStyle = pal.cellStroke
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.restore()
      } else if (prev === 0 && curr === 1) {
        // Born cell (exactly 3 neighbors)
        const s = cellSize * bornScale
        const alpha = clamp01(transT * 1.25)

        ctx.save()
        ctx.globalAlpha = alpha
        if (!reducedMotion && rawT < 0.95) {
          ctx.shadowColor = pal.bornGlow
          ctx.shadowBlur = 10 * (1 - rawT)
        }
        ctx.fillStyle = rawT < 0.55 ? pal.cellBorn : pal.cellFill
        drawRoundedCell(ctx, cx, cy, s, radius)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.strokeStyle = pal.cellStroke
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.restore()
      } else if (prev === 1 && curr === 0) {
        // Dying cell (underpopulation / overpopulation)
        const alpha = 1 - transT
        if (alpha <= 0.01) continue
        const s = cellSize * (1 - 0.34 * transT)

        ctx.save()
        ctx.globalAlpha = alpha * 0.9
        ctx.fillStyle = pal.cellFill
        drawRoundedCell(ctx, cx, cy, s, radius)
        ctx.fill()
        ctx.restore()
      }
    }
  }

  ctx.restore()
}

function loop(now) {
  render(now)
  rafId = requestAnimationFrame(loop)
}

function handleStepClick() {
  advanceGeneration(performance.now())
}

watch(isDark, () => {
  render(performance.now())
})

onMounted(() => {
  reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  prevGrid = createInitialGrid()
  currGrid = createInitialGrid()
  trail = createEmptyGrid()
  generation.value = 0
  stepStartMs = 0
  rafId = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
})
</script>

<template>
  <div class="glider-loader" :class="{ 'is-dark': isDark }" role="status" aria-label="Loading">
    <div class="glider-loader-frame">
      <div class="glider-loader-sheet" @click="handleStepClick" title="Conway's Game of Life · Glider">
        <canvas
          ref="canvasRef"
          class="glider-loader-canvas"
          :style="{ width: `${size}px`, height: `${size}px` }"
        ></canvas>
      </div>
      <div class="glider-loader-status" aria-live="polite">{{ statusText }}</div>
    </div>
  </div>
</template>

<style scoped>
.glider-loader {
  display: grid;
  min-height: 320px;
  place-items: center;
  width: 100%;
  padding: 24px 0;
  background: transparent;
}

.glider-loader-frame {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.glider-loader-sheet {
  padding: 10px;
  border-radius: 12px;
  background: #fbf8f2;
  border: 1px solid rgba(123, 93, 43, 0.16);
  box-shadow:
    0 14px 30px -20px rgba(47, 58, 72, 0.45),
    0 2px 6px rgba(47, 58, 72, 0.07);
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background-color 0.3s ease, border-color 0.3s ease;
}

.glider-loader-sheet:hover {
  transform: translateY(-1px);
}

.glider-loader-canvas {
  display: block;
  border-radius: 6px;
}

.glider-loader-status {
  min-height: 1.4em;
  color: var(--titleColor, #7B5D2B);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  letter-spacing: 0.05em;
  opacity: 0.85;
  user-select: none;
}

.glider-loader.is-dark .glider-loader-sheet {
  background: #14181f;
  border-color: rgba(132, 162, 212, 0.22);
  box-shadow:
    0 18px 36px -20px rgba(0, 0, 0, 0.78),
    0 1px 4px rgba(0, 0, 0, 0.45);
}
</style>
