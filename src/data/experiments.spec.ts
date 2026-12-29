import { expect, it } from 'vitest'
import { deriveLayout } from '~/core/deriveLayout'
import { caseState, lessonState } from './experiments'

it.each([
  [0, 2, [75, 110, 115]],
  [1, 2, [157.5, 90, 52.5]],
  [2, 60, [80, 80, 140]],
] as const)('练习 %i 由引擎算出目标尺寸', (index, step, expected) => {
  expect(deriveLayout(lessonState(index, step)).items.map(i => i.finalMainSize)).toEqual(expected)
})
it('四例切换条件只更改实验变量', () => {
  expect(caseState(0, true).items.map(i => i.basis)).toEqual(['80px', '80px', '80px'])
  expect(caseState(1).items.map(i => i.basis)).toEqual(['200px', '120px', '80px'])
  expect(caseState(1, true).items.every(i => i.basis === '120px')).toBe(true)
  expect(caseState(2, true).items[1]).toMatchObject({ basis: '0', size: 90 })
  expect(caseState(3).items.every(i => i.minWidthAuto && i.size === 120)).toBe(true)
  expect(caseState(3, true).items.some(i => i.minWidthAuto)).toBe(false)
  expect(deriveLayout(caseState(3)).items[1].finalMainSize).toBeCloseTo(58.67, 2)
})
