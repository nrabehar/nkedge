import { Link, useNavigate } from '@tanstack/react-router'

import { adminCopy as copy } from '../copy'
import { AdminHeader } from './admin-header'
import { SourceForm } from './source-form'

export const NewSourcePage = () => {
	const navigate = useNavigate()

	return (
		<>
			<AdminHeader
				trail={[
					<Link key="sources" to="/admin/sources">
						{copy.sources.title}
					</Link>,
				]}
				title={copy.sources.newTitle}
				description={
					<>
						{copy.sources.newDescription}{' '}
						<Link to="/admin/secrets" className="underline underline-offset-4">
							{copy.sources.manageSecrets}
						</Link>
					</>
				}
			/>
			<SourceForm
				onCreated={(source) =>
					void navigate({
						to: '/admin/sources/$sourceId',
						params: { sourceId: source.id },
					})
				}
			/>
		</>
	)
}
