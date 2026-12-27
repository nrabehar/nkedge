import { IconExternalLink } from '@tabler/icons-react'

import { cn } from '$/cn'
import { useDebounced } from '$/use-debounced'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import type { DocumentDetail } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { useDocument, useDocumentsData } from '../hooks/use-fundamentals'
import { DataState } from './data-state'

const copy = fundamentalsCopy.data
const text = copy.document

const day = (iso: string): string =>
	new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })

const ToneLine = ({ tone }: { tone: DocumentDetail['tones'][number] }) => (
	<li className="flex items-baseline justify-between gap-3 text-xs">
		<span className="text-muted-foreground">
			{tone.method}
			{tone.model ? ` · ${tone.model}` : ''}
		</span>
		<span className="font-data tabular-nums">
			<span className={cn(tone.score > 0 ? 'text-up' : tone.score < 0 ? 'text-down' : '')}>
				{tone.score > 0 ? '+' : ''}
				{tone.score.toFixed(2)}{' '}
				{tone.score > 0 ? text.hawkish : tone.score < 0 ? text.dovish : text.neutral}
			</span>
			<span className="ml-2 text-muted-foreground">{text.confidence(tone.confidence)}</span>
		</span>
	</li>
)

const DocumentBody = ({ document }: { document: DocumentDetail }) => (
	<>
		<DialogDescription>
			{document.subject} · {document.kind} · {document.source} · {text.published}{' '}
			{day(document.publishedAt)}
		</DialogDescription>
		<section className="flex flex-col gap-1.5 rounded-lg border p-3">
			<h3 className="text-xs font-medium text-muted-foreground">{text.tone}</h3>
			{document.tones.length === 0 ? (
				<p className="text-xs text-muted-foreground">{text.noTone}</p>
			) : (
				<ul className="flex flex-col gap-1">
					{document.tones.map((tone) => (
						<ToneLine key={`${tone.method}-${tone.computedAt}`} tone={tone} />
					))}
				</ul>
			)}
		</section>
		<div className="min-h-0 flex-1 overflow-y-auto rounded-lg bg-muted/40 p-3 text-sm leading-relaxed whitespace-pre-wrap">
			{document.body ??
				(document.bodyError ? text.bodyError(document.bodyError) : text.noBody)}
		</div>
		<div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
			<span>{document.bodyTruncated ? text.truncated : ''}</span>
			<a
				href={document.url}
				target="_blank"
				rel="noreferrer"
				className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-2 hover:underline"
			>
				{text.open}
				<IconExternalLink aria-hidden className="size-3.5" />
			</a>
		</div>
	</>
)

const DocumentDialog = ({ id, onClose }: { id: string | undefined; onClose: () => void }) => {
	const document = useDocument(id)
	return (
		<Dialog open={id !== undefined} onOpenChange={(open) => !open && onClose()}>
			<DialogContent closeLabel={text.close} className="w-[min(48rem,calc(100vw-2rem))]">
				<DialogTitle>{document.data?.title ?? copy.views.documents}</DialogTitle>
				<DataState query={document} empty={false}>
					{document.data && <DocumentBody document={document.data} />}
				</DataState>
			</DialogContent>
		</Dialog>
	)
}

type DocumentsListProps = {
	source: string | undefined
	search: string
	open: string | undefined
	onOpen: (id: string | undefined) => void
}

export const DocumentsList = ({ source, search, open, onOpen }: DocumentsListProps) => {
	const query = useDebounced(search.trim(), 300)
	const documents = useDocumentsData({ sourceId: source, search: query || undefined })
	const rows = documents.data ?? []
	return (
		<>
			<DataState query={documents} empty={rows.length === 0}>
				<ul
					className={cn(
						'divide-y rounded-lg border transition-opacity',
						documents.isFetching && 'opacity-70',
					)}
				>
					{rows.map((document) => (
						<li key={document.id}>
							<button
								type="button"
								onClick={() => onOpen(document.id)}
								className="flex w-full flex-col gap-0.5 px-3 py-2.5 text-left hover:bg-muted/50"
							>
								<span className="flex items-baseline gap-2">
									<span className="font-data text-[11px] text-muted-foreground">
										{document.subject}
									</span>
									<span className="min-w-0 flex-1 truncate text-sm">
										{document.title}
									</span>
									<span className="font-data text-xs whitespace-nowrap text-muted-foreground tabular-nums">
										{day(document.publishedAt)}
									</span>
								</span>
								<span className="text-xs text-muted-foreground">
									{document.kind} · {document.source}
								</span>
							</button>
						</li>
					))}
				</ul>
			</DataState>
			<DocumentDialog id={open} onClose={() => onOpen(undefined)} />
		</>
	)
}
