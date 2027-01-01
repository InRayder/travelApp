import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'

/* FontAwesome */
import { library } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { fas } from '@fortawesome/free-solid-svg-icons'
import { far } from '@fortawesome/free-regular-svg-icons'

library.add(fas, far)

import './style.css'

import { createPersistedState } from 'pinia-plugin-persistedstate'
import { startAppUpdate } from './services/appUpdate'
import { removeLegacyVlogData } from './utils/legacyCleanup'

// v0.6 移除 Vlog Studio：清掉裝置上留下的舊資料
removeLegacyVlogData()

const app = createApp(App)

const pinia = createPinia()
pinia.use(createPersistedState())

app.use(pinia)
app.use(router)
app.component('font-awesome-icon', FontAwesomeIcon)

// 有新版時提示；要在第一頁載入前接上，第一頁拿不到程式時才接得住
startAppUpdate(router)

app.mount('#app')
