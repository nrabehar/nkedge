import type { View } from '../api/schemas'
import { marketsCopy } from '../copy'

export const viewName = (view: View): string =>
	view.name ?? marketsCopy.views.ready[view.id]?.name ?? view.id
