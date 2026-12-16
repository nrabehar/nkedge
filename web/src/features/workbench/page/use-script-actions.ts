import { useCallback } from 'react'

import type { Instrument } from '../api/chart-api'
import { BUILTIN_SCRIPTS } from '../library/builtin-scripts'
import { findScript, titleOf } from '../library/script-library'
import type { ScriptEntry } from '../library/script-library'
import { useWorkbenchCopy } from '../locales'
import { workbenchStore } from '../state/workbench-store'
import { deleteScript, saveScript } from '../state/workbench-state'
import type { UserScript, WorkbenchState } from '../state/workbench-state'

const update = workbenchStore.update

export const useScriptActions = (state: WorkbenchState) => {
	const { editor: editorCopy } = useWorkbenchCopy()

	const editing: ScriptEntry | undefined =
		findScript(state.scripts, state.editing ?? state.scripts[0]?.id ?? '') ??
		findScript(state.scripts, BUILTIN_SCRIPTS[0]?.id ?? '')

	const selectInstrument = useCallback(
		(item: Instrument) => update((current) => ({ ...current, instrumentId: item.id })),
		[],
	)

	const persistScript = useCallback(
		(script: UserScript) => update((current) => saveScript(current, script)),
		[],
	)

	const createScript = useCallback((source: string) => {
		const id = crypto.randomUUID()
		const name = titleOf(source) ?? 'Untitled'
		update((current) => ({ ...saveScript(current, { id, name, source }), editing: id }))
	}, [])

	const removeScript = useCallback(
		(id: string) => {
			const target = state.scripts.find((script) => script.id === id)
			if (target && window.confirm(editorCopy.confirmDelete(target.name))) {
				update((current) => deleteScript(current, id))
			}
		},
		[state.scripts, editorCopy],
	)

	return { editing, selectInstrument, persistScript, createScript, removeScript }
}

export type ScriptActions = ReturnType<typeof useScriptActions>
