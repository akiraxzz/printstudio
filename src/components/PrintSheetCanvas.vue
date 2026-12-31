<script setup>
import { ref, computed } from 'vue'
import {
  LayoutGrid,
  RotateCw,
  RotateCcw,
  Download,
  FileText,
  FileType,
  AlertTriangle,
} from 'lucide-vue-next'
import { jsPDF } from 'jspdf'
import {
  Document,
  Packer,
  Paragraph,
  ImageRun,
  HorizontalPositionRelativeFrom,
  VerticalPositionRelativeFrom,
  TextWrappingType,
} from 'docx'

const props = defineProps({
  queue: { type: Array, default: () => [] },
})

const paperPresets = [
  { id: '3R', label: '3R (89×127 mm)', widthMm: 89, heightMm: 127 },
  { id: '4R', label: '4R (102×152 mm)', widthMm: 102, heightMm: 152 },
  { id: '5R', label: '5R (127×178 mm)', widthMm: 127, heightMm: 178 },
  { id: 'A4', label: 'A4 (210×297 mm)', widthMm: 210, heightMm: 297 },
  { id: 'F4', label: 'F4 (215×330 mm)', widthMm: 215, heightMm: 330 },
]

// Nilai default: kertas A4, margin 3 mm, jarak 3 mm
const selectedPaperId = ref('A4')
const isLandscape = ref(false)
const marginMm = ref(3)
const gapMm = ref(3)

// Fitur tanda potong simetris di tengah celah (gap / 2)
const showCutLines = ref(true)
const markLenMm = ref(2)
const exportingType = ref(null) // 'png' | 'pdf' | 'docx' | null

// Override rotasi 90° per GRUP/daftar foto: { [groupId]: true/false }
const manualGroupRotations = ref({})
const hoveredGroupId = ref(null)

const effectiveMarkMm = computed(() =>
  showCutLines.value ? Math.max(0.5, Math.min(8, Number(markLenMm.value) || 2)) : 0
)

const cutOffsetMm = computed(() =>
  showCutLines.value ? Math.max(0, Number(gapMm.value) || 0) / 2 : 0
)

const paperSize = computed(() => {
  const preset = paperPresets.find((p) => p.id === selectedPaperId.value) || paperPresets[3]
  return {
    label: preset.id,
    widthMm: isLandscape.value ? preset.heightMm : preset.widthMm,
    heightMm: isLandscape.value ? preset.widthMm : preset.heightMm,
  }
})

function toggleGroupRotation(item) {
  const nextRotated = !item.rotated
  manualGroupRotations.value = {
    ...manualGroupRotations.value,
    [item.groupId]: nextRotated,
  }
}

function resetManualRotations() {
  manualGroupRotations.value = {}
}

const hasManualRotations = computed(() => Object.keys(manualGroupRotations.value).length > 0)

