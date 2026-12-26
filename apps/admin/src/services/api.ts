import axios from 'axios'
import { QueryClient, useSuspenseQuery } from '@tanstack/react-query'

import type { Method, Problem } from '@/types/api.types'
import { toast } from '@/store/toastStore'
export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://api.specxy.net/api',
  withCredentials: true,
  timeout: 15000,
  headers: { 'X-Requested-With': 'SpecxyAdmin' },
})
export const query = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000, refetchOnWindowFocus: true } },
})
export class ApiError extends Error {
  code: string
  retryAfter: number
  constructor(problem: Problem) {
    super(problem.message)
    this.code = problem.code
    this.retryAfter = problem.retryAfter || 0
  }
}
export async function api<T>(method: Method, url: string, data?: object): Promise<T> {
  try {
    // Inline the build flag so production omits the entire demo module.
    if ((import.meta.env.VITE_USE_MOCK_API ?? 'true') === 'true')
      return (await (await import('./mockDb')).simulate(method, url, data)) as T
    return (await client.request<T>({ method, url, data })).data
  } catch (error) {
    const problem = axios.isAxiosError<Problem>(error)
      ? new ApiError(
          error.response?.data?.code
            ? error.response.data
            : { message: 'Could not reach the admin API. Please retry.', code: 'NETWORK' },
        )
      : error
    if (problem instanceof ApiError && problem.code === 'SESSION_EXPIRED')
      query.setQueryData(['session'], null)
    throw problem
  }
}
export function list<T>(key: string) {
  return { key, load: () => api<T>('GET', '/admin/' + key) }
}
export function resource<T extends { id: string }>(key: string) {
  return {
    ...list<T[]>(key),
    save: (body: Partial<Omit<T, 'id'>>, id?: string) =>
      api<T>(id ? 'PUT' : 'POST', '/admin/' + key + (id ? '/' + encodeURIComponent(id) : ''), body),
    remove: (id: string) => api<void>('DELETE', '/admin/' + key + '/' + encodeURIComponent(id)),
  }
}
export function useData<T>(
  source: { key: string; load: () => Promise<T> },
  refetchInterval: number | false = false,
) {
  return useSuspenseQuery({ refetchInterval, queryKey: [source.key], queryFn: source.load }).data
}
export async function execute(task: () => Promise<unknown>, success: string, done?: () => void) {
  try {
    await task()
    await query.invalidateQueries()
    toast(success)
    done?.()
    return true
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Request failed', 'error')
    return false
  }
}
