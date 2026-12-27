import type { OccurrenceStatus } from '@/types';

export const statusLabels: Record<OccurrenceStatus, string> = {
  analise_pendente: 'Análise pendente',
  em_analise: 'Em análise',
  em_atendimento: 'Em atendimento',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

export const validTransitions: Record<OccurrenceStatus, OccurrenceStatus[]> = {
  analise_pendente: ['em_analise', 'cancelado'],
  em_analise: ['em_atendimento', 'cancelado'],
  em_atendimento: ['concluido', 'cancelado'],
  concluido: [],
  cancelado: [],
};

export function isStatusFinal(status: OccurrenceStatus): boolean {
  return status === 'concluido' || status === 'cancelado';
}