const layoutResult = computed(() => {
  const pW = paperSize.value.widthMm
  const pH = paperSize.value.heightMm
  const margin = Math.max(0, Number(marginMm.value) || 0)
  const gap = Math.max(0, Number(gapMm.value) || 0)
  const availW = Math.max(0, pW - margin * 2)
  const availH = Math.max(0, pH - margin * 2)

  const pieces = []
  for (const item of props.queue) {
    const qty = Math.max(0, Math.floor(Number(item.qty) || 0))
    for (let i = 0; i < qty; i++) {
      pieces.push({
        id: `${item.id}-${i}`,
        groupId: item.id,
        dataUrl: item.dataUrl,
        origW: item.widthMm,
        origH: item.heightMm,
        label: item.label,
      })
    }
  }

  pieces.sort((a, b) => {
    const maxDiff = Math.max(b.origW, b.origH) - Math.max(a.origW, a.origH)
    if (maxDiff !== 0) return maxDiff
    return b.origW * b.origH - a.origW * a.origH
  })

  const shelves = []
  const placed = []
  const overflow = []

  for (const piece of pieces) {
    const hasGroupOverride = Object.prototype.hasOwnProperty.call(
      manualGroupRotations.value,
      piece.groupId
    )
    const orientations = hasGroupOverride
      ? [
          manualGroupRotations.value[piece.groupId]
            ? { w: piece.origH, h: piece.origW, rotated: true }
            : { w: piece.origW, h: piece.origH, rotated: false },
        ]
      : [
          { w: piece.origW, h: piece.origH, rotated: false },
          ...(piece.origW !== piece.origH
            ? [{ w: piece.origH, h: piece.origW, rotated: true }]
            : []),
        ]

    let bestChoice = null

    for (const shelf of shelves) {
      const remainW = availW - shelf.usedW
      for (const orient of orientations) {
        const neededW = shelf.usedW === 0 ? orient.w : orient.w + gap
        if (neededW <= remainW && orient.h <= shelf.height) {
          const wasteH = shelf.height - orient.h
          if (!bestChoice || wasteH < bestChoice.wasteH) {
            bestChoice = { shelf, orient, wasteH }
          }
        }
      }
    }

    if (bestChoice) {
      const { shelf, orient } = bestChoice
      const x = margin + (shelf.usedW === 0 ? 0 : shelf.usedW + gap)
      shelf.usedW = shelf.usedW === 0 ? orient.w : shelf.usedW + gap + orient.w

      placed.push({
        ...piece,
        x,
        y: shelf.y,
        w: orient.w,
        h: orient.h,
        rotated: orient.rotated,
      })
      continue
    }

    const sortedByHeight = [...orientations].sort((a, b) => a.h - b.h)
    const lastShelf = shelves[shelves.length - 1]
    const nextY = lastShelf ? lastShelf.y + lastShelf.height + gap : margin

    let chosen = null
    for (const orient of sortedByHeight) {
      if (orient.w <= availW && nextY + orient.h <= margin + availH) {
        chosen = orient
        break
      }
    }

    if (chosen) {
      shelves.push({ y: nextY, height: chosen.h, usedW: chosen.w })

      placed.push({
        ...piece,
        x: margin,
        y: nextY,
        w: chosen.w,
        h: chosen.h,
        rotated: chosen.rotated,
      })
    } else {
      overflow.push(piece)
    }
  }

  return {
    items: placed,
    count: placed.length,
    overflowCount: overflow.length,
  }
})

function getCropMarkSegments(x, y, w, h, len, offset = 0) {
  const x0 = x - offset
  const y0 = y - offset
  const x1 = x + w + offset
  const y1 = y + h + offset
  const half = len / 2

  return [
    { x1: x0 - half, y1: y0, x2: x0 + half, y2: y0 },
    { x1: x0, y1: y0 - half, x2: x0, y2: y0 + half },
    { x1: x1 - half, y1: y0, x2: x1 + half, y2: y0 },
    { x1: x1, y1: y0 - half, x2: x1, y2: y0 + half },
    { x1: x0 - half, y1: y1, x2: x0 + half, y2: y1 },
    { x1: x0, y1: y1 - half, x2: x0, y2: y1 + half },
    { x1: x1 - half, y1: y1, x2: x1 + half, y2: y1 },
    { x1: x1, y1: y1 - half, x2: x1, y2: y1 + half },
  ]
}

const previewCropLines = computed(() => {
  if (!showCutLines.value) return []
  const len = effectiveMarkMm.value
  const offset = cutOffsetMm.value
  const lines = []
  for (const item of layoutResult.value.items) {
    lines.push(...getCropMarkSegments(item.x, item.y, item.w, item.h, len, offset))
  }
  return lines
})

const pxPerMm = computed(() => {
  const maxW = 540
  const maxH = 520
  return Math.min(maxW / paperSize.value.widthMm, maxH / paperSize.value.heightMm)
})

const paperStyle = computed(() => ({
  width: `${Math.round(paperSize.value.widthMm * pxPerMm.value)}px`,
  height: `${Math.round(paperSize.value.heightMm * pxPerMm.value)}px`,
}))

function tileBoxStyle(item) {
  return {
    left: `${item.x * pxPerMm.value}px`,
    top: `${item.y * pxPerMm.value}px`,
    width: `${item.w * pxPerMm.value}px`,
    height: `${item.h * pxPerMm.value}px`,
  }
}

