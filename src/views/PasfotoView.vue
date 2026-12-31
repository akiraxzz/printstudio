<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import {
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Download,
} from 'lucide-vue-next'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'
import PrintSheetCanvas from '../components/PrintSheetCanvas.vue'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const fileInput = ref(null)
const imageUrl = ref(null)
const isLoadingFile = ref(false)
const isDownloadingSingle = ref(false)

const sizePresets = [
  { id: '2x3', label: '2 × 3 cm', widthCm: 2, heightCm: 3 },
  { id: '3x4', label: '3 × 4 cm', widthCm: 3, heightCm: 4 },
  { id: '4x6', label: '4 × 6 cm', widthCm: 4, heightCm: 6 },
  { id: '3.5x4.5', label: '3.5 × 4.5 cm', widthCm: 3.5, heightCm: 4.5 },
  { id: '5x5', label: '5 × 5 cm', widthCm: 5, heightCm: 5 },
  { id: '2R', label: '2R (6 × 9 cm)', widthCm: 6, heightCm: 9 },
  { id: '4R', label: '4R (10.2 × 15.2 cm)', widthCm: 10.2, heightCm: 15.2 },
  { id: '8R', label: '8R (20.3 × 25.4 cm)', widthCm: 20.3, heightCm: 25.4 },
  { id: 'custom', label: 'Kustom', widthCm: null, heightCm: null },
]

const selectedPresetId = ref('3x4')
const customWidthCm = ref(3)
const customHeightCm = ref(4)
const quantity = ref(4)
const isPhotoLandscape = ref(false)

const printQueue = ref([])
const editingId = ref(null)

const activeSize = computed(() => {
  if (selectedPresetId.value === 'custom') {
    const w = Math.min(30, Math.max(1, Number(customWidthCm.value) || 3))
    const h = Math.min(30, Math.max(1, Number(customHeightCm.value) || 4))
    return {
      label: `${w} × ${h} cm`,
      widthCm: w,
      heightCm: h,
      widthMm: w * 10,
      heightMm: h * 10,
    }
  }

  const preset = sizePresets.find((p) => p.id === selectedPresetId.value) || sizePresets[1]
  const w = isPhotoLandscape.value ? preset.heightCm : preset.widthCm
  const h = isPhotoLandscape.value ? preset.widthCm : preset.heightCm
  return {
    label: `${w} × ${h} cm`,
    widthCm: w,
    heightCm: h,
    widthMm: w * 10,
    heightMm: h * 10,
  }
})

const isSquareSize = computed(() => activeSize.value.widthMm === activeSize.value.heightMm)

function togglePhotoOrientation() {
  if (selectedPresetId.value === 'custom') {
    const temp = customWidthCm.value
    customWidthCm.value = customHeightCm.value
    customHeightCm.value = temp
    return
  }
  isPhotoLandscape.value = !isPhotoLandscape.value
}

const previewDimensions = computed(() => {
  const maxW = 300
  const maxH = 380
  const ratio = activeSize.value.widthMm / activeSize.value.heightMm
  let w = maxW
  let h = w / ratio

  if (h > maxH) {
    h = maxH
    w = h * ratio
  }

  return {
    width: Math.round(w),
    height: Math.round(h),
  }
})

const zoom = ref(1)
const posX = ref(0)
const posY = ref(0)
const rotation = ref(0)
const showGuide = ref(true)

const bgColor = ref('#ffffff')
const bgPresets = [
  { label: 'Putih', value: '#ffffff' },
  { label: 'Merah', value: '#dc2626' },
  { label: 'Biru', value: '#2563eb' },
  { label: 'Biru Muda', value: '#0ea5e9' },
  { label: 'Abu-abu', value: '#cbd5e1' },
]

const previewBoxStyle = computed(() => ({
  width: `${previewDimensions.value.width}px`,
  height: `${previewDimensions.value.height}px`,
  backgroundColor: bgColor.value,
}))

const isDragging = ref(false)
let dragStartX = 0
let dragStartY = 0
let initialPosX = 0
let initialPosY = 0

const imageStyle = computed(() => ({
  transform: `translate(${posX.value}px, ${posY.value}px) rotate(${rotation.value}deg) scale(${zoom.value})`,
  cursor: isDragging.value ? 'grabbing' : 'grab',
}))

