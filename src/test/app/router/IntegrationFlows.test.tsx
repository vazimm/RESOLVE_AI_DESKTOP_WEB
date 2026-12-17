import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  AuthProvider,
  OccurrenceProvider,
  ProtectedRoute,
} from '@/app/providers';
import { Login } from '@/features/auth/pages/Login';
import { MyOccurrences } from '@/features/occurrences/pages/MyOccurrences';
import NewOccurrence from '@/features/occurrences/pages/NewOccurrence';
import OccurrenceDetails from '@/features/occurrences/pages/OccurrenceDetails';
import OccurrenceEvaluation from '@/features/occurrences/pages/OccurrenceEvaluation';
import History from '@/features/occurrences/pages/History';
import Profile from '@/features/profile/pages/Profile';
import AdminDashboard from '@/features/admin/pages/AdminDashboard';
import ManageOccurrences from '@/features/admin/pages/ManageOccurrences';
import ReviewOccurrences from '@/features/admin/pages/ReviewOccurrences';
import ReviewOccurrence from '@/features/admin/pages/ReviewOccurrence';
import AttendanceForm from '@/features/admin/pages/AttendanceForm';
import Reports from '@/features/admin/pages/Reports';
import { OccurrenceStorage } from '@/utils/storageUtils';

afterEach(() => localStorage.clear());

