import {
	IconBrandApple,
	IconBrandGithub,
	IconBrandGitlab,
	IconBrandGoogle,
	IconBrandWindows,
	IconKey,
} from '@tabler/icons-react'

const ICONS = {
	google: IconBrandGoogle,
	github: IconBrandGithub,
	gitlab: IconBrandGitlab,
	microsoft: IconBrandWindows,
	apple: IconBrandApple,
}

const isKnown = (icon: string): icon is keyof typeof ICONS => icon in ICONS

export const ProviderIcon = ({ icon, className }: { icon: string | null; className?: string }) => {
	const Icon = icon && isKnown(icon) ? ICONS[icon] : IconKey
	return <Icon aria-hidden="true" className={className} />
}
