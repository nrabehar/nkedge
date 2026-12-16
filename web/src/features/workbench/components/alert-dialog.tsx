import { useState } from 'react'

import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
import { Input, NativeSelect } from '@ui/input'

import { alertTitles } from '../engine/alert-events'
import { choicesFor } from '../engine/alert-choices'
import type { ScriptChoice } from '../engine/alert-choices'
import { formatLevel } from '../engine/format'
import { RESOLUTIONS } from '../engine/resolutions'
import { useWorkbenchCopy } from '../locales'
import { ALERT_TRIGGERS, PRICE_DIRECTIONS } from '../state/alert-schema'
import type {
	AlertCondition,
	AlertRule,
	AlertTrigger,
	PriceDirection,
	ScriptSource,
} from '../state/alert-schema'
import type { ChartContext } from '../state/alert-context'
import type { AlertDraft } from '../state/alert-state'

type Kind = 'price' | ScriptSource

type AlertDialogProps = {
	open: boolean
	editing: AlertRule | undefined
	context: ChartContext | undefined
	lastClose: number | undefined
	choices: readonly ScriptChoice[]
	onSave: (draft: AlertDraft) => void
	onClose: () => void
}

const isKind = (value: string): value is Kind =>
	value === 'price' || value === 'alerts' || value === 'orders'
const isDirection = (value: string): value is PriceDirection =>
	PRICE_DIRECTIONS.some((item) => item === value)
const isTrigger = (value: string): value is AlertTrigger =>
	ALERT_TRIGGERS.some((item) => item === value)

const Field = ({
	label,
	htmlFor,
	children,
}: {
	label: string
	htmlFor: string
	children: React.ReactNode
}) => (
	<div className="grid grid-cols-[8rem_1fr] items-center gap-3">
		<label htmlFor={htmlFor} className="text-sm text-muted-foreground">
			{label}
		</label>
		{children}
	</div>
)

type FormProps = Omit<AlertDialogProps, 'open'> & { context: ChartContext }

const initialKind = (editing: AlertRule | undefined): Kind => {
	const condition = editing?.condition
	return condition?.kind === 'script' ? condition.source : 'price'
}

