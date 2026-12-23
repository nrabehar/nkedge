import { accountApi } from '../../api/account-api'
import { accountCopy as copy } from '../../copy'
import { AuditList } from '../audit-list'
import { useAccountQuery } from '../../hooks/use-account'
import { Empty, Section } from './section'

export const ActivitySection = () => {
	const activity = useAccountQuery('activity', accountApi.activity)
	const list = activity.data ?? []
	return (
		<Section id="activity" title={copy.activity.title}>
			{activity.data && list.length === 0 && <Empty>{copy.activity.empty}</Empty>}
			{list.length > 0 && <AuditList events={list} />}
		</Section>
	)
}
