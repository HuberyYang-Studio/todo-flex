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
