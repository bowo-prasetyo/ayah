import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router.ts'
import { startOffline } from './services/offline.ts'
import './styles.css'

createApp(App).use(router).mount('#app')
startOffline()
