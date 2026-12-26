import { signalsCopy } from '../copy'
import { MODEL_RESOLUTIONS, toggleResolution } from '../engine/model-form'

type ResolutionPickerProps = {
	selected: readonly string[]
	onChange: (selected: string[]) => void
}

export const ResolutionPicker = ({ selected, onChange }: ResolutionPickerProps) => {
	const copy = signalsCopy.form
	return (
		<fieldset className="flex flex-col gap-1.5 text-sm" aria-describedby="model-resolutions">
			<legend className="mb-1.5">{copy.resolutions}</legend>
			<div className="flex flex-wrap gap-x-4 gap-y-2">
				{MODEL_RESOLUTIONS.map((code) => (
					<label key={code} className="flex items-center gap-1.5 font-data">
						<input
							type="checkbox"
							checked={selected.includes(code)}
							onChange={() => onChange(toggleResolution(selected, code))}
							className="size-4 cursor-pointer accent-(--ring)"
						/>
						{code}
					</label>
				))}
			</div>
			<p id="model-resolutions" className="text-muted-foreground">
				{copy.resolutionsHint}
			</p>
		</fieldset>
	)
}
