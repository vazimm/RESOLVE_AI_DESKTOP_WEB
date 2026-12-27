import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  assignedEvent,
  createdEvent,
  failure,
  historyEvent,
  manager,
  occurrence,
  page,
  renderApp,
  requester,
  type ApiRequest,
} from '@/test/mocks/api';
import { preparePhoto } from '@/utils/image';

jest.mock('@/utils/image', () => ({ preparePhoto: jest.fn() }));

const details = (data = occurrence(), history = [createdEvent]) => ({
  'GET /occurrences/1': data,
  'GET /occurrences/1/history': history,
});

beforeEach(() => {
  jest.mocked(preparePhoto).mockResolvedValue('data:image/jpeg;base64,foto');
});

describe('página inicial', () => {
  it('mostra os totais por situação e as ocorrências recentes', async () => {
    const totals: Record<string, number> = {
      analise_pendente: 2,
      em_analise: 1,
      em_atendimento: 4,
      concluido: 5,
    };
    await renderApp('/app/occurrences', requester, {
      'GET /occurrences': ({ params }: ApiRequest) =>
        params?.status
          ? { ...page([]), total: totals[String(params.status)] }
          : page([occurrence({ priority: 'critica', category: 'outros' })]),
    });
    expect(await screen.findByText('Vazamento na cozinha')).toBeInTheDocument();
    for (const [label, total] of [
      ['Abertas', '3'],
      ['Em atendimento', '4'],
      ['Concluídas', '5'],
    ]) {
      const card = screen.getByRole('heading', { name: label }).parentElement!;
      expect(within(card).getByText(total)).toBeInTheDocument();
    }
    expect(screen.getByText('Crítica')).toBeInTheDocument();
    expect(screen.getByText('Outros')).toBeInTheDocument();
  });

  it('informa a falha de conexão e carrega ao tentar novamente', async () => {
    const user = userEvent.setup();
    let online = false;
    await renderApp('/app/occurrences', requester, {
      'GET /occurrences': () => (online ? page([]) : failure()),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar ao servidor'
    );
    online = true;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(
      await screen.findByText(
        'Você ainda não tem nenhuma ocorrência registrada.'
      )
    ).toBeInTheDocument();
  });
});

describe('histórico', () => {
  it('oferece a avaliação somente para finalizadas ainda não avaliadas', async () => {
    await renderApp('/app/history', requester, {
      'GET /occurrences': page([
        occurrence({ id: 1 }),
        occurrence({ id: 2, status: 'concluido' }),
        occurrence({ id: 3, status: 'concluido', evaluated: true, rating: 5 }),
      ]),
    });
    const cardOf = async (id: string) =>
      (await screen.findByText(id)).closest<HTMLElement>('.card')!;
    const evaluate = { name: 'Avaliar' };
    expect(
      within(await cardOf('OCC-1')).queryByRole('button', evaluate)
    ).toBeNull();
    expect(
      within(await cardOf('OCC-2')).getByRole('button', evaluate)
    ).toBeInTheDocument();
    expect(
      within(await cardOf('OCC-3')).queryByRole('button', evaluate)
    ).toBeNull();
    expect(screen.getByText('✓ Avaliada')).toBeInTheDocument();
  });

  it('informa quando nenhuma ocorrência é encontrada', async () => {
    await renderApp('/app/history', requester, {
      'GET /occurrences': page([]),
    });
    expect(
      await screen.findByText('Nenhuma ocorrência encontrada')
    ).toBeInTheDocument();
  });
});

describe('nova ocorrência', () => {
  const photo = new File(['foto'], 'foto.png', { type: 'image/png' });

  async function fillForm(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText(/Título/), 'Lâmpada queimada');
    await user.type(screen.getByLabelText(/Descrição/), 'Corredor sem luz');
    await user.type(screen.getByLabelText(/Localização/), 'Bloco B');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'eletrica');
  }
  const submit = { name: 'Criar Ocorrência' };
  const posts = (requests: ApiRequest[]) =>
    requests.filter(({ route }) => route === 'POST /occurrences');

  it('valida os campos antes de enviar', async () => {
    const user = userEvent.setup();
    const requests = await renderApp('/app/occurrences/new', requester);
    await fillForm(user);
    await user.clear(screen.getByLabelText(/Título/));
    await user.type(screen.getByLabelText(/Título/), '     ');
    await user.click(screen.getByRole('button', submit));
    expect(
      screen.getByText('Título deve ter no mínimo 5 caracteres')
    ).toBeInTheDocument();
    expect(posts(requests)).toEqual([]);
  });

  it('envia os dados com a foto preparada e volta ao início', async () => {
    const user = userEvent.setup();
    const requests = await renderApp('/app/occurrences/new', requester, {
      'POST /occurrences': occurrence(),
      'GET /occurrences': page([]),
    });
    await fillForm(user);
    await user.upload(screen.getByLabelText(/Foto da ocorrência/), photo);
    await user.click(screen.getByRole('button', submit));
    expect(
      await screen.findByRole('heading', { name: 'Minhas ocorrências' })
    ).toBeInTheDocument();
    expect(preparePhoto).toHaveBeenCalledWith(photo);
    expect(posts(requests)[0].body).toEqual({
      title: 'Lâmpada queimada',
      description: 'Corredor sem luz',
      location: 'Bloco B',
      category: 'eletrica',
      photoDataUrl: 'data:image/jpeg;base64,foto',
    });
  });

  it.each([
    [new File(['x'], 'foto.gif', { type: 'image/gif' }), /JPEG, PNG ou WebP/],
    [new File([], 'foto.png', { type: 'image/png' }), /entre 1 byte e 5 MB/],
    [
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'foto.png', {
        type: 'image/png',
      }),
      /entre 1 byte e 5 MB/,
    ],
  ])(
    'recusa a foto inválida %# e permite enviar sem ela',
    async (file, text) => {
      const user = userEvent.setup({ applyAccept: false });
      const requests = await renderApp('/app/occurrences/new', requester, {
        'POST /occurrences': occurrence(),
        'GET /occurrences': page([]),
      });
      await fillForm(user);
      await user.upload(screen.getByLabelText(/Foto da ocorrência/), file);
      await user.click(screen.getByRole('button', submit));
      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(posts(requests)).toEqual([]);

      await user.click(screen.getByRole('button', { name: 'Remover foto' }));
      await user.click(screen.getByRole('button', submit));
      await screen.findByRole('heading', { name: 'Minhas ocorrências' });
      expect(posts(requests)[0].body).not.toHaveProperty('photoDataUrl');
    }
  );

  it('mantém o formulário preenchido quando o envio falha', async () => {
    const user = userEvent.setup();
    await renderApp('/app/occurrences/new', requester, {
      'POST /occurrences': failure(),
    });
    await fillForm(user);
    await user.click(screen.getByRole('button', submit));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar ao servidor'
    );
    expect(screen.getByLabelText(/Título/)).toHaveValue('Lâmpada queimada');
    expect(screen.getByRole('button', submit)).toBeEnabled();
  });
});

