import type { HistoryEvent } from '@/interfaces';
import type { HistoryEventType } from '@/types';
import { occurrenceStatusSchema, prioritySchema } from '@/schemas';
import { statusLabels } from '@/utils/statusTransitions';
import { priorityLabels } from '@/utils/priorityLabels';
import { useEffect, useRef } from 'react';

const eventLabels: Record<HistoryEventType, string> = {
  occurrence_created: 'Criação',
  status_changed: 'Alteração de status',
  priority_changed: 'Alteração de prioridade',
  assignee_assigned: 'Atribuição de responsável',
  assignee_changed: 'Alteração de responsável',
  solution_updated: 'Atualização do atendimento',
  comment_added: 'Comentário',
  evaluated: 'Avaliação',
};

function eventDetails(event: HistoryEvent): string | undefined {
  if (event.type === 'priority_changed') {
    const previous = prioritySchema.safeParse(event.metadata?.previousPriority);
    const next = prioritySchema.safeParse(event.metadata?.newPriority);
    if (previous.success && next.success)
      return `${priorityLabels[previous.data]} → ${priorityLabels[next.data]}`;
  }
  if (event.type === 'status_changed') {
    const previous = occurrenceStatusSchema.safeParse(
      event.metadata?.previousStatus
    );
    const next = occurrenceStatusSchema.safeParse(event.metadata?.newStatus);
    if (previous.success && next.success)
      return `${statusLabels[previous.data]} → ${statusLabels[next.data]}`;
  }
  if (event.type === 'solution_updated') {
    const previous = event.metadata?.previousSolution;
    const next = event.metadata?.newSolution;
    return `Antes: ${typeof previous === 'string' && previous ? previous : '—'} • Depois: ${typeof next === 'string' && next ? next : '—'}`;
  }
  return undefined;
}

export function HistoryTimeline({ history }: { history: HistoryEvent[] }) {
  const list = useRef<HTMLDivElement>(null);

  // A lista é cronológica: rola até o fim para exibir o evento mais recente.
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [history.length]);

  return (
    <div className="card">
      <h4>Histórico</h4>
      <div
        ref={list}
        style={{ marginTop: '12px', maxHeight: '300px', overflowY: 'auto' }}
      >
        {history.length ? (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {history
              .map((event, index) => ({ event, index }))
              .sort(
                (a, b) =>
                  a.event.timestamp.getTime() - b.event.timestamp.getTime() ||
                  a.index - b.index
              )
              .map(({ event }) => (
                <li
                  key={event.id}
                  style={{
                    padding: '12px',
                    borderLeft: '3px solid #3498DB',
                    marginBottom: '8px',
                    backgroundColor: '#F8F9FA',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#7F8C8D' }}>
                    {event.timestamp.toLocaleDateString('pt-BR')} —{' '}
                    {event.timestamp.toLocaleTimeString('pt-BR')}
                  </div>
                  <div style={{ marginTop: '4px' }}>{event.description}</div>
                  <div>{eventLabels[event.type]}</div>
                  {eventDetails(event) && <div>{eventDetails(event)}</div>}
                  <div
                    style={{
                      fontSize: '12px',
                      color: '#95A5A6',
                      marginTop: '4px',
                    }}
                  >
                    {event.authorSnapshot.role === 'admin'
                      ? '[ADMIN]'
                      : '[USER]'}{' '}
                    {event.authorSnapshot.name}
                  </div>
                </li>
              ))}
          </ul>
        ) : (
          <p style={{ color: '#95A5A6' }}>Nenhum evento registrado</p>
        )}
      </div>
    </div>
  );
}
