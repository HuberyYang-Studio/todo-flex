import { measuredMainSize } from '~/core/axis'
import { itemLabel, px } from '~/core/labels'

export function useReadings() {
  const { state, selectedItem, derived } = useFlexState()
  const { measured } = useMeasure()
  const { byId, textOf } = useDiagnostics()
  const size = computed(() => state.container)
  const row = computed(() => size.value.direction.startsWith('row'))
  const active = computed(() => selectedItem.value || state.items[0])
  const index = computed(() => state.items.indexOf(active.value))
  const label = computed(() => itemLabel(index.value))
  // 推导按实际分行和 order 排列，字母索引只代表文档顺序。
  const stats = computed(() => derived.value.items.find(item => item.id === active.value.id)!)
  const line = computed(() => derived.value.lines[stats.value.lineIndex])
  const warn = computed(() => byId.value.get(active.value.id))
  const actual = computed(() => {
    const rec = measured.value?.items.find(x => x.id === active.value.id)
    return rec ? px(measuredMainSize(rec, size.value.direction)) : '—'
  })
  const theory = computed(() => (stats.value.finalMainSize == null ? '待测' : px(stats.value.finalMainSize)))
  const group = computed(() => (row.value ? '行' : '列'))
  const minName = computed(() => (row.value ? 'min-width' : 'min-height'))
  const sign = computed(() => stats.value.deltaFromGrow || stats.value.deltaFromShrink)
  const diagram = computed(
    () =>
      px(stats.value.basisResolved)
      + (sign.value < 0 ? ' − ' : ' + ')
      + px(Math.abs(sign.value))
      + ([stats.value.basisResolved, sign.value].some(v => Math.abs(v * 10 - Math.round(v * 10)) > 1e-6)
        ? ' ≈ '
        : ' = ')
      + theory.value,
  )
  const reason = computed(() => {
    const l = line.value
    const f = l.freeSpace
    const n = label.value
    if (!f)
      return `本${group.value}恰好装满，无需伸缩。`
    if (f > 0) {
      return (
        `本${group.value}余下 ${px(f)}，${n} 按增长份额分到 ${px(stats.value.deltaFromGrow)}。`
      )
    }
    return (
      `本${group.value}缺少 ${px(-f)}，按收缩系数和起始尺寸计算，${n} 应让出 ${px(Math.abs(stats.value.deltaFromShrink))}。`
    )
  })

  return {
    active,
    index,
    label,
    stats,
    line,
    warn,
    actual,
    theory,
    group,
    row,
    size,
    minName,
    diagram,
    reason,
    textOf,
  }
}
