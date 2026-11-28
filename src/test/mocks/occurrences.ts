import type { Occurrence } from '@/interfaces';
import { generateEventId } from '@/utils/eventFactory';

const adminUser = {
  id: 'admin-001',
  name: 'Maria Santos',
  email: 'maria@example.com',
  role: 'admin' as const,
  createdAt: new Date('2024-01-10'),
};

const userJoao = {
  id: 'user-001',
  name: 'João Silva',
  email: 'joao@example.com',
  role: 'user' as const,
  createdAt: new Date('2024-01-15'),
};

const now = new Date();
const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

export const mockInitialOccurrences: Occurrence[] = [
  {
    id: 'occ-001',
    title: 'Vazamento na cozinha do segundo andar',
    description:
      'Água vazando do encanamento da pia da cozinha. Necessário reparo urgente.',
    category: 'hidraulica',
    location: 'Cozinha - Segundo Andar',
    priority: 'alta',
    status: 'em_atendimento',
    createdBy: userJoao,
    createdAt: twoDaysAgo,
    responsableId: adminUser.id,
    solutionApplied: 'Válvula de entrada substituída',
    history: [
      {
        id: generateEventId(),
        occurrenceId: 'occ-001',
        type: 'occurrence_created',
        timestamp: twoDaysAgo,
        author: userJoao,
        description: 'Solicitação registrada',
        metadata: {},
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-001',
        type: 'assignee_assigned',
        timestamp: new Date(twoDaysAgo.getTime() + 1 * 60 * 60 * 1000),
        author: adminUser,
        description: `Responsável designado: ${adminUser.name}`,
        metadata: { assigneeId: adminUser.id, assigneeName: adminUser.name },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-001',
        type: 'status_changed',
        timestamp: new Date(twoDaysAgo.getTime() + 2 * 60 * 60 * 1000),
        author: adminUser,
        description: 'Ocorrência em análise',
        metadata: {
          previousStatus: 'analise_pendente',
          newStatus: 'em_analise',
        },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-001',
        type: 'status_changed',
        timestamp: new Date(twoDaysAgo.getTime() + 3 * 60 * 60 * 1000),
        author: adminUser,
        description: 'Ocorrência em atendimento',
        metadata: { previousStatus: 'em_analise', newStatus: 'em_atendimento' },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-001',
        type: 'solution_updated',
        timestamp: yesterday,
        author: adminUser,
        description: 'Solução aplicada atualizada',
        metadata: {
          previousSolution: '',
          newSolution: 'Válvula de entrada substituída',
        },
      },
    ],
  },
  {
    id: 'occ-002',
    title: 'Luminária quebrada no corredor principal',
    description: 'Luminária de teto está quebrada e precisa de substituição.',
    category: 'eletrica',
    location: 'Corredor Principal - Primeiro Andar',
    priority: 'media',
    status: 'em_analise',
    createdBy: userJoao,
    createdAt: fifteenDaysAgo,
    responsableId: adminUser.id,
    history: [
      {
        id: generateEventId(),
        occurrenceId: 'occ-002',
        type: 'occurrence_created',
        timestamp: fifteenDaysAgo,
        author: userJoao,
        description: 'Solicitação registrada',
        metadata: {},
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-002',
        type: 'assignee_assigned',
        timestamp: new Date(fifteenDaysAgo.getTime() + 30 * 60 * 1000),
        author: adminUser,
        description: `Responsável designado: ${adminUser.name}`,
        metadata: { assigneeId: adminUser.id, assigneeName: adminUser.name },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-002',
        type: 'status_changed',
        timestamp: new Date(fifteenDaysAgo.getTime() + 1 * 60 * 60 * 1000),
        author: adminUser,
        description: 'Ocorrência em análise',
        metadata: {
          previousStatus: 'analise_pendente',
          newStatus: 'em_analise',
        },
      },
    ],
  },
  {
    id: 'occ-003',
    title: 'Ar condicionado não está funcionando',
    description: 'Ar condicionado da sala de reuniões parou de funcionar.',
    category: 'infraestrutura',
    location: 'Sala de Reuniões - Terceiro Andar',
    priority: 'media',
    status: 'concluido',
    createdBy: userJoao,
    createdAt: sixtyDaysAgo,
    responsableId: adminUser.id,
    solutionApplied:
      'Compressor substituído e recarga de refrigerante realizada.',
    evaluated: false,
    history: [
      {
        id: generateEventId(),
        occurrenceId: 'occ-003',
        type: 'occurrence_created',
        timestamp: sixtyDaysAgo,
        author: userJoao,
        description: 'Solicitação registrada',
        metadata: {},
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-003',
        type: 'assignee_assigned',
        timestamp: new Date(sixtyDaysAgo.getTime() + 1 * 60 * 60 * 1000),
        author: adminUser,
        description: `Responsável designado: ${adminUser.name}`,
        metadata: { assigneeId: adminUser.id, assigneeName: adminUser.name },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-003',
        type: 'status_changed',
        timestamp: new Date(sixtyDaysAgo.getTime() + 2 * 60 * 60 * 1000),
        author: adminUser,
        description: 'Ocorrência em análise',
        metadata: {
          previousStatus: 'analise_pendente',
          newStatus: 'em_analise',
        },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-003',
        type: 'status_changed',
        timestamp: new Date(now.getTime() - 59 * 24 * 60 * 60 * 1000),
        author: adminUser,
        description: 'Ocorrência em atendimento',
        metadata: { previousStatus: 'em_analise', newStatus: 'em_atendimento' },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-003',
        type: 'solution_updated',
        timestamp: new Date(now.getTime() - 58 * 24 * 60 * 60 * 1000),
        author: adminUser,
        description: 'Solução aplicada atualizada',
        metadata: {
          previousSolution: '',
          newSolution:
            'Compressor substituído e recarga de refrigerante realizada.',
        },
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-003',
        type: 'status_changed',
        timestamp: new Date(
          now.getTime() - 58 * 24 * 60 * 60 * 1000 + 1 * 60 * 60 * 1000
        ),
        author: adminUser,
        description: 'Ocorrência concluída',
        metadata: { previousStatus: 'em_atendimento', newStatus: 'concluido' },
      },
    ],
  },
  {
    id: 'occ-004',
    title: 'Porta da sala 201 emperrada',
    description: 'A porta não abre e fecha com dificuldade.',
    category: 'manutencao',
    location: 'Sala 201 - Segundo Andar',
    priority: 'baixa',
    status: 'cancelado',
    createdBy: userJoao,
    createdAt: new Date(now.getTime() - 100 * 24 * 60 * 60 * 1000),
    history: [
      {
        id: generateEventId(),
        occurrenceId: 'occ-004',
        type: 'occurrence_created',
        timestamp: new Date(now.getTime() - 100 * 24 * 60 * 60 * 1000),
        author: userJoao,
        description: 'Solicitação registrada',
        metadata: {},
      },
      {
        id: generateEventId(),
        occurrenceId: 'occ-004',
        type: 'status_changed',
        timestamp: new Date(now.getTime() - 99 * 24 * 60 * 60 * 1000),
        author: adminUser,
        description:
          'Ocorrência cancelada: Problema resolvido pelo próprio usuário',
        metadata: {
          previousStatus: 'analise_pendente',
          newStatus: 'cancelado',
          reason: 'Problema resolvido pelo próprio usuário',
        },
      },
    ],
  },
];