describe('detalhes', () => {
  it('mostra os dados, a foto e os nomes de quem participou', async () => {
    await renderApp(
      '/app/occurrences/1',
      requester,
      details(
        occurrence({
          status: 'em_atendimento',
          priority: 'media',
          responsableId: manager.id,
          photoDataUrl: 'data:image/jpeg;base64,foto',
        }),
        [
          createdEvent,
          assignedEvent,
          historyEvent('observation_updated', {
            previousObservation: null,
            newObservation: 'Peça encomendada',
          }),
        ]
      )
    );
    expect(await screen.findByText(/por João Silva/)).toBeInTheDocument();
    expect(screen.getByText('Maria Santos')).toBeInTheDocument();
    expect(screen.getByText('Média')).toBeInTheDocument();
    expect(screen.getByText('Observação do atendimento')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Foto da ocorrência' })
    ).toHaveAttribute('src', 'data:image/jpeg;base64,foto');
  });

  it('envia o comentário e atualiza o histórico', async () => {
    const user = userEvent.setup();
    const history = [createdEvent];
    const requests = await renderApp('/app/occurrences/1', requester, {
      ...details(occurrence(), history),
      'POST /occurrences/1/comments': () => {
        history.push(
          historyEvent('comment_added', { comment: 'Piorou' }, requester)
        );
        return {};
      },
    });
    const field = await screen.findByLabelText('Adicionar comentário');
    const send = screen.getByRole('button', { name: 'Enviar' });
    await user.type(field, '   ');
    await user.click(send);
    expect(
      screen.getByText('Comentário não pode estar vazio')
    ).toBeInTheDocument();

    await user.clear(field);
    await user.type(field, 'Piorou');
    await user.click(send);
    expect(await screen.findByText('Evento comment_added')).toBeInTheDocument();
    expect(field).toHaveValue('');
    expect(
      requests.filter(({ route }) => route.startsWith('POST'))
    ).toMatchObject([{ body: { comment: 'Piorou' } }]);
  });

  it('mantém o texto digitado quando o comentário não é enviado', async () => {
    const user = userEvent.setup();
    await renderApp('/app/occurrences/1', requester, {
      ...details(),
      'POST /occurrences/1/comments': failure(500),
    });
    const field = await screen.findByLabelText('Adicionar comentário');
    await user.type(field, 'Piorou');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(
      await screen.findByText(/O servidor não conseguiu atender/)
    ).toBeInTheDocument();
    expect(field).toHaveValue('Piorou');
  });

  it('não permite comentar em uma ocorrência finalizada', async () => {
    await renderApp(
      '/app/occurrences/1',
      requester,
      details(occurrence({ status: 'concluido' }))
    );
    await screen.findByText(/por João Silva/);
    expect(screen.queryByLabelText('Adicionar comentário')).toBeNull();
  });

  it.each(['/app/occurrences/1', '/app/occurrences/abc'])(
    'informa que a ocorrência de %s não existe',
    async (path) => {
      await renderApp(path, requester, {
        'GET /occurrences/1': failure(404, 'Ocorrência não encontrada.'),
        'GET /occurrences/1/history': failure(404),
      });
      expect(
        await screen.findByRole('heading', {
          name: 'Ocorrência não encontrada',
        })
      ).toBeInTheDocument();
    }
  );
});

