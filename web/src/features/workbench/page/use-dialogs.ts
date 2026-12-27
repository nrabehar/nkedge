import { useState } from 'react'

export const useDialogs = () => {
	const [searching, setSearching] = useState(false)
	const [commanding, setCommanding] = useState(false)
	const [commandText, setCommandText] = useState('')
	const changeCommanding = (open: boolean) => {
		setCommanding(open)
		if (!open) setCommandText('')
	}
	const commandWith = (text: string) => {
		setCommandText(text)
		setCommanding(true)
	}
	const [helping, setHelping] = useState(false)
	const [comparing, setComparing] = useState(false)
	const [adding, setAdding] = useState(false)
	const [addingFrom, setAddingFrom] = useState<string>()
	const addFrom = (category: string) => {
		setAddingFrom(category)
		setAdding(true)
	}
	const changeAdding = (open: boolean) => {
		setAdding(open)
		if (!open) setAddingFrom(undefined)
	}
	const [configuring, setConfiguring] = useState(false)
	return {
		searching,
		setSearching,
		commanding,
		setCommanding: changeCommanding,
		commandText,
		commandWith,
		helping,
		setHelping,
		comparing,
		setComparing,
		adding,
		setAdding: changeAdding,
		addingFrom,
		addFrom,
		configuring,
		setConfiguring,
	}
}

export type DialogState = ReturnType<typeof useDialogs>
