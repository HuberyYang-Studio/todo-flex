<script setup lang="ts">
import type { Entry } from '~/data/entry'
import type { Control } from '~/data/notebookControls'
import face from '~/assets/face.svg'
import art from '~/assets/mascot.webp?inline'
import { MAX_ITEMS } from '~/core/constants'
import { px } from '~/core/labels'
import { encode } from '~/core/urlCodec'
import { initialEntry } from '~/data/entry'
import { cases, caseState, freeState, quests } from '~/data/experiments'
import { catalog } from '~/data/notebookControls'
import { paperMotion } from '~/visual/motion'

const { state, replaceState, selectItem, addItem, removeItem, css } = useFlexState()
const book = useNotebook()
const { mode, field, at } = book
const {
  learning,
  guided,
  round,
  tip,
  answer,
  burst,
  amount,
  q,
  replies,
  right,
  choose,
  advance,
  lesson,
  restart,
  explore,
  adjust,
  bump,
  goalNode,
  focusAfter,
  begin,
  cancel,
  pencil,
  width,
  ready,
  solved,
  goal,
  notes,
  status,
} = useLesson(book)
const { active, index, label, line, actual, stats, size, row, minName, warn } = useReadings()
const { info, feedback } = useFeedback(mode, field)
const { frame, zoom, board, frozen, pin } = useStageFrame(useTemplateRef<HTMLElement>('shelf'))
const { scrubbing } = useFlip()
const dialog = useTemplateRef('dialog')
const fields = useTemplateRef('fields')
const sheet = computed(() =>
  (learning.value
    ? [q.value.key]
    : mode.value === 'item'
      ? ['grow', 'shrink', 'basis', 'alignSelf']
      : ['direction', 'justifyContent', 'alignItems', 'wrap', 'alignContent', 'gap']
  ).map(k => catalog[k]),
)
function pick(id: string) {
  const switching = mode.value !== 'item'
  selectItem(id)
  mode.value = 'item'
  if (switching)
    field.value = line.value.freeSpace < 0 ? 'shrink' : 'grow'
}
function context(key: string) {
  if (learning.value)
    return
  if (key === 'item') {
    pick(active.value.id)
    return
  }
  mode.value = 'box'
  field.value = 'direction'
}
function add(event: MouseEvent) {
  burst.value++
  if (state.items.length >= MAX_ITEMS)
    return
  addItem()
  const newItem = state.items.at(-1)!
  Object.assign(newItem, { size: 60, basis: '60px', grow: 1, minWidthAuto: false })
  pick(newItem.id)
  if (state.items.length === MAX_ITEMS && document.activeElement === event.currentTarget)
    focusAfter('.amount button:first-of-type')
}
function remove(event: MouseEvent) {
  burst.value++
  if (state.items.length < 2)
    return
  const pos = index.value
  removeItem(active.value.id)
  pick(state.items[Math.min(pos, state.items.length - 1)].id)
  if (state.items.length === 1 && document.activeElement === event.currentTarget)
    focusAfter('.amount button:last-of-type')
}

const done = ref(false)
const trial = computed(() => cases[at.value])
const originalCase = ref('')
const changed = computed(() => !!trial.value && originalCase.value !== encode({ ...state, selectedId: null }))

const toast = ref('')
function currentLink() {
  if (pencil.value || trial.value || scrubbing.value)
    return null
  return learning.value ? `#lesson=${round.value}&step=${amount.value}` : encode(state)
}
const share = useShareUrl(currentLink, (entry) => {
  // 同题换档会复用输入框，跨题卸载又可能触发 change。先丢弃旧地址的草稿。
  fields.value?.forEach(control => control?.abandon())
  dialog.value?.close()
  book.back()
  toast.value = ''
  showIssue(entry.issue)
  if (entry.kind === 'lesson') {
    lesson(entry.index, entry.step)
    return
  }
  if (learning.value)
    explore()
  replaceState(entry.state)
  mode.value = 'item'
  field.value = 'grow'
})
function load(k = -1, variant = false) {
  if (k >= 0) {
    share.flush()
    book.openCase(k, caseState(k, variant))
    done.value = variant
    originalCase.value = encode({ ...state, selectedId: null })
    dialog.value?.close()
  }
  else {
    replaceState(freeState())
  }
  mode.value = 'item'
  field.value = k === 1 || k === 3 ? 'shrink' : k === 2 ? 'basis' : 'grow'
}
function reset() {
  if (learning.value)
    restart()
  else load(at.value)
  flash('已重置当前布局')
}
function back() {
  book.back()
  dialog.value?.close()
  focusAfter(guided.value ? goalNode : '.cases')
}
function mark(id: string) {
  if (!learning.value) {
    pick(id)
    burst.value++
  }
  else if (id !== state.items[1].id) {
    detail(id)
  }
}
function closed() {
  if (learning.value)
    pick(state.items[1].id)
  share.flush()
}
function val(p: Control) {
  if (p.key === 'gap')
    return size.value.columnGap
  return String(Reflect.get(mode.value === 'item' ? active.value : size.value, p.key))
}
function set(p: Control, x: string | number) {
  field.value = p.key
  burst.value++
  if (p.kind === 'number')
    x = Math.min(p.max, Math.max(p.min, Math.round(Number(x))))
  if (p.key === 'gap')
    size.value.rowGap = size.value.columnGap = Number(x)
  else Reflect.set(mode.value === 'item' ? active.value : size.value, p.key, x)
}
let pending = 0
function flash(msg: string) {
  toast.value = msg
  clearTimeout(pending)
  pending = window.setTimeout(() => (toast.value = ''), 2000)
}
async function copy() {
  try {
    await navigator.clipboard.writeText(css.value)
    flash('已复制当前布局的 CSS')
  }
  catch {
    open('css')
  }
}
function open(name: string) {
  cancel()
  share.flush()
  dialog.value?.open(name)
}
function detail(id: string) {
  pick(id)
  open('math')
}