function revokeUrlIfUnused(url) {
  if (!url) return
  const stillInQueue = printQueue.value.some((item) => item.sourceUrl === url)
  const stillInEditor = imageUrl.value === url
  if (!stillInQueue && !stillInEditor) {
    URL.revokeObjectURL(url)
  }
}

function triggerUpload() {
  fileInput.value?.click()
}

async function renderPdfFirstPageToBlobUrl(file) {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const page = await pdf.getPage(1)

  const viewport = page.getViewport({ scale: 3 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  const ctx = canvas.getContext('2d')

  await page.render({ canvasContext: ctx, viewport }).promise

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  return URL.createObjectURL(blob)
}

async function handleFileChange(event) {
  const file = event.target.files?.[0]
  if (!file) return

  const previousUrl = imageUrl.value
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')

  isLoadingFile.value = true
  try {
    imageUrl.value = isPdf
      ? await renderPdfFirstPageToBlobUrl(file)
      : URL.createObjectURL(file)
    resetTransform()
    revokeUrlIfUnused(previousUrl)
  } finally {
    isLoadingFile.value = false
    event.target.value = ''
  }
}

function zoomIn() {
  zoom.value = Math.min(3, Number((zoom.value + 0.1).toFixed(2)))
}

function zoomOut() {
  zoom.value = Math.max(0.5, Number((zoom.value - 0.1).toFixed(2)))
}

function resetTransform() {
  zoom.value = 1
  posX.value = 0
  posY.value = 0
  rotation.value = 0
}

function onPointerDown(event) {
  if (!imageUrl.value) return
  isDragging.value = true
  dragStartX = event.clientX
  dragStartY = event.clientY
  initialPosX = posX.value
  initialPosY = posY.value
  event.currentTarget.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event) {
  if (!isDragging.value) return
  posX.value = initialPosX + (event.clientX - dragStartX)
  posY.value = initialPosY + (event.clientY - dragStartY)
}

function onPointerUp(event) {
  if (!isDragging.value) return
  isDragging.value = false
  event.currentTarget.releasePointerCapture?.(event.pointerId)
}

async function renderCroppedDataUrl() {
  const DPI = 300
  const pxPerMm = DPI / 25.4
  const fw = Math.round(activeSize.value.widthMm * pxPerMm)
  const fh = Math.round(activeSize.value.heightMm * pxPerMm)

  const canvas = document.createElement('canvas')
  canvas.width = fw
  canvas.height = fh
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = bgColor.value
  ctx.fillRect(0, 0, fw, fh)

  const img = new Image()
  img.src = imageUrl.value
  await new Promise((resolve, reject) => {
    img.onload = resolve
    img.onerror = reject
  })

  const imgRatio = img.naturalWidth / img.naturalHeight
  const boxRatio = fw / fh
  let drawW
  let drawH

  if (imgRatio > boxRatio) {
    drawH = fh
    drawW = drawH * imgRatio
  } else {
    drawW = fw
    drawH = drawW / imgRatio
  }

  const scaleFactor = fw / previewDimensions.value.width

  ctx.save()
  ctx.translate(fw / 2, fh / 2)
  ctx.translate(posX.value * scaleFactor, posY.value * scaleFactor)
  ctx.rotate((rotation.value * Math.PI) / 180)
  ctx.scale(zoom.value, zoom.value)
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)
  ctx.restore()

  return canvas.toDataURL('image/png')
}

async function downloadSinglePhoto() {
  if (!imageUrl.value) return
  isDownloadingSingle.value = true
  try {
    const dataUrl = await renderCroppedDataUrl()
    const link = document.createElement('a')
    const sizeSlug = `${activeSize.value.widthCm}x${activeSize.value.heightCm}cm`
    link.download = `pasfoto-${sizeSlug}.png`
    link.href = dataUrl
    link.click()
  } finally {
    isDownloadingSingle.value = false
  }
}

async function saveQueueItem() {
  if (!imageUrl.value) return
  const qty = Math.max(1, Math.min(200, Number(quantity.value) || 1))
  const dataUrl = await renderCroppedDataUrl()

  const payload = {
    label: activeSize.value.label,
    presetId: selectedPresetId.value,
    widthCm: activeSize.value.widthCm,
    heightCm: activeSize.value.heightCm,
    widthMm: activeSize.value.widthMm,
    heightMm: activeSize.value.heightMm,
    isPhotoLandscape: isPhotoLandscape.value,
    qty,
    dataUrl,
    sourceUrl: imageUrl.value,
    zoom: zoom.value,
    posX: posX.value,
    posY: posY.value,
    rotation: rotation.value,
    bgColor: bgColor.value,
  }

  if (editingId.value) {
    const idx = printQueue.value.findIndex((item) => item.id === editingId.value)
    if (idx !== -1) {
      const oldSourceUrl = printQueue.value[idx].sourceUrl
      printQueue.value[idx] = {
        ...printQueue.value[idx],
        ...payload,
      }
      if (oldSourceUrl !== payload.sourceUrl) {
        revokeUrlIfUnused(oldSourceUrl)
      }
    }
    editingId.value = null
  } else {
    printQueue.value.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ...payload,
    })
  }
}

