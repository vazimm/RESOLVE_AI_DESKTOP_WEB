import { act, render } from '@testing-library/react';
import { AxiosError } from 'axios';
import App from '@/App';
import { queryClient } from '@/app/providers/queryClient';
import api from '@/services/api/client';
import type {
  ApiHistoryEvent,
  ApiOccurrence,
  ApiUser,
} from '@/services/api/mappers';
import { storageKeys } from '@/utils/storageKeys';

export const requester: ApiUser = {
  id: 1,
  name: 'João Silva',
  email: 'joao@example.com',
  role: 'SOLICITANTE',
  createdAt: '2026-01-10T12:00:00.000Z',
};

export const manager: ApiUser = {
  id: 2,
  name: 'Maria Santos',
  email: 'maria@example.com',
  role: 'GESTOR',
  createdAt: '2026-01-10T12:00:00.000Z',
};

export function occurrence(data: Partial<ApiOccurrence> = {}): ApiOccurrence {
  return {
    id: 1,
    title: 'Vazamento na cozinha',
    description: 'Água vazando do encanamento da pia.',
    category: 'hidraulica',
    location: 'Segundo andar',
    photoDataUrl: null,
    priority: null,
    status: 'analise_pendente',
    createdById: requester.id,
    createdAt: '2026-03-01T12:00:00.000Z',
    responsableId: null,
    solutionApplied: null,
    evaluated: false,
    rating: null,
    evaluationComment: null,
    version: 1,
    ...data,
  };
}

let nextEventId = 1;

export function historyEvent(
  type: ApiHistoryEvent['type'],
  metadata: unknown,
  author = manager
): ApiHistoryEvent {
  return {
    id: nextEventId++,
    occurrenceId: 1,
    type,
    timestamp: '2026-03-02T12:00:00.000Z',
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: `Evento ${type}`,
    metadata,
  };
}

export const createdEvent = historyEvent(
  'occurrence_created',
  { initialStatus: 'analise_pendente' },
  requester
);

export const assignedEvent = historyEvent('assignee_assigned', {
  assigneeId: manager.id,
  assigneeName: manager.name,
});

export function page(items: ApiOccurrence[], totalPages = 1) {
  return { items, total: items.length, totalPages };
}

export interface ApiRequest {
  route: string;
  params?: Record<string, unknown>;
  body?: unknown;
  token?: unknown;
}

class Failure {
  readonly status?: number;
  readonly message?: string | string[];

  constructor(status?: number, message?: string | string[]) {
    this.status = status;
    this.message = message;
  }
}

// Sem status, simula a falta de conexão com o servidor.
export const failure = (status?: number, message?: string | string[]) =>
  new Failure(status, message);

// Responde pelas rotas informadas e devolve a lista de chamadas recebidas.
export function mockApi(routes: Record<string, unknown>): ApiRequest[] {
  const requests: ApiRequest[] = [];
  api.defaults.adapter = async (config) => {
    const request: ApiRequest = {
      route: `${config.method?.toUpperCase()} ${config.url}`,
      params: config.params,
      body: config.data && JSON.parse(config.data),
      token: config.headers.Authorization,
    };
    requests.push(request);
    if (!(request.route in routes))
      throw new Error(`Rota não simulada: ${request.route}`);

    const reply = routes[request.route];
    const result = typeof reply === 'function' ? reply(request) : reply;
    if (!(result instanceof Failure)) {
      return { status: 200, statusText: '', data: result, headers: {}, config };
    }
    const { status, message } = result;
    throw new AxiosError(
      'Falha simulada',
      undefined,
      config,
      null,
      status
        ? { status, statusText: '', data: { message }, headers: {}, config }
        : undefined
    );
  };
  return requests;
}

// Abre o aplicativo completo em um endereço, com a sessão do usuário informado.
export async function renderApp(
  path: string,
  user: ApiUser | null,
  routes: Record<string, unknown> = {}
): Promise<ApiRequest[]> {
  localStorage.clear();
  if (user) localStorage.setItem(storageKeys.token, 'token-de-teste');
  queryClient.clear();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  const requests = mockApi({ 'GET /auth/me': user, ...routes });
  await act(async () => {
    window.history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  render(<App />);
  return requests;
}
