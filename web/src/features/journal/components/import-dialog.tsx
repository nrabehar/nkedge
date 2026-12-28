import { IconFileImport } from '@tabler/icons-react'
import { useMemo, useState } from 'react'

import { cn } from '$/cn'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Select } from '@ui/select'
import { Status } from '@ui/status'

import type { JournalAccount } from '../api/journal-api'
import { journalCopy } from '../copy'
import { REQUIRED_FIELDS, type DetectedTable } from '../engine/import-columns'
import { readImportFile, type FileProblem } from '../engine/import-file'
import {
	guessDateOrder,
	guessZone,
	parseTrades,
	type ImportOptions,
	type ParsedImport,
} from '../engine/import-trades'
import { useImportCheck, useImportTrades } from '../hooks/use-import'
import { ImportOptionFields } from './import-options'
import { ImportPreview } from './import-preview'

const copy = journalCopy.importer
const NOTHING: ParsedImport = { trades: [], skipped: {} }

type Loaded = { name: string; table: DetectedTable; options: ImportOptions; stamp: number }

const FilePicker = ({
	name,
	onFile,
}: {
	name: string | undefined
	onFile: (file: File) => void
}) => {
	const [over, setOver] = useState(false)
	return (
		<label
			className={cn(
				'relative flex cursor-pointer items-center gap-4 rounded-lg border border-dashed px-4 transition-colors hover:bg-muted/50 has-focus-visible:ring-2 has-focus-visible:ring-ring',
				name ? 'py-3' : 'py-7',
				over && 'border-foreground bg-muted',
			)}
		>
			<input
				type="file"
				accept=".csv,.txt,.tsv,.htm,.html,.xls,.xlsx,text/csv,text/html"
				className="absolute inset-0 size-full cursor-pointer opacity-0"
				data-autofocus
				onDragEnter={() => setOver(true)}
				onDragLeave={() => setOver(false)}
				onDrop={() => setOver(false)}
				onChange={(event) => {
					const [file] = event.target.files ?? []
					if (file) onFile(file)
					event.target.value = ''
				}}
			/>
			<IconFileImport aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
			<span className="flex min-w-0 flex-col text-sm">
				<span className="truncate font-medium">{name ?? copy.file}</span>
				<span className="text-muted-foreground">{name ? copy.other : copy.fileHint}</span>
			</span>
		</label>
	)
}

type ImportDialogProps = {
	accounts: readonly JournalAccount[]
	account: string | undefined
	onClose: () => void
}

export const ImportDialog = ({ accounts, account, onClose }: ImportDialogProps) => {
	const usable = accounts.filter((item) => !item.archived && item.origin !== 'chart')
	const [accountId, setAccountId] = useState(
		usable.find((item) => item.id === account)?.id ?? usable[0]?.id ?? '',
	)
	const [loaded, setLoaded] = useState<Loaded>()
	const [problem, setProblem] = useState<FileProblem>()
	const { progress, run } = useImportTrades(onClose)
	const table = loaded?.table
	const options = loaded?.options
	const missing = options
		? REQUIRED_FIELDS.filter((field) => options.columns[field] === undefined)
		: []
	const complete = loaded !== undefined && missing.length === 0
	const parsed = useMemo(
		() => (table && options && complete ? parseTrades(table, options) : NOTHING),
		[table, options, complete],
	)
	const check = useImportCheck(accountId, parsed.trades, JSON.stringify([loaded?.stamp, options]))
	const fresh = check.data?.fresh ?? 0

	const read = async (file: File) => {
		const result = await readImportFile(file)
		if ('problem' in result) {
			setProblem(result.problem)
			setLoaded(undefined)
			return
		}
		setProblem(undefined)
		setLoaded({
			...result,
			stamp: Date.now(),
			options: {
				columns: result.table.columns,
				zone: guessZone(result.table.format),
				dateOrder: guessDateOrder(result.table),
			},
		})
	}

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={fresh > 0 ? copy.submit(fresh) : journalCopy.import}
			pendingLabel={
				progress === undefined ? undefined : copy.progress(progress, parsed.trades.length)
			}
			pending={progress !== undefined}
			disabled={fresh === 0}
			disabledReason={
				missing.length > 0
					? copy.needs(missing.map((field) => copy.fields[field]).join(', '))
					: check.data?.fresh === 0 || (complete && parsed.trades.length === 0)
						? copy.nothing
						: undefined
			}
			onSubmit={() => void run(accountId, parsed.trades)}
			onClose={onClose}
		>
			<FilePicker name={loaded?.name} onFile={(file) => void read(file)} />
			{problem && (
				<Status level="warning" className="items-start text-sm [&>svg]:mt-1">
					<span className="text-foreground">{copy[problem]}</span>
				</Status>
			)}
			{!loaded && (
				<section className="flex flex-col gap-1.5 text-sm">
					<h3 className="font-medium">{copy.howTo}</h3>
					<ul className="flex flex-col gap-1 text-muted-foreground">
						{copy.steps.map((step) => (
							<li key={step}>{step}</li>
						))}
					</ul>
				</section>
			)}
			{loaded && (
				<>
					<p className="text-sm text-muted-foreground">
						{copy.formats[loaded.table.format]}
					</p>
					{usable.length > 1 && (
						<Field label={copy.account}>
							{(control) => (
								<Select
									{...control}
									aria-label={copy.account}
									value={accountId}
									onValueChange={setAccountId}
								>
									{usable.map((item) => (
										<option key={item.id} value={item.id}>
											{`${item.name} (${item.currency})`}
										</option>
									))}
								</Select>
							)}
						</Field>
					)}
					<ImportOptionFields
						key={loaded.stamp}
						table={loaded.table}
						options={loaded.options}
						onChange={(patch) =>
							setLoaded(
								(current) =>
									current && {
										...current,
										options: { ...current.options, ...patch },
									},
							)
						}
					/>
					{complete && (
						<ImportPreview
							parsed={parsed}
							check={check.data}
							checking={check.isFetching}
						/>
					)}
				</>
			)}
		</FormDialog>
	)
}
