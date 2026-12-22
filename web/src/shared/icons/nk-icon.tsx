import { ICON_STYLE, icons } from '@nkedge/icons'
import type { IconName } from '@nkedge/icons'
import type { SVGProps } from 'react'

export type NkIcon = (props: SVGProps<SVGSVGElement>) => React.JSX.Element

export const nkIcon = (name: IconName): NkIcon => {
	const nodes = icons[name]
	const component: NkIcon = (props) => (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width={24}
			height={24}
			viewBox={ICON_STYLE.viewBox}
			fill="none"
			stroke="currentColor"
			strokeWidth={ICON_STYLE.strokeWidth}
			strokeLinecap={ICON_STYLE.strokeLinecap}
			strokeLinejoin={ICON_STYLE.strokeLinejoin}
			aria-hidden="true"
			{...props}
		>
			{nodes.map((node, index) =>
				node[0] === 'path' ? (
					<path
						key={index}
						d={node[1].d}
						fill={node[1].filled ? 'currentColor' : 'none'}
						fillOpacity={node[1].opacity}
						stroke={node[1].opacity === undefined ? undefined : 'none'}
					/>
				) : (
					<circle
						key={index}
						cx={node[1].cx}
						cy={node[1].cy}
						r={node[1].r}
						fill={node[1].filled ? 'currentColor' : 'none'}
						stroke={node[1].filled ? 'none' : undefined}
					/>
				),
			)}
		</svg>
	)
	return component
}
