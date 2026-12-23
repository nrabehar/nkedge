import type { ComponentProps } from 'react'

export function Listbox(props: ComponentProps<'div'>) {
	return <div role="listbox" {...props} />
}

export function ListboxOption({
	selected,
	...props
}: ComponentProps<'div'> & { selected: boolean }) {
	return <div role="option" aria-selected={selected} {...props} />
}
