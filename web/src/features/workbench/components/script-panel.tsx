import { detectStyle, exportMql5, exportPine, importPine, toPythonStyle } from '@nkedge/script'
import type { ExportResult } from '@nkedge/script'
import {
	IconBrandPython,
	IconChartLine,
	IconCopy,
	IconDownload,
	IconPencil,
	IconPlus,
	IconUpload,
	IconTrash,
	IconX,
} from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { Select } from '@ui/select'
import { toast } from '@ui/toast-manager'

import { CodeEditor } from '../editor/code-editor'
import { downloadText, lineOf, readScriptFile, slugify } from '../engine/download'
import { useDebounced } from '../hooks/use-debounced'
import { compileCached } from '../engine/compile-cache'
import { builtinScripts } from '../library/builtin-scripts'
import { builtinTools } from '../library/builtin-tools'
import { titleOf } from '../library/script-library'
import type { ScriptEntry } from '../library/script-library'
import { workbenchCopy } from '../copy'
import type { UserScript } from '../state/workbench-state'

type ScriptPanelProps = {
	entry: ScriptEntry
	scripts: readonly UserScript[]
	onSelect: (id: string) => void
	onSave: (script: UserScript) => void
	onCreate: () => void
	onClone: (entry: ScriptEntry) => void
	onDelete: (id: string) => void
	onAddToChart: (id: string) => void
	onCreateTool: () => void
	onImport: (source: string) => void
	onClose: () => void
}

const COMMIT_DELAY = 300

const isPine = (name: string, source: string) =>
	name.toLowerCase().endsWith('.pine') || /^\s*\/\/@version/m.test(source)

const exportTargets = [
	{ key: 'exportPine', run: exportPine, extension: 'pine' },
	{ key: 'exportMql5', run: exportMql5, extension: 'mq5' },
] as const

type ExportTarget = (typeof exportTargets)[number]

