import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import ThePlayground from './ThePlayground.vue'

afterEach(() => {
  vi.unstubAllGlobals()
  useFlexState().resetState()
})

it('b 增加一份，实测舞台仍由真实布局驱动', async () => {
  const app = mount(ThePlayground)
  if (app.find('.paths button:last-child').exists())
    await app.get('.paths button:last-child').trigger('click')
  const { state, derived } = useFlexState()
  expect(state.container.width).toBe(324)
  await app.get('[aria-label="增大 flex-grow"]').trigger('click')
  expect(derived.value.items.map(i => i.finalMainSize)).toEqual([75, 110, 115])
  await app.get('[aria-label="重置"]').trigger('click')
  state.container.width = 244
  expect(derived.value.items.map(i => i.finalMainSize?.toFixed(1))).toEqual(['55.0', '73.3', '91.7'])
  app.unmount()
})

it('不等间距先分别显示，主动修改才合并', async () => {
  const app = mount(ThePlayground)
  if (app.find('.paths button:last-child').exists())
    await app.get('.paths button:last-child').trigger('click')
  const { container } = useFlexState().state
  Object.assign(container, { rowGap: 8, columnGap: 18 })
  await app.get('.tabs button').trigger('click')
  expect(app.get('#helpgap').text()).toContain('行 8px，列 18px')
  expect(container.rowGap).toBe(8)
  await app.get('[aria-label="增大 gap"]').trigger('click')
  expect([container.rowGap, container.columnGap]).toEqual([19, 19])
  app.unmount()
})

it.each(['auto', '0', '100px', '30%', 'content', '2em', 'calc(50% - 1px)'])(
  '只提交所选元素的合法起点 %s',
  async (v) => {
    const app = mount(ThePlayground)
    await app.get('.paths button:last-child').trigger('click')
    const input = app.get('[aria-label="flex-basis"]')
    await input.setValue(v)
    const { state, css } = useFlexState()
    expect(state.items.map(i => i.basis)).toEqual(['60px', v, '100px'])
    expect(css.value).toContain(v)
    app.unmount()
  },
)

it.each(['-1px', '<script>', '1 1 auto', '330', 'calc('])('练习不接受非法值或残缺草稿 %s', async (v) => {
  const app = mount(ThePlayground)
  await app.findAll('.tabs button')[2].trigger('click')
  const input = app.get('.stepper input')
  await input.setValue(v)
  expect(app.get('.toast').text()).toContain('10')
  expect(useFlexState().state.items[1].basis).toBe('100px')
  app.unmount()
})

it('自动补 px 后超出分享上限，仍保留原值', async () => {
  const app = mount(ThePlayground)
  await app.get('.paths button:last-child').trigger('click')
  await app.get('[aria-label="flex-basis"]').setValue(`${'0'.repeat(38)}1`)
  expect(useFlexState().state.items[1].basis).toBe('80px')
  app.unmount()
})
