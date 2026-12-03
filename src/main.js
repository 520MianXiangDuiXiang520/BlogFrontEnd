import './assets/main.css'

import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

// 保留 Element Plus 暗色 CSS 变量（极轻量），供工具页/编辑页按需组件使用
import 'element-plus/theme-chalk/dark/css-vars.css'

const app = createApp(App)
app.use(router)
// 同步立即挂载，避免额外的异步 chunk 往返延迟首页/详情页 API 请求
app.mount('#app')
