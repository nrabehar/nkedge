import { catalog } from './catalog'
import type { BuiltinScript } from './tool-types'

export type { BuiltinScript }

export const builtinScripts = (): readonly BuiltinScript[] => catalog().scripts

export const findBuiltin = (id: string): BuiltinScript | undefined =>
	catalog().scripts.find((item) => item.id === id)
