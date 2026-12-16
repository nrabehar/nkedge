import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { useAdminCopy } from '../locales'
import { setAdminToken, useAdminToken } from '../state/admin-token'
import { SecretsTab } from './secrets-tab'
import { SourcesTab } from './sources-tab'
import { TargetsTab } from './targets-tab'

const TABS = ['sources', 'secrets', 'targets'] as const
type Tab = (typeof TABS)[number]

const TokenGate = () => {
	const copy = useAdminCopy()
	const [value, setValue] = useState('')

	return (
		<form
			className="mx-auto mt-16 flex max-w-sm flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault()
				setAdminToken(value.trim())
			}}
		>
			<h2 className="text-lg font-semibold">{copy.token.title}</h2>
			<p className="text-sm text-muted-foreground">{copy.token.description}</p>
			<Input
				type="password"
				autoComplete="off"
				aria-label={copy.token.label}
				placeholder={copy.token.label}
				value={value}
				onChange={(event) => setValue(event.target.value)}
			/>
			<Button type="submit" disabled={value.trim() === ''}>
				{copy.token.submit}
			</Button>
		</form>
	)
}

export const AdminPage = () => {
	const copy = useAdminCopy()
	const token = useAdminToken()
	const [tab, setTab] = useState<Tab>('sources')

	if (token === '') return <TokenGate />

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
			<div className="flex items-start justify-between gap-4">
				<div>
					<h1 className="text-xl font-semibold tracking-tight">{copy.title}</h1>
					<p className="text-sm text-muted-foreground">{copy.description}</p>
				</div>
				<Button variant="outline" size="sm" onClick={() => setAdminToken('')}>
					{copy.token.signOut}
				</Button>
			</div>
			<div role="tablist" className="flex gap-1 border-b">
				{TABS.map((id) => (
					<button
						key={id}
						role="tab"
						type="button"
						aria-selected={tab === id}
						onClick={() => setTab(id)}
						className="-mb-px cursor-pointer border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground aria-selected:border-primary aria-selected:text-foreground"
					>
						{copy.tabs[id]}
					</button>
				))}
			</div>
			{tab === 'sources' && <SourcesTab />}
			{tab === 'secrets' && <SecretsTab />}
			{tab === 'targets' && <TargetsTab />}
		</div>
	)
}
