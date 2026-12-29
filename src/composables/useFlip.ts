import type { MaybeRefOrGetter } from 'vue'
import type { Direction } from '~/core/types'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { isRowDirection } from '~/core/axis'
import { motion } from '~/visual/motion'

gsap.registerPlugin(Flip)

/** 连续拖拽期间跳过 Flip 直接跟手：手已经到了、方块还在追，反而拖泥带水 */
const scrubbing = ref(false)

function setScrubbing(value: boolean): void {
  scrubbing.value = value
}

// 不能只靠控件自己的 @pointerup：拖到控件外面松手时事件不落回控件，
// scrubbing 会永久卡在 true，之后所有动画都被静默抑制
if (typeof window !== 'undefined') {
  const release = (): void => setScrubbing(false)
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  window.addEventListener('blur', release)
}

/**
 * 挤压拉伸：起步时沿主轴拉长、垂直方向变窄，再弹回原形。
 * 形变打在内层 .stage-box 上，与 Flip 写在外层的位移各用各的 transform，互不覆盖。
 */
function squash(items: ArrayLike<HTMLElement>, direction: Direction) {
  const boxes = Array.from(items)
    .map(el => el.querySelector<HTMLElement>('.stage-box'))
    .filter((box): box is HTMLElement => box !== null)
  if (boxes.length === 0)
    return

  const along = 1 + motion.squashAmount
  const across = 1 - motion.squashAmount * 0.6
  const isRow = isRowDirection(direction)

  return gsap.fromTo(
    boxes,
    { scaleX: isRow ? along : across, scaleY: isRow ? across : along },
    {
      scaleX: 1,
      scaleY: 1,
      duration: motion.squashDuration,
      ease: motion.squashEase,
      stagger: motion.layoutStagger,
      // 收尾抹掉痕迹，免得和 CSS 的悬停缩放打架
      clearProps: 'scaleX,scaleY,transform',
    },
  )
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/**
 * 由 DemoStage 在 setup 里调用一次。
 * flush 'pre' 让回调跑在 DOM 更新之前，Flip.getState() 拍到的是旧位置；nextTick 之后已是新布局，Flip.from() 补上过渡。
 */
function observeFlip(
  target: MaybeRefOrGetter<HTMLElement | undefined | null>,
  lesson?: () => boolean | undefined,
): void {
  const { state } = useFlexState()
  const { pause, resume } = useMeasure()

  let playing: ReturnType<typeof Flip.from> | undefined
  let bounce: ReturnType<typeof squash>
  let revision = 0
  function finish() {
    revision++
    playing?.progress(1)
    playing = undefined
    bounce?.progress(1)
    bounce = undefined
  }
  const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  preference?.addEventListener?.('change', finish)
  onScopeDispose(() => {
    preference?.removeEventListener?.('change', finish)
    finish()
  })
  // 先结束上一轮位移，避免动画的内联样式被当成新一轮尺寸。
  watch(state, finish, { deep: true, flush: 'pre' })
  watch(
    () => {
      const c = state.container
      return [c.direction, c.wrap, c.justifyContent, c.alignItems, c.alignContent].join('|')
    },
    () => {
      const stage = toValue(target)
      if (!stage || scrubbing.value || lesson?.() || reducedMotion())
        return
      const items = stage.querySelectorAll<HTMLElement>('[data-item-id]')
      if (!items.length)
        return
      const ticket = revision
      const snapshot = Flip.getState(items)
      nextTick(() => {
        if (
          ticket !== revision
          || stage !== toValue(target)
          || scrubbing.value
          || lesson?.()
          || reducedMotion()
        ) {
          return
        }
        bounce = squash(items, state.container.direction)
        pause()
        playing = Flip.from(snapshot, {
          duration: motion.layoutDuration,
          ease: motion.layoutEase,
          stagger: motion.layoutStagger,
          absolute: state.container.wrap !== 'nowrap',
          onComplete: resume,
          onInterrupt: resume,
        })
      })
    },
    { flush: 'pre' },
  )
}

export function useFlip() {
  return { scrubbing, setScrubbing, observeFlip }
}
