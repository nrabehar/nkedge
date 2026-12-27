import { Link } from '@tanstack/react-router'

import { Button } from '@ui/button'
import { PageHeader, PageLoading, PageNotice, pageTab, PageTabs } from '@ui/page-layout'

import { notificationsCopy as copy } from '../copy'
import { NOTIFICATION_TABS, type NotificationTab } from '../engine/tabs'
import { useInbox, usePreferences } from '../hooks/use-inbox'

import { AlertsSection } from './alerts-section'
import { ChannelsSection } from './channels-section'
import { DeliveriesSection } from './deliveries-section'
import { InboxSection } from './inbox-section'
import { QuietHours } from './quiet-hours'
import { RoutingTable } from './routing-table'

const SettingsSection = () => {
	const preferences = usePreferences()
	return (
		<div className="flex flex-col gap-10">
			<ChannelsSection />
			{preferences.isPending && <PageLoading />}
			{preferences.isError && (
				<PageNotice
					action={
						<Button
							size="sm"
							variant="outline"
							onClick={() => void preferences.refetch()}
						>
							{copy.bell.retry}
						</Button>
					}
				>
					{copy.preferences.failed}
				</PageNotice>
			)}
			{preferences.data && (
				<>
					<RoutingTable preferences={preferences.data} />
					<QuietHours preferences={preferences.data} />
				</>
			)}
			<DeliveriesSection />
		</div>
	)
}

const SECTIONS: Readonly<Record<NotificationTab, () => React.ReactNode>> = {
	inbox: InboxSection,
	alerts: AlertsSection,
	settings: SettingsSection,
}

export const NotificationsPage = ({ tab }: { tab: NotificationTab }) => {
	const inbox = useInbox()
	const unread = inbox.data?.pages[0]?.unread ?? 0
	const Section = SECTIONS[tab]
	return (
		<div className="flex flex-col gap-6">
			<PageHeader title={copy.title} description={copy.description} />
			<PageTabs label={copy.title}>
				{NOTIFICATION_TABS.map((key) => (
					<Link
						key={key}
						to="/notifications"
						search={{ tab: key }}
						replace
						aria-current={key === tab ? 'page' : undefined}
						className={pageTab(key === tab)}
					>
						{copy.tabs[key]}
						{key === 'inbox' && unread > 0 && (
							<span className="font-data text-xs text-muted-foreground tabular-nums">
								{unread}
							</span>
						)}
					</Link>
				))}
			</PageTabs>
			<Section />
		</div>
	)
}
