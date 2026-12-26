import { workbenchCopy } from '../../copy'
import type { Visibility } from '../../state/chart-settings'

export const visibilityLabel = (option: Visibility): string =>
	workbenchCopy.chartSettings.scales.visibility[option]
