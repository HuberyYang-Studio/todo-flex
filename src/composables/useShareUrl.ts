import type { Entry } from '~/data/entry'
import { encode } from '~/core/urlCodec'
import { readEntry } from '~/data/entry'

/** 只持久化已确认的值。临时案例和正在拖动的值由调用方返回 null。 */
export function useShareUrl(source?: () => string | null, restore?: (entry: Entry) => void) {
  const { state, shareIssue } = useFlexState()
  const current = source ?? (() => encode(state))
  let timer: ReturnType<typeof setTimeout> | undefined
  let address = location.href
  let last: string | null

  function remember(invalid: boolean) {
    clearTimeout(timer)
    last = current()
    if (source && !invalid && location.hash && last?.startsWith('?v=')) {
      last = null
      schedule()
    }
  }

  function navigate() {
    // 同一次历史跳转可能同时触发 popstate 和 hashchange，只取最新的地址。
    if (!restore || address === location.href)
      return
    const entry = readEntry(location.search, location.hash)
    restore(entry)
    address = location.href
    remember(entry.kind === 'free' && !!entry.issue)
  }

  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(flush, 300)
  }

  function flush() {
    clearTimeout(timer)
    // 浏览器已切走但导航事件还在排队时，不让旧计时器或失焦覆盖新链接。
    if (location.href !== address)
      return
    const next = current()
    if (!next || last === next)
      return
    history.replaceState(null, '', next.startsWith('#') ? location.pathname + next : next)
    address = location.href
    last = next
  }

  remember(!!shareIssue.value)
  const unwatch = watch(current, schedule, { flush: 'sync' })
  window.addEventListener('popstate', navigate)
  window.addEventListener('hashchange', navigate)
  window.addEventListener('pagehide', flush)
  window.addEventListener('blur', flush)
  function stop() {
    clearTimeout(timer)
    unwatch()
    window.removeEventListener('popstate', navigate)
    window.removeEventListener('hashchange', navigate)
    window.removeEventListener('pagehide', flush)
    window.removeEventListener('blur', flush)
  }
  onScopeDispose(stop, true)
  return Object.assign(stop, { flush })
}
