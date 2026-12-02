import type { CSSProperties } from 'react'

type CSSVars = CSSProperties & Record<`--${string}`, string | number | undefined>

export const cssVars = (vars: CSSVars): CSSProperties => vars
