<script setup>
import { ref, computed } from 'vue'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { jsPDF } from 'jspdf'
import {
  Upload,
  ScanLine,
  Trash2,
  Download,
  RotateCw,
  FlipHorizontal2,
  Layers,
  CreditCard,
  Plus,
  Loader2,
} from 'lucide-vue-next'
import PerspectiveEditor from '../components/PerspectiveEditor.vue'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

// Preset ukuran fisik kartu (mm)
const cardPresets = [
  { id: 'ktp', label: 'KTP / ID Card', w: 85.6, h: 53.98 },
  { id: 'namecard', label: 'Kartu Nama', w: 90, h: 55 },
  { id: 'custom', label: 'Kustom (mm)', w: 85.6, h: 53.98 },
]

// Preset ukuran kertas cetak (mm)
const paperPresets = [
  { id: 'a4', label: 'A4 (210×297)', w: 210, h: 297 },
  { id: 'f4', label: 'F4 (215×330)', w: 215, h: 330 },
  { id: 'a3p', label: 'A3+ (329×483)', w: 329, h: 483 },
]

const selectedCardPreset = ref('ktp')
const cardWidthMm = ref(85.6)
const cardHeightMm = ref(53.98)

const selectedPaperId = ref('a4')
const isPaperLandscape = ref(false)
const marginXmm = ref(5)  // Margin samping (kiri & kanan)
const marginYmm = ref(10) // Margin atas & bawah
const gapMm = ref(4)
const isDuplex = ref(true)
const showCropMarks = ref(true)
const isLoadingFile = ref(false)

// Tab pratinjau: 'front' | 'back'
const previewSide = ref('front')

// Daftar antrean multi-kartu
let nextCardId = 1
const createEmptyCard = (label = '') => ({
  id: nextCardId++,
  label: label || `Kartu #${nextCardId - 1}`,
  qty: 2,
  frontRaw: '',
  frontUrl: '',
  backRaw: '',
  backUrl: '',
})

const cards = ref([createEmptyCard('Kartu #1')])

// State modal koreksi perspektif
const editingTarget = ref(null) // { cardId, side: 'front' | 'back' } | null

const activeEditingCard = computed(() => {
  if (!editingTarget.value) return null
  return cards.value.find((c) => c.id === editingTarget.value.cardId) || null
})

const onSelectCardPreset = (preset) => {
  selectedCardPreset.value = preset.id
  if (preset.id !== 'custom') {
    cardWidthMm.value = preset.w
    cardHeightMm.value = preset.h
  }
}

const addCardSlot = () => {
  const num = cards.value.length + 1
  cards.value.push(createEmptyCard(`Kartu #${num}`))
}

const removeCardSlot = (cardId) => {
  if (cards.value.length === 1) {
    // Jika tinggal 1 kartu, cukup kosongkan gambarnya
    const c = cards.value[0]
    c.frontRaw = ''
    c.frontUrl = ''
    c.backRaw = ''
    c.backUrl = ''
    c.qty = 2
    return
  }
  cards.value = cards.value.filter((c) => c.id !== cardId)
}

// Render halaman 1 file PDF menjadi PNG tajam
const renderPdfFirstPage = async (file) => {
  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 3 })

  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  await page.render({ canvasContext: ctx, viewport }).promise
  return canvas.toDataURL('image/png')
}

const handleFileUpload = async (card, side, event) => {
  const file = event.target.files?.[0]
  if (!file) return
  event.target.value = ''

  isLoadingFile.value = true
  try {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    let dataUrl = ''

    if (isPdf) {
      dataUrl = await renderPdfFirstPage(file)
    } else {
      dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = (e) => resolve(e.target.result)
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
    }

    if (side === 'front') {
      card.frontRaw = dataUrl
      card.frontUrl = dataUrl
      if (card.label.startsWith('Kartu #')) {
        card.label = file.name.replace(/\.[^/.]+$/, '')
      }
    } else {
      card.backRaw = dataUrl
      card.backUrl = dataUrl
    }
  } catch (err) {
    alert(err?.message || 'Gagal membaca file. Pastikan file gambar atau PDF tidak rusak.')
  } finally {
    isLoadingFile.value = false
  }
}

const clearSide = (card, side) => {
  if (side === 'front') {
    card.frontRaw = ''
    card.frontUrl = ''
  } else {
    card.backRaw = ''
    card.backUrl = ''
  }
}

