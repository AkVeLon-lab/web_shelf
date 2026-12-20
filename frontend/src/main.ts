import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './assets/main.css'
import './assets/items.css'
import './assets/friends.css'
import './assets/requests.css'

createApp(App).use(createPinia()).use(router).mount('#app')
