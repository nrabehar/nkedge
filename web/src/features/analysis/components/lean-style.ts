import { IconArrowDownRight, IconArrowUpRight, IconMinus } from '@tabler/icons-react'

import type { Lean } from '../engine/reading'

export const LEAN_ICONS = {
	up: IconArrowUpRight,
	down: IconArrowDownRight,
	flat: IconMinus,
} as const
export const LEAN_TONES: Record<Lean, string> = {
	up: 'text-up',
	down: 'text-down',
	flat: 'text-muted-foreground',
}
