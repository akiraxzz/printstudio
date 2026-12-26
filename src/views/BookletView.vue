<script setup>
import { ref, computed } from 'vue'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { jsPDF } from 'jspdf'
import {
  Upload,
  BookOpen,
  Download,
  Loader2,
  Trash2,
  Scissors,
  Info,
} from 'lucide-vue-next'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

// State file & halaman hasil render
const fileName = ref('')
const pages = ref([]) // { pageNum, dataUrl, width, height }
const isLoading = ref(false)
const loadingText = ref('')
const errorMsg = ref('')

// Pengaturan Booklet
const paperPresets = [
  { id: 'a4', label: 'A4 Landscape (→ Buku A5)', widthMm: 297, heightMm: 210 },
  { id: 'f4', label: 'F4 Landscape (→ Setengah F4)', widthMm: 330, heightMm: 215 },
  { id: 'a3', label: 'A3 Landscape (→ Buku A4)', widthMm: 420, heightMm: 297 },
]
const selectedPaperId = ref('a4')
const bindingSide = ref('left') // 'left' (Latin) | 'right' (Arab/Yasin/Manga)
const showFoldLine = ref(true)
const marginMm = ref(4)

const activePaper = computed(
  () => paperPresets.find((p) => p.id === selectedPaperId.value) || paperPresets[0]
)

const totalRawPages = computed(() => pages.value.length)
const paddedTotalPages = computed(() =>
  totalRawPages.value === 0 ? 0 : Math.ceil(totalRawPages.value / 4) * 4
)
const blankPagesAdded = computed(() => paddedTotalPages.value - totalRawPages.value)
const totalSheets = computed(() => paddedTotalPages.value / 4)

// Algoritma Saddle-Stitch Imposition
// Menghasilkan array lembar: { sheetNumber, front: { left, right }, back: { left, right } }
const bookletSheets = computed(() => {
  if (paddedTotalPages.value === 0) return []

  const N = paddedTotalPages.value
  const getPage = (num) => pages.value[num - 1] || null
  const sheets = []

  for (let i = 0; i < N / 4; i++) {
    const outerLeft = N - 2 * i
    const outerRight = 1 + 2 * i
    const innerLeft = 2 + 2 * i
    const innerRight = N - 1 - 2 * i

    if (bindingSide.value === 'left') {
      sheets.push({
        sheetNumber: i + 1,
        front: { left: getPage(outerLeft), leftNum: outerLeft, right: getPage(outerRight), rightNum: outerRight },
        back: { left: getPage(innerLeft), leftNum: innerLeft, right: getPage(innerRight), rightNum: innerRight },
      })
    } else {
      // Jilid kanan (Arab / Yasin / Manga): posisi kiri & kanan dibalik
      sheets.push({
        sheetNumber: i + 1,
        front: { left: getPage(outerRight), leftNum: outerRight, right: getPage(outerLeft), rightNum: outerLeft },
        back: { left: getPage(innerRight), leftNum: innerRight, right: getPage(innerLeft), rightNum: innerLeft },
      })
    }
  }

  return sheets
})

// Upload & render file PDF
const handleFileUpload = async (event) => {
  const file = event.target.files?.[0]
  if (!file) return
  event.target.value = ''

  errorMsg.value = ''
  const lower = file.name.toLowerCase()
  if (file.type !== 'application/pdf' && !lower.endsWith('.pdf')) {
    errorMsg.value = 'Harap unggah file berformat PDF.'
    return
  }

  isLoading.value = true
  loadingText.value = `Membaca "${file.name}"...`
  pages.value = []
  fileName.value = file.name

  try {
    const buffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise
    const rendered = []

    for (let i = 1; i <= pdf.numPages; i++) {
      loadingText.value = `Merender halaman ${i} dari ${pdf.numPages}...`
      const page = await pdf.getPage(i)
      const viewport = page.getViewport({ scale: 2.0 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport }).promise

      rendered.push({
        pageNum: i,
        dataUrl: canvas.toDataURL('image/png'),
        width: canvas.width,
        height: canvas.height,
      })
    }

    pages.value = rendered
  } catch (err) {
    errorMsg.value = err?.message || 'Gagal membaca file PDF.'
    fileName.value = ''
  } finally {
    isLoading.value = false
    loadingText.value = ''
  }
}

const clearFile = () => {
  pages.value = []
  fileName.value = ''
  errorMsg.value = ''
}

