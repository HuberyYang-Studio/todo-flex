export function useStageFrame(shelf: Readonly<ShallowRef<HTMLElement | null>>) {
  const { state } = useFlexState()
  const { measured } = useMeasure()
  const vw = ref(0)
  const vh = ref(0)
  useResizeObserver(shelf, ([entry]) => {
    vw.value = entry.contentRect.width
    vh.value = entry.contentRect.height
  })
  const size = computed(() => state.container)
  const frozen = shallowRef<{ w: number, h: number, x: number, y: number } | null>(null)
  const space = computed(() => {
    let x = 0
    let y = 0
    let w = size.value.width
    let h = size.value.height
    for (const item of measured.value?.items || []) {
      x = Math.min(x, item.left)
      y = Math.min(y, item.top)
      w = Math.max(w, item.left + item.width)
      h = Math.max(h, item.top + item.height)
    }
    return { x, y, w: w - x, h: h - y }
  })
  const frame = computed(() => frozen.value || space.value)
  const zoom = computed(() =>
    Math.max(
      0.24,
      Math.min(
        3.1,
        Math.floor(
          Math.min((vw.value - 4) / (frame.value.w + 64), (vh.value - 4) / (frame.value.h + 64)) * 100,
        ) / 100,
      ),
    ),
  )
  const board = computed(() => ({
    'width': `${(frame.value.w + 64) * zoom.value}px`,
    'height': `${(frame.value.h + 64) * zoom.value}px`,
    '--z': zoom.value,
  }))
  function pin(e: PointerEvent) {
    if (e.isPrimary && e.button === 0 && (e.target as Element).closest('.resizer'))
      frozen.value = { ...space.value }
  }
  useEventListener(window, ['pointerup', 'pointercancel', 'blur', 'lostpointercapture'], () => {
    frozen.value = null
  })

  return { frame, zoom, board, pin, frozen }
}
