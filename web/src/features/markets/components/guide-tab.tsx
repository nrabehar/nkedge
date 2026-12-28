import { economyCopy } from '../economy-copy'
import { RELEASE_KINDS } from '../engine/release-kind'

const copy = economyCopy.guide

export const GuideTab = () => (
	<div className="flex flex-col gap-4">
		<p className="max-w-3xl text-pretty text-muted-foreground">{copy.hint}</p>
		<ul className="divide-y rounded-xl border bg-card">
			{RELEASE_KINDS.map((kind) => {
				const { name, what, reaction } = economyCopy.kinds[kind]
				return (
					<li
						key={kind}
						className="grid gap-x-8 gap-y-2 px-5 py-4 md:grid-cols-[14rem_1fr_1fr]"
					>
						<h2 className="font-semibold">{name}</h2>
						<p className="text-sm text-pretty">{what}</p>
						<p className="text-sm text-pretty text-muted-foreground">{reaction}</p>
					</li>
				)
			})}
		</ul>
	</div>
)
