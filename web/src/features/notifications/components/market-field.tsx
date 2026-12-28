import { Field } from '@ui/field'
import { Select } from '@ui/select'

import { notificationsCopy } from '../copy'
import { useMarkets } from '../hooks/use-market-choice'

const copy = notificationsCopy.form

export const MarketField = ({
	value,
	required,
	error,
	onChange,
}: {
	value: string
	required: boolean
	error: string | undefined
	onChange: (instrumentId: string) => void
}) => {
	const markets = useMarkets()
	return (
		<Field
			label={copy.market}
			error={markets.isError ? copy.marketsFailed : error}
			hint={
				markets.isError && (
					<button
						type="button"
						className="cursor-pointer underline underline-offset-2"
						onClick={() => void markets.refetch()}
					>
						{notificationsCopy.bell.retry}
					</button>
				)
			}
		>
			{(control) => (
				<Select
					{...control}
					value={value}
					placeholder={markets.isPending ? copy.marketsLoading : copy.pickMarket}
					disabled={!markets.data}
					onValueChange={onChange}
				>
					{!required && <option value="">{copy.anyMarket}</option>}
					{(markets.data ?? []).map((market) => (
						<option key={market.id} value={market.id}>
							{market.symbol === market.name
								? market.symbol
								: `${market.symbol} · ${market.name}`}
						</option>
					))}
				</Select>
			)}
		</Field>
	)
}
