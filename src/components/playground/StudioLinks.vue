<script setup lang="ts">
import marks from '~/assets/marks.json'

const sites: [string, keyof typeof marks, string?][] = [
  ['技术博客', 'blog'],
  ['前端森林', 'forest'],
  ['JS 判等', 'jsequals'],
  ['AI 周报', 'ai', 'ai-news-digest/'],
  ['书架', 'books'],
  ['Hubery Music', 'music'],
  ['健身管理', 'fitness'],
  ['HTML 主页', 'html'],
  ['React 主页', 'react'],
  ['Vue 主页', 'vue3'],
]
</script>

<template>
  <div class="links">
    <a
      v-for="[name, sub, path] in sites"
      :key="sub"
      :href="`https://${sub}.huberyyang.site/${path || ''}`"
      target="_blank"
      rel="noopener noreferrer"
    ><img :src="marks[sub]" alt="">{{ name }}<i class="i-carbon-arrow-up-right" /></a>
  </div>
</template>
