import { IconCheck, IconCopy } from '@tabler/icons-react'
import { useState } from 'react'

import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import {
	accessApi,
	type ClaimPaths,
	type IdentityProvider,
	type ProviderInput,
	type ProviderPreset,
	type Protocol,
} from '../api/access-api'
import { accessCopy as copy } from '../copy'
import { secretNameOf, secretReference } from '../engine/secret-reference'
import { useAccessQuery } from '../hooks/use-access'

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

export const ProviderForm = ({
	presets,
	provider,
	takenSlugs,
	pending,
	onSubmit,
	onCancel,
}: {
	presets: ProviderPreset[]
	provider?: IdentityProvider
	takenSlugs: readonly string[]
	pending: boolean
	onSubmit: (input: ProviderInput, secret: string) => void
	onCancel: () => void
}) => {
	const [preset, setPreset] = useState(presets[0]?.key ?? '')
	const initial = provider ? toInput(provider) : presets[0] ? fromPreset(presets[0]) : undefined
	const [value, setValue] = useState<ProviderInput | undefined>(initial)
	const [scopes, setScopes] = useState(initial?.scopes.join(' ') ?? '')
	const [secret, setSecret] = useState('')
	const canStore = useCan('manage_secrets')
	const stored = secretNameOf(provider?.clientSecret)
	const [replacing, setReplacing] = useState(stored === undefined)
	const [copied, setCopied] = useState(false)
	const secrets = useAccessQuery(['secrets'], accessApi.secrets)
	if (!value) return null

	const set = <K extends keyof ProviderInput>(key: K, next: ProviderInput[K]) =>
		setValue((current) => (current ? { ...current, [key]: next } : current))
	const setClaim = (key: keyof ClaimPaths, next: string) =>
		set('claims', { ...value.claims, [key]: next || undefined })

	const chosen = presets.find((item) => item.key === preset)
	const template = provider
		? { url: provider.callbackUrl, slug: provider.slug }
		: { url: chosen?.callbackUrl ?? '', slug: chosen?.key ?? '' }
	const callback = template.url.replace(`/oauth/${template.slug}/`, `/oauth/${value.slug}/`)
	const taken = takenSlugs.includes(value.slug)
	const secretNames = [
		...new Set([...(stored ? [stored] : []), ...(secrets.data ?? []).map((item) => item.name)]),
	]

	return (
		<FormDialog
			title={provider ? `${copy.common.edit} ${provider.name}` : copy.signIn.add}
			description={copy.signIn.addDescription}
			submitLabel={provider ? copy.common.save : copy.common.create}
			pending={pending}
			disabled={!value.name || !value.slug || !value.clientId || taken}
			disabledReason={taken ? copy.signIn.slugTaken : copy.signIn.incomplete}
			onClose={onCancel}
			onSubmit={() =>
				onSubmit({ ...value, scopes: scopes.split(/\s+/).filter(Boolean) }, secret.trim())
			}
		>
			{!provider && presets.length > 0 && (
				<Field label={copy.signIn.preset}>
					{(control) => (
						<Select
							{...control}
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
					)}
				</Field>
			)}
			<Field label={copy.signIn.stepCallback} hint={copy.signIn.stepCallbackHint}>
				{(control) => (
					<span className="flex gap-2">
						<Input
							{...control}
							readOnly
							value={callback}
							className="font-mono text-xs"
							onFocus={(event) => event.target.select()}
						/>
						<Button
							type="button"
							variant="outline"
							onClick={() =>
								void navigator.clipboard
									.writeText(callback)
									.then(() => setCopied(true))
							}
						>
							{copied ? (
								<IconCheck aria-hidden="true" />
							) : (
								<IconCopy aria-hidden="true" />
							)}
							{copied ? copy.common.copied : copy.common.copy}
						</Button>
					</span>
				)}
			</Field>
			<fieldset className="flex flex-col gap-4">
				<legend className="pb-3 text-sm font-medium">{copy.signIn.stepCodes}</legend>
				<Field label={copy.signIn.clientId}>
					{(control) => (
						<Input
							{...control}
							value={value.clientId}
							autoComplete="off"
							spellCheck={false}
							onChange={(event) => set('clientId', event.target.value)}
						/>
					)}
				</Field>
				<Field
					label={copy.signIn.clientSecret}
					hint={
						canStore
							? replacing
								? copy.signIn.secretPaste
								: copy.signIn.secretStored(stored ?? '')
							: undefined
					}
					action={
						canStore && stored ? (
							<button
								type="button"
								className="cursor-pointer rounded-sm text-xs text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
								onClick={() => {
									setReplacing((current) => !current)
									setSecret('')
								}}
							>
								{replacing ? copy.signIn.secretKeep : copy.signIn.secretReplace}
							</button>
						) : undefined
					}
				>
					{(control) =>
						canStore ? (
							<Input
								{...control}
								type="password"
								autoComplete="new-password"
								spellCheck={false}
								disabled={!replacing}
								placeholder={replacing ? undefined : '••••••••'}
								value={secret}
								onChange={(event) => setSecret(event.target.value)}
							/>
						) : (
							<Select
								{...control}
								className="w-full"
								value={secretNameOf(value.clientSecret) ?? ''}
								placeholder={copy.signIn.secretPick}
								disabled={secretNames.length === 0}
								onValueChange={(name) => set('clientSecret', secretReference(name))}
							>
								{secretNames.map((name) => (
									<option key={name} value={name}>
										{name}
									</option>
								))}
							</Select>
						)
					}
				</Field>
			</fieldset>
			<Field label={copy.signIn.buttonName}>
				{(control) => (
					<Input
						{...control}
						value={value.name}
						maxLength={60}
						onChange={(event) => set('name', event.target.value)}
					/>
				)}
			</Field>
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
			<details className="group rounded-lg border px-4 py-3" open={taken || undefined}>
				<summary className="cursor-pointer text-sm font-medium select-none group-open:mb-4">
					{copy.signIn.advanced}
				</summary>
				<div className="grid gap-4 sm:grid-cols-2">
					<Field
						label={copy.signIn.slug}
						error={taken ? copy.signIn.slugTaken : undefined}
					>
						{(control) => (
							<Input
								{...control}
								value={value.slug}
								maxLength={40}
								className="font-mono"
								onChange={(event) => set('slug', slugify(event.target.value))}
							/>
						)}
					</Field>
					<Field label={copy.signIn.protocol}>
						{(control) => (
							<Select
								{...control}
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
						)}
					</Field>
					<Field label={copy.signIn.scopes} hint={copy.signIn.scopesHint}>
						{(control) => (
							<Input
								{...control}
								value={scopes}
								className="font-mono"
								onChange={(event) => setScopes(event.target.value)}
							/>
						)}
					</Field>
					{(value.protocol === 'oidc'
						? (['issuer', ...ENDPOINTS] as const)
						: ENDPOINTS
					).map((key) => (
						<Field key={key} label={copy.signIn[key]}>
							{(control) => (
								<Input
									{...control}
									value={value[key] ?? ''}
									type="url"
									onChange={(event) => set(key, event.target.value || null)}
								/>
							)}
						</Field>
					))}
					{CLAIMS.map((key) => (
						<Field key={key} label={`${copy.signIn.claims} · ${key}`}>
							{(control) => (
								<Input
									{...control}
									value={value.claims[key] ?? ''}
									className="font-mono"
									onChange={(event) => setClaim(key, event.target.value)}
								/>
							)}
						</Field>
					))}
				</div>
			</details>
		</FormDialog>
	)
}