onScopeDispose(() => clearTimeout(pending))
function showIssue(issue: Entry['issue']) {
  if (issue === 'lesson')
    flash('练习链接参数无效，已恢复首题')
  else if (issue)
    flash(`${{ version: '链接版本无法识别', missing: '链接缺少参数', content: '链接参数无效' }[issue]}，已恢复默认布局`)
}
onMounted(() => showIssue(initialEntry.issue))
function blank(e: MouseEvent) {
  if ((e.target as Element).closest('.stage-item,.resizer,button,input,select'))
    return
  context('box')
}
function retry() {
  restart()
  focusAfter(goalNode)
}
</script>

<template>
  <div
    class="lab notebook"
    :style="paperMotion"
    :class="[
      {
        learning,
        dragging: !!pencil,
        solved,
        correct: solved && right,
        parentMode: mode === 'box',
        inCase: trial,
        vertical: !row,
        mismatch: warn?.severity === 'warn',
        moving: frozen,
      },
    ]"
  >
    <div class="shell">
      <div class="spine" aria-hidden="true">
        <i v-for="n in 9" :key="n" />
      </div>
      <header class="topbar">
        <h1><img :src="face" alt=""><b>Flex</b><span>实验簿</span></h1>
        <div v-if="!trial" class="paths">
          <button :aria-pressed="guided" @click="!guided && lesson(round)">
            <i class="i-carbon-pen" />边玩边学
          </button>
          <button :aria-pressed="!guided" @click="guided && explore()">
            自由实验
          </button>
        </div>
        <nav>
          <button class="cases" aria-label="经典案例" @click="open('examples')">
            <i class="i-carbon-book" /><b>经典</b>案例<i class="i-carbon-chevron-down" />
          </button>
          <button aria-label="重置" title="重置当前布局" @click="reset()">
            <i class="i-carbon-reset" /><span>重置</span>
          </button>
          <button aria-label="复制 CSS" title="复制 CSS" @click="copy">
            <i class="i-carbon-copy" /><span>复制 CSS</span>
          </button>
          <button aria-label="工作室" class="more" @click="open('sites')">
            <i class="i-carbon-grid" /><span>工作室</span>
          </button>
          <a
            data-testid="repo-link"
            href="https://github.com/HuberyYang-Studio/todo-flex"
            aria-label="GitHub"
            target="_blank"
            rel="noopener noreferrer"
          ><i class="i-carbon-logo-github" /></a>
        </nav>
      </header>
      <main>
        <section class="play" aria-label="Flex 演示">
          <div v-if="learning" class="quest">
            <b
              class="num"
              :aria-label="solved ? '已对准目标' : undefined"
            ><svg v-if="solved" class="inkCheck" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <path
                d="M4 14.8 Q7 17 11 22 Q16 12 25 5"
                stroke="currentColor"
                stroke-width="3.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              /></svg><template v-else>0{{ round + 1 }}</template></b>
            <div>
              <h2>{{ q.aim }}</h2>
              <span id="drag-tip">左右拖动 B 调整 {{ q.key }}，也可用 ← →</span>
            </div>
            <button v-if="!solved" :aria-pressed="tip" @click="tip = !tip">
              <i class="i-carbon-idea" />{{ tip ? '收起' : '提示' }}
            </button>
            <button v-else @click="retry">
              <i class="i-carbon-reset" />重试
            </button>
          </div>
          <div v-else class="tools">
            <button v-if="trial" class="return" @click="back">
              <i class="i-carbon-arrow-left" />{{ guided ? '返回挑战' : '自由实验' }}
            </button>
            <button v-else class="dims" title="调整容器宽高" @click="open('sizes')">
              <i class="i-carbon-fit-to-screen" />{{ size.width }} × {{ size.height
              }}<i class="i-carbon-edit" />
            </button>
            <div class="amount">
              <span>元素</span>
              <button
                :disabled="state.items.length === 1"
                aria-label="移除选中元素"
                :title="`移除元素 ${label}`"
                @click="remove"
              >
                <i class="i-carbon-subtract" />
              </button>
              <output>{{ state.items.length }}</output>
              <button
                :disabled="state.items.length >= MAX_ITEMS"
                aria-label="新增元素"
                title="新增元素"
                @click="add"
              >
                <i class="i-carbon-add" />
              </button>
            </div>
          </div>
          <div v-if="trial" class="example">
            <div>
              <strong>{{ trial[0] }}</strong><span>{{ changed ? '布局已调整，随时可以重新试。' : done ? trial[3] : trial[1] }}</span>
            </div>
            <button @click="load(at, !changed && !done)">
              <span v-if="at === 3 && !changed && !done">试试 <b>{{ minName }}: 0</b></span><template v-else>
                {{ changed ? '重试' : done ? '还原对照' : trial[2] }}
              </template><i class="i-carbon-arrow-right" />
            </button>
          </div>
          <div
            ref="shelf"
            class="viewport"
            @pointerdown.capture="learning ? begin($event) : pin($event)"
            @click="blank"
          >
            <div class="island" :style="board">
              <div class="scale" :style="{ left: `${-frame.x * zoom}px`, top: `${-frame.y * zoom}px` }">
                <DemoStage
                  :parts="learning ? notes.map((t) => t.delta) : undefined"
                  :lesson="learning"
                  :step="round"
                  :goal="goal"
                  :burst="burst"
                  :solved="solved"
                  @detail="detail"
                  @pick="mark"
                />
                <div class="ruler" :style="{ width: `${size.width}px`, height: `${size.height}px` }">
                  <button
                    :disabled="learning"
                    class="bar"
                    :aria-label="learning ? '容器宽 324px' : '调整容器尺寸'"
                    @click="open('sizes')"
                  >
                    <b>{{ row ? size.width : size.height }}px</b>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <button
            class="explanation"
            :class="{ clue: learning && answer >= 0 && !right }"
            aria-label="查看尺寸推导"
            @click="detail(active.id)"
          >
            <img class="mascot" :src="art" alt="">
            <span aria-live="polite">{{ learning ? status : feedback }}</span>
            <strong>{{ learning ? 'B' : label }} · {{ learning && width(1) != null ? px(width(1)!) : actual
            }}<small>怎么算的</small><i class="i-carbon-chevron-right" /></strong>
          </button>
        </section>
        <aside class="settings" :aria-label="mode === 'box' ? '容器属性' : '元素属性'">
          <div v-if="learning" class="tabs">
            <button
              v-for="(r, j) in quests"
              :key="j"
              :aria-pressed="round === j"
              @click="round !== j && lesson(j)"
            >
              <span class="tabMark"><svg
                v-if="j === round ? right : replies[j] === r.right"
                class="inkCheck"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 14.8 Q7 17 11 22 Q16 12 25 5"
                  stroke="currentColor"
                  stroke-width="3.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                /></svg><template v-else>{{ ['①', '②', '③'][j] }}</template></span>{{ r.name }}
            </button>
          </div>
          <div v-else class="tabs">
            <button :aria-pressed="mode === 'box'" @click="context('box')">
              <i class="i-carbon-container-software" />容器
            </button>
            <button :aria-pressed="mode === 'item'" @click="context('item')">
              <i class="i-carbon-cube" />元素 {{ label }}
            </button>
          </div>
          <div :key="learning ? q.key : mode" class="paper" tabindex="0" aria-label="属性列表">
            <PropertyField
              v-for="p in sheet"
              ref="fields"
              :key="mode + p.key + (learning ? '' : active.id)"
              :p="p"
              :learning="learning"
              :value="learning ? (round === 2 ? `${amount}px` : amount) : val(p)"
              :base="learning ? notes[1].base : stats.basisResolved"
              :help="info[p.key]"
              :selected="field === p.key"
              @activate="field = p.key"
              @change="learning ? adjust(Number($event)) : set(p, $event)"
              @bump="bump"
              @invalid="flash"
            />
            <LessonPanel
              v-if="learning"
              :key="round"
              :round="round"
              :notes="notes"
              :actual="ready ? width(1) : undefined"
              :solved="solved"
              :answer="answer"
              :right="right"
              @choose="choose"
              @advance="advance"
            />
          </div>
        </aside>
      </main>
    </div>
    <NotebookDialog ref="dialog" :trial="!!trial" @closed="closed" @pick="pick" @load="load" @back="back" />
    <div v-if="toast" role="status" class="toast">
      {{ toast }}
    </div>
  </div>
</template>
