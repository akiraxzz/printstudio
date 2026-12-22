<script setup>
import { ref, computed } from 'vue'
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
} from 'lucide-vue-next'
import PerspectiveEditor from '../components/PerspectiveEditor.vue'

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
const marginMm = ref(10)
const gapMm = ref(4)
const copyCount = ref(4)
const isDuplex = ref(true)
const showCropMarks = ref(true)

// State gambar depan & belakang
const frontRaw = ref('')
const frontUrl = ref('')
const backRaw = ref('')
const backUrl = ref('')

// Tab pratinjau: 'front' | 'back'
const previewSide = ref('front')

// State modal koreksi perspektif
const editingSide = ref(null) // 'front' | 'back' | null

const onSelectCardPreset = (preset) => {
  selectedCardPreset.value = preset.id
  if (preset.id !== 'custom') {
    cardWidthMm.value = preset.w
    cardHeightMm.value = preset.h
  }
}

const handleFileUpload = (side, event) => {
  const file = event.target.files?.[0]
  if (!file) return
  event.target.value = ''

  const reader = new FileReader()
  reader.onload = (e) => {
    const dataUrl = e.target.result
    if (side === 'front') {
      frontRaw.value = dataUrl
      frontUrl.value = dataUrl
    } else {
      backRaw.value = dataUrl
      backUrl.value = dataUrl
    }
  }
  reader.readAsDataURL(file)
}

const clearSide = (side) => {
  if (side === 'front') {
    frontRaw.value = ''
    frontUrl.value = ''
  } else {
    backRaw.value = ''
    backUrl.value = ''
  }
}

const openPerspectiveEditor = (side) => {
  editingSide.value = side
}

const onApplyPerspective = (warpedDataUrl) => {
  if (editingSide.value === 'front') {
    frontUrl.value = warpedDataUrl
  } else if (editingSide.value === 'back') {
    backUrl.value = warpedDataUrl
  }
  editingSide.value = null
}

// Dimensi kertas aktual berdasarkan orientasi
const paperSize = computed(() => {
  const base = paperPresets.find((p) => p.id === selectedPaperId.value) || paperPresets[0]
  return isPaperLandscape.value
    ? { w: base.h, h: base.w, label: base.label }
    : { w: base.w, h: base.h, label: base.label }
})

