<script setup>
import { ref, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { Menu, X, Sun, Moon, LayoutDashboard, Image as ImageIcon, Printer, CreditCard, FileText, BookOpen, Calculator } from 'lucide-vue-next'

const route = useRoute()
const isSidebarOpen = ref(false)
const isDark = ref(false)

const menuItems = [
  { name: 'Beranda', path: '/', icon: LayoutDashboard },
  { name: 'Pasfoto', path: '/pasfoto', icon: ImageIcon },
  { name: 'Cetak Kartu', path: '/kartu', icon: CreditCard },
  { name: 'Manajemen Dokumen', path: '/dokumen', icon: FileText },
  { name: 'Cetak Booklet', path: '/booklet', icon: BookOpen },
  { name: 'Kalkulator PDF', path: '/kalkulator', icon: Calculator },
]
const toggleDarkMode = () => {
  isDark.value = !isDark.value
  if (isDark.value) {
    document.documentElement.classList.add('dark')
    localStorage.setItem('theme', 'dark')
  } else {
    document.documentElement.classList.remove('dark')
    localStorage.setItem('theme', 'light')
  }
}

const closeSidebar = () => {
  isSidebarOpen.value = false
}

onMounted(() => {
  const savedTheme = localStorage.getItem('theme')
  if (savedTheme === 'dark') {
    isDark.value = true
    document.documentElement.classList.add('dark')
  } else {
    isDark.value = false
    document.documentElement.classList.remove('dark')
  }
})
</script>

<template>
  <!-- Wrapper utama dikunci setinggi layar -->
  <div class="flex h-screen overflow-hidden bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
    
    <!-- Overlay gelap untuk mobile -->
    <div
      v-if="isSidebarOpen"
      @click="closeSidebar"
      class="fixed inset-0 z-30 bg-black/50 transition-opacity md:hidden"
    ></div>

    <!-- Sidebar (diam di desktop, slide drawer di mobile) -->
    <aside
      :class="isSidebarOpen ? 'translate-x-0' : '-translate-x-full'"
      class="fixed inset-y-0 left-0 z-40 flex h-full w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white transition-transform duration-200 ease-in-out dark:border-slate-800 dark:bg-slate-900 md:static md:translate-x-0"
    >
      <!-- Logo / Brand -->
      <div class="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-6 dark:border-slate-800">
        <div class="flex items-center gap-2.5 font-bold text-lg tracking-tight text-blue-600 dark:text-blue-400">
          <Printer class="h-6 w-6" />
          <span>Print Studio</span>
        </div>
        <button
          @click="closeSidebar"
          class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 md:hidden"
          aria-label="Tutup menu"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Navigasi Menu -->
      <nav class="flex-1 space-y-1 p-4">
        <RouterLink
          v-for="item in menuItems"
          :key="item.path"
          :to="item.path"
          @click="closeSidebar"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
          :class="
            route.path === item.path
              ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
          "
        >
          <component :is="item.icon" class="h-5 w-5 shrink-0" />
          <span>{{ item.name }}</span>
        </RouterLink>
      </nav>
    </aside>

    <!-- Kolom kanan (Header + Konten Utama) -->
    <div class="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      
      <!-- Header atas tetap sticky -->
      <header
        class="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 md:px-6"
      >
        <div class="flex items-center gap-3">
          <button
            @click="isSidebarOpen = true"
            class="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
            aria-label="Buka menu"
          >
            <Menu class="h-5 w-5" />
          </button>
          <h1 class="text-base font-semibold md:text-lg">
            {{ menuItems.find((m) => m.path === route.path)?.name || 'Print Studio' }}
          </h1>
        </div>

        <!-- Toggle Dark Mode -->
        <button
          @click="toggleDarkMode"
          class="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Sun v-if="isDark" class="h-4 w-4 text-amber-400" />
          <Moon v-else class="h-4 w-4 text-slate-600" />
          <span class="hidden sm:inline">{{ isDark ? 'Terang' : 'Gelap' }}</span>
        </button>
      </header>

      <!-- Area konten yang bisa di-scroll -->
      <main class="flex-1 overflow-y-auto p-4 md:p-6">
        <RouterView />
      </main>
    </div>

  </div>
</template>
