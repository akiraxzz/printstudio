<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  Upload,
  Calculator,
  Printer,
  FileText,
  Trash2,
  Loader2,
  Settings2,
  RotateCcw,
} from 'lucide-vue-next'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

const STORAGE_KEY = 'print_studio_pdf_pricing_v1'

const defaultPricing = {
  bw: 500,
  colorLight: 1000,
  colorFull: 2000,
  colorThresholdPct: 0.4, // minimal % piksel berwarna agar dianggap berwarna
  fullCoverageThresholdPct: 18, // minimal % piksel bertinta/berwarna agar masuk kategori warna penuh
}

const loadPricing = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...defaultPricing, ...parsed }
    }
  } catch {
    // abaikan error localStorage
  }
  return { ...defaultPricing }
}

const pricing = ref(loadPricing())
watch(
  pricing,
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
    } catch {
      // abaikan
    }
  },
  { deep: true }
)

const resetPricing = () => {
  pricing.value = { ...defaultPricing }
}

// State file PDF & hasil analisa
const fileName = ref('')
const pdfBlobUrl = ref('')
const pages = ref([]) // { pageNum, thumbUrl, colorPct, inkPct, detectedCategory, category }
const copies = ref(1)
const showSettings = ref(false)
const isLoading = ref(false)
const loadingText = ref('')
const errorMsg = ref('')

const categoryMeta = {
  bw: {
    label: 'Hitam Putih (B/W)',
    short: 'B/W',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  colorLight: {
    label: 'Warna Teks / Sedang',
    short: 'Warna Sedang',
    badgeClass: 'bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  },
  colorFull: {
    label: 'Warna Penuh / Gambar',
    short: 'Warna Penuh',
    badgeClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  },
}

const formatRupiah = (amount) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0)

// Tentukan kategori berdasarkan hasil analisa piksel
const classifyPage = (colorPct, inkPct) => {
  const cThresh = Math.max(0.05, Number(pricing.value.colorThresholdPct) || 0.4)
  const fThresh = Math.max(5, Number(pricing.value.fullCoverageThresholdPct) || 18)

  if (colorPct < cThresh) {
    return 'bw'
  }
  if (inkPct >= fThresh || colorPct >= fThresh * 0.6) {
    return 'colorFull'
  }
  return 'colorLight'
}

// Analisa piksel halaman di canvas kecil agar cepat
const analyzeCanvasPixels = (ctx, w, h) => {
  const imgData = ctx.getImageData(0, 0, w, h).data
  const totalPixels = w * h
  let colorPixels = 0
  let inkPixels = 0

  for (let i = 0; i < imgData.length; i += 4) {
    const r = imgData[i]
    const g = imgData[i + 1]
    const b = imgData[i + 2]

    // Deteksi piksel bukan putih (tinta / gambar / teks)
    const isInk = r < 240 || g < 240 || b < 240
    if (isInk) {
      inkPixels++
    }

    // Deteksi piksel berwarna (selisih antar channel RGB di atas toleransi agar abu-abu scan tidak salah deteksi)
    const maxC = Math.max(r, g, b)
    const minC = Math.min(r, g, b)
    if (maxC - minC > 22) {
      colorPixels++
    }
  }

  const colorPct = Number(((colorPixels / totalPixels) * 100).toFixed(2))
  const inkPct = Number(((inkPixels / totalPixels) * 100).toFixed(1))
  return { colorPct, inkPct }
}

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

  if (pdfBlobUrl.value) {
    URL.revokeObjectURL(pdfBlobUrl.value)
    pdfBlobUrl.value = ''
  }

  isLoading.value = true
  loadingText.value = `Membaca "${file.name}"...`
  pages.value = []
  fileName.value = file.name
  pdfBlobUrl.value = URL.createObjectURL(file)

  try {
    const buffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise
    const results = []

    for (let i = 1; i <= pdf.numPages; i++) {
      loadingText.value = `Menganalisa halaman ${i} dari ${pdf.numPages}...`
      const page = await pdf.getPage(i)
      const baseViewport = page.getViewport({ scale: 1 })
      // Skala kecil untuk kecepatan analisa (lebar ±280px)
      const scale = Math.min(1, 280 / baseViewport.width)
      const viewport = page.getViewport({ scale })

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.floor(viewport.width))
      canvas.height = Math.max(1, Math.floor(viewport.height))
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport }).promise

      const { colorPct, inkPct } = analyzeCanvasPixels(ctx, canvas.width, canvas.height)
      const detected = classifyPage(colorPct, inkPct)

      results.push({
        pageNum: i,
        thumbUrl: canvas.toDataURL('image/jpeg', 0.8),
        colorPct,
        inkPct,
        detectedCategory: detected,
        category: detected,
      })
    }

    pages.value = results
  } catch (err) {
    errorMsg.value = err?.message || 'Gagal menganalisa file PDF.'
    clearFile()
  } finally {
    isLoading.value = false
    loadingText.value = ''
  }
}

