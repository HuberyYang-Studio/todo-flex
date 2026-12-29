import { createDefaultState } from '~/core/defaults'

export function freeState() {
  const s = createDefaultState()
  s.container.width = 324
  s.container.height = 120
  s.items.forEach((item, i) => {
    item.grow = 1
    item.size = [60, 80, 100][i]
    item.basis = `${item.size}px`
    item.minWidthAuto = false
  })
  s.selectedId = s.items[1].id
  return s
}

export const cases = [
  [
    '为什么 grow 一样却不等宽？',
    '分到的增量相等，起点仍然不同。',
    '起点都设为 80px',
    '现在都从 80px 起步，各分到 20px。',
  ],
  [
    '为什么 shrink 一样却缩得不同？',
    '收缩系数相同时，起点越大，分摊的缺口越多。',
    '统一起点为 120px',
    '基准相同，每个元素都缩小了 20px。',
  ],
  [
    'flex-basis 的 0 和 auto 差在哪？',
    'B 没设宽度，auto 从内容的 90px 起算。',
    '只改 B 为 0',
    'B 从 0 起算。多出的 90px，每个元素分到 30px。',
  ],
  [
    '为什么有 shrink 还会溢出？',
    '默认的最小宽度把元素撑到了内容宽度。',
    '试试 min-width: 0',
    '盒子能缩到比内容更窄，内容仍可能溢出。',
  ],
]

export const quests = [
  {
    key: 'grow',
    name: '伸展',
    aim: '让 B 长到 110px',
    bases: [60, 80, 100],
    target: 110,
    hint: 'A、C 各占一份。让 B 拿到剩余空间的一半。',
    ask: 'B 多分到的 30px 是什么的一半？',
    answers: ['剩余空间', '容器宽度'],
    right: 0,
    wrong: '容器宽 324px，B 只多拿了 30px。',
    why: 'B 占 4 份中的 2 份，分到 30px。',
  },
  {
    key: 'shrink',
    name: '收缩',
    aim: '让 B 缩到 90px',
    bases: [180, 120, 60],
    target: 90,
    hint: '调大 shrink，B 就会让出更多空间。',
    ask: 'A、C 的 shrink 相同，谁让得多？',
    answers: ['一样多', 'A 更多'],
    right: 1,
    wrong: '还要乘起点。A 是 180px，C 是 60px。',
    why: 'A 的起点是 C 的 3 倍，缩减量也是。',
  },
  {
    key: 'basis',
    name: '起点',
    aim: '让 B 和 A 一样宽',
    bases: [60, 100, 120],
    target: 0,
    hint: '三张纸分到的增量一样。看看 A 从哪起步。',
    ask: 'B 的 60px 是哪一步的宽度？',
    answers: ['分配前', '分配后'],
    right: 0,
    wrong: '60px 再加分到的 20px，才是最终宽度。',
    why: 'A 和 B 都从 60px 开始，各加 20px。',
  },
] as const

export function nextStep(round: number, start: number, d: number) {
  if (round !== 2)
    return start + (round === 1 ? -d : d)
  if (!d)
    return start
  return ((d > 0 ? Math.floor(start / 10) : Math.ceil(start / 10)) + d) * 10
}

export function lessonState(index: number, step: number) {
  const q = quests[index]
  const s = freeState()
  s.items.forEach((item, i) =>
    Object.assign(item, { size: 40, basis: `${q.bases[i]}px`, grow: index === 1 ? 0 : 1 }),
  )
  if (q.key === 'basis')
    s.items[1].basis = `${step}px`
  else s.items[1][q.key] = step
  return s
}

export function caseState(index: number, variant = false) {
  const s = freeState()
  if (index === 3)
    s.container.width = 200
  s.items.forEach((item, i) => {
    switch (index) {
      case 0:
        if (variant)
          item.basis = '80px'
        break
      case 1:
        item.grow = 0
        item.size = 40
        item.basis = variant ? '120px' : `${[200, 120, 80][i]}px`
        break
      case 2:
        item.size = [60, 90, 120][i]
        item.basis = variant && i === 1 ? '0' : 'auto'
        break
      case 3:
        item.grow = 0
        item.size = 120
        item.basis = 'auto'
        item.minWidthAuto = !variant
    }
  })
  return s
}
