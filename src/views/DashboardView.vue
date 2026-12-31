<script setup>
import { ArrowRight, Sparkles, ShieldCheck, Printer, Layers } from 'lucide-vue-next'
import PrintIllustrations from '../components/PrintIllustrations.vue'

const services = [
  {
    to: '/pasfoto',
    title: 'Editor Pasfoto',
    subtitle: 'Potong & susun multi-foto',
    desc: 'Atur ukuran 2×3 hingga 5×5 cm, ganti warna latar transparan, dan susun otomatis ke kertas A4.',
    badge: 'PNG / PDF / DOCX',
    illustration: 'pasfoto',
    cardBg: 'bg-[#E6F6F5] dark:bg-[#173334]',
    badgeClass: 'bg-white/85 text-[#147a74] dark:bg-[#0f2627] dark:text-[#7CE0D3]',
    accentBar: 'bg-[#1A938C]',
  },
  {
    to: '/kartu',
    title: 'Cetak Kartu Duplex',
    subtitle: 'N-Up KTP & Kartu Nama',
    desc: 'Impor gambar atau PDF, koreksi perspektif 4 titik, dan cerminkan sisi belakang otomatis.',
    badge: 'Mirror Bolak-Balik',
    illustration: 'card',
    cardBg: 'bg-[#FDECEF] dark:bg-[#321F28]',
    badgeClass: 'bg-white/85 text-[#a1445a] dark:bg-[#23151c] dark:text-[#F3B2BE]',
    accentBar: 'bg-[#F3B2BE]',
  },
  {
    to: '/dokumen',
    title: 'Manajemen Dokumen',
    subtitle: 'Gabung, pisah & urutkan',
    desc: 'Satukan file PDF, Word (.docx), dan gambar dengan drag & drop, rotasi, serta crop halaman.',
    badge: 'PDF / DOCX / IMG',
    illustration: 'document',
    cardBg: 'bg-[#FEF5D4] dark:bg-[#312A18]',
    badgeClass: 'bg-white/85 text-[#8a6507] dark:bg-[#241e10] dark:text-[#F6D265]',
    accentBar: 'bg-[#F6D265]',
  },
  {
    to: '/booklet',
    title: 'Cetak Booklet',
    subtitle: 'Buku lipat saddle-stitch',
    desc: 'Susun halaman cetak bolak-balik siap lipat dan staples tengah langsung dari browser.',
    badge: 'Siap Lipat',
    illustration: 'booklet',
    cardBg: 'bg-[#E3F3F8] dark:bg-[#182B36]',
    badgeClass: 'bg-white/85 text-[#1e6078] dark:bg-[#101f28] dark:text-[#8fd3ea]',
    accentBar: 'bg-[#2a86a3]',
  },
]