// Hitung jumlah kolom & baris yang muat pada kertas
const gridLayout = computed(() => {
  const availW = paperSize.value.w - marginMm.value * 2
  const availH = paperSize.value.h - marginMm.value * 2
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

// Hitung daftar koordinat kartu untuk Sisi Depan & Sisi Belakang (mirror horizontal)
const cardSlots = computed(() => {
  const { cols, maxPerSheet, cw, ch, gap, startX, startY } = gridLayout.value
  const total = Math.min(Math.max(1, Number(copyCount.value) || 1), maxPerSheet)

  const front = []
  const back = []

  for (let i = 0; i < total; i++) {
    const r = Math.floor(i / cols)
    const c = i % cols
    const xFront = startX + c * (cw + gap)
    const y = startY + r * (ch + gap)

    // Mirror kolom untuk halaman belakang (Duplex Flip on Long Edge)
    const cBack = cols - 1 - c
    const xBack = startX + cBack * (cw + gap)

    front.push({ index: i, x: xFront, y, w: cw, h: ch })
    back.push({ index: i, x: xBack, y, w: cw, h: ch })
  }

  return { front, back, overflow: Math.max(0, (Number(copyCount.value) || 1) - maxPerSheet) }
})

// Ekspor PDF siap cetak (1 halaman untuk Single, 2 halaman untuk Duplex)
const exportToPdf = () => {
  if (!frontUrl.value) return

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
    doc.addImage(frontUrl.value, 'PNG', slot.x, slot.y, slot.w, slot.h)
    drawCropMarks(slot.x, slot.y, slot.w, slot.h)
  })

  // Halaman 2: Belakang (jika Duplex aktif & gambar belakang ada)
  if (isDuplex.value && backUrl.value) {
    doc.addPage([w, h], w > h ? 'landscape' : 'portrait')
    cardSlots.value.back.forEach((slot) => {
      doc.addImage(backUrl.value, 'PNG', slot.x, slot.y, slot.w, slot.h)
      drawCropMarks(slot.x, slot.y, slot.w, slot.h)
    })
  }

  const modeLabel = isDuplex.value && backUrl.value ? 'duplex' : 'single'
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
          Luruskan foto kartu miring dengan koreksi perspektif, lalu susun otomatis bolak-balik siap cetak.
        </p>
      </div>

      <button
        type="button"
        :disabled="!frontUrl"
        @click="exportToPdf"
        class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download class="h-4 w-4" />
        <span>Ekspor PDF {{ isDuplex && backUrl ? '(2 Halaman)' : '(1 Halaman)' }}</span>
      </button>
    </div>

    <div class="grid gap-6 lg:grid-cols-12">
      <!-- PANEL KIRI: Pengaturan & Upload -->
      <div class="space-y-5 lg:col-span-4">
        <!-- Upload Depan & Belakang -->
        <div
          class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <CreditCard class="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>File Kartu</span>
            </h3>
            <label class="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <input v-model="isDuplex" type="checkbox" class="rounded border-slate-300 text-blue-600" />
              <span>Mode Bolak-Balik</span>
            </label>
          </div>

          <!-- Slot Depan -->
          <div class="space-y-2">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Sisi Depan *</span>
            <div
              v-if="!frontUrl"
              class="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition-colors hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/50"
            >
              <Upload class="mb-1.5 h-6 w-6 text-slate-400" />
              <span class="text-xs font-medium text-slate-600 dark:text-slate-300">
                Upload Foto Sisi Depan
              </span>
              <input
                type="file"
                accept="image/*"
                class="absolute inset-0 cursor-pointer opacity-0"
                @change="handleFileUpload('front', $event)"
              />
            </div>

            <div
              v-else
              class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
            >
              <img :src="frontUrl" alt="Depan" class="h-32 w-full object-contain bg-white p-1" />
              <div class="flex items-center gap-2 p-2">
                <button
                  type="button"
                  @click="openPerspectiveEditor('front')"
                  class="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300 dark:hover:bg-blue-900/60"
                >
                  <ScanLine class="h-3.5 w-3.5" />
                  Koreksi Perspektif
                </button>
                <button
                  type="button"
                  @click="clearSide('front')"
                  class="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                  title="Hapus"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <!-- Slot Belakang (tampil jika Duplex aktif) -->
          <div v-if="isDuplex" class="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sisi Belakang (Opsional)
            </span>
            <div
              v-if="!backUrl"
              class="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition-colors hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/50"
            >
              <Upload class="mb-1.5 h-6 w-6 text-slate-400" />
              <span class="text-xs font-medium text-slate-600 dark:text-slate-300">
                Upload Foto Sisi Belakang
              </span>
              <input
                type="file"
                accept="image/*"
                class="absolute inset-0 cursor-pointer opacity-0"
                @change="handleFileUpload('back', $event)"
              />
            </div>

            <div
              v-else
              class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
            >
              <img :src="backUrl" alt="Belakang" class="h-32 w-full object-contain bg-white p-1" />
              <div class="flex items-center gap-2 p-2">
                <button
                  type="button"
                  @click="openPerspectiveEditor('back')"
                  class="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300 dark:hover:bg-blue-900/60"
                >
                  <ScanLine class="h-3.5 w-3.5" />
                  Koreksi Perspektif
                </button>
                <button
                  type="button"
                  @click="clearSide('back')"
                  class="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                  title="Hapus"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Pengaturan Ukuran Kartu & Kertas -->
        <div
          class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Layers class="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Ukuran & Tata Letak</span>
          </h3>

          <!-- Preset Kartu -->
          <div class="space-y-1.5">
            <label class="text-xs font-medium text-slate-500 dark:text-slate-400">Preset Kartu</label>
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
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs text-slate-500 dark:text-slate-400">Lebar (mm)</label>
              <input
                v-model.number="cardWidthMm"
                type="number"
                step="0.1"
                min="20"
                @input="selectedCardPreset = 'custom'"
                class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-500 dark:text-slate-400">Tinggi (mm)</label>
              <input
                v-model.number="cardHeightMm"
                type="number"
                step="0.1"
                min="20"
                @input="selectedCardPreset = 'custom'"
                class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <!-- Kertas & Orientasi -->
          <div class="flex items-end gap-2">
            <div class="flex-1">
              <label class="mb-1 block text-xs text-slate-500 dark:text-slate-400">Kertas Cetak</label>
              <select
                v-model="selectedPaperId"
                class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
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

          <!-- Jumlah Cetak, Margin, Gap -->
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="mb-1 block text-xs text-slate-500 dark:text-slate-400">Jumlah</label>
              <input
                v-model.number="copyCount"
                type="number"
                min="1"
                :max="gridLayout.maxPerSheet"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-500 dark:text-slate-400">Margin</label>
              <input
                v-model.number="marginMm"
                type="number"
                min="0"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-500 dark:text-slate-400">Jarak (Gap)</label>
              <input
                v-model.number="gapMm"
                type="number"
                min="0"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <p class="text-[11px] text-slate-500 dark:text-slate-400">
            Kapasitas kertas: <strong>{{ gridLayout.maxPerSheet }} kartu</strong> ({{ gridLayout.cols }} kolom × {{ gridLayout.rows }} baris).
          </p>

          <label class="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input v-model="showCropMarks" type="checkbox" class="rounded border-slate-300 text-blue-600" />
            <span>Tampilkan tanda potong (crop marks)</span>
          </label>
        </div>
      </div>

      <!-- PANEL KANAN: Pratinjau Lembar Kertas N-Up Duplex -->
      <div class="space-y-3 lg:col-span-8">
        <!-- Tab Depan / Belakang -->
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
            <!-- Grid Slot Kartu -->
            <div
              v-for="slot in previewSide === 'front' ? cardSlots.front : cardSlots.back"
              :key="`${previewSide}-${slot.index}`"
              class="absolute overflow-hidden border border-dashed border-slate-300"
              :style="{
                left: `${(slot.x / paperSize.w) * 100}%`,
                top: `${(slot.y / paperSize.h) * 100}%`,
                width: `${(slot.w / paperSize.w) * 100}%`,
                height: `${(slot.h / paperSize.h) * 100}%`,
              }"
            >
              <img
                v-if="previewSide === 'front' && frontUrl"
                :src="frontUrl"
                alt="Kartu Depan"
                class="h-full w-full object-fill"
              />
              <img
                v-else-if="previewSide === 'back' && backUrl"
                :src="backUrl"
                alt="Kartu Belakang"
                class="h-full w-full object-fill"
              />
              <div
                v-else
                class="flex h-full w-full items-center justify-center bg-slate-50 text-[10px] text-slate-400"
              >
                {{ previewSide === 'front' ? `Depan #${slot.index + 1}` : `Belakang #${slot.index + 1}` }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Koreksi Perspektif -->
    <PerspectiveEditor
      v-if="editingSide"
      :image-src="editingSide === 'front' ? frontRaw : backRaw"
      :card-width-mm="cardWidthMm"
      :card-height-mm="cardHeightMm"
      :title="editingSide === 'front' ? 'Koreksi Perspektif - Sisi Depan' : 'Koreksi Perspektif - Sisi Belakang'"
      @apply="onApplyPerspective"
      @cancel="editingSide = null"
    />
  </div>
</template>