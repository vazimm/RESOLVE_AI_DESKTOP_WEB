import type { OccurrenceContextType } from '@/interfaces';
import { createContext, useContext } from 'react';

export const OccurrenceContext = createContext<
  OccurrenceContextType | undefined
>(undefined);

export function useOccurrence(): OccurrenceContextType {
  const context = useContext(OccurrenceContext);
  if (!context) {
    throw new Error(
      'useOccurrence deve ser usado dentro de OccurrenceProvider'
    );
  }
  return context;
}
