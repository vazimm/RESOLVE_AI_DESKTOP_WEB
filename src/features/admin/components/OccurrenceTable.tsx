import type { Occurrence } from '@/interfaces';
import { StatusBadge } from '@/components/StatusBadge';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { priorityLabels } from '@/utils/priorityLabels';
import { getRequesterName } from '@/utils/occurrenceRules';
import { Pagination } from '@/components/Pagination';
import { QueryStatus } from '@/components/QueryStatus';
import type { useOccurrenceList } from '@/hooks/useOccurrences';

export function OccurrenceTable({
  list,
  actionLabel,
  onSelect,
}: {
  list: ReturnType<typeof useOccurrenceList>;
  actionLabel: string;
  onSelect: (occurrence: Occurrence) => void;
}) {
  const { occurrences, error, refetch } = list;
  if (!occurrences) return <QueryStatus error={error} refetch={refetch} />;
  if (!occurrences.length) {
    return <p className="admin-empty">Nenhuma ocorrência encontrada</p>;
  }
  return (
    <>
    <div className="admin-table">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Título</th>
            <th>Usuário</th>
            <th>Status</th>
            <th>Prioridade</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {occurrences.map((occurrence) => (
            <tr key={occurrence.id}>
              <td data-label="ID">{formatOccurrenceId(occurrence.id)}</td>
              <td data-label="Título">{occurrence.title}</td>
              <td data-label="Usuário">
                {getRequesterName(occurrence)}
              </td>
              <td data-label="Status">
                <StatusBadge status={occurrence.status} />
              </td>
              <td data-label="Prioridade">
                {occurrence.priority
                  ? priorityLabels[occurrence.priority]
                  : 'Não definida'}
              </td>
              <td data-label="Ações">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onSelect(occurrence)}
                >
                  {actionLabel}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <Pagination {...list} />
    </>
  );
}
