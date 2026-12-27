import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import type { OccurrenceFilterValues } from '@/interfaces';
import {
  ApiError,
  getAssignableUsers,
  getOccurrence,
  getRequesterSummary,
  getStatistics,
  listOccurrences,
} from '@/services/api';
import type { OccurrenceListName } from '@/types';
import { useDebouncedValue } from './useDebouncedValue';

const PAGE_SIZE = 5;

export function useOccurrenceList(
  list: OccurrenceListName,
  values: OccurrenceFilterValues
) {
  const search = useDebouncedValue(values.search.trim());
  const filters = {
    search: search || undefined,
    status: values.status || undefined,
    priority: values.priority || undefined,
    period: values.period.days || undefined,
  };

  const [page, setPage] = useState(1);
  const filterKey = JSON.stringify(filters);
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setPage(1);
  }

  const { data, error, refetch } = useQuery({
    queryKey: ['occurrences', list, filters, page],
    queryFn: () =>
      listOccurrences(list, { ...filters, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const pages = data?.totalPages ?? 1;
  if (data && page > pages) setPage(pages);

  return { occurrences: data?.items, page, pages, setPage, error, refetch };
}

export function useOccurrence(id: number | undefined) {
  const { data, error, refetch } = useQuery({
    queryKey: ['occurrences', 'details', id],
    queryFn: () => getOccurrence(id!),
    enabled: id !== undefined,
  });
  const notFound =
    id === undefined || (error instanceof ApiError && error.status === 404);
  return { occurrence: notFound ? undefined : data, notFound, error, refetch };
}

export function useRequesterSummary() {
  return useQuery({
    queryKey: ['occurrences', 'summary'],
    queryFn: getRequesterSummary,
  });
}

export function useRecentOccurrences(pageSize: number) {
  return useQuery({
    queryKey: ['occurrences', 'recent', pageSize],
    queryFn: async () => (await listOccurrences('all', { pageSize })).items,
  });
}

export function useStatistics() {
  return useQuery({
    queryKey: ['occurrences', 'statistics'],
    queryFn: getStatistics,
  });
}

export function useAssignableUsers() {
  return useQuery({
    queryKey: ['assignable-users'],
    queryFn: getAssignableUsers,
  });
}

// Usar depois de criar ou alterar uma ocorrência.
export function useRefreshOccurrences() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['occurrences'] });
}
