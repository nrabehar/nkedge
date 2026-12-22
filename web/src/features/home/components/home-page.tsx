import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@ui/empty'
import { Logo } from '@ui/logo'

import { homeCopy as copy } from '../copy'

export const HomePage = () => {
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
