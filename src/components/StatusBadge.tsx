import type { StatusBadgeProps } from '@/interfaces';
import { statusLabels } from '@/utils/statusTransitions';
import '@/styles/components/StatusBadge.css';

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`status-badge status-badge--${status}`}>
      {statusLabels[status]}
    </span>
  );
}
