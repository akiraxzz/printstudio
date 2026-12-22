<script setup>
import { ref, computed } from 'vue'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import mammoth from 'mammoth'
import { jsPDF } from 'jspdf'
import {
  Upload,
  FileText,
  Trash2,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  ScanLine,
  Download,
  CheckSquare,
  Square,
  Loader2,
  Layers,
  GripVertical,
  ArrowUpDown,
  Hash,
  Plus,
} from 'lucide-vue-next'
import PerspectiveEditor from '../components/PerspectiveEditor.vue'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

// Daftar halaman dokumen: { id, sourceName, type, dataUrl, rawUrl, width, height, rotation, selected }
const pages = ref([])
const isLoading = ref(false)
const loadingText = ref('')
const errorMsg = ref('')

// Pengaturan ekspor PDF
const exportPaper = ref('a4') // 'a4' | 'f4' | 'auto'
const exportMarginMm = ref(6)

// State fitur Penomoran Halaman
const enablePageNumbers = ref(false)
let nextRuleId = 1
const numberingRules = ref([
  {
    id: nextRuleId++,
    from: 1,
    to: 10,
    startNum: 1,
    format: 'arabic', // 'arabic' | 'roman-lower' | 'roman-upper'
    posV: 'bottom', // 'top' | 'bottom'
    posH: 'center', // 'left' | 'center' | 'right'
    font: 'times', // 'times' | 'helvetica' | 'courier'
    fontSize: 11,
    marginMm: 10,
  },
])

// State modal koreksi perspektif
const editingPageId = ref(null)

// State Drag and Drop
const draggedIndex = ref(null)
const dragOverIndex = ref(null)

let nextId = 1
const makeId = () => `doc-page-${nextId++}`

const selectedPages = computed(() => pages.value.filter((p) => p.selected))
const allSelected = computed(
  () => pages.value.length > 0 && pages.value.every((p) => p.selected)
)

const editingPage = computed(() =>
  pages.value.find((p) => p.id === editingPageId.value) || null
)

// Helper: konversi angka ke Romawi
const toRoman = (num, isUpper = false) => {
  const n = Math.max(1, Math.floor(num))
  const map = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ]
  let remaining = n
  let out = ''
  for (const [val, sym] of map) {
    while (remaining >= val) {
      out += sym
      remaining -= val
    }
  }
  return isUpper ? out.toUpperCase() : out
}

const formatPageNumber = (num, format) => {
  if (format === 'roman-lower') return toRoman(num, false)
  if (format === 'roman-upper') return toRoman(num, true)
  return String(num)
}

// Cari aturan penomoran yang berlaku untuk urutan halaman ke-N (1-based)
const getNumberInfoForPage = (oneBasedIndex) => {
  if (!enablePageNumbers.value) return null
  for (const rule of numberingRules.value) {
    const from = Math.max(1, Number(rule.from) || 1)
    const to = Math.max(from, Number(rule.to) || from)
    if (oneBasedIndex >= from && oneBasedIndex <= to) {
      const startNum = Math.max(1, Number(rule.startNum) || 1)
      const actualNum = startNum + (oneBasedIndex - from)
      return {
        text: formatPageNumber(actualNum, rule.format),
        posV: rule.posV,
        posH: rule.posH,
        font: rule.font,
        fontSize: Math.max(6, Math.min(36, Number(rule.fontSize) || 11)),
        marginMm: Math.max(2, Math.min(40, Number(rule.marginMm) || 10)),
      }
    }
  }
  return null
}

// Map preview nomor halaman untuk kartu thumbnail (berdasarkan halaman yang dicentang)
const previewNumberMap = computed(() => {
  const map = new Map()
  if (!enablePageNumbers.value) return map
  let seq = 1
  for (const p of pages.value) {
    if (!p.selected) continue
    const info = getNumberInfoForPage(seq)
    if (info) map.set(p.id, info)
    seq++
  }
  return map
})

const addNumberingRule = () => {
  const lastRule = numberingRules.value[numberingRules.value.length - 1]
  const nextFrom = lastRule ? (Number(lastRule.to) || 0) + 1 : 1
  const total = Math.max(nextFrom, selectedPages.value.length || pages.value.length || nextFrom)
  numberingRules.value.push({
    id: nextRuleId++,
    from: nextFrom,
    to: total,
    startNum: 1,
    format: 'arabic',
    posV: 'bottom',
    posH: 'center',
    font: 'times',
    fontSize: 11,
    marginMm: 10,
  })
}

