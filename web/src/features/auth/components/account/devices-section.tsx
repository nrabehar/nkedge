import { ConfirmButton } from '#/admin/components/confirm-button'

import { accountApi } from '../../api/account-api'
import { accountCopy as copy } from '../../copy'
import { formatMoment } from '../../engine/moment'
import { useAccountMutation, useAccountQuery } from '../../hooks/use-account'
import { InlineRename } from './inline-rename'
import { Empty, Row, Rows, Section } from './section'

export const DevicesSection = () => {
	const devices = useAccountQuery('devices', accountApi.devices)
	const rename = useAccountMutation(
		(args: { id: string; name: string }) => accountApi.renameDevice(args.id, args.name),
		() => copy.saved,
	)
	const remove = useAccountMutation(
		(id: string) => accountApi.removeDevice(id),
		() => copy.removed,
	)
	const list = devices.data ?? []

	return (
		<Section id="devices" title={copy.devices.title} description={copy.devices.description}>
			{devices.data && list.length === 0 && <Empty>{copy.devices.empty}</Empty>}
			{list.length > 0 && (
				<Rows>
					{list.map((device) => (
						<Row
							key={device.id}
							title={device.name}
							meta={
								<>
									<span>
										{copy.passkeys.created} {formatMoment(device.createdAt)}
									</span>
									<span>
										{copy.passkeys.used}{' '}
										{device.lastUsedAt
											? formatMoment(device.lastUsedAt)
											: copy.never}
									</span>
								</>
							}
							actions={
								<>
									<InlineRename
										value={device.name}
										label={device.name}
										onSave={(name) => rename.mutate({ id: device.id, name })}
									/>
									<ConfirmButton
										compact
										label={`${copy.remove} ${device.name}`}
										onConfirm={() => remove.mutate(device.id)}
									/>
								</>
							}
						/>
					))}
				</Rows>
			)}
		</Section>
	)
}
