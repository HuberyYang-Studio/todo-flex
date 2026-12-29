import { describe, expect, it } from 'vitest'

describe('useOverlay', () => {
  it('记录当前悬停的盒子，移开时清空', () => {
    const { hoveredId, setHovered } = useOverlay()

    setHovered('item-2')
    expect(hoveredId.value).toBe('item-2')

    setHovered(null)
    expect(hoveredId.value).toBeNull()
  })
})
