import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  AuthProvider,
  OccurrenceProvider,
  ProtectedRoute,
} from '@/app/providers';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { UserStorage } from '@/utils/userStorage';
import { mockUsers } from '@/test/mocks/users';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { statusLabels } from '@/utils/statusTransitions';
import { MyOccurrences } from '@/features/occurrences/pages/MyOccurrences';
import NewOccurrence from '@/features/occurrences/pages/NewOccurrence';
import OccurrenceDetails from '@/features/occurrences/pages/OccurrenceDetails';
import OccurrenceEvaluation from '@/features/occurrences/pages/OccurrenceEvaluation';
import History from '@/features/occurrences/pages/History';

const png = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC'
  ),
  (character) => character.charCodeAt(0)
);
const jpeg = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJ/AB//Z'
  ),
  (character) => character.charCodeAt(0)
);
const webp = Uint8Array.from(
  atob('UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v02aAA='),
  (character) => character.charCodeAt(0)
);

function mockImageDecoding(valid = true) {
  const setSrc = Object.getOwnPropertyDescriptor(
    HTMLImageElement.prototype,
    'src'
  )!.set!;
  jest
    .spyOn(HTMLImageElement.prototype, 'src', 'set')
    .mockImplementation(function (this: HTMLImageElement, value: string) {
      setSrc.call(this, value);
      setTimeout(
        () => this.dispatchEvent(new Event(valid ? 'load' : 'error')),
        0
      );
    });
}

function renderUserApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <OccurrenceProvider>
          <Routes>
            <Route
              path="/app/occurrences"
              element={
                <ProtectedRoute requiredRole="user">
                  <MyOccurrences />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/occurrences/new"
              element={
                <ProtectedRoute requiredRole="user">
                  <NewOccurrence />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/occurrences/:id"
              element={
                <ProtectedRoute requiredRole="user">
                  <OccurrenceDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/occurrences/:id/evaluate"
              element={
                <ProtectedRoute requiredRole="user">
                  <OccurrenceEvaluation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/history"
              element={
                <ProtectedRoute requiredRole="user">
                  <History />
                </ProtectedRoute>
              }
            />
          </Routes>
        </OccurrenceProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function fillNewOccurrence(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Título/), 'Lâmpada queimada');
  await user.type(screen.getByLabelText(/Descrição/), 'Detalhes da ocorrência');
  await user.type(screen.getByLabelText(/Localização/), 'Corredor');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'outros');
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0].id));
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it('mostra as três ocorrências mais recentes do usuário sem limitar os indicadores', async () => {
  const otherUser = { ...mockUsers[0], id: 3, email: 'outro@example.com' };
  UserStorage.saveUsers([otherUser]);
  const records = [
    { id: 1, date: '2026-01-03', status: 'em_atendimento' },
    { id: 2, date: '2026-01-01', status: 'concluido' },
    { id: 3, date: '2026-01-05', status: 'analise_pendente' },
    { id: 4, date: '2026-01-02', status: 'concluido' },
    { id: 5, date: '2026-01-04', status: 'em_analise' },
    { id: 6, date: '2026-01-06', status: 'em_atendimento' },
  ] as const;
  const occurrences = records.map(({ id, date, status }) => ({
    ...mockInitialOccurrences[0],
    id,
    title: `Ocorrência ${id}`,
    status,
    createdAt: new Date(`${date}T12:00:00.000Z`),
    createdById: id === 6 ? otherUser.id : mockUsers[0].id,
    history: [],
  }));
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify(occurrences));
  const user = userEvent.setup();
  const { container } = renderUserApp('/app/occurrences');

  expect(
    Array.from(
      container.querySelectorAll('.occurrence-card h3'),
      (heading) => heading.textContent
    )
  ).toEqual(['Ocorrência 3', 'Ocorrência 5', 'Ocorrência 1']);
  expect(
    screen.queryByRole('navigation', { name: 'Paginação' })
  ).not.toBeInTheDocument();
  for (const [label, count] of [
    ['Abertas', '2'],
    ['Em atendimento', '1'],
    ['Concluídas', '2'],
  ]) {
    expect(
      screen.getByRole('heading', { name: label }).closest('.stat-card')
    ).toHaveTextContent(count);
  }
  await user.click(
    screen.getAllByRole('button', {
      name: 'Visualizar detalhes da ocorrência',
    })[0]
  );
  expect(screen.getByRole('heading', { name: 'OCC-3' })).toBeInTheDocument();
});