const clearFile = () => {
  pages.value = []
  fileName.value = ''
  errorMsg.value = ''
  if (pdfBlobUrl.value) {
    URL.revokeObjectURL(pdfBlobUrl.value)
    pdfBlobUrl.value = ''
  }
}

// Re-klasifikasi otomatis jika pengguna mengubah ambang batas deteksi
const reclassifyAll = () => {
  pages.value.forEach((p) => {
    const next = classifyPage(p.colorPct, p.inkPct)
    p.detectedCategory = next
    p.category = next
  })
}

const getPriceForCategory = (cat) => {
  if (cat === 'bw') return Number(pricing.value.bw) || 0
  if (cat === 'colorLight') return Number(pricing.value.colorLight) || 0
  if (cat === 'colorFull') return Number(pricing.value.colorFull) || 0
  return 0
}

const summary = computed(() => {
  let bwCount = 0
  let colorLightCount = 0
  let colorFullCount = 0

  for (const p of pages.value) {
    if (p.category === 'bw') bwCount++
    else if (p.category === 'colorLight') colorLightCount++
    else colorFullCount++
  }

  const bwTotal = bwCount * (Number(pricing.value.bw) || 0)
  const colorLightTotal = colorLightCount * (Number(pricing.value.colorLight) || 0)
  const colorFullTotal = colorFullCount * (Number(pricing.value.colorFull) || 0)
  const subtotalPerCopy = bwTotal + colorLightTotal + colorFullTotal
  const qtyCopies = Math.max(1, Number(copies.value) || 1)
  const grandTotal = subtotalPerCopy * qtyCopies

  return {
    bwCount,
    colorLightCount,
    colorFullCount,
    bwTotal,
    colorLightTotal,
    colorFullTotal,
    subtotalPerCopy,
    qtyCopies,
    grandTotal,
  }
})

// Cetak nota / rincian harga via dialog print browser
const printSummary = () => {
  window.print()
}

// Buka file PDF asli di tab baru untuk langsung cetak dokumen
const openOriginalPdfForPrint = () => {
  if (!pdfBlobUrl.value) return
  window.open(pdfBlobUrl.value, '_blank', 'noopener,noreferrer')
}