const highlights = [
  {
    icon: ShieldCheck,
    title: '100% Lokal di Browser',
    detail: 'File pelanggan tidak diunggah ke server mana pun.',
    iconBg: 'bg-[#D7F0F0] text-[#1A938C] dark:bg-[#1b363a] dark:text-[#7CE0D3]',
    status: 'Aman',
    statusClass: 'bg-[#E3F5F2] text-[#147a74] dark:bg-[#173334] dark:text-[#7CE0D3]',
  },
  {
    icon: Printer,
    title: 'Ukuran Fisik Presisi',
    detail: 'Ekspor PDF & Word dalam satuan milimeter (mm) siap cetak.',
    iconBg: 'bg-[#FEF4CE] text-[#9b7108] dark:bg-[#312A18] dark:text-[#F6D265]',
    status: '300 DPI',
    statusClass: 'bg-[#FEF5D4] text-[#8a6507] dark:bg-[#312A18] dark:text-[#F6D265]',
  },
  {
    icon: Layers,
    title: 'Hemat Kertas Otomatis',
    detail: 'Atur margin X/Y, jarak antar item, dan packing multi-ukuran.',
    iconBg: 'bg-[#FCE8ED] text-[#a1445a] dark:bg-[#321F28] dark:text-[#F3B2BE]',
    status: 'Aktif',
    statusClass: 'bg-[#FDECEF] text-[#a1445a] dark:bg-[#321F28] dark:text-[#F3B2BE]',
  },
]
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-6">
    <!-- Baris Judul + Aksi Utama -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF4CE] dark:bg-[#312A18] text-[#8a6507] dark:text-[#F6D265] text-[11px] font-bold mb-2">
          <Sparkles class="w-3.5 h-3.5" />
          <span>Meja Kerja Digital</span>
        </div>
        <h2 class="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--studio-ink)]">
          Selamat Datang di Print Studio
        </h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Pilih layanan cetak di bawah ini untuk langsung menyiapkan file pelanggan.
        </p>
      </div>

      <RouterLink
        to="/pasfoto"
        class="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1A938C] hover:bg-[#147a74] text-white text-sm font-bold shadow-sm transition-colors"
      >
        <span>Buka Editor Pasfoto</span>
        <ArrowRight class="w-4 h-4" />
      </RouterLink>
    </div>

    <!-- Grid 4 Layanan Utama -->
    <section>
      <div class="flex items-center justify-between mb-3.5">
        <h3 class="text-sm font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Layanan Cetak Aktif (4)
        </h3>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <RouterLink
          v-for="item in services"
          :key="item.to"
          :to="item.to"
          :class="[
            'group relative flex flex-col justify-between rounded-3xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border border-transparent hover:border-[#182238]/10 dark:hover:border-white/10',
            item.cardBg,
          ]"
        >
          <div>
            <!-- Badge Format -->
            <div class="flex items-center justify-between gap-2 mb-2">
              <span
                :class="[
                  'inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide',
                  item.badgeClass,
                ]"
              >
                {{ item.badge }}
              </span>
              <span class="w-7 h-7 rounded-full bg-white/80 dark:bg-slate-900/50 text-[#182238] dark:text-white flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                <ArrowRight class="w-3.5 h-3.5" />
              </span>
            </div>

            <!-- Ilustrasi SVG Percetakan -->
            <div class="my-2 flex items-center justify-center">
              <PrintIllustrations
                :name="item.illustration"
                class="w-36 h-28 transition-transform duration-200 group-hover:scale-105"
              />
            </div>

            <!-- Judul & Deskripsi -->
            <h4 class="text-base font-extrabold text-[var(--studio-ink)] leading-snug">
              {{ item.title }}
            </h4>
            <p class="text-[11px] font-semibold text-[#1A938C] dark:text-[#7CE0D3] mt-0.5">
              {{ item.subtitle }}
            </p>
            <p class="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {{ item.desc }}
            </p>
          </div>

          <div :class="['mt-4 h-1 w-10 rounded-full', item.accentBar]" />
        </RouterLink>
      </div>
    </section>

    <!-- Baris Bawah: Keunggulan Studio & Pintasan Tips -->
    <section class="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
      <!-- Daftar Keunggulan (gaya list bersih seperti referensi) -->
      <div class="lg:col-span-2 rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#192336] p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-extrabold text-[var(--studio-ink)]">Standar Studio</h3>
          <span class="text-xs font-semibold text-[#1A938C] dark:text-[#7CE0D3]">Client-side Only</span>
        </div>

        <div class="divide-y divide-slate-100 dark:divide-slate-800">
          <div
            v-for="row in highlights"
            :key="row.title"
            class="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div :class="['w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center', row.iconBg]">
                <component :is="row.icon" class="w-5 h-5" />
              </div>
              <div class="min-w-0">
                <p class="text-sm font-bold text-[var(--studio-ink)] truncate">{{ row.title }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ row.detail }}</p>
              </div>
            </div>

            <span
              :class="[
                'shrink-0 px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap',
                row.statusClass,
              ]"
            >
              {{ row.status }}
            </span>
          </div>
        </div>
      </div>

      <!-- Kartu Tips Pastel (terinspirasi kartu kanan bawah referensi) -->
      <div class="relative overflow-hidden rounded-3xl bg-[#D7F0F0] dark:bg-[#173334] p-5 flex flex-col justify-between">
        <!-- Dekorasi geometris pastel sudut bawah -->
        <div class="pointer-events-none absolute -bottom-8 -right-8 w-32 h-32 rounded-full bg-[#F3B2BE]/80 dark:bg-[#F3B2BE]/25" />
        <div class="pointer-events-none absolute bottom-5 right-10 w-10 h-10 rounded-full bg-[#F6D265]/90 dark:bg-[#F6D265]/35" />

        <div class="relative z-10">
          <p class="text-base font-extrabold text-[#182238] dark:text-white leading-snug">
            Punya dokumen PDF miring?
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-[#182238]/75 dark:text-slate-200/80">
            Luruskan foto KTP atau halaman dokumen langsung dengan fitur <strong>Crop Perspektif 4 Titik</strong> di menu Cetak Kartu &amp; Manajemen Dokumen.
          </p>
        </div>

        <div class="relative z-10 mt-5">
          <RouterLink
            to="/kartu"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F6D265] hover:bg-[#f2c646] text-[#182238] text-xs font-extrabold shadow-sm transition-colors"
          >
            <span>Coba Cetak Kartu</span>
            <ArrowRight class="w-3.5 h-3.5" />
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>
