<script setup lang="ts">
import { px } from '~/core/labels'
import { quests } from '~/data/experiments'

const { round, answer, right, notes, solved, actual } = defineProps<{
  round: number
  answer: number
  right: boolean
  solved: boolean
  actual?: number
  notes: { letter: string, part: number, delta: string, base: number }[]
}>()
const emit = defineEmits<{ advance: [], choose: [index: number] }>()
const { state, derived } = useFlexState()
const q = computed(() => quests[round])
const line = computed(() => derived.value.lines[0])
const ratio = computed(() =>
  state.items.map((it, i) => (round === 1 ? it.shrink * notes[i].base : it.grow)).join(' ∶ '),
)
</script>

<template>
  <section :key="round" class="ledger">
    <div class="split">
      <h3>
        {{ line.freeSpace < 0 ? '一起让出' : '一起分掉' }} <em>{{ px(Math.abs(line.freeSpace)) }}</em><span class="portion">{{ round === 1 ? '收缩权重' : '增长份数' }}<b>{{ ratio }}</b></span>
      </h3>
      <div class="strip" aria-hidden="true">
        <i v-for="t in notes" :key="t.letter" :class="{ empty: t.part === 0 }" :style="{ flexGrow: t.part }" />
      </div>
      <div class="parts">
        <span
          v-for="t in notes"
          :key="t.letter"
        ><b>{{ t.letter }}</b>{{ t.delta }}</span>
      </div>
    </div>
    <div class="sum">
      <span>起点<b>{{ px(notes[1].base) }}</b></span><i>{{ line.freeSpace < 0 ? '−' : '+' }}</i>
      <span>{{ line.freeSpace < 0 ? '让出' : '分到' }}<b>{{ px(notes[1].part) }}</b></span><i>{{ Math.abs(notes[1].part * 10 - Math.round(notes[1].part * 10)) > 0.001 ? '≈' : '=' }}</i>
      <span>B 实测<b :key="actual">{{ actual != null ? px(actual) : '…' }}</b></span>
    </div>
    <div class="reflection" aria-live="polite">
      <template v-if="solved">
        <div v-if="right" class="takeaway">
          <svg class="paw" viewBox="0 0 60 60" aria-hidden="true">
            <circle
              cx="30"
              cy="30"
              r="27"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-dasharray="90 4"
            />
            <g fill="currentColor">
              <ellipse
                v-for="i in 4"
                :key="i"
                :cx="i * 9 + 7.5"
                :cy="i === 1 || i === 4 ? 25 : 18"
                rx="3.8"
                ry="5.4"
              />
              <path d="M18 41 Q14 35 24 29 Q30 21 36 29 Q46 36 42 41 C39 46 34 42 30 42 S21 46 18 41" />
            </g>
          </svg>
          <strong>{{ ['分的是余量', '系数要乘起点', '先定起点，再分配'][round] }}</strong>
          <button class="next" @click="emit('advance')">
            {{ round === 2 ? '自由实验' : '下一题' }}<i class="i-carbon-arrow-right" />
          </button>
        </div>
        <template v-else>
          <strong>{{ q.ask }}</strong>
          <div class="answers">
            <button
              v-for="(a, k) in q.answers"
              :key="a"
              :aria-pressed="answer === k"
              @click="emit('choose', k)"
            >
              {{ a }}
            </button>
          </div>
        </template>
      </template>
      <template v-else>
        <strong>{{
          ['B 多分一份，谁会变窄？', 'A 和 C 为什么缩得不一样？', '起点相同，就会等宽吗？'][round]
        }}</strong>
        <p>
          {{
            [
              'A、C 各占 1 份。给 B 多一份，看看另两张便签。',
              'A 从 180px 起步，C 从 60px 起步。比较它们让出的宽度。',
              '这里三张便签的 grow 都是 1。试着让 B 也从 60px 起步。',
            ][round]
          }}
        </p>
      </template>
    </div>
  </section>
</template>
