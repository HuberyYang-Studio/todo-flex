import { nextStep } from '~/data/experiments'

export function useLessonDrag(
  learning: Ref<boolean>,
  round: Ref<number>,
  amount: Ref<number>,
  answer: Ref<number>,
  tip: Ref<boolean>,
  adjust: (n: number) => void,
) {
  const { setScrubbing } = useFlip()
  const pencil = shallowRef<{
    id: number
    x: number
    start: number
    answer: number
    oldTip: boolean
    node: HTMLElement
  } | null>(null)
  function begin(e: PointerEvent) {
    const node = (e.target as Element).closest<HTMLElement>('.stage-item:nth-child(2) .pickBlock')
    if (!node || !learning.value || pencil.value || !e.isPrimary || e.button !== 0)
      return
    // 浏览器要到 pointerdown 之后才自动失焦，先让输入框提交再记录撤销起点。
    if (document.activeElement instanceof HTMLInputElement)
      document.activeElement.blur()
    node.setPointerCapture(e.pointerId)
    pencil.value = {
      id: e.pointerId,
      x: e.clientX,
      start: amount.value,
      answer: answer.value,
      node,
      oldTip: tip.value,
    }
    setScrubbing(true)
  }
  function move(e: PointerEvent) {
    const p = pencil.value
    if (!p || p.id !== e.pointerId)
      return
    const stride = round.value === 2 ? 20 : 38
    const steps = Math.trunc((e.clientX - p.x) / stride)
    adjust(nextStep(round.value, p.start, steps))
  }
  // 同帧只执行最后一次移动。松手使用最终坐标，取消时连排队的移动一起撤回。
  let frame = 0
  useEventListener(window, 'pointermove', (e) => {
    if (e.pointerId !== pencil.value?.id)
      return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => move(e))
  })
  function finish(revert: boolean) {
    const p = pencil.value
    if (!p)
      return
    cancelAnimationFrame(frame)
    pencil.value = null
    if (revert) {
      adjust(p.start)
      answer.value = p.answer
      tip.value = p.oldTip
    }
    if (p.node.hasPointerCapture(p.id))
      p.node.releasePointerCapture(p.id)
    setScrubbing(false)
  }
  function cancel() {
    finish(true)
  }
  useEventListener(window, 'pointerup', (e) => {
    if (pencil.value?.id === e.pointerId) {
      move(e)
      finish(false)
    }
  })
  useEventListener(window, ['pointercancel', 'lostpointercapture'], (e) => {
    if (pencil.value?.id === (e as PointerEvent).pointerId)
      cancel()
  })
  useEventListener(window, 'blur', cancel)
  useEventListener(window, 'resize', cancel)
  useEventListener(document, 'visibilitychange', () => {
    if (document.hidden)
      cancel()
  })
  useEventListener(
    document,
    'pointerdown',
    (e) => {
      if (pencil.value && pencil.value.id !== e.pointerId)
        cancel()
    },
    true,
  )
  useEventListener(window, 'keydown', (e) => {
    if (e.key === 'Escape')
      cancel()
    if (
      !learning.value
      || pencil.value
      || !(e.target as Element)?.closest?.('.stage-item:nth-child(2) .pickBlock')
    ) {
      return
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      adjust(nextStep(round.value, amount.value, e.key === 'ArrowRight' ? 1 : -1))
    }
  })

  onScopeDispose(cancel)

  return { begin, cancel, pencil }
}
