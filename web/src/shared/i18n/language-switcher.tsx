import { cn } from '$/cn'

import { useLanguage } from './use-language'

type LanguageSwitcherProps = {
	className?: string
}

export const LanguageSwitcher = ({ className }: LanguageSwitcherProps) => {
	const { current, change, languages } = useLanguage()

	return (
		<fieldset className={cn('flex items-center gap-1 font-mono text-xs', className)}>
			{languages.map((language) => (
				<button
					key={language}
					type="button"
					lang={language}
					aria-pressed={language === current}
					onClick={() => void change(language)}
					className={cn(
						'focus-visible:ring-up rounded px-2 py-1 uppercase transition-colors outline-none focus-visible:ring-2',
						language === current
							? 'bg-primary text-primary-foreground'
							: 'text-muted-foreground hover:text-foreground',
					)}
				>
					{language}
				</button>
			))}
		</fieldset>
	)
}
