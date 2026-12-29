import { itemLabel, px } from '~/core/labels'
import { initialEntry } from '~/data/entry'
import { freeState, lessonState, nextStep, quests } from '~/data/experiments'

export function useLesson(book: ReturnType<typeof useNotebook>) {
  const { state, derived, replaceState } = useFlexState()
  const { measured } = useMeasure()
  const { field, mode, at, snapshot, restore } = book
  const trial = computed(() => at.value >= 0)
  const round = ref(0)
  const guided = ref(false)
  const tip = ref(false)
  const answer = ref(-1)
  const burst = ref(0)
  const q = computed(() => quests[round.value])
  const learning = computed(() => guided.value && !trial.value)
  const right = computed(() => answer.value === q.value.right)
  const amount = computed(() => Number.parseFloat(String(state.items[1]?.[q.value.key] ?? 0)))
  const defaults = [1, 1, 100]
  const ticks = [...defaults]
  const replies = reactive([-1, -1, -1])
  const goalNode = '.stage-item:nth-child(2) .pickBlock'
  function focusAfter(selector: string) {
    nextTick(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }))
  }
  function choose(k: number) {
    answer.value = k
    if (right.value)
      focusAfter('.next')
  }
  function advance() {
    if (round.value === 2) {
      explore()
      focusAfter('.paths button:last-child')
    }
    else {
      lesson(round.value + 1)
      focusAfter(goalNode)
    }
  }

  const { begin, cancel, pencil } = useLessonDrag(learning, round, amount, answer, tip, adjust)
  let free: ReturnType<typeof snapshot> | undefined
  function bump(d: number) {
    adjust(round.value === 2 ? nextStep(round.value, amount.value, d) : amount.value + d)
  }
  function adjust(n: number) {
    const k = q.value.key
    const next = Math.round(Math.min(k === 'basis' ? 120 : 10, Math.max(k === 'basis' ? 10 : 0, n)))
    if (next === amount.value)
      return
    answer.value = -1
    tip.value = false
    if (k === 'basis')
      state.items[1].basis = `${next}px`
    else state.items[1][k] = next
    burst.value++
  }

  function save() {
    ticks[round.value] = amount.value
    replies[round.value] = answer.value
  }
  function lesson(j: number, step?: number) {
    cancel()
    if (learning.value)
      save()
    else free = snapshot()
    if (step !== undefined) {
      ticks[j] = step
      replies[j] = -1
    }
    guided.value = true
    round.value = j
    tip.value = false
    mode.value = 'item'
    field.value = q.value.key
    replaceState(lessonState(j, ticks[j]))
    answer.value = replies[j]
    burst.value = 0
  }
  function restart() {
    lesson(round.value, defaults[round.value])
  }
  function explore() {
    cancel()
    save()
    guided.value = false
    if (free)
      restore(free)
    else replaceState(freeState())
  }
  if (initialEntry.kind === 'lesson') {
    replaceState(freeState())
    lesson(initialEntry.index, initialEntry.step)
  }
  function width(i: number) {
    return measured.value?.items.find(v => v.id === state.items[i]?.id)?.width
  }
  const stale = shallowRef(measured.value)
  watch(
    [amount, round, learning],
    () => {
      stale.value = measured.value
    },
    { flush: 'sync' },
  )
  const ready = computed(
    () =>
      learning.value
      && measured.value !== stale.value
      && derived.value.items.every((v, i) => Math.abs((v.finalMainSize ?? -10) - (width(i) ?? -20)) < 0.05),
  )
  const goal = computed(() => q.value.target || derived.value.items[0].finalMainSize || 60)
  const distance = computed(() => goal.value - (width(1) ?? 0))
  const hit = computed(() => ready.value && Math.abs(distance.value) < 0.05)
  const solved = computed(() => hit.value && !pencil.value)
  const notes = computed(() =>
    derived.value.items.map((it, i) => {
      const delta = it.deltaFromGrow || it.deltaFromShrink
      return {
        letter: itemLabel(i),
        part: Math.abs(delta),
        delta: (delta > 0 ? '+' : '') + px(delta),
        base: it.basisResolved,
      }
    }),
  )
  const status = computed(() => {
    if (pencil.value && ready.value) {
      return (
        `${q.value.key} ${pencil.value.start} → ${amount.value
        }${round.value === 2 ? 'px' : ''
        }${hit.value ? '，松手！' : ''}`
      )
    }
    if (!ready.value)
      return '正在核对浏览器尺寸…'
    if (hit.value)
      return right.value ? q.value.why : answer.value >= 0 ? q.value.wrong : '对准了！想想为什么？'
    if (tip.value)
      return q.value.hint
    const dir = distance.value > 0 ? '向右拖' : '向左拖'
    const cue
      = round.value === 1
        ? distance.value > 0
          ? '减小 shrink'
          : '增大 shrink'
        : round.value === 2
          ? '调整起点'
          : distance.value > 0
            ? '多分一份'
            : '少分一份'
    return (
      `B ${distance.value > 0 ? '还差 ' : '多了 '
      }${px(Math.abs(distance.value))}。${dir}，${cue}。`
    )
  })

  return {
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
  }
}