const removeNumberingRule = (id) => {
  numberingRules.value = numberingRules.value.filter((r) => r.id !== id)
}

// Helper: baca ukuran gambar dari dataUrl
const loadImageMeta = (dataUrl) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, img })
    img.onerror = reject
    img.src = dataUrl
  })

// Render file PDF -> array halaman gambar
const processPdfFile = async (file) => {
  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise

  for (let i = 1; i <= pdf.numPages; i++) {
    loadingText.value = `Merender PDF "${file.name}" (${i}/${pdf.numPages})...`
    const page = await pdf.getPage(i)
    const viewport = page.getViewport({ scale: 2.0 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: ctx, viewport }).promise

    const dataUrl = canvas.toDataURL('image/png')
    pages.value.push({
      id: makeId(),
      sourceName: `${file.name} (Hal. ${i})`,
      type: 'pdf',
      dataUrl,
      rawUrl: dataUrl,
      width: canvas.width,
      height: canvas.height,
      rotation: 0,
      selected: true,
    })
  }
}

// Render file Gambar -> 1 halaman
const processImageFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        const dataUrl = e.target.result
        const { width, height } = await loadImageMeta(dataUrl)
        pages.value.push({
          id: makeId(),
          sourceName: file.name,
          type: 'image',
          dataUrl,
          rawUrl: dataUrl,
          width,
          height,
          rotation: 0,
          selected: true,
        })
        resolve()
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })

// Ekstrak teks & format dasar Word (.docx) -> render menjadi halaman kanvas A4
const processDocxFile = async (file) => {
  loadingText.value = `Membaca dokumen Word "${file.name}"...`
  const buffer = await file.arrayBuffer()
  const result = await mammoth.extractRawText({ arrayBuffer: buffer })
  const text = result.value || ''

  const canvasW = 1240
  const canvasH = 1754
  const padX = 90
  const padY = 95
  const lineHeight = 34
  const maxWidth = canvasW - padX * 2
  const maxLines = Math.floor((canvasH - padY * 2) / lineHeight)

  const tempCanvas = document.createElement('canvas')
  const tempCtx = tempCanvas.getContext('2d')
  tempCtx.font = '22px Arial, sans-serif'

  const allLines = []
  const paragraphs = text.split(/\r?\n/)

  for (const para of paragraphs) {
    if (!para.trim()) {
      allLines.push('')
      continue
    }
    const words = para.split(/\s+/)
    let line = ''
    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word
      if (tempCtx.measureText(testLine).width > maxWidth && line) {
        allLines.push(line)
        line = word
      } else {
        line = testLine
      }
    }
    if (line) allLines.push(line)
  }

  if (allLines.length === 0) allLines.push('(Dokumen kosong)')

  const totalPages = Math.ceil(allLines.length / maxLines)
  for (let p = 0; p < totalPages; p++) {
    const canvas = document.createElement('canvas')
    canvas.width = canvasW
    canvas.height = canvasH
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvasW, canvasH)
    ctx.fillStyle = '#0f172a'
    ctx.font = '22px Arial, sans-serif'

    const slice = allLines.slice(p * maxLines, (p + 1) * maxLines)
    slice.forEach((line, idx) => {
      ctx.fillText(line, padX, padY + idx * lineHeight)
    })

    const dataUrl = canvas.toDataURL('image/png')
    pages.value.push({
      id: makeId(),
      sourceName: `${file.name} (Hal. ${p + 1})`,
      type: 'docx',
      dataUrl,
      rawUrl: dataUrl,
      width: canvasW,
      height: canvasH,
      rotation: 0,
      selected: true,
    })
  }
}

