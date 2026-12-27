import * as React from 'react'
import { cn } from '$/cn'
import { Select as SelectPrimitive } from 'radix-ui'
import { IconCheck, IconChevronDown } from '@tabler/icons-react'
import { SEARCHABLE_OPTIONS } from '$/listing'

import { SearchSelect, type FlatOption } from './search-select'

const EMPTY = '__empty__'
const TRIGGER =
	'flex h-8 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-sm whitespace-nowrap outline-none transition-colors select-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-placeholder:text-muted-foreground data-[state=open]:border-ring data-[state=open]:bg-muted/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30 dark:hover:bg-input/50 [&>span]:truncate'

type OptionProps = React.ComponentProps<'option'>
type GroupProps = React.ComponentProps<'optgroup'>

type SelectProps = {
	value?: string
	onValueChange?: (value: string) => void
	id?: string
	className?: string
	disabled?: boolean
	placeholder?: string
	'aria-label'?: string
	'aria-invalid'?: boolean
	'aria-describedby'?: string | undefined
	children?: React.ReactNode
}

function toRadix(value: string) {
	return value === '' ? EMPTY : value
}

function fromRadix(value: string) {
	return value === EMPTY ? '' : value
}

function isOption(node: React.ReactNode): node is React.ReactElement<OptionProps> {
	return React.isValidElement(node) && node.type === 'option'
}

function isGroup(node: React.ReactNode): node is React.ReactElement<GroupProps> {
	return React.isValidElement(node) && node.type === 'optgroup'
}

function renderOption(node: React.ReactElement<OptionProps>) {
	const value = String(node.props.value ?? '')
	return (
		<SelectPrimitive.Item
			key={node.key ?? value}
			value={toRadix(value)}
			disabled={node.props.disabled}
			className="relative flex cursor-pointer items-center rounded-md py-1 pr-7 pl-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50"
		>
			<SelectPrimitive.ItemText>{node.props.children}</SelectPrimitive.ItemText>
			<span className="pointer-events-none absolute right-2 flex items-center">
				<SelectPrimitive.ItemIndicator>
					<IconCheck className="size-3.5" />
				</SelectPrimitive.ItemIndicator>
			</span>
		</SelectPrimitive.Item>
	)
}

function renderNodes(children: React.ReactNode): React.ReactElement[] {
	return React.Children.toArray(children).flatMap((node): React.ReactElement[] => {
		if (isGroup(node)) {
			return [
				<SelectPrimitive.Group key={node.key}>
					<SelectPrimitive.Label className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">
						{node.props.label}
					</SelectPrimitive.Label>
					{renderNodes(node.props.children)}
				</SelectPrimitive.Group>,
			]
		}
		if (isOption(node)) return [renderOption(node)]
		if (
			React.isValidElement<{ children?: React.ReactNode }>(node) &&
			node.type === React.Fragment
		) {
			return renderNodes(node.props.children)
		}
		return []
	})
}

function textOf(node: React.ReactNode): string {
	return React.Children.toArray(node)
		.filter((part) => typeof part === 'string' || typeof part === 'number')
		.join('')
}

function flatOptions(children: React.ReactNode, group?: string): FlatOption[] {
	return React.Children.toArray(children).flatMap((node): FlatOption[] => {
		if (isGroup(node)) return flatOptions(node.props.children, node.props.label)
		if (isOption(node)) {
			return [
				{
					value: String(node.props.value ?? ''),
					label: textOf(node.props.children),
					group,
					disabled: node.props.disabled,
				},
			]
		}
		if (
			React.isValidElement<{ children?: React.ReactNode }>(node) &&
			node.type === React.Fragment
		) {
			return flatOptions(node.props.children, group)
		}
		return []
	})
}

function rootValue(value: string | undefined, options: readonly FlatOption[]) {
	if (value === undefined) return undefined
	if (value === '' && !options.some((option) => option.value === '')) return ''
	return toRadix(value)
}

function Select({
	value,
	onValueChange,
	id,
	className,
	disabled,
	placeholder,
	children,
	'aria-label': ariaLabel,
	'aria-invalid': ariaInvalid,
	'aria-describedby': ariaDescribedBy,
}: SelectProps) {
	const options = flatOptions(children)
	const triggerClass = cn(TRIGGER, className)
	if (options.length > SEARCHABLE_OPTIONS) {
		return (
			<SearchSelect
				options={options}
				value={value}
				onValueChange={onValueChange}
				triggerClass={triggerClass}
				id={id}
				disabled={disabled}
				placeholder={placeholder}
				aria-label={ariaLabel}
				aria-invalid={ariaInvalid}
				aria-describedby={ariaDescribedBy}
			/>
		)
	}
	return (
		<SelectPrimitive.Root
			value={rootValue(value, options)}
			onValueChange={(next) => onValueChange?.(fromRadix(next))}
			disabled={disabled}
		>
			<SelectPrimitive.Trigger
				id={id}
				aria-label={ariaLabel}
				aria-invalid={ariaInvalid}
				aria-describedby={ariaDescribedBy}
				data-slot="select-trigger"
				className={cn('group/select', triggerClass)}
			>
				<SelectPrimitive.Value placeholder={placeholder} />
				<SelectPrimitive.Icon asChild>
					<IconChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-aria-expanded/select:rotate-180" />
				</SelectPrimitive.Icon>
			</SelectPrimitive.Trigger>
			<SelectPrimitive.Portal>
				<SelectPrimitive.Content
					data-slot="select-content"
					position="popper"
					sideOffset={4}
					collisionPadding={8}
					className="z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
				>
					<SelectPrimitive.Viewport className="p-1">
						{renderNodes(children)}
					</SelectPrimitive.Viewport>
				</SelectPrimitive.Content>
			</SelectPrimitive.Portal>
		</SelectPrimitive.Root>
	)
}

export { Select }
