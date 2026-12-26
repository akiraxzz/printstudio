<script setup>
import { RouterLink } from 'vue-router'
import {
  Camera,
  Printer,
  ArrowRight,
  FileImage,
  Scissors,
  Sparkles,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  BookOpen,
  Calculator
} from 'lucide-vue-next'

const features = [
  {
    title: 'Editor Pasfoto',
    description: 'Crop, atur zoom/rotasi, panduan wajah, antrean multi-foto, dan susun otomatis di kertas cetak (A4, 4R, F4, dll) dengan ekspor PNG/PDF/DOCX.',
    path: '/pasfoto',
    icon: Camera,
    status: 'ready',
    badge: 'Siap Digunakan',
    accent: 'blue'
  },
  {
    title: 'Cetak Kartu (N-Up Duplex)',
    description: 'Luruskan foto kartu miring dengan koreksi perspektif 4 sudut, lalu susun otomatis bolak-balik (mirror) ke kertas A4, F4, atau A3+ lengkap dengan ekspor PDF.',
    path: '/kartu',
    icon: CreditCard,
    status: 'ready',
    badge: 'Siap Digunakan',
    accent: 'blue'
  },
  {
    title: 'Manajemen Dokumen',
    description: 'Gabung (merge), pisah (split), susun ulang, putar, dan luruskan perspektif file PDF, Word (.docx), maupun gambar menjadi 1 PDF siap cetak.',
    path: '/dokumen',
    icon: FileText,
    status: 'ready',
    badge: 'Siap Digunakan',
    accent: 'blue'
  },
  {
    title: 'Cetak Booklet (Buku Lipat)',
    description: 'Susun ulang halaman PDF secara otomatis (saddle-stitch) agar siap dicetak bolak-balik dan dilipat menjadi buku.',
    path: '/booklet',
    icon: BookOpen,
    status: 'ready',
    badge: 'Siap Digunakan',
    accent: 'blue'
  },
  {
  title: 'Kalkulator Harga PDF',
  description: 'Pindai otomatis halaman B/W, warna sedang, dan warna penuh/gambar dari PDF untuk hitung estimasi harga cetak dan print out nota.',
  path: '/kalkulator',
  icon: Calculator,
  status: 'ready',
  badge: 'Siap Digunakan',
  accent: 'blue'
},
]

const highlights = [
  {
    icon: FileImage,
    label: 'Multi-Format Input',
    text: 'Mendukung JPG, PNG, WebP, dan halaman pertama PDF.'
  },
  {
    icon: Scissors,
    label: 'Tanda Potong Presisi',
    text: 'Crop marks simetris otomatis di tengah celah antar foto.'
  },
  {
    icon: Sparkles,
    label: '100% Client-Side',
    text: 'File pelanggan diproses langsung di browser tanpa upload ke server.'
  }
]
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6">
    <!-- Banner Sambutan -->
    <div
      class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-8"
    >
      <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div class="space-y-2">
          <div
            class="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
          >
            <Printer class="h-3.5 w-3.5" />
            <span>Print Studio Workspace</span>
          </div>
          <h2 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
            Selamat Datang di Print Studio
          </h2>
          <p class="max-w-2xl text-sm text-slate-600 dark:text-slate-400 md:text-base">
            Alat bantu operasional percetakan serba cepat langsung dari browser. Pilih layanan di bawah untuk mulai memproses pesanan pelanggan.
          </p>
        </div>

        <RouterLink
          to="/pasfoto"
          class="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
        >
          <span>Buka Editor Pasfoto</span>
          <ArrowRight class="h-4 w-4" />
        </RouterLink>
      </div>
    </div>

    <!-- Daftar Layanan / Modul -->
    <div class="space-y-3">
      <h3 class="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Daftar Layanan
      </h3>

      <div class="grid gap-4 md:grid-cols-2">
        <component
          :is="item.status === 'ready' ? RouterLink : 'div'"
          v-for="item in features"
          :key="item.title"
          :to="item.status === 'ready' ? item.path : undefined"
          class="group flex flex-col justify-between rounded-2xl border p-5 transition-all"
          :class="
            item.status === 'ready'
              ? 'border-slate-200 bg-white shadow-sm hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700'
              : 'border-dashed border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/40'
          "
        >
          <div class="space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div
                class="flex h-11 w-11 items-center justify-center rounded-xl"
                :class="
                  item.status === 'ready'
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400'
                    : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                "
              >
                <component :is="item.icon" class="h-5 w-5" />
              </div>

              <span
                class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                :class="
                  item.status === 'ready'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                "
              >
                <CheckCircle2 v-if="item.status === 'ready'" class="h-3.5 w-3.5" />
                <Clock v-else class="h-3.5 w-3.5" />
                {{ item.badge }}
              </span>
            </div>

            <div class="space-y-1.5">
              <h4 class="text-lg font-semibold text-slate-900 dark:text-white">
                {{ item.title }}
              </h4>
              <p class="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {{ item.description }}
              </p>
            </div>
          </div>

          <div
            v-if="item.status === 'ready'"
            class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 group-hover:translate-x-0.5 transition-transform dark:text-blue-400"
          >
            <span>Mulai gunakan</span>
            <ArrowRight class="h-4 w-4" />
          </div>
        </component>
      </div>
    </div>

    <!-- Keunggulan Singkat -->
    <div class="grid gap-4 sm:grid-cols-3">
      <div
        v-for="info in highlights"
        :key="info.label"
        class="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          <component :is="info.icon" class="h-4 w-4" />
        </div>
        <div class="space-y-0.5">
          <p class="text-sm font-semibold text-slate-900 dark:text-white">
            {{ info.label }}
          </p>
          <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {{ info.text }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
```[cite: 6]

Silakan salin dan timpa seluruh isi **`src/views/DashboardView.vue`**, lalu coba jalankan `npm run build` di terminal sebelum *push* ke GitHub.