onBeforeUnmount(() => {
  if (pdfBlobUrl.value) {
    URL.revokeObjectURL(pdfBlobUrl.value)
  }
})
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6">
    <!-- Header Halaman -->
    <div class="flex flex-wrap items-center justify-between gap-4 print:hidden">
      <div>
        <h2 class="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
          <Calculator class="h-6 w-6 text-blue-600" />
          Kalkulator Harga Cetak PDF
        </h2>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Otomatis mendeteksi halaman Hitam Putih, Warna Teks/Sedang, dan Warna Penuh/Gambar lalu menghitung estimasi biaya cetak.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          @click="showSettings = !showSettings"
          class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Settings2 class="h-4 w-4" />
          Atur Tarif
        </button>

        <button
          v-if="pages.length > 0"
          type="button"
          @click="openOriginalPdfForPrint"
          class="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/70 dark:text-blue-300"
        >
          <FileText class="h-4 w-4" />
          Cetak PDF Asli
        </button>

        <button
          v-if="pages.length > 0"
          type="button"
          @click="printSummary"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Printer class="h-4 w-4" />
          Print Out Nota
        </button>
      </div>
    </div>

    <!-- Panel Pengaturan Tarif (Tersimpan di localStorage) -->
    <div
      v-if="showSettings"
      class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4 print:hidden"
    >
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100">
          Pengaturan Tarif & Ambang Deteksi
        </h3>
        <button
          type="button"
          @click="resetPricing"
          class="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          Reset Default
        </button>
      </div>

      <div class="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Tarif B/W (Rp)
          </label>
          <input
            v-model.number="pricing.bw"
            type="number"
            min="0"
            step="100"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Tarif Warna Sedang (Rp)
          </label>
          <input
            v-model.number="pricing.colorLight"
            type="number"
            min="0"
            step="100"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Tarif Warna Penuh (Rp)
          </label>
          <input
            v-model.number="pricing.colorFull"
            type="number"
            min="0"
            step="100"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Ambang Warna (%)
          </label>
          <input
            v-model.number="pricing.colorThresholdPct"
            type="number"
            min="0.1"
            max="10"
            step="0.1"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Ambang Gambar/Penuh (%)
          </label>
          <input
            v-model.number="pricing.fullCoverageThresholdPct"
            type="number"
            min="5"
            max="80"
            step="1"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      <div v-if="pages.length > 0" class="flex justify-end">
        <button
          type="button"
          @click="reclassifyAll"
          class="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
        >
          Terapkan Ulang Deteksi ke Semua Halaman
        </button>
      </div>
    </div>

    <!-- Area Upload PDF -->
    <div
      v-if="pages.length === 0"
      class="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center transition-colors hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900 print:hidden"
    >
      <div
        class="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400"
      >
        <Loader2 v-if="isLoading" class="h-6 w-6 animate-spin" />
        <Upload v-else class="h-6 w-6" />
      </div>
      <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">
        {{ isLoading ? loadingText : 'Klik atau seret 1 file PDF ke sini untuk menghitung biaya cetak' }}
      </p>
      <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Setiap halaman akan dipindai otomatis (Hitam Putih / Warna Sedang / Warna Penuh)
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
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300 print:hidden"
    >
      {{ errorMsg }}
    </div>

    <!-- Ringkasan Harga (Juga tampil rapi saat Print Out) -->
    <div
      v-if="pages.length > 0"
      class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 print:border-slate-300 print:shadow-none"
    >
      <div class="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Rincian Estimasi Biaya Cetak
          </p>
          <h3 class="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
            {{ fileName }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Total {{ pages.length }} halaman • {{ summary.qtyCopies }} rangkap
          </p>
        </div>

        <div class="flex items-center gap-3 print:hidden">
          <div class="flex items-center gap-1.5">
            <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Rangkap:</label>
            <input
              v-model.number="copies"
              type="number"
              min="1"
              max="500"
              class="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            @click="clearFile"
            class="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
          >
            <Trash2 class="h-3.5 w-3.5" />
            Ganti PDF
          </button>
        </div>
      </div>

      <div class="mt-4 overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th class="py-2 pr-4">Kategori</th>
              <th class="py-2 pr-4 text-right">Jml Hal.</th>
              <th class="py-2 pr-4 text-right">Tarif / Hal.</th>
              <th class="py-2 text-right">Subtotal (1x)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr>
              <td class="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-100">Hitam Putih (B/W)</td>
              <td class="py-2.5 pr-4 text-right">{{ summary.bwCount }}</td>
              <td class="py-2.5 pr-4 text-right">{{ formatRupiah(pricing.bw) }}</td>
              <td class="py-2.5 text-right font-medium">{{ formatRupiah(summary.bwTotal) }}</td>
            </tr>
            <tr>
              <td class="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-100">Warna Teks / Sedang</td>
              <td class="py-2.5 pr-4 text-right">{{ summary.colorLightCount }}</td>
              <td class="py-2.5 pr-4 text-right">{{ formatRupiah(pricing.colorLight) }}</td>
              <td class="py-2.5 text-right font-medium">{{ formatRupiah(summary.colorLightTotal) }}</td>
            </tr>
            <tr>
              <td class="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-100">Warna Penuh / Gambar</td>
              <td class="py-2.5 pr-4 text-right">{{ summary.colorFullCount }}</td>
              <td class="py-2.5 pr-4 text-right">{{ formatRupiah(pricing.colorFull) }}</td>
              <td class="py-2.5 text-right font-medium">{{ formatRupiah(summary.colorFullTotal) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-t-2 border-slate-200 dark:border-slate-700">
              <td colspan="3" class="pt-3 text-right text-sm font-semibold text-slate-600 dark:text-slate-300">
                Total Akhir ({{ summary.qtyCopies }} rangkap)
              </td>
              <td class="pt-3 text-right text-xl font-bold text-blue-600 dark:text-blue-400">
                {{ formatRupiah(summary.grandTotal) }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Daftar Pratinjau & Koreksi Manual per Halaman -->
    <div v-if="pages.length > 0" class="space-y-3 print:hidden">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Detail Deteksi per Halaman (bisa diubah manual)
        </h3>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        <div
          v-for="p in pages"
          :key="p.pageNum"
          class="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between border-b border-slate-100 px-3 py-2 dark:border-slate-800">
            <span class="text-xs font-bold text-slate-700 dark:text-slate-200">
              Hal. {{ p.pageNum }}
            </span>
            <span
              class="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
              :class="categoryMeta[p.category].badgeClass"
            >
              {{ formatRupiah(getPriceForCategory(p.category)) }}
            </span>
          </div>

          <div class="flex h-40 items-center justify-center bg-slate-100 p-2 dark:bg-slate-950">
            <img
              :src="p.thumbUrl"
              :alt="`Halaman ${p.pageNum}`"
              class="max-h-full max-w-full bg-white object-contain shadow-sm"
            />
          </div>

          <div class="space-y-2 p-2.5">
            <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
              <span>Warna: <strong>{{ p.colorPct }}%</strong></span>
              <span>Tinta/Isi: <strong>{{ p.inkPct }}%</strong></span>
            </div>

            <select
              v-model="p.category"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="bw">Hitam Putih (B/W)</option>
              <option value="colorLight">Warna Teks / Sedang</option>
              <option value="colorFull">Warna Penuh / Gambar</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
