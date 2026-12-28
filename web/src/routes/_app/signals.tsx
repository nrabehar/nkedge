import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import { requirePermission } from '#/auth'
import { AddTrade, useCanJournal, type TradeStart } from '#/journal'
import { ResultsPage, tradeOfSignal } from '#/signals'

const SignalsRoute = () => {
	const canJournal = useCanJournal()
	const [trade, setTrade] = useState<TradeStart>()
	return (
		<>
			<ResultsPage
				onNote={canJournal ? (signal) => setTrade(tradeOfSignal(signal)) : undefined}
			/>
			{trade && <AddTrade start={trade} onClose={() => setTrade(undefined)} />}
		</>
	)
}

export const Route = createFileRoute('/_app/signals')({
	staticData: { titleKey: 'signals' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'use_signals'),
	component: SignalsRoute,
})