function selectForEdit(item) {
  const previousEditorUrl = imageUrl.value
  editingId.value = item.id
  imageUrl.value = item.sourceUrl
  selectedPresetId.value = item.presetId
  isPhotoLandscape.value = Boolean(item.isPhotoLandscape)
  if (item.presetId === 'custom') {
    customWidthCm.value = item.widthCm
    customHeightCm.value = item.heightCm
  }
  quantity.value = item.qty
  zoom.value = item.zoom
  posX.value = item.posX
  posY.value = item.posY
  rotation.value = item.rotation || 0
  bgColor.value = item.bgColor || '#ffffff'
  revokeUrlIfUnused(previousEditorUrl)
}

function cancelEdit() {
  editingId.value = null
}

function removeFromQueue(id) {
  const target = printQueue.value.find((item) => item.id === id)
  printQueue.value = printQueue.value.filter((item) => item.id !== id)

  if (editingId.value === id) {
    editingId.value = null
  }
  if (target) {
    revokeUrlIfUnused(target.sourceUrl)
  }
}

function clearQueue() {
  const oldUrls = printQueue.value.map((item) => item.sourceUrl)
  printQueue.value = []
  editingId.value = null
  oldUrls.forEach(revokeUrlIfUnused)
}

onBeforeUnmount(() => {
  const urls = new Set(printQueue.value.map((item) => item.sourceUrl))
  if (imageUrl.value) urls.add(imageUrl.value)
  urls.forEach((url) => URL.revokeObjectURL(url))
})
</script>

