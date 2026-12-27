import type {
  AttendanceChanges,
  Occurrence,
  OccurrencePage,
  RequesterSummary,
  Statistics,
  User,
} from '@/interfaces';
import type {
  NewOccurrenceData,
  OccurrenceListName,
  OccurrenceStatus,
  Priority,
} from '@/types';
import api from './client';
import {
  toHistoryEvent,
  toOccurrence,
  toUser,
  type ApiHistoryEvent,
  type ApiOccurrence,
  type ApiUser,
} from './mappers';

const listPaths: Record<OccurrenceListName, string> = {
  own: '/occurrences',
  all: '/admin/occurrences',
  review: '/admin/occurrences/review',
  attendances: '/admin/occurrences/mine',
  finished: '/admin/occurrences/finished',
};

export interface ListParams {
  page?: number;
  pageSize: number;
  search?: string;
  status?: string;
  priority?: string;
  period?: string;
}

export async function listOccurrences(
  list: OccurrenceListName,
  params: ListParams
): Promise<OccurrencePage> {
  const { data } = await api.get<{
    items: ApiOccurrence[];
    total: number;
    totalPages: number;
  }>(listPaths[list], { params });
  return {
    items: data.items.map((item) => toOccurrence(item)),
    total: data.total,
    totalPages: data.totalPages,
  };
}

export async function getOccurrence(id: number): Promise<Occurrence> {
  const [occurrence, history] = await Promise.all([
    api.get<ApiOccurrence>(`/occurrences/${id}`),
    api.get<ApiHistoryEvent[]>(`/occurrences/${id}/history`),
  ]);
  return toOccurrence(occurrence.data, history.data.map(toHistoryEvent));
}

export async function getRequesterSummary(): Promise<RequesterSummary> {
  const count = async (status: OccurrenceStatus) =>
    (await listOccurrences('own', { status, pageSize: 1 })).total;
  const [recent, pending, inReview, inProgress, finished] = await Promise.all([
    listOccurrences('own', { pageSize: 3 }),
    count('analise_pendente'),
    count('em_analise'),
    count('em_atendimento'),
    count('concluido'),
  ]);
  return {
    recent: recent.items,
    open: pending + inReview,
    inProgress,
    finished,
  };
}

export async function getStatistics(): Promise<Statistics> {
  const { data } = await api.get<Statistics>('/admin/statistics');
  return data;
}

export async function getAssignableUsers(): Promise<User[]> {
  const { data } = await api.get<ApiUser[]>('/admin/assignable-users');
  return data.map(toUser);
}

export async function createOccurrence(data: NewOccurrenceData): Promise<void> {
  await api.post('/occurrences', data);
}

export async function assumeOccurrence(
  id: number,
  priority: Priority
): Promise<void> {
  await api.post(`/occurrences/${id}/assumption`, { priority });
}

export async function cancelOccurrence(
  id: number,
  cancellationReason: string
): Promise<void> {
  await api.post(`/occurrences/${id}/cancellation`, { cancellationReason });
}

export async function updateAttendance(
  id: number,
  version: number,
  changes: AttendanceChanges
): Promise<void> {
  await api.patch(`/occurrences/${id}/attendance`, { version, ...changes });
}

export async function addComment(id: number, comment: string): Promise<void> {
  await api.post(`/occurrences/${id}/comments`, { comment });
}

export async function evaluateOccurrence(
  id: number,
  rating: number,
  comment?: string
): Promise<void> {
  await api.post(`/occurrences/${id}/evaluation`, { rating, comment });
}