const openPerspectiveEditor = (cardId, side) => {
  editingTarget.value = { cardId, side }
}

const onApplyPerspective = (warpedDataUrl) => {
  if (!editingTarget.value) return
  const card = cards.value.find((c) => c.id === editingTarget.value.cardId)
  if (card) {
    if (editingTarget.value.side === 'front') {
      card.frontUrl = warpedDataUrl
    } else {
      card.backUrl = warpedDataUrl
    }
  }
  editingTarget.value = null
}

// Dimensi kertas aktual berdasarkan orientasi
const paperSize = computed(() => {
  const base = paperPresets.find((p) => p.id === selectedPaperId.value) || paperPresets[0]
  return isPaperLandscape.value
    ? { w: base.h, h: base.w, label: base.label }
    : { w: base.w, h: base.h, label: base.label }
})

// Hitung jumlah kolom & baris yang muat pada 1 lembar kertas
// Hitung jumlah kolom & baris yang muat pada 1 lembar kertas
const gridLayout = computed(() => {
  const mx = Math.max(0, Number(marginXmm.value) || 0)
  const my = Math.max(0, Number(marginYmm.value) || 0)
  const availW = paperSize.value.w - mx * 2
  const availH = paperSize.value.h - my * 2
  const cw = Math.max(10, Number(cardWidthMm.value) || 85.6)
  const ch = Math.max(10, Number(cardHeightMm.value) || 53.98)
  const gap = Math.max(0, Number(gapMm.value) || 0)

  const cols = Math.max(1, Math.floor((availW + gap) / (cw + gap)))
  const rows = Math.max(1, Math.floor((availH + gap) / (ch + gap)))
  const maxPerSheet = cols * rows

  // Posisi grid di tengah (center) agar bolak-balik (duplex) presisi
  const totalGridW = cols * cw + (cols - 1) * gap
  const totalGridH = rows * ch + (rows - 1) * gap
  const startX = (paperSize.value.w - totalGridW) / 2
  const startY = (paperSize.value.h - totalGridH) / 2

  return { cols, rows, maxPerSheet, cw, ch, gap, startX, startY }
})
// Bentangkan seluruh antrean kartu sesuai masing-masing qty
const expandedQueue = computed(() => {
  const list = []
  cards.value.forEach((card) => {
    const qty = Math.max(0, Number(card.qty) || 0)
    for (let i = 0; i < qty; i++) {
      list.push({
        cardId: card.id,
        label: card.label,
        frontUrl: card.frontUrl,
        backUrl: card.backUrl,
        copyIndex: i + 1,
      })
    }
  })
  return list
})

const hasAnyFrontImage = computed(() => cards.value.some((c) => Boolean(c.frontUrl)))
const hasAnyBackImage = computed(() => cards.value.some((c) => Boolean(c.backUrl)))

// Hitung daftar koordinat slot untuk Sisi Depan & Sisi Belakang (mirror horizontal)
const cardSlots = computed(() => {
  const { cols, maxPerSheet, cw, ch, gap, startX, startY } = gridLayout.value
  const queue = expandedQueue.value
  const visible = queue.slice(0, maxPerSheet)

  const front = []
  const back = []

  visible.forEach((item, i) => {
    const r = Math.floor(i / cols)
    const c = i % cols
    const xFront = startX + c * (cw + gap)
    const y = startY + r * (ch + gap)

    // Mirror kolom untuk halaman belakang (Duplex Flip on Long Edge)
    const cBack = cols - 1 - c
    const xBack = startX + cBack * (cw + gap)

    front.push({ ...item, slotIndex: i, x: xFront, y, w: cw, h: ch })
    back.push({ ...item, slotIndex: i, x: xBack, y, w: cw, h: ch })
  })

  return {
    front,
    back,
    totalRequested: queue.length,
    overflow: Math.max(0, queue.length - maxPerSheet),
  }
})

