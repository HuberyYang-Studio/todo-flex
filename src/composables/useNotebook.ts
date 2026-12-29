import type { FlexState } from '~/core/types'

export function useNotebook() {
  const { state, replaceState } = useFlexState()
  const field = ref('grow')
  const mode = ref('item')
  const at = ref(-1)

  // 快照与当前布局不能共享可变的元素对象，也不能丢掉不在面板上的值。
  function snapshot() {
    return { layout: structuredClone(toRaw(state)), mode: mode.value, field: field.value }
  }

  function restore(saved: ReturnType<typeof snapshot>) {
    replaceState(saved.layout)
    mode.value = saved.mode
    field.value = saved.field
  }

  let previous: ReturnType<typeof snapshot> | undefined
  function openCase(index: number, next: FlexState) {
    previous ??= snapshot()
    at.value = index
    replaceState(next)
    mode.value = 'item'
  }

  function back() {
    if (!previous)
      return
    restore(previous)
    previous = undefined
    at.value = -1
  }

  return { field, mode, at, snapshot, restore, openCase, back }
}