describe('avaliação', () => {
  it('envia a nota e o comentário e volta ao histórico', async () => {
    const user = userEvent.setup();
    const requests = await renderApp('/app/occurrences/1/evaluate', requester, {
      ...details(occurrence({ status: 'concluido' })),
      'POST /occurrences/1/evaluation': {},
      'GET /occurrences': page([]),
    });
    await user.click(await screen.findByRole('button', { name: '4 estrelas' }));
    await user.type(screen.getByLabelText('Comentário (opcional)'), 'Rápido');
    await user.click(screen.getByRole('button', { name: /Enviar/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/app/history'));
    expect(
      requests.find(({ route }) => route === 'POST /occurrences/1/evaluation')
        ?.body
    ).toEqual({ rating: 4, comment: 'Rápido' });
  });

  it('informa quando a avaliação não é aceita', async () => {
    const user = userEvent.setup();
    await renderApp('/app/occurrences/1/evaluate', requester, {
      ...details(occurrence({ status: 'concluido' })),
      'POST /occurrences/1/evaluation': failure(409, 'Já foi avaliada.'),
    });
    await user.click(await screen.findByRole('button', { name: /Enviar/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já foi avaliada.'
    );
  });

  it.each([
    [occurrence(), 'Apenas ocorrências concluídas'],
    [
      occurrence({ status: 'concluido', evaluated: true, rating: 5 }),
      'Esta ocorrência já foi avaliada.',
    ],
  ])('bloqueia a avaliação indevida %#', async (data, text) => {
    await renderApp('/app/occurrences/1/evaluate', requester, details(data));
    expect(await screen.findByText(new RegExp(text))).toBeInTheDocument();
  });
});
