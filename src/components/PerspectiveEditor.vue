<script setup>
import { ref, computed, watch } from 'vue'
import { Check, RotateCcw, X } from 'lucide-vue-next'
import { warpPerspective } from '../utils/perspectiveWarp'

const props = defineProps({
  imageSrc: {
    type: String,
    required: true,
  },
  // Rasio ukuran kartu fisik (misal 85.6 x 53.98 mm untuk KTP)
  cardWidthMm: {
    type: Number,
    default: 85.6,
  },
  cardHeightMm: {
    type: Number,
    default: 53.98,
  },
  title: {
    type: String,
    default: 'Koreksi Perspektif Kartu',
  },
})

const emit = defineEmits(['apply', 'cancel'])

const containerRef = ref(null)
const imgRef = ref(null)
const activePointIndex = ref(null)
const isProcessing = ref(false)
const errorMsg = ref('')

// Koordinat 4 titik dalam persen (0 - 100): [Kiri-Atas, Kanan-Atas, Kanan-Bawah, Kiri-Bawah]
const corners = ref([
  { x: 10, y: 10, label: 'TL' },
  { x: 90, y: 10, label: 'TR' },
  { x: 90, y: 90, label: 'BR' },
  { x: 10, y: 90, label: 'BL' },
])

const resetCorners = () => {
  errorMsg.value = ''
  corners.value = [
    { x: 10, y: 10, label: 'TL' },
    { x: 90, y: 10, label: 'TR' },
    { x: 90, y: 90, label: 'BR' },
    { x: 10, y: 90, label: 'BL' },
  ]
}

watch(
  () => props.imageSrc,
  () => resetCorners()
)

// Format titik poligon untuk SVG overlay
const polygonPoints = computed(() =>
  corners.value.map((p) => `${p.x},${p.y}`).join(' ')
)

const startDrag = (index, event) => {
  event.preventDefault()
  activePointIndex.value = index
  if (event.target?.setPointerCapture) {
    event.target.setPointerCapture(event.pointerId)
  }
}

const onPointerMove = (event) => {
  if (activePointIndex.value === null || !containerRef.value) return

  const rect = containerRef.value.getBoundingClientRect()
  const rawX = ((event.clientX - rect.left) / rect.width) * 100
  const rawY = ((event.clientY - rect.top) / rect.height) * 100

  corners.value[activePointIndex.value].x = Math.min(100, Math.max(0, rawX))
  corners.value[activePointIndex.value].y = Math.min(100, Math.max(0, rawY))
}

const stopDrag = () => {
  activePointIndex.value = null
}

const handleApply = () => {
  if (!imgRef.value) return
  errorMsg.value = ''
  isProcessing.value = true

  // Gunakan setTimeout singkat agar UI sempat menampilkan status memproses
  setTimeout(() => {
    try {
      const img = imgRef.value
      const natW = img.naturalWidth
      const natH = img.naturalHeight

      // Konversi persen -> koordinat piksel asli gambar
      const pixelCorners = corners.value.map((p) => ({
        x: (p.x / 100) * natW,
        y: (p.y / 100) * natH,
      }))

      // Resolusi output 300 DPI berdasarkan ukuran fisik kartu (mm)
      const pxPerMm = 300 / 25.4
      const targetW = Math.round(props.cardWidthMm * pxPerMm)
      const targetH = Math.round(props.cardHeightMm * pxPerMm)

      const warpedDataUrl = warpPerspective(img, pixelCorners, targetW, targetH)
      emit('apply', warpedDataUrl)
    } catch (err) {
      errorMsg.value = err?.message || 'Gagal memproses koreksi perspektif.'
    } finally {
      isProcessing.value = false
    }
  }, 30)
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    @pointermove="onPointerMove"
    @pointerup="stopDrag"
    @pointercancel="stopDrag"
  >
    <div
      class="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
    >
      <!-- Header Modal -->
      <div
        class="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800"
      >
        <div>
          <h3 class="text-base font-semibold text-slate-900 dark:text-white">
            {{ title }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Geser 4 titik biru ke sudut-sudut kartu pada foto agar hasil cetak lurus & presisi ({{ cardWidthMm }} × {{ cardHeightMm }} mm).
          </p>
        </div>
        <button
          @click="emit('cancel')"
          class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Tutup"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Area Kanvas & 4 Titik Sudut -->
      <div class="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
        <div
          ref="containerRef"
          class="relative inline-block max-h-[60vh] select-none touch-none overflow-hidden rounded-lg shadow-md"
        >
          <img
            ref="imgRef"
            :src="imageSrc"
            alt="Foto kartu"
            class="block max-h-[60vh] w-auto max-w-full object-contain pointer-events-none"
            crossorigin="anonymous"
          />

          <!-- Garis poligon penghubung 4 titik -->
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            class="pointer-events-none absolute inset-0 h-full w-full"
          >
            <polygon
              :points="polygonPoints"
              fill="rgba(59, 130, 246, 0.15)"
              stroke="#2563eb"
              stroke-width="0.6"
              stroke-dasharray="2,1"
            />
          </svg>

          <!-- 4 Handle Sudut -->
          <button
            v-for="(pt, idx) in corners"
            :key="pt.label"
            type="button"
            @pointerdown="startDrag(idx, $event)"
            class="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 border-white bg-blue-600 text-[9px] font-bold text-white shadow-lg transition-transform active:scale-110 active:cursor-grabbing"
            :style="{ left: `${pt.x}%`, top: `${pt.y}%` }"
          >
            {{ idx + 1 }}
          </button>
        </div>
      </div>

      <!-- Pesan Error jika titik bertumpuk -->
      <div
        v-if="errorMsg"
        class="border-t border-red-200 bg-red-50 px-5 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
      >
        {{ errorMsg }}
      </div>

      <!-- Footer Tombol Aksi -->
      <div
        class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800"
      >
        <button
          type="button"
          @click="resetCorners"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          Reset Sudut
        </button>

        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="emit('cancel')"
            class="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="button"
            :disabled="isProcessing"
            @click="handleApply"
            class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            <Check class="h-3.5 w-3.5" />
            <span>{{ isProcessing ? 'Memproses...' : 'Terapkan Perspektif' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>