<template>
  <div class="max-w-5xl mx-auto">
    <div class="mb-6">
      <h1 class="text-xl font-bold text-slate-800 dark:text-slate-100">Editor Pasfoto</h1>
      <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
        Atur foto (atau file PDF), ukuran, warna latar, dan jumlah cetak, lalu klik <strong class="text-slate-700 dark:text-slate-200">Tambah ke Daftar Cetak</strong> atau unduh langsung sebagai foto tunggal.
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-[1fr_340px] gap-6 items-start">
      <!-- Area Kanvas Editor -->
      <div
        class="bg-white dark:bg-slate-900 rounded-xl border p-6 flex flex-col items-center transition-colors"
        :class="
          editingId
            ? 'border-sky-400 ring-2 ring-sky-100 dark:ring-sky-900/60'
            : 'border-slate-200 dark:border-slate-800'
        "
      >
        <div class="mb-3 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span
            v-if="editingId"
            class="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-950 border border-sky-300 dark:border-sky-700 text-sky-800 dark:text-sky-300"
          >
            Sedang Mengedit Item Daftar Cetak
          </span>
          <span class="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            Ukuran: {{ activeSize.label }}
          </span>
          <span class="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
            {{ activeSize.widthMm }} × {{ activeSize.heightMm }} mm
          </span>
        </div>

        <div class="w-full min-h-[400px] flex items-center justify-center">
          <div
            class="relative rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 overflow-hidden select-none touch-none flex items-center justify-center transition-[width,height] duration-150"
            :style="previewBoxStyle"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          >
            <img
              v-if="imageUrl"
              :src="imageUrl"
              alt="Pratinjau Pasfoto"
              draggable="false"
              class="max-w-none max-h-none w-full h-full object-cover origin-center"
              :style="imageStyle"
            />

            <button
              v-else
              type="button"
              class="flex flex-col items-center gap-2 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200 transition-colors px-4 text-center cursor-pointer"
              @click="triggerUpload"
            >
              <Upload class="w-8 h-8" />
              <span class="text-sm font-medium">
                {{ isLoadingFile ? 'Membaca file...' : 'Klik untuk memilih foto / PDF' }}
              </span>
              <span class="text-xs">JPG, PNG, WebP, atau PDF</span>
            </button>

            <div
              v-if="imageUrl && showGuide"
              class="pointer-events-none absolute inset-0 flex flex-col items-center"
            >
              <div class="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 border-l border-dashed border-sky-400/80" />
              <div class="absolute left-0 right-0 top-[38%] border-t border-dashed border-sky-400/80" />
              <div
                class="mt-[12%] w-[52%] h-[50%] rounded-full border-2 border-dashed border-sky-500/90 bg-sky-400/5"
              />
              <div class="absolute left-3 right-3 bottom-[8%] border-t border-dashed border-amber-400/90" />
            </div>
          </div>
        </div>

        <p v-if="imageUrl" class="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Geser foto langsung di dalam bingkai untuk mengepaskan posisi wajah.
        </p>
      </div>

      <!-- Panel Kontrol -->
      <div class="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 transition-colors">
        <div>
          <input
            ref="fileInput"
            type="file"
            accept="image/*,application/pdf"
            class="hidden"
            @change="handleFileChange"
          />
          <button
            type="button"
            :disabled="isLoadingFile"
            class="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-sm font-medium px-4 py-2.5 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            @click="triggerUpload"
          >
            <Upload class="w-4 h-4" />
            {{ isLoadingFile ? 'Membaca file...' : imageUrl ? 'Ganti Foto / PDF' : 'Pilih Foto / PDF' }}
          </button>
        </div>

        <!-- Opsi Ukuran (Dropdown) & Orientasi Bingkai -->
        <div class="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div class="flex items-center justify-between gap-2">
            <label for="preset-select" class="text-sm font-medium text-slate-700 dark:text-slate-200">
              Ukuran Foto
            </label>
            <button
              type="button"
              :disabled="isSquareSize"
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              @click="togglePhotoOrientation"
            >
              <RotateCw class="w-3.5 h-3.5" />
              {{ activeSize.widthMm > activeSize.heightMm ? 'Landscape' : 'Portrait' }}
            </button>
          </div>

          <select
            id="preset-select"
            v-model="selectedPresetId"
            class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-sky-500/30"
          >
            <option
              v-for="preset in sizePresets"
              :key="preset.id"
              :value="preset.id"
            >
              {{ preset.label }}
            </option>
          </select>

          <div v-if="selectedPresetId === 'custom'" class="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label for="custom-width" class="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Lebar (cm)
              </label>
              <input
                id="custom-width"
                v-model.number="customWidthCm"
                type="number"
                min="1"
                max="30"
                step="0.1"
                class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-sky-500/30"
              />
            </div>

            <div>
              <label for="custom-height" class="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Tinggi (cm)
              </label>
              <input
                id="custom-height"
                v-model.number="customHeightCm"
                type="number"
                min="1"
                max="30"
                step="0.1"
                class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-sky-500/30"
              />
            </div>
          </div>
        </div>

        <!-- Warna Latar (untuk foto PNG transparan) -->
        <div class="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-700 dark:text-slate-200">
              Warna Latar (Transparan)
            </span>
            <span class="text-xs font-mono text-slate-500 dark:text-slate-400 uppercase">
              {{ bgColor }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              v-for="preset in bgPresets"
              :key="preset.value"
              type="button"
              :title="preset.label"
              class="h-7 w-7 rounded-full border-2 transition-transform cursor-pointer"
              :style="{ backgroundColor: preset.value }"
              :class="
                bgColor === preset.value
                  ? 'border-sky-500 scale-110 ring-2 ring-sky-200 dark:ring-sky-900'
                  : 'border-slate-300 dark:border-slate-600 hover:scale-105'
              "
              @click="bgColor = preset.value"
            />

            <label
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
              title="Pilih warna kustom"
            >
              <input
                v-model="bgColor"
                type="color"
                class="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <span>Kustom</span>
            </label>
          </div>
        </div>

        <!-- Kontrol Zoom -->
        <div class="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div class="flex items-center justify-between">
            <label for="zoom-range" class="text-sm font-medium text-slate-700 dark:text-slate-200">Zoom</label>
            <span class="text-xs font-mono text-slate-500 dark:text-slate-400">{{ Math.round(zoom * 100) }}%</span>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="!imageUrl || zoom <= 0.5"
              class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Zoom out"
              @click="zoomOut"
            >
              <ZoomOut class="w-4 h-4" />
            </button>

            <input
              id="zoom-range"
              v-model.number="zoom"
              type="range"
              min="0.5"
              max="3"
              step="0.05"
              :disabled="!imageUrl"
              class="flex-1 accent-slate-900 dark:accent-sky-500 disabled:opacity-40"
            />

            <button
              type="button"
              :disabled="!imageUrl || zoom >= 3"
              class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Zoom in"
              @click="zoomIn"
            >
              <ZoomIn class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- Jumlah Cetak, Tambah ke Daftar & Unduh Tunggal -->
        <div class="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label for="qty-input" class="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
              Jumlah Cetak (foto)
            </label>
            <input
              id="qty-input"
              v-model.number="quantity"
              type="number"
              min="1"
              max="200"
              class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-sky-500/30"
            />
          </div>

          <button
            type="button"
            :disabled="!imageUrl"
            class="w-full inline-flex items-center justify-center gap-2 rounded-lg text-white text-sm font-medium px-4 py-2.5 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            :class="editingId ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-sky-600 hover:bg-sky-700'"
            @click="saveQueueItem"
          >
            <Check v-if="editingId" class="w-4 h-4" />
            <Plus v-else class="w-4 h-4" />
            {{ editingId ? 'Simpan Perubahan' : 'Tambah ke Daftar Cetak' }}
          </button>

          <button
            type="button"
            :disabled="!imageUrl || isDownloadingSingle"
            class="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-600 text-emerald-700 dark:border-emerald-500 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-sm font-medium px-4 py-2.5 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            @click="downloadSinglePhoto"
          >
            <Download class="w-4 h-4" />
            {{ isDownloadingSingle ? 'Menyiapkan PNG...' : `Unduh Foto Tunggal (${activeSize.label})` }}
          </button>

          <button
            v-if="editingId"
            type="button"
            class="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            @click="cancelEdit"
          >
            <X class="w-4 h-4" />
            Batal Edit
          </button>
        </div>

        <!-- Tombol Panduan & Reset -->
        <div class="flex flex-col gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            :disabled="!imageUrl"
            class="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            @click="showGuide = !showGuide"
          >
            <Eye v-if="showGuide" class="w-4 h-4" />
            <EyeOff v-else class="w-4 h-4" />
            {{ showGuide ? 'Sembunyikan Panduan Wajah' : 'Tampilkan Panduan Wajah' }}
          </button>

          <button
            type="button"
            :disabled="!imageUrl"
            class="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            @click="resetTransform"
          >
            <RotateCcw class="w-4 h-4" />
            Reset Posisi & Zoom
          </button>
        </div>
      </div>
    </div>

    <!-- Daftar Antrean Multi-Foto -->
    <section
      v-if="printQueue.length > 0"
      class="mt-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 transition-colors"
    >
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-sm font-bold text-slate-800 dark:text-slate-100">
          Daftar Foto untuk Dicetak ({{ printQueue.length }} item)
        </h2>
        <button
          type="button"
          class="text-xs font-medium text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
          @click="clearQueue"
        >
          Kosongkan Daftar
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div
          v-for="item in printQueue"
          :key="item.id"
          class="flex items-center gap-3 rounded-lg border p-2.5 transition-all cursor-pointer"
          :class="
            editingId === item.id
              ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 ring-2 ring-sky-200 dark:ring-sky-900'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-slate-300 dark:hover:border-slate-600'
          "
          @click="selectForEdit(item)"
        >
          <img
            :src="item.dataUrl"
            :alt="item.label"
            class="w-12 h-14 object-cover rounded border border-slate-300 dark:border-slate-600 bg-white shrink-0"
          />

          <div class="flex-1 min-w-0">
            <p class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
              {{ item.label }}
              <span v-if="editingId === item.id" class="ml-1 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                (Diedit)
              </span>
            </p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              {{ item.widthMm }}×{{ item.heightMm }} mm
            </p>
            <div class="mt-1 flex items-center gap-1.5" @click.stop>
              <span class="text-[11px] text-slate-600 dark:text-slate-300">Jumlah:</span>
              <input
                v-model.number="item.qty"
                type="number"
                min="1"
                max="200"
                class="w-14 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-xs text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div class="flex flex-col gap-1 shrink-0" @click.stop>
            <button
              type="button"
              class="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 cursor-pointer"
              aria-label="Edit ulang foto"
              @click="selectForEdit(item)"
            >
              <Pencil class="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
              aria-label="Hapus foto dari daftar"
              @click="removeFromQueue(item.id)"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Canvas Kertas Cetak -->
    <PrintSheetCanvas :queue="printQueue" />
  </div>
</template>
