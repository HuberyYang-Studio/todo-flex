import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { decodeOrDefault } from '~/core/urlCodec'
import ThePlayground from './ThePlayground.vue'

afterEach(() => {
  vi.unstubAllGlobals()
  useFlexState().resetState()
})
async function setup() {
  const app = mount(ThePlayground, { attachTo: document.body })
  if (app.find('.paths button:last-child').exists())
    await app.get('.paths button:last-child').trigger('click')
  return app
}
it('按需查看推导、原生舞台、元素选择和重置', async () => {
  const app = await setup()
  expect(app.get('[data-testid="stage"]').attributes('style')).toContain('324px')
  expect(app.find('.math').exists()).toBe(false)
  await app.get('.pickBlock').trigger('click')
  expect(app.get('.tabs').text()).toContain('元素 A')
  await app.get('.readPx').trigger('click')
  expect(app.get('.math').text()).toContain('理论')
  expect(app.get('details').text()).toContain('查看完整推导')
  app.unmount()
})
it('增删限制、选中补位和键盘输入互不干扰', async () => {
  const app = await setup()
  const { state } = useFlexState()
  const plus = app.get('[aria-label="新增元素"]')
  const minus = app.get('[aria-label="移除选中元素"]')
  for (let i = 0; i < 5; i++) await plus.trigger('click')
  expect(plus.attributes('disabled')).toBeDefined()
  expect(state.items.at(-1)?.basis).toBe('60px')
  await app.get('.stepper input').trigger('keydown', { key: 'Delete' })
  expect(state.items).toHaveLength(8)
  for (let i = 0; i < 7; i++) await minus.trigger('click')
  expect(minus.attributes('disabled')).toBeDefined()
  expect(state.selectedId).toBe(state.items[0].id)
  app.unmount()
})
it('拒绝复制时只选中当前布局的文本', async () => {
  const app = await setup()
  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
  await app.get('[aria-label="复制 CSS"]').trigger('click')
  await nextTick()
  const field = app.get('textarea').element
  expect(field.value).toBe(useFlexState().css.value)
  expect(field.selectionEnd).toBe(field.value.length)
  expect(app.text()).not.toContain('已复制')
  app.unmount()
})

it('复制完成前不提示成功，成功后保留当前选择', async () => {
  const app = await setup()
  let finish!: () => void
  const writeText = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      }),
  )
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await app.get('[aria-label="复制 CSS"]').trigger('click')
  expect(writeText).toHaveBeenCalledWith(useFlexState().css.value)
  expect(app.text()).not.toContain('已复制')
  finish()
  await nextTick()
  await nextTick()
  expect(app.text()).toContain('已复制')
  expect(useFlexState().state.selectedId).toBe('item-2')
  app.unmount()
})

it('无理论值时仍然允许查看浏览器实测与原因', async () => {
  const app = await setup()
  useFlexState().state.items[1].basis = '15vw'
  await app.get('.explanation').trigger('click')
  expect(app.get('.summary').text()).toContain('暂无理论值')
  expect(app.get('.summary').text()).not.toContain('理论 0')
  app.unmount()
})

it('历史链接按 order 重排，B 的推导与步进仍从 B 的起点开始', async () => {
  const app = await setup()
  const { state, replaceState } = useFlexState()
  replaceState(decodeOrDefault('?v=1&c=iflex.rr.wrap.fs.stretch.normal.8.18.720.320&i=1-1-25~25-2-auto-60-1-1,2-1-80px-0-auto-80-0-0&sel=1').state)
  await nextTick()
  await app.get('.explanation').trigger('click')
  expect(app.get('.summary strong').text()).toContain('80px + 294.7px ≈ 374.7px')
  await app.get('dialog header button').trigger('click')
  await app.get('[aria-label="增大 flex-basis"]').trigger('click')
  expect(state.items[1].basis).toBe('90px')
  app.unmount()
})

it('切换推导对象保留键盘焦点并收起之前的完整推导', async () => {
  const app = await setup()
  await app.get('.explanation').trigger('click')
  const letter = app.get<HTMLButtonElement>('.letters button')
  app.get<HTMLDetailsElement>('details').element.open = true
  letter.element.focus()
  await letter.trigger('click')
  expect(document.activeElement === letter.element).toBe(true)
  expect(app.get<HTMLDetailsElement>('details').element.open).toBe(false)
  app.unmount()
})