// Helper gambar 1 sisi lembar (kiri + kanan) ke halaman jsPDF aktif
const drawSpreadToPdf = (doc, spread, sheetW, sheetH, margin) => {
  const halfW = sheetW / 2
  const availW = Math.max(10, halfW - margin * 2)
  const availH = Math.max(10, sheetH - margin * 2)

  // Slot Kiri
  if (spread.left) {
    const scale = Math.min(availW / spread.left.width, availH / spread.left.height)
    const drawW = spread.left.width * scale
    const drawH = spread.left.height * scale
    const x = (halfW - drawW) / 2
    const y = (sheetH - drawH) / 2
    doc.addImage(spread.left.dataUrl, 'PNG', x, y, drawW, drawH)
  }

  // Slot Kanan
  if (spread.right) {
    const scale = Math.min(availW / spread.right.width, availH / spread.right.height)
    const drawW = spread.right.width * scale
    const drawH = spread.right.height * scale
    const x = halfW + (halfW - drawW) / 2
    const y = (sheetH - drawH) / 2
    doc.addImage(spread.right.dataUrl, 'PNG', x, y, drawW, drawH)
  }

  // Garis lipat tengah (putus-putus halus)
  if (showFoldLine.value) {
    doc.saveGraphicsState()
    doc.setDrawColor(148, 163, 184)
    doc.setLineWidth(0.25)
    doc.setLineDashPattern([2, 2], 0)
    doc.line(halfW, 0, halfW, sheetH)
    doc.restoreGraphicsState()
  }
}

