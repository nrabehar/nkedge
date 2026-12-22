import { showTooltip, hoverTooltip, keymap } from '@codemirror/view'
import type { EditorView, Tooltip } from '@codemirror/view'
import { StateField } from '@codemirror/state'
import { definitionAt, describeAt, renameAt, signatureAt } from '@nkedge/script'
import type { Description, SignatureHelp } from '@nkedge/script'

import { compileCached } from '../engine/compile-cache'

const element = (tag: string, className: string, text: string): HTMLElement => {
	const node = document.createElement(tag)
	node.className = className
	node.textContent = text
	return node
}

const describeDom = (description: Description): HTMLElement => {
	const root = element('div', 'cm-nk-hover', '')
	root.append(element('div', 'cm-nk-hover-title', description.title))
	if (description.detail) root.append(element('div', 'cm-nk-hover-detail', description.detail))
	if (description.summary) root.append(element('div', 'cm-nk-hover-summary', description.summary))
	return root
}

const signatureDom = (help: SignatureHelp): HTMLElement => {
	const root = element('div', 'cm-nk-signature', '')
	const line = element('div', 'cm-nk-signature-line', '')
	line.append(document.createTextNode(`${help.label.slice(0, help.label.indexOf('('))}(`))
	help.parameters.forEach((parameter, index) => {
		if (index > 0) line.append(document.createTextNode(', '))
		line.append(
			element(
				'span',
				index === help.active ? 'cm-nk-signature-active' : 'cm-nk-signature-parameter',
				parameter,
			),
		)
	})
	const returns = help.label.slice(help.label.lastIndexOf(')') + 1)
	line.append(document.createTextNode(`)${returns}`))
	root.append(line)
	if (help.summary) root.append(element('div', 'cm-nk-hover-summary', help.summary))
	return root
}

const analysisOf = (view: EditorView) => compileCached(view.state.doc.toString()).analysis

const hover = hoverTooltip(
	(view, position): Tooltip | null => {
		const description = describeAt(analysisOf(view), position)
		if (!description) return null
		return {
			pos: description.from,
			end: description.to,
			above: true,
			create: () => ({ dom: describeDom(description) }),
		}
	},
	{ hoverTime: 250 },
)

const signature = StateField.define<Tooltip | null>({
	create: () => null,
	update: (value, transaction) => {
		if (!transaction.docChanged && !transaction.selection) return value
		const text = transaction.state.doc.toString()
		const head = transaction.state.selection.main.head
		const help = signatureAt(text, head, compileCached(text).analysis)
		if (!help) return null
		return {
			pos: head,
			above: true,
			strictSide: true,
			arrow: false,
			create: () => ({ dom: signatureDom(help) }),
		}
	},
	provide: (field) => showTooltip.from(field),
})

const goToDefinition = (view: EditorView): boolean => {
	const head = view.state.selection.main.head
	const target = definitionAt(analysisOf(view), view.state.doc.toString(), head)
	if (!target) return false
	view.dispatch({
		selection: { anchor: target.start, head: target.end },
		scrollIntoView: true,
	})
	return true
}

const rename = (view: EditorView): boolean => {
	const text = view.state.doc.toString()
	const head = view.state.selection.main.head
	const analysis = analysisOf(view)
	const target = definitionAt(analysis, text, head)
	if (!target) return false
	const name = window.prompt('Rename to', text.slice(target.start, target.end))
	if (!name) return true
	const result = renameAt(analysis, text, head, name)
	if (result.error) {
		window.alert(result.error)
		return true
	}
	view.dispatch({ changes: result.edits })
	return true
}

export const nkscriptIntel = [
	hover,
	signature,
	keymap.of([
		{ key: 'F12', run: goToDefinition },
		{ key: 'F2', run: rename },
	]),
]
