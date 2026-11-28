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

export function canTransitionStatus(
  from: OccurrenceStatus,
  to: OccurrenceStatus
): boolean {
  if (from === to) return false; // Não pode transicionar para o mesmo status
  return validTransitions[from].includes(to);
}

export function isStatusFinal(status: OccurrenceStatus): boolean {
  return status === 'concluido' || status === 'cancelado';
}

export function generateStatusChangeDescription(
  newStatus: OccurrenceStatus,
  cancellationReason?: string
): string {
  if (newStatus === 'cancelado') {
    return cancellationReason
      ? `Ocorrência cancelada: ${cancellationReason}`
      : 'Ocorrência cancelada';
  }

  const descriptions: Record<OccurrenceStatus, string> = {
    analise_pendente: 'Ocorrência aberta',
    em_analise: 'Ocorrência em análise',
    em_atendimento: 'Ocorrência em atendimento',
    concluido: 'Ocorrência concluída',
    cancelado: 'Ocorrência cancelada',
  };

  return descriptions[newStatus];
}
