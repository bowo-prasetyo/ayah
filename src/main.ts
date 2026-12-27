import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router.ts'
import { startOffline } from './services/offline.ts'
import { startNotebook } from './stores/notebook.ts'
import './styles.css'

createApp(App).use(router).mount('#app')
startNotebook()
startOffline()
