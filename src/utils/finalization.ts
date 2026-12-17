import type { HistoryEvent, Occurrence } from '@/interfaces';
import { isStatusFinal } from './statusTransitions';

type StatusEvent = Extract<HistoryEvent, { type: 'status_changed' }>;

export function getFinalizationEvent(
  occurrence: Occurrence
): StatusEvent | undefined {
  if (!isStatusFinal(occurrence.status)) return undefined;
  return occurrence.history.reduce<StatusEvent | undefined>((latest, event) => {
    if (
      event.type !== 'status_changed' ||
      event.metadata?.newStatus !== occurrence.status ||
      !Number.isFinite(event.timestamp.getTime())
    )
      return latest;
    return !latest || event.timestamp.getTime() >= latest.timestamp.getTime()
      ? event
      : latest;
  }, undefined);
}