it('aplica a variante visual de cada status no histórico', () => {
  const pending = {
    ...mockInitialOccurrences[1],
    id: 99,
    title: 'Ocorrência pendente',
    status: 'analise_pendente' as const,
    history: [],
  };
  const records = [...mockInitialOccurrences, pending];
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify(records));
  renderUserApp('/app/history');
  for (const occurrence of records) {
    const card = screen
      .getByText(occurrence.title)
      .closest<HTMLElement>('.card')!;
    const badge = within(card).getByText(statusLabels[occurrence.status]);
    expect(badge).toHaveClass(
      'status-badge',
      `status-badge--${occurrence.status}`
    );
    expect(badge.style.backgroundColor).toBe('');
  }
});

it('exibe uma única paginação após os cards do histórico e permite trocar de página', async () => {
  const occurrences = Array.from({ length: 6 }, (_, index) => ({
    ...mockInitialOccurrences[0],
    id: index + 1,
    title: `Ocorrência ${index + 1}`,
    history: [],
  }));
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify(occurrences));
  const user = userEvent.setup();
  renderUserApp('/app/history');

  const pagination = screen.getByRole('navigation', { name: 'Paginação' });
  const firstCard = screen.getByText('Ocorrência 1').closest('.card');
  const lastCard = screen.getByText('Ocorrência 6').closest('.card');
  const grid = firstCard?.parentElement;
  expect(grid).toHaveClass('occurrences-grid');
  expect(grid?.nextElementSibling).toBe(pagination);
  expect(lastCard).toHaveClass('page-hidden');

  await user.click(within(pagination).getByRole('button', { name: 'Próxima' }));
  expect(firstCard).toHaveClass('page-hidden');
  expect(lastCard).not.toHaveClass('page-hidden');
  expect(within(pagination).getByText('Página 2 de 2')).toBeInTheDocument();
});

it.each([
  'analise_pendente',
  'em_analise',
  'em_atendimento',
  'concluido',
  'cancelado',
] as const)(
  'usa a badge compartilhada na listagem e nos detalhes para %s',
  (status) => {
    const occurrence = { ...mockInitialOccurrences[0], status, history: [] };
    localStorage.setItem(
      'resolve-ai-occurrences',
      JSON.stringify([occurrence])
    );
    for (const path of [
      '/app/occurrences',
      `/app/occurrences/${occurrence.id}`,
    ]) {
      const view = renderUserApp(path);
      const badge = view.container.querySelector('.status-badge');
      expect(badge).toHaveClass(`status-badge--${status}`);
      expect(badge).toHaveTextContent(statusLabels[status]);
      expect(badge).not.toHaveAttribute('style');
      view.unmount();
    }
  }
);

it('valida e cria ocorrência com foto, persistindo detalhes após remontar', async () => {
  mockImageDecoding();
  localStorage.setItem('resolve-ai-occurrences', '[]');
  const user = userEvent.setup();
  const view = renderUserApp('/app/occurrences/new');
  await user.type(screen.getByLabelText(/Título/), '     ');
  await user.type(screen.getByLabelText(/Descrição/), 'Detalhes da ocorrência');
  await user.type(screen.getByLabelText(/Localização/), 'Corredor');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'manutencao');
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(
    screen.getByText('Título deve ter no mínimo 5 caracteres')
  ).toBeInTheDocument();

  await user.clear(screen.getByLabelText(/Título/));
  await user.type(screen.getByLabelText(/Título/), 'Lâmpada queimada');
  await user.upload(
    screen.getByLabelText(/Foto da ocorrência/),
    new File([png], 'foto.png', { type: 'image/png' })
  );
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(
    await screen.findByRole('heading', { name: 'Minhas ocorrências' })
  ).toBeInTheDocument();
  const created = OccurrenceStorage.load()![0];
  expect(created.status).toBe('analise_pendente');
  expect(created.history[0].type).toBe('occurrence_created');
  expect(created.history[0].authorId).toBe(mockUsers[0].id);
  expect(created.photoDataUrl).toMatch(/^data:image\/png;base64,/);

  await user.click(
    screen.getByRole('button', { name: 'Visualizar detalhes da ocorrência' })
  );
  expect(
    screen.getByRole('heading', { name: 'Lâmpada queimada' })
  ).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: 'Foto da ocorrência' })
  ).toHaveAttribute('src', created.photoDataUrl);
  view.unmount();
  renderUserApp(`/app/occurrences/${created.id}`);
  expect(screen.getByText('Detalhes da ocorrência')).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: 'Foto da ocorrência' })
  ).toHaveAttribute('src', created.photoDataUrl);
});

