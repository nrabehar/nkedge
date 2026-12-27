import { useSession } from '#/auth'

import { MEMBER_PAGES, allowedMemberPages } from './member-pages'

export const useMemberPages = () =>
	allowedMemberPages(MEMBER_PAGES, useSession().data?.permissions ?? [])
