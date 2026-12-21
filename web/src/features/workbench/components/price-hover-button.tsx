import { IconPlus } from '@tabler/icons-react'
import { useSyncExternalStore } from 'react'

import type { PriceHoverStore } from '../state/price-hover-store'

type Props = {
	store: PriceHoverStore
	label: string
	onAdd: (price: number) => void
}

export const PriceHoverButton = ({ store, label, onAdd }: Props) => {
	const hover = useSyncExternalStore(store.subscribe, store.get)
	if (!hover) return null
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			onClick={() => onAdd(hover.price)}
			className="absolute z-20 flex size-5 cursor-pointer items-center justify-center rounded-full border border-muted-foreground/60 bg-background text-muted-foreground hover:border-foreground hover:text-foreground"
			style={{ top: hover.y - 10, right: hover.axisWidth + 4 }}
		>
			<IconPlus className="size-3.5" />
		</button>
	)
}
