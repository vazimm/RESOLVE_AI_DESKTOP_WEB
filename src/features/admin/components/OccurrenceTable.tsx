import type { Occurrence } from '@/interfaces';
import { StatusBadge } from '@/components/StatusBadge';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { priorityLabels } from '@/utils/priorityLabels';
import { UserStorage } from '@/utils/userStorage';
import { Pagination } from '@/components/Pagination';
import { usePagination } from '@/hooks/usePagination';

export function OccurrenceTable({
  occurrences,
  actionLabel,
  onSelect,
}: {
  occurrences: Occurrence[];
  actionLabel: string;
  onSelect: (occurrence: Occurrence) => void;
}) {
  const pagination = usePagination(occurrences.length);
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
          {occurrences.map((occurrence, index) => (
            <tr key={occurrence.id} className={pagination.isVisible(index) ? '' : 'page-hidden'}>
              <td data-label="ID">{formatOccurrenceId(occurrence.id)}</td>
              <td data-label="Título">{occurrence.title}</td>
              <td data-label="Usuário">
                {UserStorage.getUserById(occurrence.createdById)?.name ??
                  'Usuário indisponível'}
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
    <Pagination {...pagination} />
    </>
  );
}
