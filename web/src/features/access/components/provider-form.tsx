import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import type {
	ClaimPaths,
	IdentityProvider,
	ProviderInput,
	ProviderPreset,
	Protocol,
} from '../api/access-api'
import { accessCopy as copy } from '../copy'

const CLAIMS = ['subject', 'email', 'emailVerified', 'name', 'avatar'] as const
const PROTOCOLS: Protocol[] = ['oidc', 'oauth2']

const slugify = (value: string): string =>
	value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 40)

const fromPreset = (preset: ProviderPreset): ProviderInput => ({
	slug: slugify(preset.key),
	name: preset.name,
	icon: preset.icon,
	protocol: preset.protocol,
	issuer: preset.issuer,
	authorizationEndpoint: preset.authorizationEndpoint,
	tokenEndpoint: preset.tokenEndpoint,
	userinfoEndpoint: preset.userinfoEndpoint,
	emailsEndpoint: preset.emailsEndpoint,
	clientId: '',
	clientSecret: '',
	scopes: preset.scopes,
	claims: preset.claims,
	enabled: true,
	allowSignup: true,
})

const toInput = (provider: IdentityProvider): ProviderInput => ({
	slug: provider.slug,
	name: provider.name,
	icon: provider.icon,
	protocol: provider.protocol,
	issuer: provider.issuer,
	authorizationEndpoint: provider.authorizationEndpoint,
	tokenEndpoint: provider.tokenEndpoint,
	userinfoEndpoint: provider.userinfoEndpoint,
	emailsEndpoint: provider.emailsEndpoint,
	clientId: provider.clientId,
	clientSecret: provider.clientSecret,
	scopes: provider.scopes,
	claims: provider.claims,
	enabled: provider.enabled,
	allowSignup: provider.allowSignup,
})

const ENDPOINTS = [
	'authorizationEndpoint',
	'tokenEndpoint',
	'userinfoEndpoint',
	'emailsEndpoint',
] as const

const Field = ({
	label,
	hint,
	children,
}: {
	label: string
	hint?: string
	children: React.ReactNode
}) => (
	<label className="flex flex-col gap-1.5 text-sm">
		{label}
		{children}
		{hint && <span className="text-xs text-muted-foreground">{hint}</span>}
	</label>
)