export const ScriptPanel = ({
	entry,
	scripts,
	onSelect,
	onSave,
	onCreate,
	onClone,
	onDelete,
	onAddToChart,
	onCreateTool,
	onImport,
	onClose,
}: ScriptPanelProps) => {
	const copy = workbenchCopy.editor
	const [draft, setDraft] = useState(entry.source)
	const settledDraft = useDebounced(draft, COMMIT_DELAY)
	const pending = useRef(draft)
	const saved = useRef(entry)
	const save = useRef(onSave)

	useEffect(() => {
		pending.current = draft
		save.current = onSave
		saved.current = entry
	})

	useEffect(() => {
		if (entry.builtin) return
		const nextName = titleOf(settledDraft) ?? copy.untitled
		if (settledDraft === entry.source && nextName === entry.name) return
		onSave({ id: entry.id, name: nextName, source: settledDraft })
	}, [settledDraft, entry, onSave, copy.untitled])

	useEffect(
		() => () => {
			const current = saved.current
			const latest = pending.current
			const nextName = titleOf(latest) ?? current.name
			if (current.builtin || (latest === current.source && nextName === current.name)) return
			save.current({ id: current.id, name: nextName, source: latest })
		},
		[],
	)

	const compiled = compileCached(draft)
	const errors = compiled.diagnostics.filter((item) => item.severity === 'error')
	const warnings = compiled.diagnostics.filter((item) => item.severity === 'warning')

	const convert = () => {
		try {
			setDraft(toPythonStyle(draft))
			toast.success(copy.converted)
		} catch (error) {
			toast.error(copy.convertFailed, error instanceof Error ? error.message : undefined)
		}
	}

	const picker = useRef<HTMLInputElement>(null)

	const importFile = async (file: File) => {
		const result = await readScriptFile(file)
		if ('problem' in result) {
			toast.error(
				copy.importFailed,
				result.problem === 'empty' ? copy.importEmpty : copy.importTooLarge,
			)
			return
		}
		if (isPine(file.name, result.source)) {
			const converted = importPine(result.source)
			onImport(converted.script)
			const count = converted.warnings.length + converted.diagnostics.length
			if (count > 0) {
				toast.info(copy.importedPine(file.name), copy.importedPineNotes(count))
			} else {
				toast.success(copy.imported(file.name))
			}
			return
		}
		onImport(result.source)
		toast.success(copy.imported(titleOf(result.source) ?? file.name))
	}

	const exportSource = () => downloadText(`${slugify(titleOf(draft) ?? entry.name)}.nks`, draft)

	const exportTo = (target: ExportTarget) => {
		if (errors.length > 0) {
			toast.error(copy.exportFailed, copy.errors(errors.length))
			return
		}
		const result: ExportResult = target.run(compiled.analysis)
		const failed = result.diagnostics.filter((item) => item.severity === 'error')
		if (failed.length > 0) {
			toast.error(copy.exportFailed, failed.map((item) => item.message).join('\n'))
			return
		}
		downloadText(`${slugify(titleOf(draft) ?? entry.name)}.${target.extension}`, result.code)
		const approximated = result.diagnostics.length
		toast.success(
			copy.exported,
			approximated > 0 ? copy.exportWarnings(approximated) : undefined,
		)
	}

	return (
		<section aria-label={copy.title} className="flex h-80 shrink-0 flex-col border-t">
			<div className="flex flex-wrap items-center gap-2 border-b px-3 py-1.5">
				<Select
					aria-label={copy.scripts}
					value={entry.id}
					onValueChange={(value) => onSelect(value)}
					className="w-56"
				>
					{scripts.length > 0 && (
						<optgroup label={copy.scripts}>
							{scripts.map((script) => (
								<option key={script.id} value={script.id}>
									{script.name}
								</option>
							))}
						</optgroup>
					)}
					<optgroup label="NkScript">
						{builtinScripts().map((script) => (
							<option key={script.id} value={script.id}>
								{script.name}
							</option>
						))}
					</optgroup>
					<optgroup label="NkScript tools">
						{builtinTools().map((script) => (
							<option key={script.id} value={script.id}>
								{script.name}
							</option>
						))}
					</optgroup>
				</Select>
				{entry.builtin && (
					<span className="text-xs text-muted-foreground">{copy.builtinReadonly}</span>
				)}
				<div className="ml-auto flex items-center gap-1">
					<Button variant="ghost" size="sm" onClick={onCreate}>
						<IconPlus /> {copy.newScript}
					</Button>
					<Button variant="ghost" size="sm" onClick={onCreateTool}>
						<IconPencil /> {copy.newTool}
					</Button>
					{!entry.builtin && detectStyle(draft) === 'classic' && (
						<Button variant="ghost" size="sm" onClick={convert}>
							<IconBrandPython /> {copy.toPython}
						</Button>
					)}
					<Button
						variant="ghost"
						size="sm"
						onClick={() => onClone({ ...entry, source: draft })}
					>
						<IconCopy /> {entry.builtin ? copy.cloneBuiltin : copy.duplicate}
					</Button>
					<input
						ref={picker}
						type="file"
						accept=".nks,.txt,.py,.pine,text/plain"
						className="hidden"
						aria-label={copy.import}
						onChange={(event) => {
							const file = event.target.files?.[0]
							event.target.value = ''
							if (file) void importFile(file)
						}}
					/>
					<Button variant="ghost" size="sm" onClick={() => picker.current?.click()}>
						<IconUpload /> {copy.import}
					</Button>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="ghost" size="sm">
								<IconDownload /> {copy.export}
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="w-auto">
							<DropdownMenuItem onSelect={exportSource}>
								{copy.exportSource}
							</DropdownMenuItem>
							{exportTargets.map((target) => (
								<DropdownMenuItem
									key={target.key}
									onSelect={() => exportTo(target)}
								>
									{copy[target.key]}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
					{!entry.builtin && (
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={copy.delete}
							onClick={() => onDelete(entry.id)}
						>
							<IconTrash />
						</Button>
					)}
					<Button
						size="sm"
						disabled={!compiled.runnable}
						onClick={() => onAddToChart(entry.id)}
					>
						{compiled.tool ? <IconPencil /> : <IconChartLine />}{' '}
						{compiled.tool ? copy.placeTool : copy.addToChart}
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={copy.close}
						onClick={onClose}
					>
						<IconX />
					</Button>
				</div>
			</div>
			<div className="flex min-h-0 flex-1">
				<CodeEditor
					value={draft}
					onChange={setDraft}
					diagnostics={compiled.diagnostics}
					readOnly={entry.builtin}
					label={copy.title}
					className="min-w-0 flex-1"
				/>
				<div className="flex w-72 shrink-0 flex-col border-l">
					<h3 className="flex items-center gap-2 border-b px-3 py-1.5 text-xs font-medium">
						{copy.problems}
						<span
							className={cn(
								errors.length > 0 ? 'text-destructive' : 'text-muted-foreground',
							)}
						>
							{errors.length > 0 || warnings.length > 0
								? [
										errors.length > 0 ? copy.errors(errors.length) : undefined,
										warnings.length > 0
											? copy.warnings(warnings.length)
											: undefined,
									]
										.filter(Boolean)
										.join(' · ')
								: copy.noProblems}
						</span>
					</h3>
					<ul className="min-h-0 flex-1 overflow-y-auto text-xs">
						{compiled.diagnostics.map((item, index) => (
							<li
								key={`${item.code}-${item.span.start}-${index}`}
								className="border-b px-3 py-1.5"
							>
								<span
									className={cn(
										'mr-1 font-mono',
										item.severity === 'error'
											? 'text-destructive'
											: 'text-warning',
									)}
								>
									{item.code}
								</span>
								<span className="text-muted-foreground">
									{copy.line} {lineOf(draft, item.span.start)}
								</span>
								<p className="mt-0.5">{item.message}</p>
							</li>
						))}
					</ul>
					{entry.builtin && (
						<p className="border-t px-3 py-1.5 text-xs text-muted-foreground">
							{copy.readonlyHint}
						</p>
					)}
				</div>
			</div>
		</section>
	)
}
