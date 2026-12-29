import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('useShareUrl', () => {
  let stop: (() => void) | undefined

  beforeEach(() => {
    vi.useFakeTimers()
    useFlexState().resetState()
  })

  afterEach(() => {
    stop?.()
    stop = undefined
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  /** 改一次状态，然后把防抖窗口走完 */
  async function change(mutate: () => void) {
    mutate()
    await nextTick()
    await vi.advanceTimersByTimeAsync(500)
  }

  it('状态变化后把短码写进地址栏', async () => {
    const replace = vi.spyOn(globalThis.history, 'replaceState')
    stop = useShareUrl()

    await change(() => {
      useFlexState().state.container.direction = 'column'
    })

    expect(replace).toHaveBeenCalledWith(null, '', expect.stringContaining('flex.column.'))
  })

  it('用 replaceState 写入，不往 history 里塞记录', async () => {
    const push = vi.spyOn(globalThis.history, 'pushState')
    vi.spyOn(globalThis.history, 'replaceState')
    stop = useShareUrl()

    await change(() => {
      useFlexState().state.container.rowGap = 24
    })

    expect(push).not.toHaveBeenCalled()
  })

  it('连续改动只写一次，拖拽容器时不会把地址栏刷爆', async () => {
    const replace = vi.spyOn(globalThis.history, 'replaceState')
    stop = useShareUrl()

    // 模拟拖拽手柄：一串高频的宽度变化
    for (const width of [300, 360, 420, 480, 540]) {
      useFlexState().state.container.width = width
      await nextTick()
    }
    await vi.advanceTimersByTimeAsync(500)

    expect(replace).toHaveBeenCalledOnce()
    expect(replace).toHaveBeenCalledWith(null, '', expect.stringContaining('.540.'))
  })

  it('停掉之后不再写地址栏', async () => {
    const replace = vi.spyOn(globalThis.history, 'replaceState')
    stop = useShareUrl()
    stop()
    stop = undefined

    await change(() => {
      useFlexState().state.container.direction = 'column'
    })

    expect(replace).not.toHaveBeenCalled()
  })
})

it('临时值不落地址，300ms 后写一次，失焦补齐并清除冲突查询', async () => {
  vi.useFakeTimers()
  const replace = vi.spyOn(history, 'replaceState')
  const link = ref<string | null>('#lesson=0&step=1')
  const stop = useShareUrl(() => link.value)
  try {
    link.value = null
    await nextTick()
    await vi.advanceTimersByTimeAsync(500)
    expect(replace).not.toHaveBeenCalled()
    link.value = '#lesson=0&step=2'
    await nextTick()
    await vi.advanceTimersByTimeAsync(299)
    expect(replace).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(replace).toHaveBeenCalledOnce()
    link.value = '#lesson=1&step=3'
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('pagehide'))
    expect(location.search).toBe('')
    expect(location.hash).toBe(link.value)
    expect(replace).toHaveBeenCalledTimes(2)
  }
  finally {
    stop()
    vi.useRealTimers()
    vi.restoreAllMocks()
  }
})

it('合法原型哈希只迁移一次，后续打开案例不能丢掉原布局', async () => {
  vi.useFakeTimers()
  const url = '?v=1&c=iflex.rr.wrap.fs.stretch.normal.8.18.720.320&i=1-1-25~25-2-auto-60-1-1,2-1-80px-0-auto-80-0-0&sel=1'
  history.replaceState(null, '', `/#${url.slice(1)}`)
  const replace = vi.spyOn(history, 'replaceState')
  const stop = useShareUrl(() => url)
  try {
    await vi.advanceTimersByTimeAsync(300)
    stop.flush()
    expect(location.search).toBe(url)
    expect(location.hash).toBe('')
    expect(replace).toHaveBeenCalledOnce()
  }
  finally {
    stop()
    vi.restoreAllMocks()
    vi.useRealTimers()
    history.replaceState(null, '', '/')
  }
})

it('同一次导航只处理一次，卸载后不再接收旧事件', () => {
  const restore = vi.fn()
  const stop = useShareUrl(() => '#lesson=1&step=2', restore)
  try {
    history.replaceState(null, '', '/#lesson=1&step=2')
    window.dispatchEvent(new Event('popstate'))
    window.dispatchEvent(new Event('hashchange'))
    expect(restore).toHaveBeenCalledExactlyOnceWith({ kind: 'lesson', index: 1, step: 2 })
    stop()
    history.replaceState(null, '', '/#lesson=2&step=60')
    window.dispatchEvent(new Event('hashchange'))
    expect(restore).toHaveBeenCalledOnce()
  }
  finally {
    stop()
    history.replaceState(null, '', '/')
  }
})

it('地址已切换而事件还没到时，旧计时器和失焦都不能覆盖目标', async () => {
  vi.useFakeTimers()
  const link = ref('#lesson=0&step=1')
  const stop = useShareUrl(() => link.value, vi.fn())
  try {
    link.value = '#lesson=0&step=2'
    history.replaceState(null, '', '/#lesson=2&step=60')
    await vi.advanceTimersByTimeAsync(300)
    window.dispatchEvent(new Event('blur'))
    expect(location.hash).toBe('#lesson=2&step=60')
  }
  finally {
    stop()
    vi.useRealTimers()
    history.replaceState(null, '', '/')
  }
})
