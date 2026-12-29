import { decodeOrDefault } from '~/core/urlCodec'

export type Entry = { kind: 'lesson', index: number, step: number, issue?: 'lesson' }
  | ({ kind: 'free' } & ReturnType<typeof decodeOrDefault>)

export function readEntry(search: string, hash: string): Entry {
  const fragment = hash.slice(1)
  for (const source of [search, fragment]) {
    if (new URLSearchParams(source).has('v'))
      return { kind: 'free', ...decodeOrDefault(source) }
  }
  const match = /^lesson=([012])&step=(0|[1-9]\d{0,2})$/.exec(fragment)
  if (match) {
    const index = Number(match[1])
    const step = Number(match[2])
    if (index === 2 ? step >= 10 && step <= 120 : step <= 10)
      return { kind: 'lesson', index, step }
  }
  const fallback = { kind: 'lesson', index: 0, step: 1 } as const
  return new URLSearchParams(fragment).has('lesson') ? { ...fallback, issue: 'lesson' } : fallback
}

export const initialEntry = typeof location === 'undefined'
  ? readEntry('', '')
  : readEntry(location.search, location.hash)