export const ProviderForm = ({
	presets,
	provider,
	pending,
	onSubmit,
	onCancel,
}: {
	presets: ProviderPreset[]
	provider?: IdentityProvider
	pending: boolean
	onSubmit: (input: ProviderInput) => void
	onCancel: () => void
}) => {
	const [preset, setPreset] = useState(presets[0]?.key ?? '')
	const initial = provider ? toInput(provider) : presets[0] ? fromPreset(presets[0]) : undefined
	const [value, setValue] = useState<ProviderInput | undefined>(initial)
	const [scopes, setScopes] = useState(initial?.scopes.join(' ') ?? '')
	const [advanced, setAdvanced] = useState(false)
	if (!value) return null

	const set = <K extends keyof ProviderInput>(key: K, next: ProviderInput[K]) =>
		setValue((current) => (current ? { ...current, [key]: next } : current))
	const setClaim = (key: keyof ClaimPaths, next: string) =>
		set('claims', { ...value.claims, [key]: next || undefined })

	return (
		<form
			className="flex flex-col gap-4 rounded-lg border p-4"
			onSubmit={(event) => {
				event.preventDefault()
				onSubmit({ ...value, scopes: scopes.split(/\s+/).filter(Boolean) })
			}}
		>
			{!provider && presets.length > 0 && (
				<div className="flex flex-col gap-1.5 text-sm sm:max-w-xs">
					{copy.signIn.preset}
					<Select
						aria-label={copy.signIn.preset}
						value={preset}
						onValueChange={(key) => {
							const chosen = presets.find((item) => item.key === key)
							if (!chosen) return
							setPreset(key)
							const next = fromPreset(chosen)
							setValue(next)
							setScopes(next.scopes.join(' '))
						}}
					>
						{presets.map((item) => (
							<option key={item.key} value={item.key}>
								{item.name}
							</option>
						))}
					</Select>
				</div>
			)}
			<div className="grid gap-3 sm:grid-cols-2">
				<Field label={copy.common.name}>
					<Input
						value={value.name}
						maxLength={60}
						onChange={(event) => set('name', event.target.value)}
					/>
				</Field>
				<Field label={copy.signIn.slug}>
					<Input
						value={value.slug}
						maxLength={40}
						className="font-mono"
						onChange={(event) => set('slug', slugify(event.target.value))}
					/>
				</Field>
				<Field label={copy.signIn.clientId}>
					<Input
						value={value.clientId}
						autoComplete="off"
						onChange={(event) => set('clientId', event.target.value)}
					/>
				</Field>
				<Field label={copy.signIn.clientSecret} hint={copy.signIn.clientSecretHint}>
					<Input
						value={value.clientSecret}
						autoComplete="off"
						className="font-mono"
						onChange={(event) => set('clientSecret', event.target.value)}
					/>
				</Field>
				{value.protocol === 'oidc' && (
					<Field label={copy.signIn.issuer}>
						<Input
							value={value.issuer ?? ''}
							type="url"
							onChange={(event) => set('issuer', event.target.value || null)}
						/>
					</Field>
				)}
				<Field label={copy.signIn.scopes} hint={copy.signIn.scopesHint}>
					<Input
						value={scopes}
						className="font-mono"
						onChange={(event) => setScopes(event.target.value)}
					/>
				</Field>
			</div>
			<div className="flex flex-col gap-2 text-sm">
				<label className="flex items-center gap-2">
					<input
						type="checkbox"
						className="size-4 accent-primary"
						checked={value.enabled}
						onChange={(event) => set('enabled', event.target.checked)}
					/>
					{copy.common.enabled}
				</label>
				<label className="flex items-start gap-2">
					<input
						type="checkbox"
						className="mt-0.5 size-4 accent-primary"
						checked={value.allowSignup}
						onChange={(event) => set('allowSignup', event.target.checked)}
					/>
					<span className="flex flex-col">
						{copy.signIn.allowSignup}
						<span className="text-xs text-muted-foreground">
							{copy.signIn.allowSignupHint}
						</span>
					</span>
				</label>
			</div>
			<div>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					aria-expanded={advanced}
					onClick={() => setAdvanced((open) => !open)}
				>
					{copy.signIn.advanced}
				</Button>
			</div>
			{advanced && (
				<div className="grid gap-3 sm:grid-cols-2">
					<div className="flex flex-col gap-1.5 text-sm">
						{copy.signIn.protocol}
						<Select
							aria-label={copy.signIn.protocol}
							value={value.protocol}
							onValueChange={(next) => {
								const protocol = PROTOCOLS.find((item) => item === next)
								if (protocol) set('protocol', protocol)
							}}
						>
							{PROTOCOLS.map((item) => (
								<option key={item} value={item}>
									{item === 'oidc' ? 'OpenID Connect' : 'OAuth 2.0'}
								</option>
							))}
						</Select>
					</div>
					{ENDPOINTS.map((key) => (
						<Field key={key} label={copy.signIn[key]}>
							<Input
								value={value[key] ?? ''}
								type="url"
								onChange={(event) => set(key, event.target.value || null)}
							/>
						</Field>
					))}
					{CLAIMS.map((key) => (
						<Field key={key} label={`${copy.signIn.claims} · ${key}`}>
							<Input
								value={value.claims[key] ?? ''}
								className="font-mono"
								onChange={(event) => setClaim(key, event.target.value)}
							/>
						</Field>
					))}
				</div>
			)}
			<div className="flex gap-2">
				<Button
					type="submit"
					size="sm"
					disabled={pending || !value.name || !value.slug || !value.clientId}
				>
					{provider ? copy.common.save : copy.common.create}
				</Button>
				<Button type="button" size="sm" variant="ghost" onClick={onCancel}>
					{copy.common.cancel}
				</Button>
			</div>
		</form>
	)
}