function innerImgStyle(item) {
  const w = item.origW * pxPerMm.value
  const h = item.origH * pxPerMm.value
  return {
    width: `${w}px`,
    height: `${h}px`,
    transform: item.rotated ? 'translate(-50%, -50%) rotate(90deg)' : 'translate(-50%, -50%)',
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function triggerDownload(url, filename) {
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  link.click()
}

function drawCropMarksCanvas(ctx, x, y, w, h, len, offset = 0) {
  const segs = getCropMarkSegments(x, y, w, h, len, offset)
  ctx.beginPath()
  for (const s of segs) {
    ctx.moveTo(s.x1, s.y1)
    ctx.lineTo(s.x2, s.y2)
  }
  ctx.stroke()
}

async function getOrientedDataUrl(dataUrl, rotated, cache, markMm = 0, offsetMm = 0) {
  const key = `${rotated ? 'r90' : 'r0'}:m${markMm}:o${offsetMm}:${dataUrl.slice(0, 64)}:${dataUrl.length}`
  if (cache.has(key)) return cache.get(key)

  if (!rotated && markMm <= 0) {
    cache.set(key, dataUrl)
    return dataUrl
  }

  const DPI = 300
  const pxScale = DPI / 25.4
  const padMm = markMm > 0 ? offsetMm + markMm / 2 : 0
  const padPx = Math.round(padMm * pxScale)
  const offsetPx = Math.round(offsetMm * pxScale)
  const lenPx = Math.round(markMm * pxScale)

  const img = await loadImage(dataUrl)
  const baseW = rotated ? img.naturalHeight : img.naturalWidth
  const baseH = rotated ? img.naturalWidth : img.naturalHeight

  const canvas = document.createElement('canvas')
  canvas.width = baseW + padPx * 2
  canvas.height = baseH + padPx * 2
  const ctx = canvas.getContext('2d')

  ctx.save()
  ctx.translate(canvas.width / 2, canvas.height / 2)
  if (rotated) ctx.rotate(Math.PI / 2)
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
  ctx.restore()

  if (markMm > 0) {
    ctx.save()
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 2
    drawCropMarksCanvas(ctx, padPx, padPx, baseW, baseH, lenPx, offsetPx)
    ctx.restore()
  }

  const out = canvas.toDataURL('image/png')
  cache.set(key, out)
  return out
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1]
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function downloadPng() {
  if (layoutResult.value.count === 0) return

  exportingType.value = 'png'
  try {
    const DPI = 300
    const exportPxPerMm = DPI / 25.4
    const pW = paperSize.value.widthMm
    const pH = paperSize.value.heightMm

    const canvas = document.createElement('canvas')
    canvas.width = Math.round(pW * exportPxPerMm)
    canvas.height = Math.round(pH * exportPxPerMm)
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    const imgCache = new Map()
    for (const item of layoutResult.value.items) {
      if (!imgCache.has(item.dataUrl)) {
        imgCache.set(item.dataUrl, await loadImage(item.dataUrl))
      }
      const img = imgCache.get(item.dataUrl)

      const tx = item.x * exportPxPerMm
      const ty = item.y * exportPxPerMm
      const tw = item.w * exportPxPerMm
      const th = item.h * exportPxPerMm
      const fw = item.origW * exportPxPerMm
      const fh = item.origH * exportPxPerMm

      ctx.save()
      ctx.translate(tx + tw / 2, ty + th / 2)
      if (item.rotated) ctx.rotate(Math.PI / 2)
      ctx.drawImage(img, -fw / 2, -fh / 2, fw, fh)
      ctx.restore()
    }

    if (showCutLines.value) {
      const lenPx = effectiveMarkMm.value * exportPxPerMm
      const offsetPx = cutOffsetMm.value * exportPxPerMm
      ctx.save()
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 2
      for (const item of layoutResult.value.items) {
        drawCropMarksCanvas(
          ctx,
          item.x * exportPxPerMm,
          item.y * exportPxPerMm,
          item.w * exportPxPerMm,
          item.h * exportPxPerMm,
          lenPx,
          offsetPx
        )
      }
      ctx.restore()
    }

    triggerDownload(canvas.toDataURL('image/png'), `pasfoto-sheet-${paperSize.value.label}.png`)
  } finally {
    exportingType.value = null
  }
}

async function downloadPdf() {
  if (layoutResult.value.count === 0) return

  exportingType.value = 'pdf'
  try {
    const pW = paperSize.value.widthMm
    const pH = paperSize.value.heightMm
    const doc = new jsPDF({
      orientation: pW > pH ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [pW, pH],
    })

    const cache = new Map()
    for (const item of layoutResult.value.items) {
      const orientedUrl = await getOrientedDataUrl(item.dataUrl, item.rotated, cache, 0, 0)
      doc.addImage(orientedUrl, 'PNG', item.x, item.y, item.w, item.h)
    }

    if (showCutLines.value) {
      const len = effectiveMarkMm.value
      const offset = cutOffsetMm.value
      doc.setDrawColor(148, 163, 184)
      doc.setLineWidth(0.2)
      for (const item of layoutResult.value.items) {
        const segs = getCropMarkSegments(item.x, item.y, item.w, item.h, len, offset)
        for (const s of segs) {
          doc.line(s.x1, s.y1, s.x2, s.y2)
        }
      }
    }

    doc.save(`pasfoto-sheet-${paperSize.value.label}.pdf`)
  } finally {
    exportingType.value = null
  }
}

async function downloadDocx() {
  if (layoutResult.value.count === 0) return

  exportingType.value = 'docx'
  try {
    const pW = paperSize.value.widthMm
    const pH = paperSize.value.heightMm
    const markMm = effectiveMarkMm.value
    const offsetMm = cutOffsetMm.value
    const padMm = markMm > 0 ? offsetMm + markMm / 2 : 0

    const mmToTwip = (mm) => Math.round((mm / 25.4) * 1440)
    const mmToPx96 = (mm) => Math.round((mm / 25.4) * 96)
    const mmToEmu = (mm) => Math.round(mm * 36000)

    const orientedCache = new Map()
    const bytesCache = new Map()
    const imageRuns = []

    for (const item of layoutResult.value.items) {
      const orientedUrl = await getOrientedDataUrl(
        item.dataUrl,
        item.rotated,
        orientedCache,
        markMm,
        offsetMm
      )
      if (!bytesCache.has(orientedUrl)) {
        bytesCache.set(orientedUrl, dataUrlToUint8Array(orientedUrl))
      }

      imageRuns.push(
        new ImageRun({
          type: 'png',
          data: bytesCache.get(orientedUrl),
          transformation: {
            width: mmToPx96(item.w + padMm * 2),
            height: mmToPx96(item.h + padMm * 2),
          },
          floating: {
            horizontalPosition: {
              relative: HorizontalPositionRelativeFrom.PAGE,
              offset: mmToEmu(Math.max(0, item.x - padMm)),
            },
            verticalPosition: {
              relative: VerticalPositionRelativeFrom.PAGE,
              offset: mmToEmu(Math.max(0, item.y - padMm)),
            },
            wrap: {
              type: TextWrappingType.NONE,
            },
            allowOverlap: true,
          },
        })
      )
    }

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              size: {
                width: mmToTwip(pW),
                height: mmToTwip(pH),
              },
              margin: { top: 0, right: 0, bottom: 0, left: 0 },
            },
          },
          children: [new Paragraph({ children: imageRuns })],
        },
      ],
    })

    const blob = await Packer.toBlob(doc)
    const url = URL.createObjectURL(blob)
    triggerDownload(url, `pasfoto-sheet-${paperSize.value.label}.docx`)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } finally {
    exportingType.value = null
  }
}
</script>

