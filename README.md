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
| `npm run typecheck:test` | Verificar tipos dos testes e seu código de apoio |
| `npm run lint` | Executar análise estática com Oxlint |
| `npm run lint:eslint` | Executar análise estática com ESLint |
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
│   ├── occurrences/          # Ocorrências 
│   ├── history/              # Histórico 
│   ├── reports/              # Relatórios 
│   └── profile/              # Perfil 
├── hooks/                    # Hooks compartilhados 
├── interfaces/               # Interfaces TypeScript 
├── schemas/                  # Esquemas Zod 
├── services/api/             # Cliente Axios
├── styles/                   # Estilos globais e de componentes
├── test/                     # Testes, configuração e mocks compartilhados
├── types/                    # Tipos compartilhados 
├── utils/                    # Utilitários
├── App.tsx                   # Componente raiz
└── main.tsx                  # Entrada da aplicação
```


## Configuração da aplicação

### TypeScript

O projeto utiliza `strict`, alvo ES2023, JSX `react-jsx` e o alias `@/*` para `src/*`. As configurações estão distribuídas entre `tsconfig.app.json`, `tsconfig.jest.json` e os demais arquivos `tsconfig` da raiz.

### Roteamento

O roteador fica em `src/app/router/Router.tsx`. A rota `/` redireciona visitantes para `/login`, usuários para `/app/occurrences` e administradores para `/admin/dashboard`. Login e cadastro são públicos; as demais rotas verificam o perfil e utilizam o layout autenticado.

### Dados e autenticação simulados

Não há backend nesta etapa. A sessão, os usuários cadastrados e as ocorrências são mantidos no `localStorage` do navegador. O logout remove somente a sessão. O login é uma simulação por e-mail: o formulário exige senha com pelo menos seis caracteres, mas não a verifica nem armazena. Qualquer senha que satisfaça essa validação permite acessar um e-mail cadastrado; o mecanismo não oferece segurança para dados reais.

No desenvolvimento, cada execução do Vite tem um identificador próprio. Ao abrir ou recarregar a aplicação após iniciar um novo servidor, as chaves locais do Resolve Aí (ocorrências, usuários, sessão e `auth_token`) são removidas e os dados simulados retornam ao estado inicial. Recarregamentos durante a mesma execução preservam os dados. O servidor não apaga dados enquanto o navegador está fechado: a limpeza ocorre na próxima abertura da aplicação. Essa regra não se aplica ao build de produção e não remove outras chaves da origem.

As ocorrências são validadas ao carregar e salvar. Datas conhecidas são armazenadas em ISO 8601 e restauradas como `Date`, sem converter outros textos. Dados antigos em `metadata` e `solution` são preservados e usados como alternativa quando os campos principais estão ausentes. Se houver valores diferentes, os campos principais prevalecem e os valores antigos são mantidos. O responsável atual é identificado por `responsableId`. Dados inválidos não são apagados nem substituídos por mocks: a aplicação informa o erro. Uma falha de gravação impede que a alteração seja confirmada no estado.

Usuários podem criar ocorrências, anexar uma foto opcional e registrar comentários nos detalhes. Fotos são armazenadas localmente como dados de imagem; o limite de espaço depende do navegador e falhas são exibidas no formulário. O Histórico permite buscar e filtrar ocorrências e avaliar uma única vez as concluídas. Comentários e avaliações ficam associados à ocorrência e persistem entre recarregamentos.

Administradores podem consultar indicadores e relatórios calculados a partir das ocorrências compartilhadas e abrir o atendimento de cada registro. O salvamento registra alterações efetivas de responsável, status e solução no histórico; cancelamentos exigem motivo e ocorrências finalizadas ficam em modo somente leitura. Os dados e atendimentos continuam sendo simulações locais.

A persistência é local ao navegador e não sincroniza alterações concorrentes entre abas ou dispositivos. A integração futura exige autenticação, autorização e persistência reais no servidor.

### TanStack Query

O `QueryProvider` e o cliente da fundação permanecem no projeto para uso futuro; o fluxo simulado atual utiliza Context API.

### Axios

O cliente HTTP fica em `src/services/api/client.ts`, utiliza `VITE_API_URL` como URL base e tem timeout documentado de dez segundos. A configuração inicial inclui interceptadores de requisição e resposta. O fluxo simulado atual não utiliza esse cliente; a integração com endpoints reais é uma etapa futura.

## Testes e desenvolvimento com TDD

O fluxo adotado é **Red → Green → Refactor**: escrever um teste que falhe, implementar o comportamento esperado e refatorar preservando os testes.

A infraestrutura utiliza Jest com `jsdom`, `ts-jest`, alias de importação e inicialização em `src/test/setup.ts`. Os testes de interface utilizam React Testing Library. Exemplos já documentados no projeto:

- `src/test/utils/string.test.ts`: funções utilitárias.
- `src/test/app/router/authRouting.test.tsx`: login, redirecionamentos e proteção por perfil.
- `src/test/utils/storageUtils.test.ts`: validação e compatibilidade da persistência de ocorrências.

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
npm run typecheck:test
npm run lint
npm test
npm run test:coverage
npm run build
```

O comando `npm run format` pode ser utilizado para padronizar o código antes do commit; ele modifica os arquivos formatados.

## Estado da implementação

Na auditoria de **28/11/2026**, foram documentados os seguintes resultados:

| Verificação | Resultado registrado |
| --- | --- |
| TypeScript | Sem erros |
| Oxlint | Sem erros |
| ESlint | Sem erros |
| Testes | 156 testes aprovados em 11 suítes |
| Cobertura de instruções (*statements*) | 85,86% |
| Cobertura de ramificações (*branches*) | 79.95% |
| Cobertura de funções | 80.00% |
| Cobertura de linhas | 85,89% |
| Build | Concluído |

Os resultados refletem as últimas validações registradas no ambiente de desenvolvimento, incluindo a configuração atual do Jest. Não garantem o estado do repositório após alterações posteriores. Os percentuais de cobertura podem variar conforme a implementação e os arquivos incluídos na medição.

### Estado atual

- Rotas protegidas e autenticação simulada com persistência local.
- Dados de ocorrências centralizados em Context API e `localStorage`.
- Configuração de TypeScript, formatação, análise estática e testes.
- Os fluxos USER de criação, detalhes, comentários, histórico e avaliação usam dados simulados.
- Fluxos ADMIN de gerenciamento, atendimento, indicadores e relatórios usam dados simulados.
- Ajustes de fidelidade visual permanecem pendentes.

### Próximas etapas

- Concluir perfil e ajustes visuais conforme o planejamento.
- Integrar os serviços aos endpoints reais do backend.
- Criar componentes reutilizáveis e ampliar os testes.
- Reavaliar e aumentar gradualmente a cobertura mínima.
