import type { Occurrence } from '@/interfaces';
import { isStatusFinal } from './statusTransitions';

export function hasEvaluation(occurrence: Occurrence): boolean {
  return occurrence.evaluated === true || occurrence.rating !== undefined;
}

export function canEvaluateOccurrence(occurrence: Occurrence): boolean {
  return isStatusFinal(occurrence.status) && !hasEvaluation(occurrence);
}
