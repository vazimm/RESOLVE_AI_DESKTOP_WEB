import {
  getOccurrence,
  listOccurrences,
  login,
  SESSION_EXPIRED_EVENT,
} from '@/services/api';
import {
  assignedEvent,
  createdEvent,
  failure,
  manager,
  mockApi,
  occurrence,
  page,
  requester,
} from '@/test/mocks/api';
import { storageKeys } from '@/utils/storageKeys';

const onExpired = jest.fn();

beforeEach(() => {
  onExpired.mockClear();
  window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
});

afterEach(() => {
  window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  localStorage.clear();
});

it('guarda somente o token após o login e o envia nas chamadas seguintes', async () => {
  const requests = mockApi({
    'POST /auth/sessions': { accessToken: 'novo-token', user: manager },
    'GET /occurrences': page([]),
  });
  await expect(login('maria@example.com', 'segredo')).resolves.toMatchObject({
    name: 'Maria Santos',
    role: 'admin',
  });
  expect({ ...localStorage }).toEqual({ [storageKeys.token]: 'novo-token' });

  await listOccurrences('own', { pageSize: 5 });
  expect(requests[0].token).toBeUndefined();
  expect(requests[1].token).toBe('Bearer novo-token');
});

it('encerra a sessão quando o token enviado é recusado', async () => {
  localStorage.setItem(storageKeys.token, 'token-vencido');
  mockApi({ 'GET /occurrences': failure(401, 'Token inválido.') });
  await expect(listOccurrences('own', { pageSize: 5 })).rejects.toThrow(
    'Token inválido.'
  );
  expect(localStorage.getItem(storageKeys.token)).toBeNull();
  expect(onExpired).toHaveBeenCalledTimes(1);
});

it('não confunde senha errada com sessão expirada', async () => {
  mockApi({
    'POST /auth/sessions': failure(401, 'E-mail ou senha inválidos.'),
  });
  await expect(login('maria@example.com', 'errada')).rejects.toThrow(
    'E-mail ou senha inválidos.'
  );
  expect(onExpired).not.toHaveBeenCalled();
});

it.each([
  [failure(), 'Não foi possível conectar ao servidor'],
  [failure(500, 'detalhe interno'), 'O servidor não conseguiu atender'],
  [failure(413), 'A foto é grande demais.'],
  [
    failure(400, ['Título curto.', 'Local vazio.']),
    'Título curto. Local vazio.',
  ],
  [failure(409, 'Atualize os dados.'), 'Atualize os dados.'],
])('traduz a falha %# para uma mensagem clara', async (reply, message) => {
  mockApi({ 'GET /occurrences': reply });
  await expect(listOccurrences('own', { pageSize: 5 })).rejects.toThrow(
    message
  );
});

it('converte a ocorrência da API para o formato das telas', async () => {
  mockApi({
    'GET /occurrences/1': occurrence({ responsableId: manager.id, version: 3 }),
    'GET /occurrences/1/history': [createdEvent, assignedEvent],
  });
  const result = await getOccurrence(1);
  expect(result).toMatchObject({
    createdAt: new Date('2026-03-01T12:00:00.000Z'),
    createdByName: requester.name,
    responsableName: manager.name,
    photoDataUrl: undefined,
    rating: undefined,
    version: 3,
  });
  expect(result.history[0].authorSnapshot.role).toBe('user');
  expect(result.history[1].authorSnapshot.role).toBe('admin');
});
