# Resolve Aí — Frontend Web

Aplicação web do projeto **Resolve Aí**, desenvolvida com React, Vite e TypeScript. A base do frontend foi inicializada em **22/11/2026**, com roteamento, cliente HTTP, gerenciamento de dados assíncronos e infraestrutura de testes. As funcionalidades de negócio ainda estão em desenvolvimento.

## Tecnologias

| Área                      | Tecnologia                  |
| ------------------------- | --------------------------- |
| Interface                 | React 19, CSS               |
| Build e desenvolvimento   | Vite                        |
| Linguagem                 | TypeScript (modo `strict`)  |
| Roteamento                | React Router 7              |
| Requisições HTTP          | Axios                       |
| Dados assíncronos e cache | TanStack Query 5            |
| Formulários e validação   | React Hook Form, Zod        |
| Testes                    | Jest, React Testing Library |
| Qualidade de código       | ESLint/oxlint, Prettier     |

## Pré-requisitos e instalação

- Node.js 24 LTS recomendado.
- npm 11 recomendado; a versão 11.16.0 foi verificada com Node.js 24.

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

O cliente Axios utiliza `VITE_API_URL` como URL base, com `http://localhost:3000/api` como padrão. `VITE_APP_NAME` e `VITE_APP_VERSION` estão reservadas para uso futuro e ainda não são utilizadas pela aplicação. O arquivo `.env` não deve ser versionado; mantenha `.env.example` como referência.

## Comandos

| Comando                  | Finalidade                                       |
| ------------------------ | ------------------------------------------------ |
| `npm run dev`            | Iniciar servidor de desenvolvimento              |
| `npm run build`          | Gerar build de produção                          |
| `npm run preview`        | Visualizar o build localmente                    |
| `npm run typecheck`      | Verificar tipos TypeScript                       |
| `npm run typecheck:test` | Verificar tipos dos testes e seu código de apoio |
| `npm run lint`           | Executar análise estática com Oxlint             |
| `npm run lint:eslint`    | Executar análise estática com ESLint             |
| `npm run format`         | Formatar o código com Prettier                   |
| `npm test`               | Executar os testes                               |
| `npm run test:watch`     | Executar testes em modo de observação            |
| `npm run test:coverage`  | Gerar relatório de cobertura                     |

## Publicação

O site é publicado no Vercel a partir da branch `main`. A cada atualização dessa branch, o Vercel gera uma nova versão.

| Arquivo           | Finalidade                                                                 |
| ----------------- | -------------------------------------------------------------------------- |
| `vercel.json`     | Abrir os endereços internos ao recarregar e definir proteções do navegador |
| `.env.production` | Informar o endereço da API publicada                                       |

Para publicar pela primeira vez:

1. No Vercel, entre com o GitHub e importe o repositório. É preciso ser o dono dele ou usar o próprio fork.
2. Mantenha as opções sugeridas e selecione **Deploy**.
3. Na API, inclua o endereço gerado em `CORS_ORIGINS`, sem barra no final e separado por vírgula dos demais.

Se o endereço da API mudar, atualize `.env.production` e `connect-src` em `vercel.json`: o navegador bloqueia chamadas a qualquer outro servidor.

## Organização do código