// Ekspor PDF Booklet siap cetak duplex
const exportBookletPdf = async () => {
  if (!bookletSheets.value.length) return
  isLoading.value = true
  loadingText.value = 'Menyusun PDF Booklet...'
  errorMsg.value = ''

  try {
    const sheetW = activePaper.value.widthMm
    const sheetH = activePaper.value.heightMm
    const margin = Math.max(0, Math.min(20, Number(marginMm.value) || 0))

    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [sheetW, sheetH],
    })

    let isFirstPage = true
    for (const sheet of bookletSheets.value) {
      // Sisi Depan
      if (!isFirstPage) {
        doc.addPage([sheetW, sheetH], 'landscape')
      }
      isFirstPage = false
      drawSpreadToPdf(doc, sheet.front, sheetW, sheetH, margin)

      // Sisi Belakang
      doc.addPage([sheetW, sheetH], 'landscape')
      drawSpreadToPdf(doc, sheet.back, sheetW, sheetH, margin)
    }

    const baseName = fileName.value ? fileName.value.replace(/\.pdf$/i, '') : 'dokumen'
    doc.save(`booklet-${baseName}-${activePaper.value.id}.pdf`)
  } catch (err) {
    errorMsg.value = err?.message || 'Gagal mengekspor PDF Booklet.'
  } finally {
    isLoading.value = false
    loadingText.value = ''
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6">
    <!-- Header Halaman -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 class="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
          <BookOpen class="h-6 w-6 text-blue-600" />
          Cetak Booklet (Buku Lipat)
        </h2>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Susun ulang urutan halaman PDF secara otomatis (*saddle-stitch*) agar siap dicetak bolak-balik dan dilipat menjadi buku.
        </p>
      </div>

      <button
        type="button"
        :disabled="!bookletSheets.length || isLoading"
        @click="exportBookletPdf"
        class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download class="h-4 w-4" />
        <span>Unduh PDF Booklet</span>
      </button>
    </div>

    <!-- Area Upload PDF -->
    <div
      v-if="pages.length === 0"
      class="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center transition-colors hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900"
    >
      <div
        class="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400"
      >
        <Loader2 v-if="isLoading" class="h-6 w-6 animate-spin" />
        <Upload v-else class="h-6 w-6" />
      </div>
      <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">
        {{ isLoading ? loadingText : 'Klik atau seret 1 file PDF ke sini' }}
      </p>
      <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Otomatis membulatkan jumlah halaman ke kelipatan 4
      </p>
      <input
        type="file"
        accept="application/pdf,.pdf"
        :disabled="isLoading"
        class="absolute inset-0 cursor-pointer opacity-0"
        @change="handleFileUpload"
      />
    </div>

    <!-- Pesan Error -->
    <div
      v-if="errorMsg"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
    >
      {{ errorMsg }}
    </div>

    <!-- Panel Pengaturan & Ringkasan -->
    <div
      v-if="pages.length > 0"
      class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div class="min-w-0">
          <p class="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
            {{ fileName }}
          </p>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {{ totalRawPages }} hal. asli
            <span v-if="blankPagesAdded > 0">
              + {{ blankPagesAdded }} hal. kosong otomatis
            </span>
            = <strong>{{ paddedTotalPages }} hal.</strong> ({{ totalSheets }} lembar bolak-balik)
          </p>
        </div>

        <button
          type="button"
          @click="clearFile"
          class="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/50"
        >
          <Trash2 class="h-3.5 w-3.5" />
          Ganti PDF
        </button>
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Ukuran Kertas Cetak
          </label>
          <select
            v-model="selectedPaperId"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option v-for="paper in paperPresets" :key="paper.id" :value="paper.id">
              {{ paper.label }}
            </option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Arah Jilid
          </label>
          <select
            v-model="bindingSide"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="left">Jilid Kiri (Standar Latin)</option>
            <option value="right">Jilid Kanan (Arab / Yasin / Manga)</option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Margin Tiap Halaman (mm)
          </label>
          <input
            v-model.number="marginMm"
            type="number"
            min="0"
            max="20"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <label class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
          <input
            v-model="showFoldLine"
            type="checkbox"
            class="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          <Scissors class="h-3.5 w-3.5 text-slate-500" />
          <span>Garis lipat tengah</span>
        </label>
      </div>

      <div class="flex items-start gap-2 rounded-xl bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
        <Info class="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Saat mencetak PDF hasil ekspor, pilih mode <strong>Landscape</strong>, <strong>Actual Size / 100%</strong>, dan aktifkan cetak <strong>Bolak-Balik (Flip on short edge)</strong>.
        </p>
      </div>
    </div>

    <!-- Pratinjau Susunan Lembar -->
    <div v-if="bookletSheets.length > 0" class="space-y-4">
      <div
        v-for="sheet in bookletSheets"
        :key="sheet.sheetNumber"
        class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 class="mb-3 text-sm font-bold text-slate-800 dark:text-slate-100">
          Lembar {{ sheet.sheetNumber }}
        </h3>

        <div class="grid gap-4 md:grid-cols-2">
          <!-- Sisi Depan -->
          <div class="space-y-1.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Sisi Depan (Hal. {{ sheet.front.leftNum }} | Hal. {{ sheet.front.rightNum }})
            </p>
            <div class="relative grid grid-cols-2 gap-0 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm aspect-[297/210]">
              <div class="flex items-center justify-center p-2">
                <img
                  v-if="sheet.front.left"
                  :src="sheet.front.left.dataUrl"
                  :alt="`Halaman ${sheet.front.leftNum}`"
                  class="max-h-full max-w-full object-contain"
                />
                <span v-else class="text-[11px] italic text-slate-300">Kosong</span>
              </div>
              <div class="flex items-center justify-center p-2">
                <img
                  v-if="sheet.front.right"
                  :src="sheet.front.right.dataUrl"
                  :alt="`Halaman ${sheet.front.rightNum}`"
                  class="max-h-full max-w-full object-contain"
                />
                <span v-else class="text-[11px] italic text-slate-300">Kosong</span>
              </div>
              <div
                v-if="showFoldLine"
                class="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-slate-400"
              />
            </div>
          </div>

          <!-- Sisi Belakang -->
          <div class="space-y-1.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Sisi Belakang (Hal. {{ sheet.back.leftNum }} | Hal. {{ sheet.back.rightNum }})
            </p>
            <div class="relative grid grid-cols-2 gap-0 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm aspect-[297/210]">
              <div class="flex items-center justify-center p-2">
                <img
                  v-if="sheet.back.left"
                  :src="sheet.back.left.dataUrl"
                  :alt="`Halaman ${sheet.back.leftNum}`"
                  class="max-h-full max-w-full object-contain"
                />
                <span v-else class="text-[11px] italic text-slate-300">Kosong</span>
              </div>
              <div class="flex items-center justify-center p-2">
                <img
                  v-if="sheet.back.right"
                  :src="sheet.back.right.dataUrl"
                  :alt="`Halaman ${sheet.back.rightNum}`"
                  class="max-h-full max-w-full object-contain"
                />
                <span v-else class="text-[11px] italic text-slate-300">Kosong</span>
              </div>
              <div
                v-if="showFoldLine"
                class="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-slate-400"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