const AlertForm = ({ editing, context, lastClose, choices, onSave, onClose }: FormProps) => {
	const { alerts: copy } = useWorkbenchCopy()
	const dialog = copy.dialog
	const existing = editing?.condition
	const [kind, setKind] = useState<Kind>(initialKind(editing))
	const [direction, setDirection] = useState<PriceDirection>(
		existing?.kind === 'price' ? existing.direction : 'crossing',
	)
	const [level, setLevel] = useState(
		existing?.kind === 'price'
			? String(existing.level)
			: lastClose === undefined
				? ''
				: formatLevel(lastClose),
	)
	const available = kind === 'price' ? [] : choicesFor(choices, kind)
	const preferred = existing?.kind === 'script' ? existing.scriptId : undefined
	const [choiceKey, setChoiceKey] = useState(
		available.find((item) => item.scriptId === preferred)?.key ?? available[0]?.key ?? '',
	)
	const choice = available.find((item) => item.key === choiceKey) ?? available[0]
	const titles = choice && kind !== 'price' ? alertTitles(choice.analysis, kind) : []
	const [title, setTitle] = useState(existing?.kind === 'script' ? (existing.title ?? '') : '')
	const [trigger, setTrigger] = useState<AlertTrigger>(editing?.trigger ?? 'perBarClose')
	const timeframe = RESOLUTIONS.find((item) => item.code === context.resolution)?.label ?? ''
	const [name, setName] = useState(editing?.name ?? '')
	const [message, setMessage] = useState(editing?.message ?? '')

	const numeric = Number(level)
	const valid =
		kind === 'price' ? level.trim() !== '' && Number.isFinite(numeric) : choice !== undefined

	const changeKind = (next: Kind) => {
		setKind(next)
		const first = next === 'price' ? undefined : choicesFor(choices, next)[0]
		setChoiceKey(first?.key ?? '')
		setTitle('')
	}

	const submit = () => {
		if (!valid) return
		let condition: AlertCondition
		if (kind === 'price') {
			condition = { kind: 'price', level: numeric, direction }
		} else if (choice) {
			condition = {
				kind: 'script',
				scriptId: choice.scriptId,
				source: kind,
				title: title === '' ? undefined : title,
				params: choice.params,
			}
		} else {
			return
		}
		onSave({
			name: name.trim() === '' ? dialog.defaultName(context.symbol) : name.trim(),
			instrumentId: context.instrumentId,
			symbol: context.symbol,
			resolution: context.resolution,
			price: context.price,
			condition,
			trigger,
			message: message.trim(),
		})
	}

	return (
		<form
			className="flex flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault()
				submit()
			}}
		>
			<p className="text-xs text-muted-foreground">{dialog.on(context.symbol, timeframe)}</p>
			<Field label={dialog.condition} htmlFor="alert-kind">
				<NativeSelect
					id="alert-kind"
					value={kind}
					onChange={(event) =>
						isKind(event.target.value) && changeKind(event.target.value)
					}
				>
					<option value="price">{dialog.kinds.price}</option>
					<option value="alerts">{dialog.kinds.alerts}</option>
					<option value="orders">{dialog.kinds.orders}</option>
				</NativeSelect>
			</Field>
			{kind === 'price' ? (
				<>
					<Field label={dialog.direction} htmlFor="alert-direction">
						<NativeSelect
							id="alert-direction"
							value={direction}
							onChange={(event) =>
								isDirection(event.target.value) && setDirection(event.target.value)
							}
						>
							{PRICE_DIRECTIONS.map((item) => (
								<option key={item} value={item}>
									{dialog.directions[item]}
								</option>
							))}
						</NativeSelect>
					</Field>
					<Field label={dialog.level} htmlFor="alert-level">
						<Input
							id="alert-level"
							inputMode="decimal"
							value={level}
							onChange={(event) => setLevel(event.target.value)}
							aria-invalid={!valid}
						/>
					</Field>
				</>
			) : available.length === 0 ? (
				<p className="text-sm text-muted-foreground">{dialog.noScripts}</p>
			) : (
				<>
					<Field label={dialog.script} htmlFor="alert-script">
						<NativeSelect
							id="alert-script"
							value={choice?.key}
							onChange={(event) => {
								setChoiceKey(event.target.value)
								setTitle('')
							}}
						>
							{available.map((item) => (
								<option key={item.key} value={item.key}>
									{item.name}
								</option>
							))}
						</NativeSelect>
					</Field>
					<Field label={dialog.title} htmlFor="alert-title">
						<NativeSelect
							id="alert-title"
							value={title}
							onChange={(event) => setTitle(event.target.value)}
						>
							<option value="">
								{kind === 'alerts' ? dialog.anyAlert : dialog.anyOrder}
							</option>
							{titles.map((item) => (
								<option key={item} value={item}>
									{item}
								</option>
							))}
						</NativeSelect>
					</Field>
				</>
			)}
			<Field label={dialog.trigger} htmlFor="alert-trigger">
				<NativeSelect
					id="alert-trigger"
					value={trigger}
					onChange={(event) =>
						isTrigger(event.target.value) && setTrigger(event.target.value)
					}
				>
					{ALERT_TRIGGERS.map((item) => (
						<option key={item} value={item}>
							{dialog.triggers[item]}
						</option>
					))}
				</NativeSelect>
			</Field>
			<Field label={dialog.name} htmlFor="alert-name">
				<Input
					id="alert-name"
					value={name}
					placeholder={dialog.defaultName(context.symbol)}
					onChange={(event) => setName(event.target.value)}
				/>
			</Field>
			<Field label={dialog.message} htmlFor="alert-message">
				<Input
					id="alert-message"
					value={message}
					placeholder={dialog.messagePlaceholder}
					onChange={(event) => setMessage(event.target.value)}
					aria-describedby="alert-message-hint"
				/>
			</Field>
			<p id="alert-message-hint" className="text-xs text-muted-foreground">
				{dialog.messageHint}
			</p>
			<div className="mt-1 flex justify-end gap-2">
				<Button type="button" variant="ghost" size="sm" onClick={onClose}>
					{dialog.cancel}
				</Button>
				<Button type="submit" size="sm" disabled={!valid}>
					{dialog.save}
				</Button>
			</div>
		</form>
	)
}

export const AlertDialog = ({ open, ...props }: AlertDialogProps) => {
	const { alerts: copy } = useWorkbenchCopy()
	const context = props.context
	return (
		<Dialog open={open} onOpenChange={(next) => !next && props.onClose()}>
			<DialogContent closeLabel={copy.close} className="w-[min(30rem,calc(100vw-2rem))]">
				<DialogTitle>{props.editing ? copy.edit : copy.create}</DialogTitle>
				<DialogDescription className="sr-only">{copy.dialog.description}</DialogDescription>
				{open && context && (
					<AlertForm key={props.editing?.id ?? 'new'} {...props} context={context} />
				)}
			</DialogContent>
		</Dialog>
	)
}