const handleFileUpload = async (event) => {
  const files = Array.from(event.target.files || [])
  if (!files.length) return
  event.target.value = ''

  errorMsg.value = ''
  isLoading.value = true

  try {
    for (const file of files) {
      const lower = file.name.toLowerCase()
      if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
        await processPdfFile(file)
      } else if (
        lower.endsWith('.docx') ||
        file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        await processDocxFile(file)
      } else if (file.type.startsWith('image/')) {
        loadingText.value = `Memuat gambar "${file.name}"...`
        await processImageFile(file)
      } else {
        errorMsg.value = `Format file "${file.name}" belum didukung. Gunakan PDF, DOCX, atau Gambar.`
      }
    }
  } catch (err) {
    errorMsg.value = err?.message || 'Gagal membaca salah satu file dokumen.'
  } finally {
    isLoading.value = false
    loadingText.value = ''
  }
}

// Organize actions
const movePage = (index, direction) => {
  const target = index + direction
  if (target < 0 || target >= pages.value.length) return
  const arr = [...pages.value]
  ;[arr[index], arr[target]] = [arr[target], arr[index]]
  pages.value = arr
}

// Reverse urutan seluruh halaman (belakang jadi depan)
const reversePages = () => {
  if (pages.value.length < 2) return
  pages.value = [...pages.value].reverse()
}

