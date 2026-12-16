import { useState } from 'react'

interface ProviderLogoProps {
	label: string
	logo: string | undefined
	className?: string
}

export const ProviderLogo = ({ label, logo, className = 'size-4' }: ProviderLogoProps) => {
	const [failed, setFailed] = useState(false)

	if (logo && !failed) {
		return (
			<img
				src={logo}
				alt=""
				className={`${className} shrink-0 rounded-sm object-contain`}
				referrerPolicy="no-referrer"
				onError={() => setFailed(true)}
			/>
		)
	}

	return (
		<span
			aria-hidden="true"
			className={`${className} inline-flex shrink-0 items-center justify-center rounded-sm bg-muted text-[0.6rem] font-semibold text-muted-foreground`}
		>
			{label.slice(0, 1).toUpperCase()}
		</span>
	)
}
