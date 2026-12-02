import { Toast as BaseToast } from '@base-ui/react/toast'

export type ToastType = 'success' | 'error' | 'info'

export const manager = BaseToast.createToastManager()

const add = (type: ToastType | undefined, title: string, description?: string) =>
	manager.add({ type, title, description })

export const toast = {
	show: (title: string, description?: string) => add(undefined, title, description),
	success: (title: string, description?: string) => add('success', title, description),
	error: (title: string, description?: string) => add('error', title, description),
	info: (title: string, description?: string) => add('info', title, description),
	dismiss: (id?: string) => manager.close(id),
}