it('oferece as categorias canônicas e cria sem foto usando outros', async () => {
  localStorage.setItem('resolve-ai-occurrences', '[]');
  const user = userEvent.setup();
  renderUserApp('/app/occurrences/new');
  expect(screen.queryByLabelText('Prioridade')).not.toBeInTheDocument();
  expect(
    within(screen.getByLabelText(/Categoria/))
      .getAllByRole('option')
      .map((option) => (option as HTMLOptionElement).value)
  ).toEqual([
    '',
    'manutencao',
    'limpeza',
    'seguranca',
    'infraestrutura',
    'hidraulica',
    'eletrica',
    'outros',
  ]);
  await fillNewOccurrence(user);
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(OccurrenceStorage.load()![0]).toMatchObject({ category: 'outros' });
  expect(OccurrenceStorage.load()![0].photoDataUrl).toBeUndefined();
});

it('apresenta a categoria outros como Outros', () => {
  const occurrence = { ...mockInitialOccurrences[0], category: 'outros' };
  OccurrenceStorage.save([occurrence]);
  const list = renderUserApp('/app/occurrences');
  expect(screen.getByText('Outros')).toBeInTheDocument();
  list.unmount();
  renderUserApp(`/app/occurrences/${occurrence.id}`);
  expect(screen.getByText('Outros')).toBeInTheDocument();
});

it.each([
  ['media', 'Média'],
  ['critica', 'Crítica'],
] as const)(
  'apresenta a prioridade %s como %s na tela inicial, no histórico e nos detalhes',
  (priority, label) => {
    const occurrence = { ...mockInitialOccurrences[0], priority, history: [] };
    OccurrenceStorage.save([occurrence]);
    const home = renderUserApp('/app/occurrences');
    expect(screen.getByText(label)).toBeInTheDocument();
    home.unmount();
    const history = renderUserApp('/app/history');
    expect(screen.getByText(label, { selector: 'span' })).toBeInTheDocument();
    history.unmount();
    renderUserApp(`/app/occurrences/${occurrence.id}`);
    expect(screen.getByText(label)).toBeInTheDocument();
  }
);

it('apresenta prioridade não definida no histórico', () => {
  const occurrence = { ...mockInitialOccurrences[0], priority: null };
  OccurrenceStorage.save([occurrence]);
  renderUserApp('/app/history');
  expect(screen.getByText('Não definida')).toBeInTheDocument();
});

it.each([
  ['image/jpeg', 'foto.jpg', jpeg],
  ['image/png', 'foto.png', png],
  ['image/webp', 'foto.webp', webp],
])(
  'aceita arquivo %s quando o navegador decodifica a imagem',
  async (mime, name, bytes) => {
    mockImageDecoding();
    localStorage.setItem('resolve-ai-occurrences', '[]');
    const user = userEvent.setup();
    renderUserApp('/app/occurrences/new');
    await fillNewOccurrence(user);
    await user.upload(
      screen.getByLabelText(/Foto da ocorrência/),
      new File([bytes], name, { type: mime })
    );
    await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
    expect(
      await screen.findByRole('heading', { name: 'Minhas ocorrências' })
    ).toBeInTheDocument();
    expect(OccurrenceStorage.load()![0].photoDataUrl).toMatch(
      `data:${mime};base64,`
    );
  }
);

