import { px } from '~/core/labels'

export function useFeedback(mode: Ref<string>, field: Ref<string>) {
  const { derived } = useFlexState()
  const { active, label, stats, line, warn, actual, theory, group, row, size, textOf } = useReadings()
  const info = computed<Record<string, string>>(() => ({
    grow: '有空位时，按份数分配多余空间。',
    shrink: '空间不够，按系数 × 起始尺寸分摊。',
    basis: '伸缩前的起点，沿主轴计算。',
    alignSelf: '单独对齐这个元素，auto 跟随容器。',
    direction: '决定主轴方向，也决定元素的排列顺序。',
    wrap: `一${group.value}放不下时，是否另起一${group.value}。`,
    justifyContent: '分配伸缩后主轴上剩余的空间。',
    alignItems: `控制同一${group.value}内各元素在交叉轴上的对齐。`,
    alignContent: `换行后，控制各${group.value}在交叉轴上的分布。`,
    gap:
      size.value.rowGap !== size.value.columnGap
        ? `行 ${px(size.value.rowGap)}，列 ${px(size.value.columnGap)}。修改后统一间距。`
        : `相邻元素和${group.value}之间留出的间隔。`,
  }))
  const feedback = computed(() => {
    const i = stats.value
    const l = line.value
    const n = label.value
    const k = field.value
    if (warn.value?.rule === 'min-width-auto') {
      return (
        `${n} 理论 ${theory.value}，实际 ${actual.value}。${row.value ? '最小宽度' : '最小高度'}受内容限制。`
      )
    }
    if (warn.value?.severity === 'warn')
      return `${n} 实际 ${actual.value}，理论 ${theory.value}。${textOf(warn.value)}`
    if (i.finalMainSize == null)
      return `${n} 由浏览器计算，实测 ${actual.value}。`
    if (mode.value === 'box') {
      if (k === 'direction') {
        return (
          `主轴${{ 'row': '向右', 'row-reverse': '向左', 'column': '向下', 'column-reverse': '向上' }[
            size.value.direction
          ]}，现在标出的是元素的${row.value ? '宽度。' : '高度。'}`
        )
      }
      if (k === 'wrap') {
        return size.value.wrap === 'nowrap'
          ? '不换行。缩小容器，观察元素如何收缩。'
          : `当前排成 ${derived.value.lines.length} ${group.value}。每${group.value}各自分配空间。`
      }
      if (k === 'alignContent') {
        return size.value.wrap === 'nowrap'
          ? '当前不换行，align-content 不生效。先试试 wrap。'
          : `当前 ${derived.value.lines.length} ${group.value}。拉大容器的${row.value ? '高度' : '宽度'}，比较各${group.value}的分布。`
      }
      if (k === 'alignItems')
        return `沿${row.value ? '竖直' : '水平'}方向对齐。单独指定 align-self 的元素优先用自己的设置。`
      if (k === 'justifyContent' && Math.abs(l.remainingFreeSpace ?? 0) < 0.01) {
        return l.freeSpace > 0
          ? '剩余空间已被分完。把各元素的 grow 都设为 0 再试试。'
          : '没有多余空间可分配。先拉大容器，再把 grow 设为 0。'
      }
      if (k === 'gap' && size.value.rowGap !== size.value.columnGap)
        return info.value.gap
      if (k === 'gap') {
        return (
          `每个间隙占 ${px(row.value ? size.value.columnGap : size.value.rowGap)}，先扣除间隙，再分配空间。`
        )
      }
      return (
        `当前${group.value}伸缩后${(l.remainingFreeSpace ?? 0) < 0
          ? `溢出 ${px(-l.remainingFreeSpace!)}`
          : `剩余 ${px(l.remainingFreeSpace ?? 0)}`}。点一个元素看它的尺寸。`
      )
    }
    if (k === 'alignSelf') {
      return active.value.alignSelf === 'auto'
        ? `${n} 跟随容器的 ${size.value.alignItems} 对齐。`
        : `${n} 单独采用 ${active.value.alignSelf}，其他元素保持原来的对齐。`
    }
    if (k === 'shrink' && l.freeSpace >= 0)
      return `没有空间缺口，shrink 暂不生效。缩小容器的${row.value ? '宽度' : '高度'}试试。`
    if (k === 'grow' && l.freeSpace <= 0)
      return `没有剩余空间，grow 暂不生效。拉大容器的${row.value ? '宽度' : '高度'}试试。`
    const delta = i.deltaFromGrow || i.deltaFromShrink
    if (k === 'basis') {
      return (
        `${n} 从 ${px(i.basisResolved)} 起算，${delta === 0
          ? '没有伸缩。'
          : `${(delta < 0 ? '缩小 ' : '增加 ') + px(Math.abs(delta))}，得到 ${theory.value}。`}`
      )
    }
    const prefix = derived.value.lines.length > 1 ? `本${group.value}` : ''
    return (
      `${prefix
      + (l.freeSpace < 0
        ? `需缩小 ${px(-l.freeSpace)}，${n} 让出 ${px(-i.deltaFromShrink)}`
        : `剩余 ${px(l.freeSpace)}，${n} 分到 ${px(i.deltaFromGrow)}`)}。`
    )
  })

  return { feedback, info }
}