```text
src/
├── app/
│   ├── layouts/              # Layouts compartilhados
│   ├── providers/            # Autenticação, ocorrências e Query
│   └── router/               # Definição de rotas
├── assets/                   # Imagens e outros recursos
├── components/               # Componentes compartilhados
├── features/
│   ├── admin/                # Revisão, atendimento e relatórios
│   ├── auth/                 # Autenticação
│   ├── occurrences/          # Ocorrências e histórico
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

Alterações na versão do armazenamento podem invalidar dados experimentais incompatíveis, inclusive no build de produção.

Usuários, ocorrências e eventos utilizam identificadores incrementais inteiros positivos compatíveis com o tipo `INTEGER` do PostgreSQL, com sequências independentes e relacionamentos por referências numéricas. O identificador da ocorrência é apresentado na interface no formato `OCC-{id}`.

O histórico utiliza eventos tipados e preserva snapshots quando necessário à rastreabilidade. Comentários são representados como eventos históricos, enquanto avaliações e atendimentos integram os dados da ocorrência.

A Web Locks API, quando disponível, auxilia na coordenação de operações concorrentes entre abas da mesma origem. Sem ela, não há garantia de exclusão mútua entre abas. Essa implementação é temporária e não oferece as garantias transacionais, relacionais e de segurança de um banco de dados.

Com a futura integração ao backend e ao PostgreSQL, a geração de identificadores, a integridade referencial e a consistência das operações passarão a ser responsabilidades do servidor.

Usuários podem criar ocorrências, anexar uma foto opcional e registrar comentários nos detalhes. Fotos são armazenadas localmente como dados de imagem; o limite de espaço depende do navegador e falhas são exibidas no formulário. O Histórico permite buscar e filtrar ocorrências e avaliar uma única vez as concluídas. Comentários e avaliações ficam associados à ocorrência e persistem entre recarregamentos.

Administradores consultam a fila compartilhada de revisão e podem assumir uma ocorrência pendente, definindo sua prioridade. Depois, ela aparece na lista do responsável; somente esse ADMIN pode operar o atendimento. O salvamento registra alterações efetivas no histórico; cancelamentos exigem motivo e ocorrências finalizadas ficam em modo somente leitura.

A página administrativa de ocorrências finalizadas reúne, para consulta, todas as concluídas e canceladas, inclusive sem responsável. O filtro temporal usa a data do evento de encerramento; registros sem esse evento permanecem visíveis quando nenhum período é selecionado.

As listagens administrativas de revisão, atendimentos próprios e finalizadas são independentes. Revisão e detalhes de finalizadas abrem em páginas próprias; os filtros ficam na URL e são preservados ao voltar. O histórico do usuário e as listagens administrativas permitem pesquisar e filtrar por status, prioridade e período e exibem cinco registros por página no desktop e no mobile. Não há controle de ordenação. As páginas home admin e home user apresentam as três ocorrências mais recentes, sem paginação.

A persistência é local ao navegador e não sincroniza alterações entre dispositivos. A integração futura exige autenticação, autorização e persistência reais no servidor.

### TanStack Query

O `QueryProvider` e o cliente da fundação permanecem no projeto para uso futuro; o fluxo simulado atual utiliza Context API.

### Axios

O cliente HTTP fica em `src/services/api/client.ts`, utiliza `VITE_API_URL` como URL base e tem timeout documentado de dez segundos. A configuração inicial inclui interceptadores de requisição e resposta. O fluxo simulado atual não utiliza esse cliente; a integração com endpoints reais é uma etapa futura.

## Testes e desenvolvimento com TDD

O fluxo adotado é **Red → Green → Refactor**: escrever um teste que falhe, implementar o comportamento esperado e refatorar preservando os testes.

A infraestrutura utiliza Jest com `jsdom`, `ts-jest`, alias de importação e inicialização em `src/test/setup.ts`. Os testes de interface utilizam React Testing Library. Exemplos já documentados no projeto:

- `src/test/utils/string.test.ts`: funções utilitárias.
- `src/test/app/router/authRouting.test.tsx`: login, redirecionamentos e proteção por perfil.
- `src/test/utils/storageUtils.test.ts`: validação da persistência de ocorrências.

Para trabalhar com testes em execução contínua:

```bash
npm run test:watch
```

Para verificar a cobertura, use `--coverageDirectory` para escolher um diretório temporário fora do projeto:

```powershell
npm run test:coverage -- --runInBand --coverageDirectory="<diretório temporário>"
```

**Cobertura mínima considerada nesta documentação: 20%.** Esse limite é provisório e poderá ser elevado conforme a suíte de testes evoluir. A alteração da meta na documentação não modifica automaticamente o `coverageThreshold` de `jest.config.ts`.

### Validação antes de um commit

```bash
npm test -- --runInBand
npm run typecheck
npm run typecheck:test
npm run lint
npm run lint:eslint
npm run build
```

O comando `npm run format` pode ser utilizado para padronizar o código antes do commit; ele modifica os arquivos formatados.

## Estado da implementação

Na execução da suíte com cobertura em **17/12/2026**, foram obtidos os seguintes resultados:

| Verificação                            | Resultado registrado              |
| -------------------------------------- | --------------------------------- |
| Testes                                 | 252 testes aprovados em 19 suítes |
| Cobertura de instruções (_statements_) | 91,60%                            |
| Cobertura de ramificações (_branches_) | 82,77%                            |
| Cobertura de funções                   | 87,80%                            |
| Cobertura de linhas                    | 91,81%                            |

Os resultados refletem essa execução com a configuração atual do Jest, que exclui os providers e a entrada principal da medição. Não garantem o estado do repositório após alterações posteriores. Os percentuais de cobertura podem variar conforme a implementação e os arquivos incluídos na medição.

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
