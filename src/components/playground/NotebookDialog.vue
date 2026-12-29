<script setup lang="ts">
import type StudioLinksView from './StudioLinks.vue'
import { cases } from '~/data/experiments'
import { containerProperties, numberProp } from '~/data/flexProperties'

defineProps<{ trial: boolean }>()
const emit = defineEmits<{ load: [index: number], back: [], pick: [id: string], closed: [] }>()
const { state, css } = useFlexState()
const size = computed(() => state.container)
const { setScrubbing } = useFlip()
const titles = { width: '宽度', height: '高度' }
const names: Record<string, string> = {
  math: '尺寸推导',
  sites: 'HuberyYang 工作室',
  css: '当前 CSS',
  examples: '经典案例',
  sizes: '容器尺寸',
}

const StudioLinks = shallowRef<typeof StudioLinksView>()
const loadingLinks = ref(false)

async function loadLinks() {
  if (StudioLinks.value || loadingLinks.value)
    return
  loadingLinks.value = true
  try {
    StudioLinks.value = (await import('./StudioLinks.vue')).default
  }
  catch {
    StudioLinks.value = undefined
  }
  finally {
    loadingLinks.value = false
  }
}

const host = ref<HTMLDialogElement>()
const pop = ref('')
const inputCss = ref<HTMLTextAreaElement>()
const dims = (['width', 'height'] as const).map(key => ({ ...numberProp(containerProperties, key), key }))
function changeSize(p: (typeof dims)[number], e: Event) {
  const t = e.target as HTMLInputElement
  if (t.value !== '' && isFinite(t.valueAsNumber))
    size.value[p.key] = Math.max(p.min, Math.min(p.max, Math.round(t.valueAsNumber)))
  t.value = String(size.value[p.key])
}
function open(name: string) {
  pop.value = name
  if (name === 'sites')
    loadLinks()
  host.value?.showModal()
  nextTick(() => {
    const dialog = host.value
    if (!dialog?.open)
      return
    dialog.scrollTop = 0
    if (name === 'css')
      inputCss.value?.select()
    else dialog.querySelector<HTMLButtonElement>('header button')?.focus({ preventScroll: true })
  })
}
function close() {
  host.value?.close()
}
function closed() {
  pop.value = ''
  emit('closed')
}
defineExpose({ open, close })
</script>

<template>
  <dialog ref="host" :aria-label="names[pop]" @close="closed" @click.self="host?.close()">
    <div class="popup">
      <header>
        <h2>{{ names[pop] }}</h2>
        <button aria-label="关闭" @click="host?.close()">
          <i class="i-carbon-close" />
        </button>
      </header>
      <template v-if="pop === 'sites'">
        <StudioLinks v-if="StudioLinks" />
        <p v-else-if="loadingLinks" role="status">
          正在加载工作室站点…
        </p>
        <div v-else class="links-error">
          <p role="alert">
            工作室站点加载失败，请检查网络后重试。
          </p>
          <button class="confirm" @click="loadLinks">
            重试
          </button>
        </div>
      </template>
      <div v-if="pop === 'examples'" class="caseList">
        <button v-for="(sample, k) in cases" :key="sample[0]" @click="emit('load', k)">
          <span class="sample" :class="`ex${k}`"><i /><i /><i /></span>{{ sample[0]
          }}<i class="i-carbon-chevron-right" />
        </button>
        <button v-if="trial" @click="emit('back')">
          返回我的实验<i class="i-carbon-undo" />
        </button>
      </div>
      <div v-if="pop === 'sizes'" class="sizeForm">
        <label
          v-for="p in dims"
          :key="p.key"
        >{{ titles[p.key] }}
          <input
            type="number"
            :aria-label="p.cssName"
            :min="p.min"
            :max="p.max"
            :value="size[p.key]"
            @change="changeSize(p, $event)"
            @keydown.enter="($event.target as HTMLInputElement).blur()"
          >
          px
          <input
            type="range"
            :aria-label="`调整${titles[p.key]}`"
            :min="p.min"
            :max="p.max"
            :value="size[p.key]"
            @pointerdown="setScrubbing(true)"
            @input="changeSize(p, $event)"
          >
        </label>
        <button class="confirm" @click="host?.close()">
          完成
        </button>
      </div>
      <SizeDetail v-if="pop === 'math'" @pick="emit('pick', $event)" />
      <div v-if="pop === 'css'">
        <p>浏览器未允许直接复制，请复制下方已选中的 CSS。</p>
        <textarea ref="inputCss" aria-label="可复制的 CSS" readonly :value="css" />
      </div>
    </div>
  </dialog>
</template>
