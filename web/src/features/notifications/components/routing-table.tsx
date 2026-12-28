import { PageSection } from '@ui/page-layout'

import { NOTIFICATION_TYPES, type Preferences } from '../api/notifications-api'
import { notificationsCopy } from '../copy'
import { APP_POPUP, isWanted, withWanted } from '../engine/muted'
import { useChannels } from '../hooks/use-channels'
import { useSavePreferences } from '../hooks/use-inbox'

const copy = notificationsCopy.preferences

export const RoutingTable = ({ preferences }: { preferences: Preferences }) => {
	const channels = useChannels()
	const save = useSavePreferences()
	const columns = [
		{ id: APP_POPUP, name: copy.popup },
		...(channels.data ?? []).map(({ id, name }) => ({ id, name })),
	]
	return (
		<PageSection title={copy.what}>
			<p className="text-sm text-muted-foreground">{copy.whatHint}</p>
			<div className="overflow-x-auto border-y">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b text-xs text-muted-foreground">
							<th scope="col" className="py-2 text-left font-medium">
								{copy.about}
							</th>
							{columns.map((column) => (
								<th
									key={column.id}
									scope="col"
									className="max-w-32 min-w-20 px-2 py-2 text-center font-medium"
								>
									<span className="block truncate" title={column.name}>
										{column.name}
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody className="divide-y">
						{NOTIFICATION_TYPES.map((type) => {
							const { label, hint } = notificationsCopy.types[type]
							return (
								<tr key={type}>
									<th scope="row" className="py-2 pr-3 text-left font-normal">
										<span className="block font-medium">{label}</span>
										<span className="block text-xs text-muted-foreground max-sm:hidden">
											{hint}
										</span>
									</th>
									{columns.map((column) => (
										<td key={column.id} className="px-2 text-center">
											<input
												type="checkbox"
												aria-label={copy.cell(label, column.name)}
												className="size-4 cursor-pointer accent-foreground"
												checked={isWanted(
													preferences.muted,
													type,
													column.id,
												)}
												onChange={(event) =>
													save.mutate({
														muted: withWanted(
															preferences.muted,
															type,
															column.id,
															event.target.checked,
														),
													})
												}
											/>
										</td>
									))}
								</tr>
							)
						})}
					</tbody>
				</table>
			</div>
			<label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm">
				<input
					type="checkbox"
					className="size-4 accent-foreground"
					checked={preferences.sound}
					onChange={(event) => save.mutate({ sound: event.target.checked })}
				/>
				{copy.sound}
			</label>
		</PageSection>
	)
}
