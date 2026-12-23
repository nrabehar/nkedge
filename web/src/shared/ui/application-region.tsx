import type { ComponentProps } from 'react'

export function ApplicationRegion(props: ComponentProps<'div'>) {
	return <div role="application" tabIndex={0} {...props} />
}
