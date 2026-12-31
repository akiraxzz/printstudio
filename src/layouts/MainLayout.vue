<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  LayoutGrid,
  UserSquare2,
  CreditCard,
  FileStack,
  BookOpen,
  Printer,
  Menu,
  X,
  Moon,
  Sun,
} from 'lucide-vue-next'
import PrintIllustrations from '../components/PrintIllustrations.vue'

const route = useRoute()
const isMobileMenuOpen = ref(false)
const isDark = ref(false)

const navItems = [
  { to: '/', label: 'Beranda', icon: LayoutGrid },
  { to: '/pasfoto', label: 'Pasfoto', icon: UserSquare2 },
  { to: '/kartu', label: 'Cetak Kartu', icon: CreditCard },
  { to: '/dokumen', label: 'Manajemen Dokumen', icon: FileStack },
  { to: '/booklet', label: 'Cetak Booklet', icon: BookOpen },
]

const currentTitle = computed(() => {
  const match = navItems.find((item) => item.to === route.path)
  return match ? match.label : 'Print Studio'
})

const isActive = (path) => route.path === path

const applyTheme = (dark) => {
  if (dark) {
    document.documentElement.classList.add('dark')
  } else {
    document.documentElement.classList.remove('dark')
  }
}

const toggleTheme = () => {
  isDark.value = !isDark.value
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
  applyTheme(isDark.value)
}

onMounted(() => {
  const saved = localStorage.getItem('theme')
  isDark.value = saved === 'dark'
  applyTheme(isDark.value)
})

watch(
  () => route.path,
  () => {
    isMobileMenuOpen.value = false
  }
)
</script>

<template>
  <div class="h-screen w-full overflow-hidden flex bg-[var(--studio-shell)] text-[var(--studio-ink)]">
    <!-- Overlay Mobile -->
    <div
      v-if="isMobileMenuOpen"
      @click="isMobileMenuOpen = false"
      class="fixed inset-0 z-30 bg-[#182238]/50 backdrop-blur-[2px] md:hidden"
    />

    <!-- Sidebar Teal -->
    <aside
      :class="[
        'fixed md:static inset-y-0 left-0 z-40 w-64 shrink-0 flex flex-col justify-between bg-[var(--studio-shell)] text-white transition-transform duration-200 ease-out md:translate-x-0',
        isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
      ]"
    >
      <div class="flex flex-col min-h-0">
        <!-- Brand -->
        <div class="h-16 px-5 flex items-center justify-between">
          <RouterLink to="/" class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-[#F6D265] text-[#182238] flex items-center justify-center shadow-sm">
              <Printer class="w-5 h-5" />
            </span>
            <div class="leading-tight">
              <div class="font-bold text-base tracking-tight text-white">Print Studio</div>
              <div class="text-[11px] text-white/75">Workshop Percetakan</div>
            </div>
          </RouterLink>
          <button
            type="button"
            @click="isMobileMenuOpen = false"
            class="md:hidden p-1.5 rounded-lg text-white/80 hover:bg-white/15"
            aria-label="Tutup menu"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Navigasi -->
        <nav class="mt-4 pl-4 pr-3 md:pr-0 space-y-1.5">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            :class="[
              'flex items-center gap-3 px-4 py-2.5 text-sm font-semibold transition-colors',
              isActive(item.to)
                ? 'studio-nav-active rounded-xl md:rounded-r-none bg-[var(--studio-panel)] text-[var(--studio-ink)]'
                : 'rounded-xl text-white/85 hover:text-white hover:bg-white/12',
            ]"
          >
            <component
              :is="item.icon"
              :class="[
                'w-[18px] h-[18px] shrink-0',
                isActive(item.to) ? 'text-[#1A938C] dark:text-[#7CE0D3]' : 'text-white/85',
              ]"
            />
            <span class="truncate">{{ item.label }}</span>
          </RouterLink>
        </nav>
      </div>

      <!-- Kartu Ilustrasi SVG Bawah Sidebar -->
      <div class="p-4 pt-2">
        <div class="rounded-2xl bg-[var(--studio-shell-dark)] p-3.5 text-center border border-white/10">
          <PrintIllustrations name="printer" class="w-full max-w-[132px] h-auto mx-auto -mt-1" />
          <p class="mt-1.5 text-xs font-bold text-white">Siap Cetak 300 DPI</p>
          <p class="mt-0.5 text-[11px] leading-snug text-white/75">
            Semua proses berjalan lokal di browser — cepat &amp; aman.
          </p>
          <RouterLink
            to="/pasfoto"
            class="mt-2.5 inline-flex items-center justify-center w-full py-1.5 rounded-full bg-[#F6D265] hover:bg-[#f2c646] text-[#182238] text-xs font-bold transition-colors"
          >
            Mulai Kerja
          </RouterLink>
        </div>
      </div>
    </aside>

    <!-- Panel Konten Utama (Rounded Left seperti inspirasi) -->
    <div class="flex-1 min-w-0 flex flex-col md:my-2.5 md:mr-2.5 bg-[var(--studio-panel)] md:rounded-[28px] overflow-hidden shadow-xl">
      <!-- Header Kompak -->
      <header class="h-14 shrink-0 sticky top-0 z-20 px-4 md:px-7 flex items-center justify-between gap-3 bg-[var(--studio-panel)]/95 backdrop-blur border-b border-slate-100 dark:border-slate-800">
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            @click="isMobileMenuOpen = true"
            class="md:hidden p-2 -ml-1 rounded-xl text-[var(--studio-ink)] hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            aria-label="Buka menu"
          >
            <Menu class="w-5 h-5" />
          </button>
          <h1 class="text-base md:text-lg font-extrabold tracking-tight truncate">
            {{ currentTitle }}
          </h1>
        </div>

        <button
          type="button"
          @click="toggleTheme"
          class="shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-[var(--studio-aqua)]/45 hover:bg-[var(--studio-aqua)] text-[var(--studio-ink)] transition-colors cursor-pointer"
        >
          <Sun v-if="isDark" class="w-3.5 h-3.5 text-[#F6D265]" />
          <Moon v-else class="w-3.5 h-3.5 text-[#1A938C]" />
          <span>{{ isDark ? 'Terang' : 'Gelap' }}</span>
        </button>
      </header>

      <!-- Area Scroll Konten -->
      <main class="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>
