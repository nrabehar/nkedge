import {
	keepPreviousData,
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
} from '@tanstack/react-query'

import { apiErrorCode } from '$api/api-error'
import { useCan } from '#/auth'
import { PAGE_ROWS } from '$/listing'
import { toast } from '@ui/toast-manager'

import {
	journalApi,
	type AccountInput,
	type ExitInput,
	type JournalSettings,
	type TradeFilters,
	type TradeInput,
	type TradePatch,
} from '../api/journal-api'
import { journalCopy } from '../copy'

const ROOT = 'journal'
const LIVE_MS = 15_000

export const journalKeys = {
	root: [ROOT],
	accounts: [ROOT, 'accounts'],
	positions: (account?: string, instrument?: string) => [ROOT, 'positions', account, instrument],
	context: (account?: string, instrument?: string, quote?: string) => [
		ROOT,
		'context',
		account,
		instrument,
		quote,
	],
	trades: (filters: TradeFilters) => [ROOT, 'trades', filters],
	trade: (id: string) => [ROOT, 'trade', id],
	results: (account?: string, from?: string) => [ROOT, 'results', account, from],
	tags: [ROOT, 'tags'],
	settings: [ROOT, 'settings'],
} as const

const useAllowed = (enabled = true): boolean => useCan('use_journal') && enabled

export const useJournalAccounts = () =>
	useQuery({
		queryKey: journalKeys.accounts,
		queryFn: journalApi.accounts,
		enabled: useAllowed(),
		retry: false,
	})

export const useJournalPositions = (query: { account?: string; instrument?: string } = {}) =>
	useQuery({
		queryKey: journalKeys.positions(query.account, query.instrument),
		queryFn: () => journalApi.positions(query),
		enabled: useAllowed(),
		refetchInterval: LIVE_MS,
		retry: false,
	})

const startOfDay = (): string => {
	const now = new Date()
	return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
}

export const useTradeContext = (account: string | undefined, instrument?: string, quote?: string) =>
	useQuery({
		queryKey: journalKeys.context(account, instrument, quote),
		queryFn: () =>
			journalApi.context({
				account: account ?? '',
				instrument,
				quote,
				dayStart: startOfDay(),
			}),
		enabled: useAllowed(account !== undefined),
		refetchInterval: LIVE_MS,
		placeholderData: (previous) => (previous?.accountId === account ? previous : undefined),
		retry: false,
	})

export const useJournalTrades = (filters: TradeFilters) =>
	useInfiniteQuery({
		queryKey: journalKeys.trades(filters),
		queryFn: ({ pageParam }) => journalApi.trades(filters, pageParam, PAGE_ROWS),
		initialPageParam: 1,
		getNextPageParam: (last) =>
			last.page * last.limit < last.total ? last.page + 1 : undefined,
		enabled: useAllowed(),
		placeholderData: keepPreviousData,
		retry: false,
	})

export const useJournalTrade = (id: string) =>
	useQuery({
		queryKey: journalKeys.trade(id),
		queryFn: () => journalApi.trade(id),
		enabled: useAllowed(),
		retry: false,
	})

export const useJournalResults = (account: string | undefined, from: string | undefined) =>
	useQuery({
		queryKey: journalKeys.results(account, from),
		queryFn: () => journalApi.results(account ?? '', from),
		enabled: useAllowed(account !== undefined),
		placeholderData: keepPreviousData,
		retry: false,
	})

export const useJournalTags = () =>
	useQuery({
		queryKey: journalKeys.tags,
		queryFn: journalApi.tags,
		enabled: useAllowed(),
		retry: false,
	})

export const useJournalSettings = () =>
	useQuery({
		queryKey: journalKeys.settings,
		queryFn: journalApi.settings,
		enabled: useAllowed(),
		retry: false,
	})

export const useJournalMarkets = () =>
	useQuery({
		queryKey: [ROOT, 'markets'],
		queryFn: journalApi.markets,
		enabled: useAllowed(),
		staleTime: 5 * 60_000,
		retry: false,
	})

export const journalError = (error: unknown): string => {
	const code = apiErrorCode(error)
	return (code && journalCopy.errors[code]) || journalCopy.genericError
}

export const useJournalMutation = <Args, Result>(
	fn: (args: Args) => Promise<Result>,
	success?: string,
) => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: fn,
		onSuccess: async () => {
			if (success) toast.success(success)
			await client.invalidateQueries({ queryKey: journalKeys.root })
		},
		onError: (error) => toast.error(journalError(error)),
	})
}

const saved = journalCopy.saved

export const useAddTrade = () =>
	useJournalMutation((body: TradeInput) => journalApi.createTrade(body), saved.added)

export const useUpdateTrade = () =>
	useJournalMutation(
		({ id, patch }: { id: string; patch: TradePatch }) => journalApi.updateTrade(id, patch),
		saved.changed,
	)

export const useCloseTrade = () =>
	useJournalMutation(
		({ id, exit }: { id: string; exit: ExitInput }) => journalApi.closeTrade(id, exit),
		saved.closed,
	)

export const useDeleteTrade = () => {
	const client = useQueryClient()
	return useMutation({
		mutationFn: journalApi.deleteTrade,
		onSuccess: async (_, id) => {
			toast.success(saved.deleted)
			await client.invalidateQueries({
				queryKey: journalKeys.root,
				predicate: ({ queryKey }) => !(queryKey[1] === 'trade' && queryKey[2] === id),
			})
		},
		onError: (error) => toast.error(journalError(error)),
	})
}

export const useKeepOpen = () =>
	useJournalMutation((id: string) => journalApi.keepOpen(id), saved.keptOpen)

export const useCorrectExit = () =>
	useJournalMutation(
		({ id, exitId, patch }: { id: string; exitId: string; patch: Partial<ExitInput> }) =>
			journalApi.updateExit(id, exitId, patch),
		saved.changed,
	)

export const useReopenTrade = () =>
	useJournalMutation(
		({ id, exitId }: { id: string; exitId: string }) => journalApi.removeExit(id, exitId),
		saved.reopened,
	)

export const useSaveAccount = () =>
	useJournalMutation(
		({ id, body }: { id?: string | undefined; body: AccountInput }) =>
			id ? journalApi.updateAccount(id, body) : journalApi.createAccount(body),
		saved.account,
	)

export const useDeleteAccount = () =>
	useJournalMutation((id: string) => journalApi.deleteAccount(id), saved.accountDeleted)

export const useSaveSettings = () =>
	useJournalMutation(
		(body: Partial<JournalSettings>) => journalApi.saveSettings(body),
		saved.settings,
	)
