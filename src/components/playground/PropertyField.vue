<script setup lang="ts">
import type { Control, Quantity } from '~/data/notebookControls'

const {
  p,
  value,
  base,
  help,
  selected,
  learning = false,
} = defineProps<{
  p: Control
  value: string | number
  base: number
  help: string
  selected: boolean
  learning?: boolean
}>()
const emit = defineEmits<{
  change: [value: string | number]
  activate: []
  invalid: [message: string]
  bump: [delta: number]
}>()
const { setScrubbing } = useFlip()

function commit(x: string | number) {
  emit('change', x)
}
// 尺寸观测会触发重绘，在失焦提交前保留输入法和键入中的临时值。
const draft = ref<string>()
const editor = useTemplateRef<HTMLInputElement>('editor')
function abandon() {
  const node = editor.value
  if (!node || (node !== document.activeElement && draft.value === undefined))
    return
  node.value = String(value)
  draft.value = undefined
  node.blur()
}
defineExpose({ abandon })
function changeOrigin(e: Event) {
  const input = e.target as HTMLInputElement
  const typed = input.value.trim().replace(/px$/, '')
  if (/^\d+$/.test(typed) && Number(typed) >= 10 && Number(typed) <= 120)
    commit(Number(typed))
  else emit('invalid', '起点可填 10 到 120px')
  input.value = String(value)
}
function basisInput(e: Event, p: Extract<Control, { kind: 'text' }>) {
  const t = e.target as HTMLInputElement
  const v = t.value.trim()
  const candidate = /^\d+(?:\.\d+)?$/.test(v) && +v > 0 ? `${v}px` : v
  if (candidate && candidate.length <= p.maxLength && !p.check(candidate))
    commit(p.normalize(candidate))
  else emit('invalid', '请输入非负长度、百分比或 auto')
  t.value = String(value)
}
function bump(p: Control, d: number) {
  if (learning) {
    emit('bump', d)
    return
  }
  if (p.key === 'basis')
    commit(`${Math.max(0, Math.round(base) + d * 10)}px`)
  else commit(Number(value) + d)
}
function numeric(e: Event, p: Quantity) {
  const t = e.target as HTMLInputElement
  if (t.value !== '' && isFinite(t.valueAsNumber)) {
    if (learning && (!Number.isInteger(t.valueAsNumber) || t.valueAsNumber < p.min || t.valueAsNumber > p.max))
      emit('invalid', `请填 ${p.min} 到 ${p.max} 的整数`)
    else commit(t.valueAsNumber)
  }
  else {
    emit('invalid', '请输入有效数值')
  }
  t.value = String(value)
}
</script>

<template>
  <div
    class="entry"
    :class="[{ active: selected }, `prop-${p.key}`]"
    @click="emit('activate')"
    @focusin="emit('activate')"
  >
    <button class="key" :aria-label="`解释 ${p.cssName}`" :aria-pressed="selected" @click="emit('activate')">
      {{ p.cssName }}
    </button>
    <p :id="`help${p.key}`" class="help" :class="{ current: selected }">
      {{ help }}
    </p>
    <div v-if="p.kind === 'enum' && p.key === 'direction'" class="directions">
      <button
        v-for="(o, j) in p.options"
        :key="o.value"
        :title="o.value"
        :aria-label="o.value"
        :aria-pressed="value === o.value"
        @click="commit(o.value)"
      >
        <i
          :class="
            ['i-carbon-arrow-right', 'i-carbon-arrow-left', 'i-carbon-arrow-down', 'i-carbon-arrow-up'][j]
          "
        />
      </button>
    </div>
    <label v-else-if="p.kind === 'enum'" class="select">
      <select
        :aria-label="p.cssName"
        :aria-describedby="`help${p.key}`"
        :value="value"
        @focus="emit('activate')"
        @change="commit(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="o in p.options" :key="o.value" :value="o.value">{{ o.value }}</option></select><i class="i-carbon-chevron-down" />
    </label>
    <div v-else class="stepper" :class="{ basis: p.key === 'basis' }">
      <button
        :aria-label="`减小 ${p.cssName}`"
        :disabled="p.kind === 'text' ? base <= (learning ? 10 : 0) : Number(value) <= p.min"
        @click="bump(p, -1)"
      >
        <i class="i-carbon-subtract" />
      </button>
      <input
        v-if="learning && p.kind === 'text'"
        ref="editor"
        type="text"
        inputmode="numeric"
        :aria-label="p.cssName"
        :aria-describedby="`help${p.key}`"
        :value="draft ?? value"
        @input="draft = ($event.target as HTMLInputElement).value"
        @blur="draft = undefined"
        @keydown.esc="abandon()"
        @focus="($event.target as HTMLInputElement).select()"
        @change="changeOrigin"
        @keydown.enter="!$event.isComposing && ($event.target as HTMLInputElement).blur()"
      >
      <input
        v-else-if="p.kind === 'text'"
        ref="editor"
        :aria-label="p.cssName"
        :aria-describedby="`help${p.key}`"
        type="text"
        :value="draft ?? value"
        :maxlength="p.maxLength"
        @input="draft = ($event.target as HTMLInputElement).value"
        @blur="draft = undefined"
        @keydown.esc="abandon()"
        @focus="($event.target as HTMLInputElement).select()"
        @change="basisInput($event, p)"
        @keydown.enter="!$event.isComposing && ($event.target as HTMLInputElement).blur()"
      >
      <input
        v-else
        ref="editor"
        :aria-label="p.cssName"
        :aria-describedby="`help${p.key}`"
        type="number"
        :value="draft ?? value"
        :min="p.min"
        :max="p.max"
        :step="p.step"
        @input="draft = ($event.target as HTMLInputElement).value"
        @blur="draft = undefined"
        @keydown.esc="abandon()"
        @change="numeric($event, p)"
        @keydown.enter="!$event.isComposing && ($event.target as HTMLInputElement).blur()"
      >
      <button
        :aria-label="`增大 ${p.cssName}`"
        :disabled="p.kind === 'number' ? Number(value) >= p.max : learning && base >= 120"
        @click="bump(p, 1)"
      >
        <i class="i-carbon-add" />
      </button>
    </div>
    <div v-if="!learning && p.kind === 'text'" class="presets">
      <button
        v-for="v in p.presets"
        :key="v"
        :aria-pressed="value === v"
        @click="commit(v)"
      >
        {{ v }}
      </button>
    </div>
    <input
      v-if="p.kind === 'number' && p.key === 'gap'"
      type="range"
      aria-label="拖动调整 gap"
      :value="value"
      :min="p.min"
      :max="p.max"
      @pointerdown="setScrubbing(true)"
      @input="commit(($event.target as HTMLInputElement).value)"
    >
  </div>
</template>