it('键盘操作增删至边界后焦点移到可用的相邻按钮', async () => {
  const app = await setup()
  const minus = app.get<HTMLButtonElement>('[aria-label="移除选中元素"]')
  const plus = app.get<HTMLButtonElement>('[aria-label="新增元素"]')
  minus.element.focus()
  await minus.trigger('click')
  await minus.trigger('click')
  expect(document.activeElement === plus.element).toBe(true)
  for (let i = 0; i < 7; i++) await plus.trigger('click')
  expect(document.activeElement === minus.element).toBe(true)
  app.unmount()
})

describe('同标签页练习链接', () => {
  const navigate = async (path: string, event = 'hashchange') => {
    history.replaceState(null, '', path)
    window.dispatchEvent(new Event(event))
    await nextTick()
  }

  afterEach(() => {
    history.replaceState(null, '', '/')
    vi.useRealTimers()
  })

  it('回退到同一字段时，放弃未提交的草稿', async () => {
    const app = mount(ThePlayground, { attachTo: document.body })
    try {
      await navigate('/#lesson=2&step=90')
      const input = app.get<HTMLInputElement>('.stepper input')
      input.element.focus()
      input.element.value = '77'
      await input.trigger('input')
      await navigate('/#lesson=2&step=60', 'popstate')
      expect(app.get<HTMLInputElement>('.stepper input').element.value).toBe('60px')
      expect(useFlexState().state.items[1].basis).toBe('60px')
    }
    finally { app.unmount() }
  })

  it('只为明确出错的练习链接提示恢复首题', async () => {
    const app = mount(ThePlayground)
    try {
      await navigate('/#other')
      expect(app.find('.toast').exists()).toBe(false)
      await navigate('/#lesson=2&step=0')
      expect(app.get('.toast').text()).toContain('首题')
      await navigate('/#lesson=0&step=0')
      expect(app.find('.toast').exists()).toBe(false)
    }
    finally { app.unmount() }
  })

  it('切题、同题换档与去掉片段均服从新地址，0 份也能恢复', async () => {
    const app = mount(ThePlayground)
    try {
      await navigate('/#lesson=1&step=2')
      expect(app.get('.learning .key').text()).toBe('flex-shrink')
      await navigate('/#lesson=2&step=60')
      expect(app.get<HTMLInputElement>('.stepper input').element.value).toBe('60px')
      await navigate('/#lesson=2&step=59')
      expect(app.get<HTMLInputElement>('.stepper input').element.value).toBe('59px')
      await navigate('/#lesson=0&step=0')
      expect(app.get<HTMLInputElement>('.stepper input').element.value).toBe('0')
      await navigate('/')
      expect(app.get<HTMLInputElement>('.stepper input').element.value).toBe('1')
    }
    finally { app.unmount() }
  })

  it('浏览器回退先于延迟写入，后续站内调节仍可正常写回', async () => {
    vi.useFakeTimers()
    const app = mount(ThePlayground)
    try {
      await app.get('.stepper button:last-child').trigger('click')
      await vi.advanceTimersByTimeAsync(299)
      await navigate('/#lesson=1&step=2', 'popstate')
      window.dispatchEvent(new Event('hashchange'))
      window.dispatchEvent(new Event('blur'))
      await vi.advanceTimersByTimeAsync(500)
      expect(location.hash).toBe('#lesson=1&step=2')
      expect(app.get('.learning .key').text()).toBe('flex-shrink')
      await app.get('.stepper button:last-child').trigger('click')
      await vi.advanceTimersByTimeAsync(300)
      expect(location.hash).toBe('#lesson=1&step=3')
    }
    finally { app.unmount() }
  })

  it('进入案例后打开新链接，返回自由实验仍保留原布局', async () => {
    const app = await setup()
    try {
      await app.get('.stepper button:last-child').trigger('click')
      await app.get('.cases').trigger('click')
      await app.get('.caseList button').trigger('click')
      await navigate('/#lesson=2&step=60')
      expect(app.find('.example').exists()).toBe(false)
      await app.get('.paths button:last-child').trigger('click')
      expect(useFlexState().state.items[1].grow).toBe(2)
    }
    finally { app.unmount() }
  })
})
