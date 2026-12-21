import { useState } from 'react'

export const useDialogs = () => {
	const [searching, setSearching] = useState(false)
	const [helping, setHelping] = useState(false)
	const [comparing, setComparing] = useState(false)
	const [adding, setAdding] = useState(false)
	const [configuring, setConfiguring] = useState(false)
	return {
		searching,
		setSearching,
		helping,
		setHelping,
		comparing,
		setComparing,
		adding,
		setAdding,
		configuring,
		setConfiguring,
	}
}

export type DialogState = ReturnType<typeof useDialogs>
