import { Link, useNavigate } from '@tanstack/react-router'

import { adminCopy as copy } from '../copy'
import { PageHeader } from '@ui/page-layout'
import { SourceForm } from './source-form'

export const NewSourcePage = () => {
	const navigate = useNavigate()

	return (
		<>
			<PageHeader
				trail={[
					<Link key="sources" to="/admin/sources">
						{copy.sources.title}
					</Link>,
				]}
				title={copy.sources.newTitle}
				description={copy.sources.newDescription}
			/>
			<SourceForm
				onSaved={(source) =>
					void navigate({
						to: '/admin/sources/$sourceId',
						params: { sourceId: source.id },
					})
				}
			/>
		</>
	)
}