it.each([
  [
    'tipo inválido',
    new File([png], 'foto.gif', { type: 'image/gif' }),
    /JPEG, PNG ou WebP/,
  ],
  [
    'arquivo vazio',
    new File([], 'foto.png', { type: 'image/png' }),
    /entre 1 byte e 5 MB/,
  ],
  [
    'arquivo acima do limite',
    new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'foto.png', {
      type: 'image/png',
    }),
    /entre 1 byte e 5 MB/,
  ],
  [
    'imagem ilegível',
    new File(['inválida'], 'foto.png', { type: 'image/png' }),
    /corrompida/,
  ],
])(
  'permite remover %s e cadastrar sem fotografia',
  async (_label, file, message) => {
    mockImageDecoding(false);
    localStorage.setItem('resolve-ai-occurrences', '[]');
    const user = userEvent.setup({ applyAccept: false });
    renderUserApp('/app/occurrences/new');
    await fillNewOccurrence(user);
    await user.upload(screen.getByLabelText(/Foto da ocorrência/), file);
    await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(OccurrenceStorage.load()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Remover foto' }));
    await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
    expect(OccurrenceStorage.load()![0].photoDataUrl).toBeUndefined();
  }
);

it('permite substituir uma imagem inválida por outra válida', async () => {
  mockImageDecoding();
  localStorage.setItem('resolve-ai-occurrences', '[]');
  const user = userEvent.setup({ applyAccept: false });
  renderUserApp('/app/occurrences/new');
  await fillNewOccurrence(user);
  const input = screen.getByLabelText(/Foto da ocorrência/);
  await user.upload(input, new File([], 'vazia.png', { type: 'image/png' }));
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(screen.getByRole('alert')).toHaveTextContent('entre 1 byte e 5 MB');
  await user.upload(
    input,
    new File([png], 'valida.png', { type: 'image/png' })
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(
    await screen.findByRole('heading', { name: 'Minhas ocorrências' })
  ).toBeInTheDocument();
  expect(OccurrenceStorage.load()![0].photoDataUrl).toMatch(
    /^data:image\/png;base64,/
  );
});

it('aceita o arquivo no limite de 5 MiB antes da conversão, mesmo que a quota falhe', async () => {
  mockImageDecoding();
  localStorage.setItem('resolve-ai-occurrences', '[]');
  const user = userEvent.setup();
  renderUserApp('/app/occurrences/new');
  await fillNewOccurrence(user);
  const file = new File(
    [png, new Uint8Array(5 * 1024 * 1024 - png.byteLength)],
    'foto.png',
    { type: 'image/png' }
  );
  await user.upload(screen.getByLabelText(/Foto da ocorrência/), file);
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Quota de teste');
  });
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Quota de teste');
});

it.each(['concluido', 'cancelado'] as const)(
  'preserva comentários e oculta o formulário após %s',
  (status) => {
    const occurrence = {
      ...mockInitialOccurrences[0],
      status,
      history: [
        {
          ...mockInitialOccurrences[0].history[0],
          type: 'comment_added' as const,
          description: 'Comentário anterior',
          metadata: { comment: 'Comentário anterior' },
        },
      ],
    };
    OccurrenceStorage.save([occurrence]);
    renderUserApp(`/app/occurrences/${occurrence.id}`);
    expect(screen.getByText('Comentário anterior')).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Adicionar comentário')
    ).not.toBeInTheDocument();
  }
);

it('valida, ordena e persiste comentários no histórico da ocorrência', async () => {
  const original = mockInitialOccurrences[0];
  const event = original.history[0];
  const time = new Date('2024-01-02T10:00:00.000Z');
  const occurrence = {
    ...original,
    history: [
      {
        ...event,
        id: 101,
        description: 'Mesmo instante A',
        timestamp: time,
      },
      {
        ...event,
        id: 102,
        description: 'Mesmo instante B',
        timestamp: time,
      },
      {
        ...event,
        id: 103,
        description: 'Evento anterior',
        timestamp: new Date('2024-01-01T10:00:00.000Z'),
      },
    ],
  };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([occurrence]));
  const user = userEvent.setup();
  const view = renderUserApp('/app/occurrences/1');
  const entries = screen.getAllByRole('listitem');
  expect(entries.map((entry) => entry.textContent)).toEqual([
    expect.stringContaining('Evento anterior'),
    expect.stringContaining('Mesmo instante A'),
    expect.stringContaining('Mesmo instante B'),
  ]);
  const input = screen.getByLabelText('Adicionar comentário');
  await user.type(input, '   ');
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Comentário não pode estar vazio'
  );
  await user.clear(input);
  await user.type(input, 'Comentário do usuário');
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(input).toHaveValue('');
  expect(screen.getByText('[USER] Comentário do usuário')).toBeInTheDocument();
  const stored = OccurrenceStorage.load()![0].history.at(-1)!;
  expect(stored.authorId).toBe(mockUsers[0].id);
  expect(stored.timestamp).toBeInstanceOf(Date);
  view.unmount();
  renderUserApp('/app/occurrences/1');
  expect(screen.getByText('[USER] Comentário do usuário')).toBeInTheDocument();
});

