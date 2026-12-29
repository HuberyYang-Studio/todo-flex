import App from './App.vue'
import '@unocss/reset/tailwind.css'
import './styles/main.css'
import 'uno.css'
import './styles/notebook.css'
import './styles/lessons.css'

// 将首屏排版与模块求值分成两个任务，首次渲染时交互和读数一起就绪。
setTimeout(() => createApp(App).mount('#app'), 0)
