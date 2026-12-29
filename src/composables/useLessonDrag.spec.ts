import { expect, it } from 'vitest'
import { nextStep } from '~/data/experiments'

it.each([
  [0, 1, 1, 2],
  [1, 1, -1, 2],
  [2, 59, 1, 60],
  [2, 59, -1, 50],
  [2, 59, 0, 59],
])('第 %i 题从 %i 移动 %i 档', (round, start, d, expected) => {
  expect(nextStep(round, start, d)).toBe(expected)
})

it('无活动指针时取消不产生提交', () => {
  const scope = effectScope()
  scope.run(() => {
    const { pencil, cancel } = useLessonDrag(ref(true), ref(0), ref(1), ref(-1), ref(false), () => {
      throw new Error('意外提交')
    })
    cancel()
    expect(pencil.value).toBeNull()
  })
  scope.stop()
})

it('指针按下前先提交输入，拖动取消时恢复新起点', () => {
  const scope = effectScope()
  const input = document.createElement('input')
  const stage = document.createElement('div')
  stage.innerHTML = '<div></div><div class="stage-item"><button class="pickBlock"></button></div>'
  document.body.append(input, stage)
  try {
    const amount = ref(1)
    input.addEventListener('blur', () => {
      amount.value = 4
    })
    input.focus()
    const drag = scope.run(() =>
      useLessonDrag(ref(true), ref(0), amount, ref(-1), ref(false), (n) => {
        amount.value = n
      }),
    )!
    const target = stage.querySelector('button')!
    target.addEventListener('pointerdown', drag.begin)
    target.dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true, pointerId: 1 }))
    expect(drag.pencil.value?.start).toBe(4)
    amount.value = 5
    drag.cancel()
    expect(amount.value).toBe(4)
  }
  finally {
    scope.stop()
    input.remove()
    stage.remove()
  }
})
