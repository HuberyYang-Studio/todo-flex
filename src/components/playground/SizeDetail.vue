<script setup lang="ts">
import { itemLabel } from '~/core/labels'

defineEmits<{ pick: [id: string] }>()
const { state } = useFlexState()
const { active, label, stats, warn, actual, row, minName, diagram, reason, textOf } = useReadings()
</script>

<template>
  <div class="math">
    <div class="letters">
      <button
        v-for="(it, k) in state.items"
        :key="it.id"
        :aria-pressed="active === it"
        @click="$emit('pick', it.id)"
      >
        {{ itemLabel(k) }}
      </button>
    </div>
    <div class="summary">
      <p>
        {{ label }} 的{{ row ? '宽度' : '高度' }}<b>实际 {{ actual }}</b>
      </p>
      <strong v-if="stats.finalMainSize !== null"><small>理论</small> {{ diagram }}</strong>
      <p v-if="stats.finalMainSize !== null" class="insight">
        {{ reason }}
      </p>
      <p v-if="diagram.includes('≈')" class="rounding">
        读数保留一位小数，计算使用未舍入的数值。
      </p>
      <p v-if="stats.finalMainSize === null">
        起点依赖浏览器排版，暂无理论值。
      </p>
      <p v-if="warn">
        {{ textOf(warn) }}
      </p>
      <button v-if="warn?.rule === 'min-width-auto'" @click="active.minWidthAuto = false">
        仅将 {{ label }} 的 {{ minName }} 设为 0
      </button>
    </div>
    <details :key="active.id">
      <summary>查看完整推导</summary>
      <DerivationSteps />
    </details>
  </div>
</template>
