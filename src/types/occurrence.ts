import type { Occurrence } from '@/interfaces';

export type OccurrenceStatus =
  | 'analise_pendente'
  | 'em_analise'
  | 'em_atendimento'
  | 'concluido'
  | 'cancelado';

export type Priority = 'baixa' | 'media' | 'alta' | 'critica';

export type HistoryEventType =
  | 'occurrence_created'
  | 'status_changed'
  | 'priority_changed'
  | 'assignee_assigned'
  | 'assignee_changed'
  | 'solution_updated'
  | 'observation_updated'
  | 'comment_added'
  | 'evaluated';

export type NewOccurrenceData = Pick<
  Occurrence,
  'title' | 'description' | 'category' | 'location' | 'photoDataUrl'
>;

export type OccurrenceListName =
  'own' | 'all' | 'review' | 'attendances' | 'finished';

export type OccurrenceFilterField = 'search' | 'status' | 'priority' | 'period';
