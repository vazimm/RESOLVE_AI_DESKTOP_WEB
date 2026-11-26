# Resolve Aí — Frontend Web

Aplicação web do projeto **Resolve Aí**, desenvolvida com React, Vite e TypeScript. A base do frontend foi inicializada em **22/11/2026**, com roteamento, cliente HTTP, gerenciamento de dados assíncronos e infraestrutura de testes. As funcionalidades de negócio ainda estão em desenvolvimento.

## Tecnologias

| Área | Tecnologia |
| --- | --- |
| Interface | React 19, CSS |
| Build e desenvolvimento | Vite |
| Linguagem | TypeScript (modo `strict`) |
| Roteamento | React Router 7 |
| Requisições HTTP | Axios |
| Dados assíncronos e cache | TanStack Query 5 |
| Formulários e validação | React Hook Form, Zod |
| Testes | Jest, React Testing Library |
| Qualidade de código | ESLint/oxlint, Prettier |

## Pré-requisitos e instalação

- Node.js 18 ou superior, conforme documentação inicial do projeto.
- npm 9 ou superior.

```bash
# Após clonar o repositório, acesse a pasta do projeto
cd resolve-ai-desktop-web

# Instale as dependências
npm install

# Crie o arquivo de ambiente a partir do exemplo
cp .env.example .env

# Inicie o servidor de desenvolvimento
npm run dev
```

O Vite utiliza normalmente `http://localhost:5173`. Em Windows, o arquivo `.env.example` também pode ser copiado pelo Explorador de Arquivos ou com `Copy-Item .env.example .env` no PowerShell.

### Variáveis de ambiente

```dotenv
VITE_API_URL=http://localhost:3000/api
VITE_APP_NAME=Resolve Aí
VITE_APP_VERSION=0.0.1
```

Ajuste `VITE_API_URL` para o endereço da API utilizada no ambiente. O arquivo `.env` não deve ser versionado; mantenha `.env.example` como referência.

## Comandos

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Iniciar servidor de desenvolvimento |
| `npm run build` | Gerar build de produção |
| `npm run preview` | Visualizar o build localmente |
| `npm run typecheck` | Verificar tipos TypeScript |
| `npm run lint` | Executar análise estática |
| `npm run format` | Formatar o código com Prettier |
| `npm test` | Executar os testes |
| `npm run test:watch` | Executar testes em modo de observação |
| `npm run test:coverage` | Gerar relatório de cobertura |

## Organização do código

```text
src/
├── app/
│   ├── layouts/              # Layouts compartilhados 
│   ├── providers/            # QueryProvider e QueryClient
│   └── router/               # Definição de rotas
├── components/ui/            # Componentes de interface reutilizáveis 
├── features/
│   ├── auth/                 # Autenticação 
│   ├── dashboard/pages/      # Página inicial
│   ├── occurrences/          # Ocorrências 
│   ├── history/              # Histórico 
│   ├── reports/              # Relatórios 
│   └── profile/              # Perfil 
├── hooks/                    # Hooks compartilhados 
├── interfaces/               # Interfaces TypeScript 
├── schemas/                  # Esquemas Zod 
├── services/api/             # Cliente Axios
├── styles/                   # Estilos globais
├── tests/                    # Configuração e mocks dos testes
├── types/                    # Tipos compartilhados 
├── utils/                    # Utilitários e testes
├── App.tsx                   # Componente raiz
└── main.tsx                  # Entrada da aplicação
```


## Configuração da aplicação

### TypeScript

O projeto utiliza `strict`, alvo ES2023, JSX `react-jsx` e o alias `@/*` para `src/*`. As configurações estão distribuídas entre `tsconfig.app.json`, `tsconfig.jest.json` e os demais arquivos `tsconfig` da raiz.

### Roteamento

O roteador fica em `src/app/router/Router.tsx`. A rota `/` apresenta a página `Home`, atualmente a interface inicial do projeto.

### TanStack Query

O `QueryProvider` fica em `src/app/providers/QueryProvider.tsx`, com cliente definido em `queryClient.ts`. A configuração documentada na inicialização utiliza `staleTime` de cinco minutos, `gcTime` de dez minutos e uma nova tentativa (`retry: 1`) em caso de falha.

### Axios

O cliente HTTP fica em `src/services/api/client.ts`, utiliza `VITE_API_URL` como URL base e tem timeout documentado de dez segundos. A configuração inicial inclui interceptadores de requisição e resposta, leitura de token do `localStorage` e tratamento de respostas HTTP 401. A integração com os endpoints reais ainda é uma etapa futura.

## Testes e desenvolvimento com TDD

O fluxo adotado é **Red → Green → Refactor**: escrever um teste que falhe, implementar o comportamento esperado e refatorar preservando os testes.

A infraestrutura utiliza Jest com `jsdom`, `ts-jest`, alias de importação e inicialização em `src/tests/setup.ts`. Os testes de interface utilizam React Testing Library. Exemplos já documentados no projeto:

- `src/utils/string.test.ts`: funções utilitárias.
- `src/features/dashboard/pages/Home.test.tsx`: renderização da página inicial.
- `src/App.test.tsx`: integração básica do componente raiz com os providers e o roteador, com mocks.

Para trabalhar com testes em execução contínua:

```bash
npm run test:watch
```

Para verificar a cobertura:

```bash
npm run test:coverage
```

**Cobertura mínima considerada nesta documentação: 20%.** Esse limite é provisório e poderá ser elevado conforme a suíte de testes evoluir. A alteração da meta na documentação não modifica automaticamente o `coverageThreshold` de `jest.config.ts`.

### Validação antes de um commit

```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run build
```

O comando `npm run format` pode ser utilizado para padronizar o código antes do commit; ele modifica os arquivos formatados.

## Estado da implementação

Na auditoria de **24/11/2026**, foram documentados os seguintes resultados:

| Verificação | Resultado registrado |
| --- | --- |
| TypeScript | Sem erros |
| Lint | Sem violações |
| Testes | 16 testes aprovados em 3 suítes |
| Cobertura de instruções (*statements*) | 40,47% |
| Cobertura de ramificações (*branches*) | 25% |
| Cobertura de funções | 41,66% |
| Cobertura de linhas | 41,02% |
| Build | Concluído |

Os resultados refletem as últimas validações registradas no ambiente de desenvolvimento, incluindo a configuração atual do Jest. Não garantem o estado do repositório após alterações posteriores. Os percentuais de cobertura podem variar conforme a implementação e os arquivos incluídos na medição.

### Disponível na base inicial

- Página `Home` associada à rota `/`.
- Configuração de React Router, TanStack Query e Axios.
- Configuração de TypeScript, formatação, análise estática e testes.
- Exemplos de testes unitários, de componentes e do componente raiz.

### Próximas etapas

- Implementar autenticação e login.
- Desenvolver cadastro e listagem de ocorrências.
- Expandir o dashboard e implementar histórico, relatórios e perfil.
- Integrar os serviços aos endpoints reais do backend.
- Criar componentes reutilizáveis e ampliar os testes.
- Reavaliar e aumentar gradualmente a cobertura mínima.
