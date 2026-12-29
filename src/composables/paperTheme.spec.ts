import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('纸面首帧不再应用或覆盖用户原主题', () => {
  const html = readFileSync('index.html', 'utf8')
  expect(html).not.toContain('localStorage')
  expect(html).not.toContain('classList.toggle')
})
