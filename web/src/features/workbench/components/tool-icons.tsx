import type { ComponentType, ReactNode } from 'react'

import type { ToolIcon } from '../library/tool-factory'
import type { CursorMode } from '../state/workbench-state'

type DrawIcon = ComponentType<{ className?: string }>

const frame =
	(children: ReactNode): DrawIcon =>
	({ className }) => (
		<svg
			viewBox="0 0 28 28"
			width="28"
			height="28"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden
			className={className}
		>
			{children}
		</svg>
	)

const Node = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="2.4" />

const TOOL_ICONS: Record<ToolIcon, DrawIcon> = {
	trend: frame(
		<>
			<path d="M8 20 20 8" />
			<Node x={6.5} y={21.5} />
			<Node x={21.5} y={6.5} />
		</>,
	),
	ray: frame(
		<>
			<path d="M8 20 25 3" />
			<Node x={6.5} y={21.5} />
			<Node x={15.5} y={12.5} />
		</>,
	),
	extended: frame(
		<>
			<path d="M3 25 25 3" />
			<Node x={10} y={18} />
			<Node x={18} y={10} />
		</>,
	),
	horizontal: frame(
		<>
			<path d="M3 14h8.6M16.4 14H25" />
			<Node x={14} y={14} />
		</>,
	),
	horizontalRay: frame(
		<>
			<path d="M8.4 14H25" />
			<Node x={6} y={14} />
		</>,
	),
	vertical: frame(
		<>
			<path d="M14 3v8.6M14 16.4V25" />
			<Node x={14} y={14} />
		</>,
	),
	cross: frame(
		<>
			<path d="M3 14h8.6M16.4 14H25M14 3v8.6M14 16.4V25" />
			<Node x={14} y={14} />
		</>,
	),
	channel: frame(
		<>
			<path d="M8 17 20 5M10 24 22 12" />
			<Node x={6.5} y={18.5} />
			<Node x={21.5} y={3.5} />
			<Node x={8.5} y={25.5} />
		</>,
	),
	flat: frame(
		<>
			<path d="M8 19 20 9M4 7h20" />
			<Node x={6.5} y={20.5} />
			<Node x={21.5} y={7.5} />
		</>,
	),
	disjoint: frame(
		<>
			<path d="M8 11 21 5M7 23l14-8" />
			<Node x={6} y={11.5} />
			<Node x={22.5} y={4.5} />
			<Node x={5.5} y={23.5} />
			<Node x={22.5} y={14.5} />
		</>,
	),
	pitchfork: frame(
		<>
			<path d="M8.4 19.6 25 5M12 8l12-1M14 21l10-2M12 8l2 13" />
			<Node x={6.5} y={21.5} />
			<Node x={11} y={7} />
			<Node x={14.5} y={22} />
		</>,
	),
	schiff: frame(
		<>
			<path d="M10 17 25 8M12 6l12-2M14 22l10-5M12 6l2 16" />
			<Node x={8} y={18} />
			<Node x={11} y={5} />
			<Node x={14.5} y={23} />
		</>,
	),
	fib: frame(
		<>
			<path d="M10 6h15M10 11h15M10 17h15M10 22h15M6.5 8 6 20" />
			<Node x={6.5} y={6} />
			<Node x={6} y={22.5} />
		</>,
	),
	fibExtension: frame(
		<>
			<path d="M9 21 14 9M17 16h8M17 10h8M17 22h8" />
			<Node x={7.5} y={22.5} />
			<Node x={14} y={7} />
			<Node x={15} y={17} />
		</>,
	),
	timeZones: frame(
		<>
			<path d="M5 4v20M10 4v20M15 4v20M24 4v20" />
		</>,
	),
	cycle: frame(
		<>
			<path d="M3 15c3-9 5-9 7.5 0s4.5 9 7.5 0 4-9 7-9" />
			<path d="M10.5 4v20M18 4v20" />
		</>,
	),
	abcd: frame(
		<>
			<path d="M7 21 12 8l7 11 3-12" />
			<Node x={5.5} y={22.5} />
			<Node x={12} y={6.5} />
			<Node x={19} y={20} />
			<Node x={22.5} y={5.5} />
		</>,
	),
	xabcd: frame(
		<>
			<path d="M6 17 10 6l6 11 3-9 5 12" />
			<Node x={5} y={19} />
			<Node x={10} y={4.5} />
			<Node x={16} y={18.5} />
			<Node x={19} y={6.5} />
			<Node x={24} y={21} />
		</>,
	),
	headShoulders: frame(
		<>
			<path d="M3 20 7 11l3 6 4-11 4 11 3-6 4 9" />
			<path d="M3 17h22" />
		</>,
	),
	impulse: frame(
		<>
			<path d="M4 22 8 15l3 4 6-13 3 7 5-7" />
			<Node x={4} y={22} />
			<Node x={8} y={15} />
			<Node x={11} y={19} />
			<Node x={17} y={6} />
			<Node x={20} y={13} />
		</>,
	),
	correction: frame(
		<>
			<path d="M4 7l8 10 4-5 8 10" />
			<Node x={4} y={7} />
			<Node x={12} y={17} />
			<Node x={16} y={12} />
			<Node x={24} y={22} />
		</>,
	),
	rectangle: frame(
		<>
			<path d="M8 6h12M8 22h12M6 8v12M22 8v12" />
			<Node x={6} y={6} />
			<Node x={22} y={22} />
		</>,
	),
	ellipse: frame(
		<>
			<ellipse cx="14" cy="14" rx="10" ry="7" />
			<Node x={4} y={14} />
			<Node x={24} y={14} />
		</>,
	),
	triangle: frame(
		<>
			<path d="M13 5 7 21h14L15 5" />
			<Node x={14} y={5} />
			<Node x={5.5} y={22} />
			<Node x={22.5} y={22} />
		</>,
	),
	long: frame(
		<>
			<rect x="5" y="5" width="18" height="9" />
			<rect x="5" y="14" width="18" height="9" />
			<path d="M5 14h18" />
		</>,
	),
	short: frame(
		<>
			<rect x="5" y="5" width="18" height="9" />
			<rect x="5" y="14" width="18" height="9" />
			<path d="M5 14h18M9 8l3 3 3-3" />
		</>,
	),
	priceRange: frame(
		<>
			<path d="M5 6h18M5 22h18M14 6v16M11 9l3-3 3 3M11 19l3 3 3-3" />
		</>,
	),
	dateRange: frame(
		<>
			<path d="M6 5v18M22 5v18M6 14h16M9 11l-3 3 3 3M19 11l3 3-3 3" />
		</>,
	),
	measure: frame(
		<>
			<path d="m5 19 14-14 4 4L9 23z" />
			<path d="m9 15 2 2M12 12l2 2M15 9l2 2" />
		</>,
	),
	note: frame(
		<>
			<path d="M7 6h14M14 6v17" />
		</>,
	),
	label: frame(
		<>
			<path d="M5 8h14l4 6-4 6H5z" />
			<circle cx="9" cy="14" r="1.2" />
		</>,
	),
	emoji: frame(
		<>
			<circle cx="14" cy="14" r="9.5" />
			<path d="M10.5 17c1 1.5 2 2.2 3.5 2.2s2.5-.7 3.5-2.2" />
			<circle cx="11" cy="11.5" r=".6" />
			<circle cx="17" cy="11.5" r=".6" />
		</>,
	),
	arrow: frame(
		<>
			<path d="M8 20 22 6M14 6h8v8" />
			<Node x={6.5} y={21.5} />
		</>,
	),
	info: frame(
		<>
			<path d="M8 20 18 10" />
			<Node x={6.5} y={21.5} />
			<Node x={19.5} y={8.5} />
			<rect x="17" y="15" width="8" height="8" rx="1" />
			<path d="M21 18.5v3M21 17v.1" />
		</>,
	),
}

const CrossCursor = frame(
	<>
		<path d="M14 3v8M14 17v8M3 14h8M17 14h8" />
	</>,
)

const DotCursor = frame(<circle cx="14" cy="14" r="2.5" fill="currentColor" />)

const ArrowCursor = frame(<path d="M8 5v16l4.5-4 3 6.5 2.5-1.2-3-6.300H20z" />)

const EraserCursor = frame(
	<>
		<path d="m9 21-4-4 10-10 8 8-6 6zM12 21h11M10 11l8 8" />
	</>,
)

const CURSOR_ICONS: Record<CursorMode, DrawIcon> = {
	cross: CrossCursor,
	dot: DotCursor,
	arrow: ArrowCursor,
	eraser: EraserCursor,
}

export const ToolGlyph = ({ icon, className }: { icon: ToolIcon; className?: string }) => {
	const Glyph = TOOL_ICONS[icon]
	return <Glyph className={className} />
}

export const CursorGlyph = ({ mode, className }: { mode: CursorMode; className?: string }) => {
	const Glyph = CURSOR_ICONS[mode]
	return <Glyph className={className} />
}
