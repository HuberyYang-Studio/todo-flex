import type { PropertyDef } from '~/data/flexProperties'
import { containerProperties, itemProperties } from '~/data/flexProperties'

const choices = [...containerProperties, ...itemProperties]
export type Control = Exclude<PropertyDef, { kind: 'boolean' }>
export type Quantity = Extract<Control, { kind: 'number' }>
export const catalog: Record<string, Control> = Object.fromEntries(choices.filter(p => p.kind !== 'boolean').map(p => [p.key, p]))
catalog.gap = { ...catalog.columnGap, key: 'gap', cssName: 'gap' }
