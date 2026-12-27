# Resolve Aí — Frontend Web

Aplicação web do projeto **Resolve Aí**, desenvolvida com React, Vite e TypeScript. A base do frontend foi inicializada em **22/11/2026**, com roteamento, cliente HTTP, gerenciamento de dados assíncronos e infraestrutura de testes. Os dados e a autenticação vêm da [API do Resolve Aí](https://github.com/Roch-Daniel/resolve-ai-api).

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
- API do Resolve Aí em execução, local ou publicada. As instruções estão no [README da API](https://github.com/Roch-Daniel/resolve-ai-api#readme).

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
VITE_API_URL=http://localhost:3000/api/v1
VITE_APP_NAME=Resolve Aí
VITE_APP_VERSION=0.0.1
```

O cliente Axios utiliza `VITE_API_URL` como URL base, com `http://localhost:3000/api/v1` como padrão. Para usar a API publicada, informe `https://resolve-ai-api-ek1i.onrender.com/api/v1`. Nos dois casos, o endereço do site (`http://localhost:5173`) precisa constar em `CORS_ORIGINS` na configuração da API. `VITE_APP_NAME` e `VITE_APP_VERSION` estão reservadas para uso futuro e ainda não são utilizadas pela aplicação. As variáveis `VITE_` ficam visíveis no navegador e não devem guardar senhas ou chaves. O arquivo `.env` não deve ser versionado; mantenha `.env.example` como referência.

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

## Organização do código

```text
src/
├── app/
│   ├── layouts/              # Layouts compartilhados
│   ├── providers/            # Autenticação e Query
│   └── router/               # Definição de rotas
├── assets/                   # Imagens e outros recursos
├── components/               # Componentes compartilhados
├── features/
│   ├── admin/                # Revisão, atendimento e relatórios
│   ├── auth/                 # Autenticação
│   ├── errors/               # Página 404
│   ├── occurrences/          # Ocorrências e histórico
│   └── profile/              # Perfil
├── hooks/                    # Hooks compartilhados
├── interfaces/               # Interfaces TypeScript
├── schemas/                  # Esquemas Zod
├── services/api/             # Cliente Axios e chamadas à API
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

O roteador fica em `src/app/router/Router.tsx`. A rota `/` redireciona visitantes para `/login`, usuários para `/app/occurrences` e administradores para `/admin/dashboard`. Login e cadastro são públicos; as demais rotas verificam o perfil e utilizam o layout autenticado. Endereços inexistentes exibem a página 404.

### Dados e autenticação

Os usuários, as ocorrências e o histórico ficam no banco de dados da API. O frontend valida os formulários para orientar o preenchimento, mas as permissões e as regras de negócio são garantidas pelo servidor.

| Item     | Funcionamento                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------- |
| Perfis   | `SOLICITANTE` e `GESTOR` na API correspondem a `user` e `admin` no frontend.                         |
| Cadastro | Cria sempre uma conta de solicitante. O perfil de gestor é concedido na API.                         |
| Senha    | É enviada somente à API, no login e no cadastro, e nunca é armazenada no navegador.                  |
| Sessão   | O token fica no `localStorage`, na chave `auth_token`, e vale por uma hora. Depois, pede novo login. |
| Logout   | Remove o token do navegador e encerra a sessão no servidor. As outras abas também voltam ao login.   |

O identificador da ocorrência é apresentado na interface no formato `OCC-{id}`. O histórico utiliza eventos tipados e preserva o nome e o perfil de quem realizou cada ação.

Usuários podem criar ocorrências, anexar uma foto opcional e registrar comentários nos detalhes. A foto pode ser JPEG, PNG ou WebP de até 5 MB. Antes do envio, ela é convertida para JPEG com até 1600 pixels no maior lado, o que reduz o tamanho e remove metadados como a localização. O Histórico permite buscar e filtrar ocorrências e avaliar uma única vez as finalizadas.

Administradores consultam a fila compartilhada de revisão e podem assumir uma ocorrência pendente, definindo sua prioridade, ou cancelá-la com um motivo. Depois, ela aparece na lista do responsável; somente esse ADMIN pode operar o atendimento. O salvamento envia apenas os campos alterados e a versão da ocorrência: se outra pessoa a modificou antes, a API recusa a alteração e a tela mostra os dados atuais. Ocorrências finalizadas ficam em modo somente leitura.

A página administrativa de ocorrências finalizadas reúne, para consulta, todas as concluídas e canceladas, inclusive sem responsável. O filtro temporal usa a data de encerramento.

As listagens administrativas de revisão, atendimentos próprios e finalizadas são independentes. Os filtros ficam na URL e são preservados ao voltar. A busca, os filtros e a paginação são feitos pela API, com cinco registros por página no desktop e no mobile. As páginas home admin e home user apresentam as três ocorrências mais recentes, sem paginação.

### TanStack Query

As consultas ficam em `src/hooks/useOccurrences.ts` e guardam as respostas em cache na memória. Depois de criar ou alterar uma ocorrência, `useRefreshOccurrences` atualiza os dados exibidos. O cache é apagado no login e no logout, para que uma conta não veja dados de outra.

### Axios

O cliente HTTP fica em `src/services/api/client.ts` e as demais responsabilidades estão separadas na mesma pasta:

| Arquivo          | Finalidade                                            |
| ---------------- | ----------------------------------------------------- |
| `client.ts`      | Enviar o token e encerrar a sessão quando ele expira  |
| `auth.ts`        | Login, cadastro, sessão atual e logout                |
| `occurrences.ts` | Consultas e alterações de ocorrências                 |
| `mappers.ts`     | Converter as respostas da API para os tipos das telas |
| `errors.ts`      | Converter falhas em mensagens para o usuário          |

O tempo limite é de 70 segundos, porque o servidor gratuito pode levar cerca de um minuto para iniciar após um período sem uso. Depois de cinco segundos de espera, a tela informa que o servidor está iniciando.

## Testes e desenvolvimento com TDD

O fluxo adotado é **Red → Green → Refactor**: escrever um teste que falhe, implementar o comportamento esperado e refatorar preservando os testes.

A infraestrutura utiliza Jest com `jsdom`, `ts-jest`, alias de importação e inicialização em `src/test/setup.ts`. Os testes de interface utilizam React Testing Library. Exemplos já documentados no projeto:

- `src/test/utils/string.test.ts`: funções utilitárias.
- `src/test/app/router/authRouting.test.tsx`: login, redirecionamentos e proteção por perfil.
- `src/test/services/api.test.ts`: token, sessão expirada e mensagens de erro.

Os testes não acessam a API real. `src/test/mocks/api.tsx` simula as respostas: `renderApp` abre o aplicativo em um endereço, com o usuário e as rotas informadas, e devolve as chamadas realizadas.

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

As mesmas verificações são executadas automaticamente pelo GitHub Actions (`.github/workflows/ci.yml`) a cada pull request e a cada push na `main`.

## Estado da implementação

Na execução da suíte com cobertura em **27/12/2026**, foram obtidos os seguintes resultados:

| Verificação                            | Resultado registrado              |
| -------------------------------------- | --------------------------------- |
| Testes                                 | 105 testes aprovados em 15 suítes |
| Cobertura de instruções (_statements_) | 92,38%                            |
| Cobertura de ramificações (_branches_) | 81,63%                            |
| Cobertura de funções                   | 87,71%                            |
| Cobertura de linhas                    | 92,63%                            |

Os resultados refletem essa execução com a configuração atual do Jest, que exclui os providers e a entrada principal da medição. Não garantem o estado do repositório após alterações posteriores. Os percentuais de cobertura podem variar conforme a implementação e os arquivos incluídos na medição.

### Estado atual

- Rotas protegidas e autenticação real, com sessão controlada pela API.
- Ocorrências, histórico e indicadores consultados e gravados na API.
- Configuração de TypeScript, formatação, análise estática e testes.
- Fluxos USER de criação, detalhes, comentários, histórico e avaliação integrados à API.
- Fluxos ADMIN de revisão, atendimento, finalizadas, indicadores e relatórios integrados à API.
- Ajustes de fidelidade visual permanecem pendentes.

### Próximas etapas

- Concluir perfil e ajustes visuais conforme o planejamento.
- Publicar o frontend e incluir seu endereço em `CORS_ORIGINS` na API.
- Criar componentes reutilizáveis e ampliar os testes.
- Reavaliar e aumentar gradualmente a cobertura mínima.
