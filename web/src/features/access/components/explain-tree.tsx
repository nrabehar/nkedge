import { IconCheck, IconX } from '@tabler/icons-react'

import { cn } from '$/cn'

import type { ExpandNode, ExplainNode } from '../api/access-api'
import { accessCopy as copy } from '../copy'

export const ExplainTree = ({ node }: { node: ExplainNode }) => (
	<li className="flex flex-col gap-1">
		<span
			className={cn(
				'flex items-center gap-1.5 text-sm',
				node.allowed ? 'text-foreground' : 'text-muted-foreground',
			)}
		>
			{node.allowed ? (
				<IconCheck aria-label={copy.permissions.allowedMark} className="size-3.5 text-up" />
			) : (
				<IconX aria-label={copy.permissions.deniedMark} className="size-3.5" />
			)}
			<span className="font-mono text-xs">{node.label}</span>
			<span className="text-xs text-muted-foreground">{node.kind}</span>
		</span>
		{node.children.length > 0 && (
			<ul className="ml-1.5 flex flex-col gap-1 border-l pl-4">
				{node.children.map((child, index) => (
					<ExplainTree key={`${child.label}-${index}`} node={child} />
				))}
			</ul>
		)}
	</li>
)

export const ExpandTree = ({ node }: { node: ExpandNode }) => (
	<li className="flex flex-col gap-1">
		<span
			className={cn(
				'flex items-center gap-1.5 text-sm',
				node.kind === 'subject' ? 'font-medium' : 'text-muted-foreground',
			)}
		>
			<span className={cn(node.kind !== 'subject' && 'font-mono text-xs')}>{node.label}</span>
			{node.kind !== 'subject' && (
				<span className="text-xs">
					{node.kind === 'truncated' ? copy.permissions.truncated : node.kind}
				</span>
			)}
		</span>
		{node.children.length > 0 && (
			<ul className="ml-1.5 flex flex-col gap-1 border-l pl-4">
				{node.children.map((child, index) => (
					<ExpandTree key={`${child.label}-${index}`} node={child} />
				))}
			</ul>
		)}
	</li>
)
