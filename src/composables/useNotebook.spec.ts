import { expect, it } from 'vitest'
import { createDefaultState } from '~/core/defaults'
import { encode } from '~/core/urlCodec'
import { readEntry } from '~/data/entry'

const legacy = '?v=1&c=iflex.rr.wrap.fs.stretch.normal.8.18.720.320&i=1-1-25~25-2-auto-60-1-1,2-1-80px-0-auto-80-0-0&sel=1'

it('查询优先，兼读原型自由布局', () => {
  expect(readEntry(legacy, '#lesson=2&step=60')).toMatchObject({ kind: 'free', issue: null })
  expect(readEntry('', legacy.replace('?', '#'))).toEqual(readEntry(legacy, ''))
  expect(readEntry('', '#lesson=1&step=2')).toEqual({ kind: 'lesson', index: 1, step: 2 })
})

it.each(['', '#other'])('普通入口不提示链接错误 %s', (hash) => {
  expect(readEntry('', hash)).toEqual({ kind: 'lesson', index: 0, step: 1 })
})

it.each(['#lesson=3&step=0', '#lesson=0&step=11', '#lesson=2&step=9', '#lesson=2&step=59x', '#lesson=1&step=1.5'])('非法练习恢复首题并提示 %s', (hash) => {
  expect(readEntry('', hash)).toEqual({ kind: 'lesson', index: 0, step: 1, issue: 'lesson' })
})

it.each(['?v=1', '?v=2', legacy.replace('80px', 'invalid')])('错误分享整条拒绝 %s', (query) => {
  expect(readEntry(query, '#lesson=2&step=60')).toMatchObject({ kind: 'free', issue: expect.any(String), state: createDefaultState() })
})

it('连续换例后只恢复进入前的布局及字段', () => {
  const { state, replaceState } = useFlexState()
  const entry = readEntry(legacy, '')
  if (entry.kind !== 'free')
    throw new Error('分享未识别')
  replaceState(entry.state)
  const book = useNotebook()
  book.field.value = 'basis'
  book.openCase(0, createDefaultState())
  book.openCase(1, createDefaultState())
  book.back()
  expect(encode(state)).toBe(legacy)
  expect(book.field.value).toBe('basis')
})
