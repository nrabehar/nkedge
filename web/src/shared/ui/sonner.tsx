import { useTheme } from 'next-themes'
import { cssVars } from '$/css-vars'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import {
	IconCircleCheck,
	IconInfoCircle,
	IconAlertTriangle,
	IconAlertOctagon,
	IconLoader2,
} from '@tabler/icons-react'

const isToasterTheme = (value: string): value is NonNullable<ToasterProps['theme']> =>
	value === 'light' || value === 'dark' || value === 'system'

const Toaster = ({ ...props }: ToasterProps) => {
	const { theme = 'system' } = useTheme()

	return (
		<Sonner
			theme={isToasterTheme(theme) ? theme : 'system'}
			className="toaster group"
			icons={{
				success: <IconCircleCheck className="size-4" />,
				info: <IconInfoCircle className="size-4" />,
				warning: <IconAlertTriangle className="size-4" />,
				error: <IconAlertOctagon className="size-4" />,
				loading: <IconLoader2 className="size-4 animate-spin" />,
			}}
			style={cssVars({
				'--normal-bg': 'var(--popover)',
				'--normal-text': 'var(--popover-foreground)',
				'--normal-border': 'var(--border)',
				'--border-radius': 'var(--radius)',
			})}
			toastOptions={{
				classNames: {
					toast: 'cn-toast',
				},
			}}
			{...props}
		/>
	)
}

export { Toaster }