it('compartilha o ciclo completo USER–ADMIN com persistência e avaliação única', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <OccurrenceProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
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
            <Route
              path="/app/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/review"
              element={
                <ProtectedRoute requiredRole="admin">
                  <ReviewOccurrences />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/review/:id"
              element={
                <ProtectedRoute requiredRole="admin">
                  <ReviewOccurrence />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences"
              element={
                <ProtectedRoute requiredRole="admin">
                  <ManageOccurrences />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/:id/attendance"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AttendanceForm />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute requiredRole="admin">
                  <Reports />
                </ProtectedRoute>
              }
            />
          </Routes>
        </OccurrenceProvider>
      </AuthProvider>
    </MemoryRouter>
  );

  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(
    await screen.findByRole('heading', { name: 'Minhas ocorrências' })
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '+ Nova ocorrência' }));
  await user.type(screen.getByLabelText(/Título/), 'Portão com defeito');
  await user.type(
    screen.getByLabelText(/Descrição/),
    'Portão do pátio não abre corretamente'
  );
  await user.type(screen.getByLabelText(/Localização/), 'Pátio');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'manutencao');
  await user.click(screen.getByRole('button', { name: 'Criar Ocorrência' }));
  const created = OccurrenceStorage.load()!.find(
    (item) => item.title === 'Portão com defeito'
  )!;
  expect(created.status).toBe('analise_pendente');
  expect(created.responsableId).toBeNull();
  expect(created.priority).toBeNull();
  expect(created.id).toBe(5);
  const card = (
    await screen.findByRole('heading', { name: created.title })
  ).closest<HTMLElement>('.occurrence-card')!;
  expect(card).toHaveTextContent('OCC-5');
  await user.click(
    within(card).getByRole('button', {
      name: 'Visualizar detalhes da ocorrência',
    })
  );
  await user.type(
    screen.getByLabelText('Adicionar comentário'),
    'Informação adicional'
  );
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  await user.click(screen.getByRole('link', { name: 'Meu perfil' }));
  await user.click(screen.getByRole('button', { name: 'Fazer Logout' }));
  expect(
    OccurrenceStorage.load()!.find((item) => item.id === created.id)!.history
  ).toHaveLength(2);

  await user.clear(await screen.findByLabelText('Email'));
  await user.type(screen.getByLabelText('Email'), 'maria@example.com');
  await user.click(await screen.findByRole('button', { name: 'Entrar' }));
  expect(
    await screen.findByRole('heading', { name: 'Visão geral' })
  ).toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Revisar ocorrências' }));
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'OCC-5');
  const row = screen.getByText(created.title).closest('tr')!;
  expect(row).toHaveTextContent('OCC-5');
  await user.click(
    within(row).getByRole('button', { name: 'Revisar ocorrência' })
  );
  await user.selectOptions(screen.getByLabelText('Prioridade'), 'media');
  await user.click(
    screen.getByRole('button', { name: 'Confirmar e assumir ocorrência' })
  );
  await user.click(screen.getByRole('link', { name: 'Minhas ocorrências' }));
  const myRow = screen.getByText(created.title).closest('tr')!;
  await user.click(
    within(myRow).getByRole('button', { name: 'Abrir atendimento' })
  );
  expect(
    screen.getByRole('heading', { name: 'Atendimento OCC-5' })
  ).toBeInTheDocument();
  await user.type(screen.getByLabelText('Solução Aplicada'), 'Motor reparado');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  await user.selectOptions(screen.getByLabelText(/Status/), 'em_atendimento');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  await user.selectOptions(screen.getByLabelText(/Status/), 'concluido');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  const attended = OccurrenceStorage.load()!.find(
    (item) => item.id === created.id
  )!;
  expect(attended.status).toBe('concluido');
  expect(attended.responsableId).toBe(2);
  expect(attended.solutionApplied).toBe('Motor reparado');
  expect(attended.history.map((event) => event.type)).toEqual([
    'occurrence_created',
    'comment_added',
    'priority_changed',
    'assignee_assigned',
    'status_changed',
    'solution_updated',
    'status_changed',
    'status_changed',
  ]);
  expect(screen.getByLabelText('Solução Aplicada')).toBeDisabled();
  await user.click(screen.getByRole('link', { name: 'Meu perfil' }));
  await user.click(screen.getByRole('button', { name: 'Fazer Logout' }));

  expect(
    OccurrenceStorage.load()!.find((item) => item.id === created.id)!
      .responsableId
  ).toBe(2);
  await user.click(await screen.findByRole('button', { name: 'Entrar' }));
  expect(
    await screen.findByRole('heading', { name: 'Minhas ocorrências' })
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Avaliar' })
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Histórico' }));
  const historyCard = screen
    .getByText(created.title)
    .closest<HTMLElement>('.card')!;
  await user.click(
    within(historyCard).getByRole('button', {
      name: 'Visualizar detalhes da ocorrência',
    })
  );
  expect(screen.getByText('Ocorrência concluída')).toBeInTheDocument();
  expect(screen.getByText('[USER] Informação adicional')).toBeInTheDocument();
  expect(
    screen.getByText('Antes: — • Depois: Motor reparado')
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Avaliar' })
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Histórico' }));
  await user.click(
    within(
      screen.getByText(created.title).closest<HTMLElement>('.card')!
    ).getByRole('button', { name: 'Avaliar' })
  );
  await user.click(screen.getByRole('button', { name: '4 estrelas' }));
  await user.click(screen.getByRole('button', { name: 'Enviar Avaliação' }));
  expect(
    within(
      (await screen.findByText(created.title)).closest<HTMLElement>('.card')!
    ).queryByRole('button', { name: 'Avaliar' })
  ).not.toBeInTheDocument();
  expect(
    OccurrenceStorage.load()!
      .find((item) => item.id === created.id)!
      .history.filter((event) => event.type === 'evaluated')
  ).toHaveLength(1);
  await user.click(screen.getByRole('link', { name: 'Meu perfil' }));
  await user.click(screen.getByRole('button', { name: 'Fazer Logout' }));
  await user.clear(await screen.findByLabelText('Email'));
  await user.type(screen.getByLabelText('Email'), 'maria@example.com');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  await screen.findByRole('heading', { name: 'Visão geral' });
  expect(
    screen.getByRole('heading', { name: 'Total' }).parentElement
  ).toHaveTextContent('5');
  await user.click(screen.getByRole('button', { name: 'Ver Relatórios' }));
  expect(
    screen.getByText('Avaliações Registradas:').parentElement
  ).toHaveTextContent('1');
  expect(
    screen.getByText('Média de Avaliação:').parentElement
  ).toHaveTextContent('4.0 / 5.0');
}, 20000);
