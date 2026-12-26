import type { Priority } from '@/types';

export const priorityLabels: Record<Priority, string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
  critica: 'Crítica',
};

export function getPriorityLabel(
  priority: Priority | null | undefined
): string {
  return priority ? priorityLabels[priority] : 'Não definida';
}
