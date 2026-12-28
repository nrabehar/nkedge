import { useState } from 'react'

import { Button } from '@ui/button'
import { Textarea } from '@ui/textarea'

import type { JournalTrade } from '../api/journal-api'
import { journalCopy } from '../copy'
import { tagsOf } from '../engine/trade-draft'
import { useJournalTags, useUpdateTrade } from '../hooks/use-journal'
import { TagsField } from './trade-extra-fields'

const copy = journalCopy.drawer

export const TradeNotes = ({ trade }: { trade: JournalTrade }) => {
	const [notes, setNotes] = useState(trade.notes)
	const [tags, setTags] = useState(trade.tags.join(', '))
	const known = useJournalTags()
	const update = useUpdateTrade()
	const changed = notes !== trade.notes || tagsOf(tags).join() !== trade.tags.join()
	return (
		<form
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault()
				if (changed) update.mutate({ id: trade.id, patch: { notes, tags: tagsOf(tags) } })
			}}
		>
			<Textarea
				aria-label={copy.notes}
				placeholder={copy.notesEmpty}
				value={notes}
				maxLength={10_000}
				className="min-h-24"
				onChange={(event) => setNotes(event.target.value)}
			/>
			<TagsField value={tags} known={known.data ?? []} onChange={setTags} />
			<Button
				type="submit"
				size="sm"
				variant="outline"
				className="self-start"
				disabled={!changed || update.isPending}
			>
				{update.isPending ? copy.saving : copy.save}
			</Button>
		</form>
	)
}
