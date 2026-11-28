export const categoryLabels = {
  manutencao: 'Manutenção',
  limpeza: 'Limpeza',
  seguranca: 'Segurança',
  infraestrutura: 'Infraestrutura',
  hidraulica: 'Hidráulica',
  eletrica: 'Elétrica',
  outros: 'Outros',
} as const;

export function isOccurrenceCategory(value: string): boolean {
  return Object.hasOwn(categoryLabels, value);
}

export function getCategoryLabel(value: string): string {
  const normalized = value === 'outro' ? 'outros' : value;
  return (
    Object.entries(categoryLabels).find(([key]) => key === normalized)?.[1] ??
    value
  );
}
