import type { Occurrence } from '@/interfaces';
import type { OccurrenceStatus, Priority } from '@/types';
import { hasEvaluation } from '@/utils/occurrenceRules';

export function getOccurrenceStats(occurrences: Occurrence[]) {
  const byStatus: Record<OccurrenceStatus, number> = {
    analise_pendente: 0,
    em_analise: 0,
    em_atendimento: 0,
    concluido: 0,
    cancelado: 0,
  };
  const byPriority: Record<Priority, number> = {
    baixa: 0,
    media: 0,
    alta: 0,
    critica: 0,
  };
  const ratings: number[] = [];
  let evaluated = 0;

  for (const occurrence of occurrences) {
    byStatus[occurrence.status]++;
    if (occurrence.priority) byPriority[occurrence.priority]++;
    if (hasEvaluation(occurrence)) evaluated++;
    if (occurrence.rating !== undefined) ratings.push(occurrence.rating);
  }

  return {
    total: occurrences.length,
    byStatus,
    byPriority,
    evaluated,
    completionRate: occurrences.length
      ? Math.round((byStatus.concluido / occurrences.length) * 100)
      : 0,
    averageRating: ratings.length
      ? (
          ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
        ).toFixed(1)
      : '0.0',
  };
}