<template>
  <section class="rounded-3xl bg-white dark:bg-[#192336] border border-slate-100 dark:border-slate-800 p-4 md:p-5 shadow-sm transition-colors">
    <!-- Header & Kontrol Kertas -->
    <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
      <div class="flex items-start gap-3">
        <span class="w-9 h-9 rounded-2xl bg-[#E6F6F5] dark:bg-[#173334] text-[#1A938C] dark:text-[#7CE0D3] flex items-center justify-center shrink-0">
          <LayoutGrid class="w-4 h-4" />
        </span>
        <div>
          <h2 class="text-sm md:text-base font-extrabold text-[#182238] dark:text-slate-100 leading-snug">
            Canvas Kertas Cetak
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Multi-foto otomatis. Klik foto di atas kertas untuk memutar grupnya 90°.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-end gap-2.5">
        <div>
          <label for="paper-select" class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
            Ukuran Kertas
          </label>
          <select
            id="paper-select"
            v-model="selectedPaperId"
            class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-[#182238] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1A938C]/30"
          >
            <option v-for="paper in paperPresets" :key="paper.id" :value="paper.id">
              {{ paper.label }}
            </option>
          </select>
        </div>

        <div>
          <label for="margin-input" class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
            Margin (mm)
          </label>
          <input
            id="margin-input"
            v-model.number="marginMm"
            type="number"
            min="0"
            max="30"
            class="w-18 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono font-bold text-[#182238] dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1A938C]/30"
          />
        </div>

        <div>
          <label for="gap-input" class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
            Jarak (mm)
          </label>
          <input
            id="gap-input"
            v-model.number="gapMm"
            type="number"
            min="0"
            max="20"
            class="w-18 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono font-bold text-[#182238] dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1A938C]/30"
          />
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full bg-[#E6F6F5] dark:bg-[#173334] px-3.5 py-1.5 text-xs font-bold text-[#147a74] dark:text-[#7CE0D3] hover:bg-[#D7F0F0] cursor-pointer transition-colors"
          @click="isLandscape = !isLandscape"
        >
          <RotateCw class="w-3.5 h-3.5" />
          {{ isLandscape ? 'Landscape' : 'Portrait' }}
        </button>

        <button
          v-if="hasManualRotations"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full bg-[#FEF4CE] dark:bg-[#312A18] px-3.5 py-1.5 text-xs font-bold text-[#8a6507] dark:text-[#F6D265] hover:bg-[#fae8a5] cursor-pointer transition-colors"
          @click="resetManualRotations"
        >
          <RotateCcw class="w-3.5 h-3.5" />
          Reset Rotasi
        </button>
      </div>
    </div>

    <!-- Peringatan jika ada foto tidak muat -->
    <div
      v-if="layoutResult.overflowCount > 0"
      class="mt-4 flex items-center gap-2 rounded-2xl border border-[#F6D265] dark:border-[#F6D265]/40 bg-[#FEF9E6] dark:bg-[#312A18] px-4 py-2.5 text-xs text-[#8a6507] dark:text-[#F6D265]"
    >
      <AlertTriangle class="w-4 h-4 shrink-0" />
      <span>
        <strong>{{ layoutResult.overflowCount }} foto tidak muat</strong> di kertas {{ paperSize.label }}.
        Pilih kertas yang lebih besar, putar orientasi kertas, atau kurangi jumlah cetak.
      </span>
    </div>

    <!-- Baris Opsi Tanda Potong & Tombol Ekspor -->
    <div class="my-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input v-model="showCutLines" type="checkbox" class="accent-[#1A938C] rounded" />
          Tanda potong simetris
        </label>

        <div v-if="showCutLines" class="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <label for="mark-len-input">Panjang:</label>
          <input
            id="mark-len-input"
            v-model.number="markLenMm"
            type="number"
            min="0.5"
            max="8"
            step="0.5"
            class="w-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-mono font-bold text-[#182238] dark:text-slate-100 tabular-nums"
          />
          <span>mm</span>
        </div>

        <span
          v-if="layoutResult.count > 0"
          class="px-2.5 py-0.5 rounded-full bg-[#E6F6F5] dark:bg-[#173334] text-[#147a74] dark:text-[#7CE0D3] text-[11px] font-bold font-mono tabular-nums"
        >
          {{ layoutResult.count }} foto terpasang
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          :disabled="layoutResult.count === 0 || exportingType !== null"
          class="inline-flex items-center gap-1.5 rounded-full bg-[#1A938C] hover:bg-[#147a74] text-white px-4 py-2 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          @click="downloadPng"
        >
          <Download class="w-3.5 h-3.5" />
          {{ exportingType === 'png' ? 'Memproses...' : 'PNG (300 DPI)' }}
        </button>

        <button
          type="button"
          :disabled="layoutResult.count === 0 || exportingType !== null"
          class="inline-flex items-center gap-1.5 rounded-full bg-[#182238] hover:bg-[#243252] text-white dark:bg-[#F6D265] dark:text-[#182238] dark:hover:bg-[#f2c646] px-4 py-2 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          @click="downloadPdf"
        >
          <FileText class="w-3.5 h-3.5" />
          {{ exportingType === 'pdf' ? 'Memproses...' : 'PDF' }}
        </button>

        <button
          type="button"
          :disabled="layoutResult.count === 0 || exportingType !== null"
          class="inline-flex items-center gap-1.5 rounded-full border border-[#1A938C]/35 bg-[#E6F6F5] hover:bg-[#D7F0F0] text-[#147a74] dark:bg-[#173334] dark:hover:bg-[#1f4445] dark:text-[#7CE0D3] px-4 py-2 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          @click="downloadDocx"
        >
          <FileType class="w-3.5 h-3.5" />
          {{ exportingType === 'docx' ? 'Memproses...' : 'Word (.docx)' }}
        </button>
      </div>
    </div>

    <!-- Area Pratinjau Kertas (kertas tetap putih agar akurat saat dilihat) -->
    <div class="w-full overflow-x-auto bg-[#EEF7F6] dark:bg-[#102026] studio-canvas-mat rounded-2xl border border-[#D7F0F0] dark:border-[#1e3a3d] p-5 flex justify-center">
      <div
        class="relative bg-white shadow-md border border-slate-200 shrink-0"
        :style="paperStyle"
      >
        <!-- Objek foto -->
        <div
          v-for="item in layoutResult.items"
          :key="item.id"
          class="group absolute overflow-hidden bg-slate-50 cursor-pointer transition-shadow"
          :class="hoveredGroupId === item.groupId ? 'ring-2 ring-[#1A938C] z-10' : ''"
          :style="tileBoxStyle(item)"
          title="Klik untuk putar semua foto dalam grup ini 90°"
          @mouseenter="hoveredGroupId = item.groupId"
          @mouseleave="hoveredGroupId = null"
          @click="toggleGroupRotation(item)"
        >
          <img
            :src="item.dataUrl"
            :alt="item.label"
            draggable="false"
            class="absolute left-1/2 top-1/2 max-w-none max-h-none pointer-events-none"
            :style="innerImgStyle(item)"
          />
          <div
            class="pointer-events-none transition-opacity absolute inset-0 bg-[#182238]/25 flex items-center justify-center"
            :class="hoveredGroupId === item.groupId ? 'opacity-100' : 'opacity-0'"
          >
            <span class="rounded-full bg-[#F6D265] p-1.5 text-[#182238] shadow">
              <RotateCw class="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        <!-- Layer SVG tanda potong simetris tepat di tengah celah putih -->
        <svg
          v-if="showCutLines && previewCropLines.length > 0"
          class="pointer-events-none absolute inset-0 w-full h-full z-20"
          :viewBox="`0 0 ${paperSize.widthMm} ${paperSize.heightMm}`"
          preserveAspectRatio="none"
        >
          <line
            v-for="(s, idx) in previewCropLines"
            :key="idx"
            :x1="s.x1"
            :y1="s.y1"
            :x2="s.x2"
            :y2="s.y2"
            stroke="#94a3b8"
            stroke-width="0.25"
          />
        </svg>

        <div
          v-if="layoutResult.count === 0"
          class="w-full h-full flex items-center justify-center p-8 text-center text-xs leading-relaxed text-slate-400"
        >
          <p class="max-w-xs">
            Belum ada foto di daftar cetak. Unggah foto di atas, atur ukuran &amp; jumlah, lalu klik
            <strong class="text-[#1A938C]">Tambah ke Daftar Cetak</strong>.
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
