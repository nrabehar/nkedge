import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@ui/empty'
import { Logo } from '@ui/logo'

import { useHomeCopy } from '../locales'

export const HomePage = () => {
	const copy = useHomeCopy()

	return (
		<Empty className="min-h-[60dvh]">
			<EmptyHeader>
				<EmptyMedia>
					<Logo className="h-16 w-auto text-foreground" />
				</EmptyMedia>
				<EmptyTitle>{copy.title}</EmptyTitle>
				<EmptyDescription>{copy.description}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	)
}