// Drag & Drop handlers
const onDragStart = (index, event) => {
  draggedIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

const onDragOver = (index) => {
  if (dragOverIndex.value !== index) {
    dragOverIndex.value = index
  }
}

const onDrop = (targetIndex, event) => {
  const fromData = event?.dataTransfer?.getData('text/plain')
  const fromIndex =
    draggedIndex.value !== null
      ? draggedIndex.value
      : fromData !== undefined && fromData !== ''
        ? Number(fromData)
        : null

  if (fromIndex === null || Number.isNaN(fromIndex) || fromIndex === targetIndex) {
    draggedIndex.value = null
    dragOverIndex.value = null
    return
  }

  const updated = [...pages.value]
  const [movedPage] = updated.splice(fromIndex, 1)
  updated.splice(targetIndex, 0, movedPage)
  pages.value = updated

  draggedIndex.value = null
  dragOverIndex.value = null
}

const onDragEnd = () => {
  draggedIndex.value = null
  dragOverIndex.value = null
}

const rotatePage = (index) => {
  pages.value[index].rotation = (pages.value[index].rotation + 90) % 360
}

const removePage = (index) => {
  pages.value.splice(index, 1)
}

const toggleSelectAll = () => {
  const nextState = !allSelected.value
  pages.value.forEach((p) => {
    p.selected = nextState
  })
}

const clearAllPages = () => {
  pages.value = []
  errorMsg.value = ''
}

// Koreksi perspektif halaman
const openPerspective = (pageId) => {
  editingPageId.value = pageId
}

const onApplyPerspective = async (warpedDataUrl) => {
  const page = pages.value.find((p) => p.id === editingPageId.value)
  if (page) {
    const { width, height } = await loadImageMeta(warpedDataUrl)
    page.dataUrl = warpedDataUrl
    page.width = width
    page.height = height
    page.rotation = 0
  }
  editingPageId.value = null
}

// Helper: putar gambar pada canvas sebelum dimasukkan ke PDF
const getRotatedCanvasDataUrl = async (page) => {
  const { img, width, height } = await loadImageMeta(page.dataUrl)
  if (page.rotation === 0) {
    return { dataUrl: page.dataUrl, w: width, h: height }
  }
  const rad = (page.rotation * Math.PI) / 180
  const isSideways = page.rotation === 90 || page.rotation === 270
  const canvas = document.createElement('canvas')
  canvas.width = isSideways ? height : width
  canvas.height = isSideways ? width : height
  const ctx = canvas.getContext('2d')
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate(rad)
  ctx.drawImage(img, -width / 2, -height / 2)
  return {
    dataUrl: canvas.toDataURL('image/png'),
    w: canvas.width,
    h: canvas.height,
  }
}

// Helper class posisi badge preview nomor halaman di thumbnail
const getPreviewBadgeClass = (info) => {
  const v = info.posV === 'top' ? 'top-2' : 'bottom-2'
  const h =
    info.posH === 'left'
      ? 'left-2'
      : info.posH === 'right'
        ? 'right-2'
        : 'left-1/2 -translate-x-1/2'
  return `${v} ${h}`
}

// Ekspor PDF gabungan dari halaman yang dicentang (+ nomor halaman jika aktif)
const exportPdf = async () => {
  if (!selectedPages.value.length) return
  isLoading.value = true
  loadingText.value = 'Menyusun file PDF...'
  errorMsg.value = ''

  try {
    let doc = null

    for (let i = 0; i < selectedPages.value.length; i++) {
      const p = selectedPages.value[i]
      const { dataUrl, w: imgW, h: imgH } = await getRotatedCanvasDataUrl(p)
      const isLand = imgW > imgH

      let pageW = 210
      let pageH = 297

      if (exportPaper.value === 'a4') {
        pageW = isLand ? 297 : 210
        pageH = isLand ? 210 : 297
      } else if (exportPaper.value === 'f4') {
        pageW = isLand ? 330 : 215
        pageH = isLand ? 215 : 330
      } else {
        const mmPerPx = 25.4 / 150
        pageW = Math.max(50, imgW * mmPerPx)
        pageH = Math.max(50, imgH * mmPerPx)
      }

      if (!doc) {
        doc = new jsPDF({
          orientation: pageW > pageH ? 'landscape' : 'portrait',
          unit: 'mm',
          format: [pageW, pageH],
        })
      } else {
        doc.addPage([pageW, pageH], pageW > pageH ? 'landscape' : 'portrait')
      }

      const margin = exportPaper.value === 'auto' ? 0 : Math.max(0, Number(exportMarginMm.value) || 0)
      const availW = pageW - margin * 2
      const availH = pageH - margin * 2
      const scale = Math.min(availW / imgW, availH / imgH)
      const drawW = imgW * scale
      const drawH = imgH * scale
      const x = (pageW - drawW) / 2
      const y = (pageH - drawH) / 2

      doc.addImage(dataUrl, 'PNG', x, y, drawW, drawH)

      // Gambar nomor halaman sesuai aturan yang cocok
      const numInfo = getNumberInfoForPage(i + 1)
      if (numInfo) {
        doc.setFont(numInfo.font, 'normal')
        doc.setFontSize(numInfo.fontSize)
        doc.setTextColor(15, 23, 42)

        const sidePad = Math.max(10, numInfo.marginMm)
        const textX =
          numInfo.posH === 'left'
            ? sidePad
            : numInfo.posH === 'right'
              ? pageW - sidePad
              : pageW / 2
        const textY =
          numInfo.posV === 'top' ? numInfo.marginMm : pageH - numInfo.marginMm

        doc.text(numInfo.text, textX, textY, {
          align: numInfo.posH,
          baseline: numInfo.posV === 'top' ? 'top' : 'bottom',
        })
      }
    }

    const label = selectedPages.value.length === pages.value.length ? 'merged' : 'split'
    doc.save(`dokumen-${label}-${selectedPages.value.length}-hal.pdf`)
  } catch (err) {
    errorMsg.value = err?.message || 'Gagal mengekspor PDF.'
  } finally {
    isLoading.value = false
    loadingText.value = ''
  }
}
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-6">
    <!-- Header Halaman -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 class="text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
          Manajemen Dokumen
        </h2>
        <p class="text-sm text-slate-600 dark:text-slate-400">
          Gabung (merge), pisah (split), balik urutan (reverse), beri nomor halaman kustom, putar, dan luruskan perspektif file PDF, Word (.docx), maupun gambar.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select
          v-model="exportPaper"
          class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="a4">Ukuran Kertas: A4</option>
          <option value="f4">Ukuran Kertas: F4</option>
          <option value="auto">Ukuran Asli (Auto)</option>
        </select>

        <button
          type="button"
          :disabled="!selectedPages.length || isLoading"
          @click="exportPdf"
          class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download class="h-4 w-4" />
          <span>Ekspor PDF ({{ selectedPages.length }})</span>
        </button>
      </div>
    </div>

    <!-- Area Upload Multi-Format -->
    <div
      class="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center transition-colors hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900"
    >
      <div
        class="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400"
      >
        <Loader2 v-if="isLoading" class="h-6 w-6 animate-spin" />
        <Upload v-else class="h-6 w-6" />
      </div>
      <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">
        {{ isLoading ? loadingText : 'Klik atau seret file ke sini untuk menambahkan halaman' }}
      </p>
      <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Mendukung banyak file sekaligus: PDF, Word (.docx), JPG, PNG, WebP
      </p>
      <input
        type="file"
        multiple
        accept=".pdf,.docx,image/*"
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

    <!-- Panel Pengaturan Nomor Halaman Kustom -->
    <div
      v-if="pages.length > 0"
      class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <label class="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <input
            v-model="enablePageNumbers"
            type="checkbox"
            class="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          <Hash class="h-4 w-4 text-blue-600" />
          <span>Aktifkan Penomoran Halaman Kustom (Ekspor PDF)</span>
        </label>

        <button
          v-if="enablePageNumbers"
          type="button"
          @click="addNumberingRule"
          class="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
        >
          <Plus class="h-3.5 w-3.5" />
          Tambah Aturan
        </button>
      </div>

      <div v-if="enablePageNumbers" class="space-y-3">
        <p class="text-[11px] text-slate-500 dark:text-slate-400">
          Atur rentang halaman sesuai urutan halaman yang dicentang saat ekspor (misal: Hal. 1–3 pakai <strong>Romawi Kecil</strong> di bawah tengah, Hal. 4–10 pakai <strong>Angka</strong> di atas kanan). Halaman yang tidak masuk rentang tidak diberi nomor.
        </p>

        <div
          v-for="(rule, rIdx) in numberingRules"
          :key="rule.id"
          class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2 items-end rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50"
        >
          <div>
            <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Dari Hal.</label>
            <input
              v-model.number="rule.from"
              type="number"
              min="1"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Sampai Hal.</label>
            <input
              v-model.number="rule.to"
              type="number"
              min="1"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Mulai Angka</label>
            <input
              v-model.number="rule.startNum"
              type="number"
              min="1"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Format</label>
            <select
              v-model="rule.format"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="arabic">1, 2, 3</option>
              <option value="roman-lower">i, ii, iii</option>
              <option value="roman-upper">I, II, III</option>
            </select>
          </div>

          <div>
            <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Vertikal</label>
            <select
              v-model="rule.posV"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="bottom">Bawah</option>
              <option value="top">Atas</option>
            </select>
          </div>

          <div>
            <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Horizontal</label>
            <select
              v-model="rule.posH"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="left">Kiri</option>
              <option value="center">Tengah</option>
              <option value="right">Kanan</option>
            </select>
          </div>

          <div>
            <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Font</label>
            <select
              v-model="rule.font"
              class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="times">Times</option>
              <option value="helvetica">Helvetica</option>
              <option value="courier">Courier</option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-1.5">
            <div>
              <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">pt</label>
              <input
                v-model.number="rule.fontSize"
                type="number"
                min="6"
                max="36"
                class="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">mm</label>
              <input
                v-model.number="rule.marginMm"
                type="number"
                min="2"
                max="40"
                class="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div class="flex justify-end">
            <button
              type="button"
              :disabled="numberingRules.length === 1 && rIdx === 0"
              @click="removeNumberingRule(rule.id)"
              class="rounded-lg p-1.5 text-red-600 hover:bg-red-100 disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950/60"
              title="Hapus aturan"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Toolbar Organize / Split / Reverse -->
    <div
      v-if="pages.length > 0"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          @click="toggleSelectAll"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <CheckSquare v-if="allSelected" class="h-3.5 w-3.5 text-blue-600" />
          <Square v-else class="h-3.5 w-3.5" />
          {{ allSelected ? 'Batal Pilih Semua' : 'Pilih Semua' }}
        </button>

        <button
          type="button"
          :disabled="pages.length < 2"
          @click="reversePages"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          title="Balik urutan halaman (belakang jadi depan)"
        >
          <ArrowUpDown class="h-3.5 w-3.5 text-blue-600" />
          Balik Urutan (Reverse)
        </button>

        <span class="ml-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Layers class="h-3.5 w-3.5" />
          Total {{ pages.length }} halaman • {{ selectedPages.length }} terpilih
        </span>
      </div>

      <button
        type="button"
        @click="clearAllPages"
        class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
      >
        <Trash2 class="h-3.5 w-3.5" />
        Hapus Semua
      </button>
    </div>

    <!-- Grid Daftar Halaman (Support Drag & Drop) -->
    <div v-if="pages.length > 0" class="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      <div
        v-for="(page, index) in pages"
        :key="page.id"
        draggable="true"
        @dragstart="onDragStart(index, $event)"
        @dragenter.prevent="onDragOver(index)"
        @dragover.prevent="onDragOver(index)"
        @drop.prevent="onDrop(index, $event)"
        @dragend="onDragEnd"
        class="flex cursor-grab flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all active:cursor-grabbing dark:bg-slate-900"
        :class="[
          page.selected
            ? 'border-blue-500 ring-1 ring-blue-500/30 dark:border-blue-500'
            : 'border-slate-200 opacity-75 dark:border-slate-800',
          draggedIndex === index ? 'scale-95 opacity-40' : '',
          dragOverIndex === index && draggedIndex !== index
            ? 'scale-[1.02] border-blue-500 ring-2 ring-blue-500'
            : '',
        ]"
      >
        <!-- Header Kartu Halaman -->
        <div
          class="flex items-center justify-between border-b border-slate-100 px-3 py-2 dark:border-slate-800"
        >
          <div class="flex items-center gap-1.5">
            <GripVertical class="h-3.5 w-3.5 text-slate-400" title="Seret untuk pindah urutan" />
            <label class="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <input
                v-model="page.selected"
                type="checkbox"
                class="rounded border-slate-300 text-blue-600"
              />
              <span>Hal. {{ index + 1 }}</span>
            </label>
          </div>
          <span
            class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          >
            {{ page.type }}
          </span>
        </div>

        <!-- Pratinjau Thumbnail -->
        <div class="relative flex h-48 items-center justify-center overflow-hidden bg-slate-100 p-2 dark:bg-slate-950">
          <img
            :src="page.dataUrl"
            :alt="page.sourceName"
            draggable="false"
            class="pointer-events-none select-none max-h-full max-w-full bg-white object-contain shadow transition-transform duration-200"
            :style="{ transform: `rotate(${page.rotation}deg)` }"
          />

          <!-- Badge Preview Nomor Halaman -->
          <span
            v-if="previewNumberMap.has(page.id)"
            class="pointer-events-none absolute rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow"
            :class="getPreviewBadgeClass(previewNumberMap.get(page.id))"
          >
            {{ previewNumberMap.get(page.id).text }}
          </span>
        </div>

        <!-- Nama File & Tombol Aksi -->
        <div class="space-y-2 p-3">
          <p class="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300" :title="page.sourceName">
            {{ page.sourceName }}
          </p>

          <div class="flex items-center justify-between gap-1">
            <div class="flex items-center gap-1">
              <button
                type="button"
                :disabled="index === 0"
                @click="movePage(index, -1)"
                class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Geser ke kiri / atas"
              >
                <ArrowLeft class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                :disabled="index === pages.length - 1"
                @click="movePage(index, 1)"
                class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Geser ke kanan / bawah"
              >
                <ArrowRight class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                @click="rotatePage(index)"
                class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Putar 90°"
              >
                <RotateCw class="h-3.5 w-3.5" />
              </button>
            </div>

            <div class="flex items-center gap-1">
              <button
                type="button"
                @click="openPerspective(page.id)"
                class="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300 dark:hover:bg-blue-900/60"
                title="Crop & Koreksi Perspektif"
              >
                <ScanLine class="h-3.5 w-3.5" />
                <span>Crop</span>
              </button>
              <button
                type="button"
                @click="removePage(index)"
                class="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                title="Hapus halaman"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!isLoading"
      class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white/60 py-14 text-center dark:border-slate-800 dark:bg-slate-900/40"
    >
      <FileText class="mb-2 h-10 w-10 text-slate-300 dark:text-slate-600" />
      <p class="text-sm font-medium text-slate-500 dark:text-slate-400">
        Belum ada dokumen yang dimuat.
      </p>
    </div>

    <!-- Modal Koreksi Perspektif -->
    <PerspectiveEditor
      v-if="editingPage"
      :image-src="editingPage.rawUrl"
      :card-width-mm="210"
      :card-height-mm="297"
      :title="`Crop & Perspektif - ${editingPage.sourceName}`"
      @apply="onApplyPerspective"
      @cancel="editingPageId = null"
    />
  </div>
</template>