it('avalia apenas pelo histórico, persiste e bloqueia segunda avaliação', async () => {
  UserStorage.saveUsers([
    { ...mockUsers[0], id: 6, email: 'outro@example.com' },
  ]);
  const concluded = {
    ...mockInitialOccurrences[2],
    evaluated: false,
    rating: undefined,
  };
  const foreign = {
    ...concluded,
    id: 99,
    title: 'Ocorrência de outra pessoa',
    createdById: 6,
    history: [],
  };
  localStorage.setItem(
    'resolve-ai-occurrences',
    JSON.stringify([concluded, mockInitialOccurrences[3], foreign])
  );
  const user = userEvent.setup();
  const view = renderUserApp('/app/occurrences');
  expect(
    screen.queryByRole('button', { name: /Avaliar/ })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText('Ocorrência de outra pessoa')
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Histórico' }));
  const card = screen.getByText(concluded.title).closest<HTMLElement>('.card')!;
  expect(
    within(card).getByRole('button', { name: 'Avaliar' })
  ).toBeInTheDocument();
  const cancelledCard = screen
    .getByText(mockInitialOccurrences[3].title)
    .closest<HTMLElement>('.card')!;
  expect(
    within(cancelledCard).getByRole('button', { name: 'Avaliar' })
  ).toBeInTheDocument();
  await user.click(within(card).getByRole('button', { name: 'Avaliar' }));
  await user.click(screen.getByRole('button', { name: '4 estrelas' }));
  await user.type(
    screen.getByLabelText('Comentário (opcional)'),
    'Bem resolvido'
  );
  await user.click(screen.getByRole('button', { name: 'Enviar Avaliação' }));
  expect(
    await screen.findByRole('heading', { name: 'Histórico de ocorrências' })
  ).toBeInTheDocument();
  expect(
    within(
      screen.getByText(concluded.title).closest<HTMLElement>('.card')!
    ).queryByRole('button', { name: 'Avaliar' })
  ).not.toBeInTheDocument();
  const saved = OccurrenceStorage.load()!.find((o) => o.id === concluded.id)!;
  expect(saved.rating).toBe(4);
  expect(
    saved.history.filter((event) => event.type === 'evaluated')
  ).toHaveLength(1);
  view.unmount();
  const detail = renderUserApp(`/app/occurrences/${concluded.id}/evaluate`);
  expect(
    screen.getByText('Esta ocorrência já foi avaliada.')
  ).toBeInTheDocument();
  detail.unmount();
  renderUserApp(`/app/occurrences/${concluded.id}`);
  expect(
    screen.getByText(/Avaliação: 4 estrelas - Bem resolvido/)
  ).toBeInTheDocument();
});

it('oferece uma ocorrência concluída para avaliação nos dados iniciais', () => {
  renderUserApp('/app/history');
  const card = screen
    .getByText(mockInitialOccurrences[2].title)
    .closest<HTMLElement>('.card')!;
  expect(
    within(card).getByRole('button', { name: 'Avaliar' })
  ).toBeInTheDocument();
});

it('não expõe detalhes de ocorrência de outro usuário', () => {
  UserStorage.saveUsers([
    { ...mockUsers[0], id: 6, email: 'outro@example.com' },
  ]);
  const foreign = {
    ...mockInitialOccurrences[0],
    createdById: 6,
  };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([foreign]));
  renderUserApp('/app/occurrences/1');
  expect(
    screen.getByRole('heading', { name: 'Ocorrência não encontrada' })
  ).toBeInTheDocument();
  expect(screen.queryByText(foreign.description)).not.toBeInTheDocument();
});

it('informa ocorrência inexistente na avaliação por URL direta', () => {
  renderUserApp('/app/occurrences/inexistente/evaluate');
  expect(
    screen.getByRole('heading', { name: 'Ocorrência não encontrada' })
  ).toBeInTheDocument();
});

it('informa falha ao gravar comentário e mantém o texto digitado', async () => {
  const user = userEvent.setup();
  renderUserApp('/app/occurrences/1');
  const input = screen.getByLabelText('Adicionar comentário');
  await user.type(input, 'Não perder este texto');
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Sem espaço');
  });
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Sem espaço');
  expect(input).toHaveValue('Não perder este texto');
  expect(
    screen.queryByText('[USER] Não perder este texto')
  ).not.toBeInTheDocument();
});