// Ekspor PDF siap cetak (1 halaman untuk Single, 2 halaman untuk Duplex)
const exportToPdf = () => {
  if (!hasAnyFrontImage.value || expandedQueue.value.length === 0) return

  const { w, h } = paperSize.value
  const doc = new jsPDF({
    orientation: w > h ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [w, h],
  })

  const drawCropMarks = (x, y, cw, ch) => {
    if (!showCropMarks.value) return
    const len = 2.5
    doc.setDrawColor(148, 163, 184)
    doc.setLineWidth(0.15)
    // Kiri-atas
    doc.line(x - len, y, x - 0.5, y)
    doc.line(x, y - len, x, y - 0.5)
    // Kanan-atas
    doc.line(x + cw + 0.5, y, x + cw + len, y)
    doc.line(x + cw, y - len, x + cw, y - 0.5)
    // Kiri-bawah
    doc.line(x - len, y + ch, x - 0.5, y + ch)
    doc.line(x, y + ch + 0.5, x, y + ch + len)
    // Kanan-bawah
    doc.line(x + cw + 0.5, y + ch, x + cw + len, y + ch)
    doc.line(x + cw, y + ch + 0.5, x + cw, y + ch + len)
  }

  // Halaman 1: Depan
  cardSlots.value.front.forEach((slot) => {
    if (slot.frontUrl) {
      doc.addImage(slot.frontUrl, 'PNG', slot.x, slot.y, slot.w, slot.h)
    }
    drawCropMarks(slot.x, slot.y, slot.w, slot.h)
  })

  // Halaman 2: Belakang (jika Duplex aktif & minimal 1 kartu punya gambar belakang)
  if (isDuplex.value && hasAnyBackImage.value) {
    doc.addPage([w, h], w > h ? 'landscape' : 'portrait')
    cardSlots.value.back.forEach((slot) => {
      if (slot.backUrl) {
        doc.addImage(slot.backUrl, 'PNG', slot.x, slot.y, slot.w, slot.h)
      }
      drawCropMarks(slot.x, slot.y, slot.w, slot.h)
    })
  }

  const modeLabel = isDuplex.value && hasAnyBackImage.value ? 'duplex' : 'single'
  doc.save(`cetak-kartu-${selectedPaperId.value}-${modeLabel}.pdf`)
}
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-6">
    <!-- Header Halaman -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 class="text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
          Cetak Kartu (N-Up Duplex)
        </h2>
        <p class="text-sm text-slate-600 dark:text-slate-400">
          Tambah banyak kartu (gambar/PDF) dengan jumlah berbeda, koreksi perspektif 4 sudut, dan susun bolak-balik siap cetak.
        </p>
      </div>

      <button
        type="button"
        :disabled="!hasAnyFrontImage || expandedQueue.length === 0 || isLoadingFile"
        @click="exportToPdf"
        class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download class="h-4 w-4" />
        <span>
          Ekspor PDF {{ isDuplex && hasAnyBackImage ? '(2 Halaman)' : '(1 Halaman)' }}
        </span>
      </button>
    </div>

    <div class="grid gap-6 lg:grid-cols-12">
      <!-- PANEL KIRI: Daftar Multi-Kartu & Pengaturan -->
      <div class="space-y-5 lg:col-span-5">
        <!-- Pengaturan Ukuran Kartu & Kertas -->
        <div
          class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Layers class="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Ukuran & Tata Letak</span>
            </h3>
            <label class="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <input v-model="isDuplex" type="checkbox" class="rounded border-slate-300 text-blue-600" />
              <span>Mode Bolak-Balik</span>
            </label>
          </div>

          <!-- Preset Kartu -->
          <div class="grid grid-cols-3 gap-1.5">
            <button
              v-for="p in cardPresets"
              :key="p.id"
              type="button"
              @click="onSelectCardPreset(p)"
              class="rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors"
              :class="
                selectedCardPreset === p.id
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/70 dark:text-blue-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              "
            >
              {{ p.label }}
            </button>
          </div>

         <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Lebar Kartu (mm)</label>
              <input
                v-model.number="cardWidthMm"
                type="number"
                step="0.1"
                min="20"
                @input="selectedCardPreset = 'custom'"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Tinggi Kartu (mm)</label>
              <input
                v-model.number="cardHeightMm"
                type="number"
                step="0.1"
                min="20"
                @input="selectedCardPreset = 'custom'"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Margin Samping</label>
              <input
                v-model.number="marginXmm"
                type="number"
                min="0"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Margin Atas/Bawah</label>
              <input
                v-model.number="marginYmm"
                type="number"
                min="0"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Jarak / Gap (mm)</label>
              <input
                v-model.number="gapMm"
                type="number"
                min="0"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
            <div>
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Margin</label>
              <input
                v-model.number="marginMm"
                type="number"
                min="0"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Gap</label>
              <input
                v-model.number="gapMm"
                type="number"
                min="0"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <!-- Kertas & Orientasi -->
          <div class="flex items-end gap-2">
            <div class="flex-1">
              <label class="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Kertas Cetak</label>
              <select
                v-model="selectedPaperId"
                class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option v-for="pp in paperPresets" :key="pp.id" :value="pp.id">
                  {{ pp.label }} mm
                </option>
              </select>
            </div>
            <button
              type="button"
              @click="isPaperLandscape = !isPaperLandscape"
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              title="Balik Orientasi Kertas"
            >
              <RotateCw class="h-3.5 w-3.5" />
              {{ isPaperLandscape ? 'Landscape' : 'Portrait' }}
            </button>
          </div>

          <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Terpakai: <strong>{{ cardSlots.totalRequested }}</strong> / {{ gridLayout.maxPerSheet }} slot ({{ gridLayout.cols }}×{{ gridLayout.rows }})
            </span>
            <label class="flex cursor-pointer items-center gap-1.5">
              <input v-model="showCropMarks" type="checkbox" class="rounded border-slate-300 text-blue-600" />
              <span>Crop marks</span>
            </label>
          </div>

          <div
            v-if="cardSlots.overflow > 0"
            class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            Melebihi kapasitas 1 lembar kertas ({{ cardSlots.overflow }} kartu tidak muat). Kurangi jumlah salinan atau ubah ukuran kertas/orientasi.
          </div>
        </div>

        <!-- Daftar Antrean Multi-Kartu -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <CreditCard class="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Daftar Kartu ({{ cards.length }})</span>
            </h3>
            <button
              type="button"
              @click="addCardSlot"
              class="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300 dark:hover:bg-blue-900/60"
            >
              <Plus class="h-3.5 w-3.5" />
              Tambah Kartu
            </button>
          </div>

          <div
            v-for="(card, idx) in cards"
            :key="card.id"
            class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <!-- Header Kartu: Nama + Qty + Hapus -->
            <div class="flex items-center gap-2">
              <input
                v-model="card.label"
                type="text"
                :placeholder="`Kartu #${idx + 1}`"
                class="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <div class="flex items-center gap-1">
                <span class="text-[11px] text-slate-500 dark:text-slate-400">Qty:</span>
                <input
                  v-model.number="card.qty"
                  type="number"
                  min="1"
                  class="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <button
                type="button"
                @click="removeCardSlot(card.id)"
                class="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                title="Hapus kartu ini"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </div>

            <!-- Grid Upload Depan & Belakang -->
            <div class="grid gap-2.5" :class="isDuplex ? 'grid-cols-2' : 'grid-cols-1'">
              <!-- Depan -->
              <div class="space-y-1">
                <span class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Depan</span>
                <div
                  v-if="!card.frontUrl"
                  class="relative flex h-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-2 text-center hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <Loader2 v-if="isLoadingFile" class="h-4 w-4 animate-spin text-blue-500" />
                  <Upload v-else class="mb-1 h-4 w-4 text-slate-400" />
                  <span class="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                    Gambar / PDF
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    :disabled="isLoadingFile"
                    class="absolute inset-0 cursor-pointer opacity-0"
                    @change="handleFileUpload(card, 'front', $event)"
                  />
                </div>
                <div
                  v-else
                  class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                >
                  <img :src="card.frontUrl" alt="Depan" class="h-20 w-full bg-white object-contain p-1" />
                  <div class="flex items-center gap-1 p-1.5">
                    <button
                      type="button"
                      @click="openPerspectiveEditor(card.id, 'front')"
                      class="flex flex-1 items-center justify-center gap-1 rounded-md bg-blue-50 px-1.5 py-1 text-[10px] font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300"
                    >
                      <ScanLine class="h-3 w-3" />
                      Perspektif
                    </button>
                    <button
                      type="button"
                      @click="clearSide(card, 'front')"
                      class="rounded-md p-1 text-red-600 hover:bg-red-50 dark:text-red-400"
                    >
                      <Trash2 class="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>

              <!-- Belakang -->
              <div v-if="isDuplex" class="space-y-1">
                <span class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Belakang</span>
                <div
                  v-if="!card.backUrl"
                  class="relative flex h-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-2 text-center hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <Loader2 v-if="isLoadingFile" class="h-4 w-4 animate-spin text-blue-500" />
                  <Upload v-else class="mb-1 h-4 w-4 text-slate-400" />
                  <span class="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                    Gambar / PDF
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    :disabled="isLoadingFile"
                    class="absolute inset-0 cursor-pointer opacity-0"
                    @change="handleFileUpload(card, 'back', $event)"
                  />
                </div>
                <div
                  v-else
                  class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                >
                  <img :src="card.backUrl" alt="Belakang" class="h-20 w-full bg-white object-contain p-1" />
                  <div class="flex items-center gap-1 p-1.5">
                    <button
                      type="button"
                      @click="openPerspectiveEditor(card.id, 'back')"
                      class="flex flex-1 items-center justify-center gap-1 rounded-md bg-blue-50 px-1.5 py-1 text-[10px] font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300"
                    >
                      <ScanLine class="h-3 w-3" />
                      Perspektif
                    </button>
                    <button
                      type="button"
                      @click="clearSide(card, 'back')"
                      class="rounded-md p-1 text-red-600 hover:bg-red-50 dark:text-red-400"
                    >
                      <Trash2 class="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- PANEL KANAN: Pratinjau Lembar Kertas N-Up Duplex -->
      <div class="space-y-3 lg:col-span-7">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              @click="previewSide = 'front'"
              class="rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors"
              :class="
                previewSide === 'front'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              "
            >
              Halaman 1: Depan
            </button>
            <button
              v-if="isDuplex"
              type="button"
              @click="previewSide = 'back'"
              class="inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors"
              :class="
                previewSide === 'back'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              "
            >
              <FlipHorizontal2 class="h-3.5 w-3.5" />
              Halaman 2: Belakang (Mirror)
            </button>
          </div>

          <span class="text-xs text-slate-500 dark:text-slate-400">
            {{ paperSize.w }} × {{ paperSize.h }} mm
          </span>
        </div>

        <!-- Kanvas Kertas Putih -->
        <div
          class="flex items-center justify-center overflow-auto rounded-2xl border border-slate-200 bg-slate-200/70 p-6 dark:border-slate-800 dark:bg-slate-950/80"
        >
          <div
            class="relative bg-white shadow-xl"
            :style="{
              aspectRatio: `${paperSize.w} / ${paperSize.h}`,
              width: isPaperLandscape ? '100%' : 'min(100%, 480px)',
              maxWidth: isPaperLandscape ? '680px' : '480px',
            }"
          >
            <div
              v-for="slot in previewSide === 'front' ? cardSlots.front : cardSlots.back"
              :key="`${previewSide}-${slot.slotIndex}`"
              class="absolute overflow-hidden border border-dashed border-slate-300"
              :style="{
                left: `${(slot.x / paperSize.w) * 100}%`,
                top: `${(slot.y / paperSize.h) * 100}%`,
                width: `${(slot.w / paperSize.w) * 100}%`,
                height: `${(slot.h / paperSize.h) * 100}%`,
              }"
            >
              <img
                v-if="previewSide === 'front' && slot.frontUrl"
                :src="slot.frontUrl"
                :alt="slot.label"
                class="h-full w-full object-fill"
              />
              <img
                v-else-if="previewSide === 'back' && slot.backUrl"
                :src="slot.backUrl"
                :alt="slot.label"
                class="h-full w-full object-fill"
              />
              <div
                v-else
                class="flex h-full w-full flex-col items-center justify-center bg-slate-50 px-1 text-center text-[9px] text-slate-400"
              >
                <span class="truncate max-w-full font-medium">{{ slot.label }}</span>
                <span>{{ previewSide === 'front' ? `Depan #${slot.copyIndex}` : `Belakang #${slot.copyIndex}` }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Koreksi Perspektif -->
    <PerspectiveEditor
      v-if="editingTarget && activeEditingCard"
      :image-src="editingTarget.side === 'front' ? activeEditingCard.frontRaw : activeEditingCard.backRaw"
      :card-width-mm="cardWidthMm"
      :card-height-mm="cardHeightMm"
      :title="`Koreksi Perspektif - ${activeEditingCard.label} (${editingTarget.side === 'front' ? 'Depan' : 'Belakang'})`"
      @apply="onApplyPerspective"
      @cancel="editingTarget = null"
    />
  </div>
</template>
