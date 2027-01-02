import { createRouter, createWebHistory } from 'vue-router'
import ItineraryView from '../views/ItineraryView.vue'
import GuidesView from '../views/GuidesView.vue'
import AccountingView from '../views/AccountingView.vue'

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: '/',
            name: 'itinerary',
            component: ItineraryView
        },
        {
            path: '/today',
            name: 'today',
            component: () => import('../views/TodayView.vue')
        },
        {
            path: '/guides',
            name: 'guides',
            component: GuidesView
        },
        {
            path: '/accounting',
            name: 'accounting',
            component: AccountingView
        },
        {
            // 填 Visit Japan Web：從行程整理好，一格一格複製
            path: '/vjw',
            name: 'vjw',
            component: () => import('../views/VisitJapanView.vue')
        },
        {
            path: '/conversation',
            name: 'conversation',
            component: () => import('../views/ConversationView.vue')
        },
        {
            path: '/checklist',
            name: 'checklist',
            component: () => import('../views/ChecklistView.vue')
        },
        {
            path: '/plan',
            name: 'plan',
            component: () => import('../views/PlanView.vue')
        },
        {
            path: '/booklet',
            name: 'booklet',
            component: () => import('../views/BookletView.vue')
        },
        {
            path: '/recap',
            name: 'recap',
            component: () => import('../views/RecapView.vue')
        },
        {
            path: '/secret',
            name: 'secret',
            component: () => import('../views/SecretView.vue')
        },
        {
            path: '/journal',
            name: 'journal',
            component: () => import('../views/JournalView.vue')
        },
        {
            path: '/passport',
            name: 'passport',
            component: () => import('../views/PassportView.vue')
        },
        {
            path: '/wardrobe',
            name: 'wardrobe',
            component: () => import('../views/WardrobeView.vue')
        },
        {
            path: '/share',
            name: 'share',
            component: () => import('../views/ShareView.vue')
        },
        {
            path: '/takeout',
            name: 'takeout',
            component: () => import('../views/TakeoutView.vue')
        },
        {
            // 推薦給朋友：勾朋友在乎的事，挑一支介紹影片傳出去
            path: '/recommend',
            name: 'recommend',
            component: () => import('../views/RecommendView.vue')
        },
        {
            // 從 Claude 按「連接」來的授權頁，以及看它們提的修改
            path: '/connect',
            name: 'connect',
            component: () => import('../views/ConnectView.vue')
        },
        {
            // 我的頁面：請 Claude 做的小網頁
            path: '/pages',
            name: 'pages',
            component: () => import('../views/PagesView.vue')
        },
        {
            path: '/pages/:id',
            name: 'page',
            component: () => import('../views/PageView.vue')
        },
        {
            path: '/pages/:id/draft',
            name: 'page-draft',
            component: () => import('../views/PageDraftView.vue')
        },
        {
            path: '/help',
            name: 'help',
            component: () => import('../views/HelpView.vue')
        },
        {
            // 大家一起投票：從 LINE 點進來的人用的，不用登入
            path: '/vote',
            name: 'vote',
            component: () => import('../views/VoteView.vue')
        },
        {
            // 隱私權政策、使用條款、資料來源：不用登入，Google 登入和 LINE 的設定也要填這裡的網址
            path: '/legal',
            redirect: '/legal/privacy'
        },
        {
            path: '/legal/:page(privacy|terms|sources)',
            name: 'legal',
            component: () => import('../views/LegalView.vue')
        },
        {
            // 已移除的頁面（例如舊的 /vlog-script、/ai-camera）與打錯的網址回到行程
            path: '/:pathMatch(.*)*',
            redirect: '/'
        }
    ]
})

router.beforeEach((to, _from, next) => {
    // Check if we have share target params
    if (to.path === '/' && (to.query.title || to.query.text || to.query.url)) {
        console.log('Share target params detected:', to.query)
        // 舊版安裝的分享（GET）也改到分享頁，讓使用者選要放哪裡
        next({
            name: 'share',
            query: to.query
        })
    } else {
        next()
    }
})

export default router