it('não confirma criação quando o armazenamento falha', async () => {
  localStorage.setItem('resolve-ai-occurrences', '[]');
  const user = userEvent.setup();
  renderUserApp('/app/occurrences/new');
  await user.type(screen.getByLabelText(/Título/), 'Lâmpada queimada');
  await user.type(screen.getByLabelText(/Descrição/), 'Detalhes da ocorrência');
  await user.type(screen.getByLabelText(/Localização/), 'Corredor');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'manutencao');
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Sem espaço');
  });
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Sem espaço');
  expect(screen.getByLabelText(/Título/)).toHaveValue('Lâmpada queimada');
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe('[]');
});

it('preserva os dados quando uma foto excede a quota de armazenamento', async () => {
  mockImageDecoding();
  localStorage.setItem('resolve-ai-occurrences', '[]');
  const user = userEvent.setup();
  renderUserApp('/app/occurrences/new');
  await user.type(screen.getByLabelText(/Título/), 'Lâmpada queimada');
  await user.type(screen.getByLabelText(/Descrição/), 'Detalhes da ocorrência');
  await user.type(screen.getByLabelText(/Localização/), 'Corredor');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'manutencao');
  await user.upload(
    screen.getByLabelText(/Foto da ocorrência/),
    new File([png], 'foto.png', { type: 'image/png' })
  );
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException(
      'Quota de armazenamento excedida',
      'QuotaExceededError'
    );
  });
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Quota de armazenamento excedida'
  );
  expect(screen.getByLabelText(/Título/)).toHaveValue('Lâmpada queimada');
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe('[]');
});

it('não confirma avaliação quando o armazenamento falha', async () => {
  const concluded = {
    ...mockInitialOccurrences[2],
    evaluated: false,
    rating: undefined,
  };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([concluded]));
  const user = userEvent.setup();
  renderUserApp(`/app/occurrences/${concluded.id}/evaluate`);
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Sem espaço');
  });
  await user.click(screen.getByRole('button', { name: 'Enviar Avaliação' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Sem espaço');
  expect(
    screen.getByRole('heading', { name: 'Avaliar atendimento' })
  ).toBeInTheDocument();
  expect(OccurrenceStorage.load()![0].evaluated).toBe(false);
});

it('combina busca, status e período no histórico', async () => {
  const older = {
    ...mockInitialOccurrences[1],
    createdAt: new Date('2020-01-01T00:00:00.000Z'),
  };
  localStorage.setItem(
    'resolve-ai-occurrences',
    JSON.stringify([mockInitialOccurrences[0], older])
  );
  const user = userEvent.setup();
  renderUserApp('/app/history');
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'luminária');
  expect(screen.getByText(older.title)).toBeInTheDocument();
  expect(
    screen.queryByText(mockInitialOccurrences[0].title)
  ).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Período:'), '30');
  expect(screen.getByText('Nenhuma ocorrência encontrada')).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Período:'), '');
  await user.selectOptions(
    screen.getByLabelText('Filtrar por Status:'),
    'em_atendimento'
  );
  expect(screen.getByText('Nenhuma ocorrência encontrada')).toBeInTheDocument();
});

it('permite pesquisar e abrir uma ocorrência pelo número exibido', async () => {
  localStorage.setItem(
    'resolve-ai-occurrences',
    JSON.stringify([mockInitialOccurrences[0]])
  );
  const user = userEvent.setup();
  const view = renderUserApp('/app/history');
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'OCC-1');
  expect(screen.getByText('OCC-1')).toBeInTheDocument();
  await user.click(
    screen.getByRole('button', { name: 'Visualizar detalhes da ocorrência' })
  );
  expect(screen.getByRole('heading', { name: 'OCC-1' })).toBeInTheDocument();
  view.unmount();
  renderUserApp('/app/occurrences/1');
  expect(screen.getByRole('heading', { name: 'OCC-1' })).toBeInTheDocument();
  expect(OccurrenceStorage.load()![0].id).toBe(1);
});

it('retorna dos detalhes pelo botão mobile após o conteúdo', async () => {
  localStorage.setItem(
    'resolve-ai-occurrences',
    JSON.stringify([mockInitialOccurrences[0]])
  );
  const user = userEvent.setup();
  renderUserApp('/app/occurrences/1');
  const mobileBack = screen
    .getAllByRole('button', { name: '← Voltar' })
    .find((button) => button.classList.contains('mobile-detail-back'))!;
  const details = screen.getByText('Informações').closest('.occurrence-details');
  expect(details?.parentElement?.lastElementChild).toBe(mobileBack);
  await user.click(mobileBack);
  expect(screen.getByRole('heading', { name: 'Minhas ocorrências' })).toBeInTheDocument();
});
