<script setup>
defineProps({
  name: {
    type: String,
    default: 'printer',
    validator: (v) => ['printer', 'pasfoto', 'card', 'document', 'booklet'].includes(v),
  },
})
</script>

<template>
  <!-- 1. Printer & Kertas (untuk kartu tips sidebar) -->
  <svg v-if="name === 'printer'" viewBox="0 0 140 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="102" cy="36" r="24" fill="#F3B2BE" />
    <circle cx="34" cy="24" r="6" fill="#F6D265" />
    <rect x="44" y="18" width="52" height="32" rx="4" fill="#FFFFFF" stroke="#182238" stroke-width="2.5" />
    <path d="M54 28H86M54 36H78" stroke="#1A938C" stroke-width="3" stroke-linecap="round" />
    <rect x="24" y="42" width="92" height="40" rx="10" fill="#182238" />
    <rect x="34" y="50" width="22" height="6" rx="3" fill="#F6D265" />
    <circle cx="99" cy="53" r="3" fill="#7CE0D3" />
    <rect x="42" y="64" width="56" height="30" rx="4" fill="#D7F0F0" stroke="#182238" stroke-width="2.5" />
    <path d="M52 74H88M52 82H76" stroke="#182238" stroke-width="2.5" stroke-linecap="round" />
    <circle cx="84" cy="82" r="2.5" fill="#F3B2BE" />
  </svg>

  <!-- 2. Editor Pasfoto -->
  <svg v-else-if="name === 'pasfoto'" viewBox="0 0 140 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="100" cy="40" r="26" fill="#D7F0F0" />
    <rect x="28" y="20" width="56" height="68" rx="6" transform="rotate(-6 28 20)" fill="#F6D265" stroke="#182238" stroke-width="2.5" />
    <rect x="48" y="16" width="56" height="72" rx="6" fill="#FFFFFF" stroke="#182238" stroke-width="2.5" />
    <rect x="55" y="23" width="42" height="48" rx="3" fill="#F3B2BE" />
    <circle cx="76" cy="42" r="9" fill="#182238" />
    <path d="M60 69C60 59.5 67.2 54 76 54C84.8 54 92 59.5 92 69V71H60V69Z" fill="#182238" />
    <!-- Tanda potong siku (crop marks) -->
    <path d="M40 14V8H46M112 14V8H106M40 90V96H46M112 90V96H106" stroke="#1A938C" stroke-width="2.5" stroke-linecap="round" />
    <circle cx="24" cy="76" r="5" fill="#1A938C" />
  </svg>

  <!-- 3. Cetak Kartu N-Up Duplex -->
  <svg v-else-if="name === 'card'" viewBox="0 0 140 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="42" cy="44" r="26" fill="#F3B2BE" />
    <!-- Kartu Belakang -->
    <rect x="44" y="18" width="76" height="48" rx="7" fill="#D7F0F0" stroke="#182238" stroke-width="2.5" />
    <rect x="44" y="28" width="76" height="9" fill="#182238" />
    <rect x="54" y="46" width="38" height="6" rx="3" fill="#FFFFFF" />
    <!-- Kartu Depan -->
    <rect x="20" y="38" width="80" height="50" rx="7" fill="#FFFFFF" stroke="#182238" stroke-width="2.5" />
    <rect x="28" y="47" width="22" height="28" rx="4" fill="#F6D265" stroke="#182238" stroke-width="2" />
    <circle cx="39" cy="57" r="4.5" fill="#182238" />
    <path d="M32 71C32 66.5 35.2 64 39 64C42.8 64 46 66.5 46 71" fill="#182238" />
    <path d="M58 51H90M58 60H84M58 69H74" stroke="#1A938C" stroke-width="3" stroke-linecap="round" />
    <circle cx="118" cy="78" r="6" fill="#F6D265" />
  </svg>

  <!-- 4. Manajemen Dokumen -->
  <svg v-else-if="name === 'document'" viewBox="0 0 140 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="96" cy="52" r="28" fill="#F6D265" />
    <rect x="28" y="20" width="54" height="68" rx="6" transform="rotate(-7 28 20)" fill="#D7F0F0" stroke="#182238" stroke-width="2.5" />
    <rect x="46" y="14" width="56" height="72" rx="6" fill="#FFFFFF" stroke="#182238" stroke-width="2.5" />
    <path d="M58 30H90M58 41H86M58 52H78" stroke="#182238" stroke-width="2.5" stroke-linecap="round" />
    <rect x="58" y="61" width="32" height="14" rx="3" fill="#F3B2BE" />
    <!-- Badge merge -->
    <circle cx="98" cy="74" r="14" fill="#1A938C" stroke="#FFFFFF" stroke-width="3" />
    <path d="M98 68V80M92 74H104" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" />
  </svg>

  <!-- 5. Cetak Booklet (Saddle-Stitch) -->
  <svg v-else viewBox="0 0 140 104" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="70" cy="48" r="34" fill="#D7F0F0" />
    <!-- Halaman Kiri -->
    <path d="M22 28C22 24.7 24.7 22 28 22H60C65.5 22 70 26.5 70 32V82C70 77.6 66.4 74 62 74H28C24.7 74 22 71.3 22 68V28Z" fill="#FFFFFF" stroke="#182238" stroke-width="2.5" stroke-linejoin="round" />
    <!-- Halaman Kanan -->
    <path d="M118 28C118 24.7 115.3 22 112 22H80C74.5 22 70 26.5 70 32V82C70 77.6 73.6 74 78 74H112C115.3 74 118 71.3 118 68V28Z" fill="#F6D265" stroke="#182238" stroke-width="2.5" stroke-linejoin="round" />
    <path d="M34 38H58M34 48H54M34 58H48" stroke="#1A938C" stroke-width="2.5" stroke-linecap="round" />
    <path d="M82 38H106M82 48H102M82 58H96" stroke="#182238" stroke-width="2.5" stroke-linecap="round" />
    <!-- Staples tengah -->
    <path d="M70 40V46M70 58V64" stroke="#F3B2BE" stroke-width="4" stroke-linecap="round" />
    <circle cx="114" cy="20" r="5" fill="#F3B2BE" />
  </svg>
</template>
