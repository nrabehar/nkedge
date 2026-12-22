import { RangeSetBuilder } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'

import { findColorLiterals, swatchOf, withPickedColor } from './color-literals'

class Swatch extends WidgetType {
	readonly literal: string
	readonly from: number
	readonly to: number

	constructor(literal: string, from: number, to: number) {
		super()
		this.literal = literal
		this.from = from
		this.to = to
	}

	override eq(other: Swatch): boolean {
		return other.literal === this.literal && other.from === this.from && other.to === this.to
	}

	override toDOM(view: EditorView): HTMLElement {
		const swatch = document.createElement('span')
		swatch.className = 'cm-color-swatch'
		swatch.style.backgroundColor = swatchOf(this.literal)
		swatch.title = this.literal
		swatch.addEventListener('mousedown', (event) => {
			event.preventDefault()
			const input = document.createElement('input')
			input.type = 'color'
			input.value = swatchOf(this.literal).toLowerCase()
			const box = swatch.getBoundingClientRect()
			input.style.cssText = `position:fixed;left:${String(box.left)}px;top:${String(box.bottom)}px;width:1px;height:1px;opacity:0;pointer-events:none`
			document.body.append(input)
			input.addEventListener('change', () => {
				input.remove()
			})
			input.addEventListener('input', () => {
				const text = withPickedColor(this.literal, input.value)
				const end = Math.min(this.to, view.state.doc.length)
				view.dispatch({ changes: { from: this.from, to: end, insert: text } })
			})
			input.showPicker()
		})
		return swatch
	}

	override ignoreEvent(): boolean {
		return false
	}
}

const build = (view: EditorView): DecorationSet => {
	const builder = new RangeSetBuilder<Decoration>()
	for (const { from, to } of view.visibleRanges) {
		for (const found of findColorLiterals(view.state.sliceDoc(from, to), from)) {
			builder.add(
				found.from,
				found.from,
				Decoration.widget({
					widget: new Swatch(found.text, found.from, found.to),
					side: -1,
				}),
			)
		}
	}
	return builder.finish()
}

export const colorSwatches = [
	ViewPlugin.fromClass(
		class {
			decorations: DecorationSet

			constructor(view: EditorView) {
				this.decorations = build(view)
			}

			update(update: ViewUpdate) {
				if (update.docChanged || update.viewportChanged)
					this.decorations = build(update.view)
			}
		},
		{ decorations: (plugin) => plugin.decorations },
	),
	EditorView.baseTheme({
		'.cm-color-swatch': {
			display: 'inline-block',
			width: '0.9em',
			height: '0.9em',
			marginRight: '0.3em',
			verticalAlign: '-0.1em',
			borderRadius: '2px',
			border: '1px solid rgba(255, 255, 255, 0.4)',
			cursor: 'pointer',
		},
	}),
]
