import {
    createRouter,
    createWebHistory
} from 'vue-router'
import MainLayout from '../layouts/MainLayout.vue'
import DashboardView from '../views/DashboardView.vue'
import PasfotoView from '../views/PasfotoView.vue'
import CardPrintView from '../views/CardPrintView.vue'
import DocumentManagerView from '../views/DocumentManagerView.vue'
import BookletView from '../views/BookletView.vue'
import PdfPriceCalculatorView from '../views/PdfPriceCalculatorView.vue'

const routes = [{
    path: '/',
    component: MainLayout,
    children: [{
            path: '',
            name: 'dashboard',
            component: DashboardView,
        },
        {
            path: '/booklet',
            name: 'booklet',
            component: BookletView,
        },
        {
            path: 'pasfoto',
            name: 'pasfoto',
            component: PasfotoView,
        },
        {
            path: 'kartu',
            name: 'kartu',
            component: CardPrintView,
        },
        {
            path: 'dokumen',
            name: 'dokumen',
            component: DocumentManagerView,
        },
               {
  path: '/kalkulator',
  name: 'kalkulator',
  component: PdfPriceCalculatorView,
},
    ],
}, ]

const router = createRouter({
    history: createWebHistory(),
    routes,
})

export default router
