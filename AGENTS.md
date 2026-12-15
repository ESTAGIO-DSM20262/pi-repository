<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Arquitetura — Acervo Acadêmico Fatec

## Melhor PI por ciclo e semestre

- A escolha é única por `(cycle, semester)`: ciclo é o período letivo (ex. 2026/2, formato validado no cadastro do projeto) e semestre é a etapa do curso (1 a 6). Não é uma escolha por professor.
- `application/projects/semester-awards.ts` centraliza elegibilidade, permissão e pontuação. Apenas o orientador em `project.advisor` e o administrador podem escolher ou retirar a escolha. Coorientadores continuam indicando critérios, mas não escolhem o vencedor. A secretaria (administrador) também indica projetos (veja a seção 19): `awardCriteria` soma, como critérios distintos, os critérios indicados pelos orientadores atuais e os da indicação da secretaria.
- Só projetos cadastrados, ativos e concluídos participam. Cada critério distinto indicado por um orientador atual vale um ponto; repetições não somam. Recomendações comparam todos os projetos elegíveis do mesmo ciclo e semestre, antes dos filtros visuais. Todos os empatados no máximo positivo são recomendados; zero pontos não gera recomendação. A escolha manual pode contrariar o ranking, inclusive com zero pontos.
- `ChooseSemesterAward` usa o leitor e a porta `SemesterAwardRepository`; a API revalida a conta ativa e não aceita identidade ou papel fornecido no corpo. O cliente informa a escolha anterior para evitar sobrescrever silenciosamente uma escolha concorrente. Conflito retorna 409 e exige atualizar a lista.
- `semester_awards` guarda vencedor, autor e data, com chave primária composta e unicidade do projeto. A migration `src/db/migrations/20261105_semester_awards.sql` é aplicada por `npm run db:migrate`, depois de `20261021_projects.sql` e `20261027_project_advisors_verification.sql` (a validação usa `projects.active`). Ela usa o schema `public`, nomeia explicitamente as restrições como em `db/schema.ts` (`semester_awards_pkey`, `semester_awards_project_unique`, `semester_awards_semester_check`), renomeia a restrição única criada com o nome automático em bancos que já receberam a versão anterior e pode ser reaplicada. Ela instala validação no banco e retira a escolha se o projeto for desativado, reaberto ou mudar de ciclo/semestre. Excluir o projeto remove a escolha por cascata. Alterações nas indicações não trocam o vencedor automaticamente.
- `GET /api/semester-awards` lista candidatos para professores/admin; `?projectId=` limita o retorno sem limitar a comparação. `POST` recebe `projectId`, `expectedWinnerId` (string ou null) e `remove` opcional. As respostas não são armazenadas em cache.
- **Endpoint público para o site da Fatec (WordPress):** `GET /api/projects/recommended` (`app/api/projects/recommended/route.ts`) lista os vencedores de `semester_awards` cujos projetos estão ativos, do mais recente para o mais antigo, sem autenticação. Responde com CORS aberto (`Access-Control-Allow-Origin: *`, `OPTIONS` com 204) e `Cache-Control: public, max-age=120, s-maxage=300, stale-while-revalidate=600`; erros saem com `no-store`. Expõe só dados públicos (título, resumo, ciclo, semestre, tema, situação, nome do orientador, linguagens, tecnologias, `selectedAt`, `images`) e `projectUrl`, montado por `buildPublicUrl` (`libs/public-url.ts`) com `BETTER_AUTH_URL` e, sem ela, com a origem da requisição (nunca um domínio fixo no código). A origem da requisição não basta em produção: atrás do Caddy o servidor `standalone` monta `request.url` com o `HOSTNAME` interno (`0.0.0.0:3000`); e-mails e IDs de usuário ficam de fora. `images` é a galeria do projeto na ordem cadastrada (`{ title, url, orientation, sources?, width?, height? }`, com `orientation` `horizontal` ou `vertical` e `sources` em `{ url, width }`), ou uma lista vazia; `url` é a gravada em `project_images` (em produção, `https://<domínio>/uploads/...`). O widget do WordPress que consome o endpoint não está neste repositório. No código e na rota, "recommended" significa vencedor do Melhor PI, não a sugestão do sistema nem a indicação dos professores.
- `SemesterAwardsSection` segue o padrão visual do painel (cabeçalho com barra e ícone, `SelectDropdown`, botões e cartões do dashboard). No painel, o professor escolhe primeiro o **ciclo** e o **semestre do curso** (sem opção "todos"; o padrão é o ciclo mais recente e o primeiro semestre que tem projetos, com a contagem de projetos em cada opção) e vê só os projetos desse grupo, com um resumo "Escolha do professor" e "Sugestão do sistema". Cada projeto mostra "N de 7 critérios atendidos", uma barra de 7 segmentos e a lista dos 7 critérios marcados como atendido ou não atendido (com texto para leitores de tela). Projetos em andamento ou desativados aparecem por último, sem botão. `sortAwardCandidates` e `summarizeAwardGroup` (em `semester-awards.ts`) ordenam o grupo e calculam sugestões, pontuação máxima e quantidade de concorrentes. `DbProjectRepository` marca `Project.bestOfSemester` a partir de `semester_awards` (falha na leitura é registrada e a lista segue sem a marca); `ProjectCard` e `ProjectPublicView` mostram a etiqueta. A seção explica que só os melhores PIs de cada semestre vão para o site da Fatec Itaquera (aba Projetos Integradores) e não tem botão de atualizar. A escolha e a retirada passam pelo `ConfirmationDialog` (tom `award`, nas cores do site) (que aceita o slot opcional `details` para listar critérios, sugestão do sistema e a escolha substituída) e o resultado aparece no `Modal` (variante `award` em caso de sucesso); após um erro a lista é recarregada. No detalhe do projeto (`projectId`), a seção mostra só aquele projeto, e a chave acompanha o resumo das indicações para recarregar os critérios após `router.refresh()`. Escolhido, sugerido, atendido e não atendido têm texto, sem depender exclusivamente da cor.

## Ativação de projetos

- `canManageActivation(project, viewer)` vale para o administrador e para o orientador principal (`project.advisor`); orientadores adicionais, outros professores e alunos não ativam nem desativam. `canDeleteProject` continua exclusivo do administrador, e só projeto desativado pode ser excluído.
- `canViewProject` mostra projeto desativado ao administrador e a todos os orientadores do projeto (principal e adicionais), que o encontram na página inicial e no painel com a etiqueta "Desativado" e podem reativá-lo pelo orientador principal. Desativar retira a escolha de melhor PI (gatilho do banco). Orientador não edita projeto desativado; só o administrador.
- Projeto desativado aparece apagado (cinza, opacidade reduzida e borda tracejada) com o selo "Desativado" no `ProjectCard` da home (selo centralizado sobre a capa) e no `DashboardProjectCard` do painel. No painel do administrador, o filtro de situação da lista "Projetos Cadastrados" tem a opção "Desativados" (`includeInactiveFilter`); professores e alunos não veem essa opção.

Este documento descreve como o código está organizado depois da adoção de **DDD +
Clean Architecture** (feature de autenticação), *o que* foi feito e *como*.

> **Convenção de documentação:** o código-fonte não deve conter comentários (`//`,
> `/* */`, JSDoc ou comentários JSX/CSS). Toda explicação de regra, decisão ou
> fluxo pertence a este arquivo. Ao alterar o comportamento, atualize esta
> documentação em vez de comentar o código.

> **Convenção de exports:** use apenas exports nomeados (`export function X`,
> `import { X } from …`). `export default` fica restrito aos arquivos especiais do
> Next.js em `src/app` (`page`, `layout`, `loading`, `error`, `not-found`,
> `template`, `default`, `global-error`), aos arquivos `*.config.*` e aos
> templates React Email em `src/infrastructure/email/templates/*.tsx` (o preview
> `npm run email:dev` só carrega o export default; esses arquivos exportam o
> componente nomeado **e** `export default`). A regra `style/noDefaultExport` do
> Biome garante isso (exceções em `overrides` no `biome.json`).

> **Convenção de imports:**
>
> | Caso | Formato |
> | --- | --- |
> | Módulo do projeto | `import { X } from '@/components/ui/Modal'` — named import, nunca default |
> | Arquivo de outra pasta | alias `@/` (→ `src/`), sem `../` |
> | Arquivo da mesma pasta | relativo `./`: `import { FormFeedback } from './FormFeedback'` |
> | Só tipos | `import type { Role } from '@/domain/enterprise/entities/role'` |
> | Valores e tipos juntos | `type` inline: `import { Modal, type Notice } from '@/components/ui/Modal'` |
> | Pacote externo | como a lib exporta: `import Link from 'next/link'`, `import { useForm } from 'react-hook-form'`; `import * as` só quando a lib exige (`import * as XLSX from 'xlsx'`) |
>
> Importe direto do arquivo que declara o item; não crie barrels (`index.ts` que só
> reexporta). A ordem dos imports (pacotes, depois `@/`, depois `./`) é feita pelo
> `organizeImports` do Biome em `npm run lint:fix` e no pre-commit — não ordene à mão.

## 1. Contexto

O projeto é um app Next.js (App Router) com autenticação via **better-auth**,
persistência em **PostgreSQL** (auto-hospedado no servidor, driver `node-postgres`) com **Drizzle ORM** e UI em Tailwind.
Originalmente a lógica de autenticação vivia misturada entre `src/features`,
`src/libs` e componentes. A refatoração separou o domínio das preocupações de
framework.

Escopo: **apenas a fatia vertical de autenticação** foi migrada para a nova
arquitetura. As demais telas continuam como estavam.

## 2. Camadas e regra de dependência

Organização por **camadas globais** (não por feature). A dependência aponta
sempre para dentro: `presentation`/`infrastructure` → `application` → `domain`
→ `core`. Nenhuma camada interna conhece as externas.

| Camada | Pasta | Papel | Pode importar |
| --- | --- | --- | --- |
| `core` | `src/core` | Blocos reutilizáveis e agnósticos: `Either`, `Entity`, `ValueObject`, `UniqueEntityId`, `DomainError`, contrato `UseCase`. | Nada externo |
| `domain` | `src/domain` | Regras de negócio puras: entidades, value objects, erros e **portas** (interfaces). | `core` |
| `application` | `src/application` | Casos de uso: orquestram entidades e dependem só de portas. | `domain`, `core` |
| `infrastructure` | `src/infrastructure` | Adaptadores concretos (better-auth, HTTP) que implementam as portas. | `application`, `domain`, `core` |
| `presentation` | `src/presentation` | Contexto React, validação de formulário, rótulos de UI. | camadas internas |
| `app`/`components` | `src/app`, `src/components` | Rotas (App Router) e componentes visuais. | `presentation`, `infrastructure`, `application` |

**Proibido nas camadas `core`/`domain`/`application`:** importar React, Next,
better-auth, Drizzle, Zod ou `process.env`. Isso é o que mantém o domínio
testável e isomórfico (roda no browser e no Node).

## 3. Árvore de diretórios

```
src/
├─ core/
│  ├─ application/use-case.ts      # interface UseCase<Input, Output>
│  ├─ entities/entity.ts           # base de entidade (identidade)
│  ├─ entities/value-object.ts     # base de value object (imutável)
│  ├─ entities/unique-entity-id.ts # id via Web Crypto (isomórfico)
│  ├─ errors/domain-error.ts       # Error base com `.name` correto
│  └─ either.ts                    # Left/Right/left/right/Either
├─ domain/enterprise/
│  ├─ entities/
│  │  ├─ role.ts                   # ROLES = ['student', 'professor']
│  │  ├─ email-address.ts          # VO: valida e normaliza endereço de e-mail
│  │  ├─ email-address.test.ts
│  │  ├─ user.ts                   # entidade User (role vem do e-mail)
│  │  └─ user.test.ts
│  ├─ errors/
│  │  ├─ authentication-error.ts
│  │  ├─ invalid-credentials-error.ts
│  │  ├─ invalid-email-error.ts
│  │  ├─ invalid-reset-token-error.ts
│  │  └─ email-delivery-error.ts
│  └─ repositories/
│     ├─ auth-repository.ts        # PORTA AuthRepository
│     └─ password-reset-notifier.ts  # PORTA PasswordResetNotifier
├─ application/auth/
│  ├─ dtos/login-credentials.ts    # LoginCredentials (alias da porta)
│  ├─ sign-in.ts                   # SignInUseCase
│  ├─ sign-in-with-microsoft.ts    # SignInWithMicrosoftUseCase
│  ├─ sign-out.ts                  # SignOutUseCase
│  ├─ request-password-reset.ts    # RequestPasswordResetUseCase
│  ├─ reset-password.ts            # ResetPasswordUseCase
│  ├─ send-password-reset-email.ts # SendPasswordResetEmailUseCase (servidor)
│  └─ *.test.ts
├─ infrastructure/
│  ├─ auth/auth-client.ts          # createAuthClient() (cliente better-auth)
│  ├─ auth/better-auth-auth-repository.ts  # implementa AuthRepository
│  ├─ auth/better-auth-user-mapper.ts      # better-auth -> User (domain)
│  ├─ email/resend-password-reset-notifier.ts   # implementa PasswordResetNotifier (Resend)
│  ├─ email/console-password-reset-notifier.ts  # adaptador de desenvolvimento
│  ├─ email/make-password-reset-notifier.ts     # escolhe o adaptador pelo ambiente
│  ├─ email/templates/brand.ts                  # tema Tailwind e marca para e-mails
│  ├─ email/templates/password-reset-email.tsx  # template React Email
│  ├─ email/templates/render-password-reset-email.ts  # assunto + HTML + texto
│  └─ http/api-client.ts           # wrapper de fetch
├─ test/repositories/              # implementações in-memory das portas (testes)
├─ presentation/auth/
│  ├─ auth-context.tsx             # AuthProvider/useAuth + composition root
│  ├─ role-label.ts                # rótulos PT para exibição
│  └─ validation.ts                # schemas Zod dos formulários (inclui newPasswordSchema)
├─ presentation/profile/
│  ├─ profile-record.ts            # tipo ProfileRecord usado pela tela /perfil
│  ├─ validation.ts                # schemas Zod do perfil e da troca de senha
│  ├─ change-password.ts           # troca de senha via authClient
│  └─ social-profile-url.ts        # validação/normalização de links GitHub/LinkedIn
├─ components/profile/             # tela /perfil dividida em componentes
├─ libs/
│  ├─ auth.ts                      # config do better-auth no SERVIDOR
│  ├─ styles.ts                    # classes utilitárias de UI
│  └─ useResetOnLeave.ts           # hook de reset
├─ db/
│  ├─ index.ts                     # conexão Drizzle (node-postgres, Pool)
│  ├─ schema.ts                    # tabelas better-auth
│  └─ seed.ts                      # contas de desenvolvimento
└─ app/                            # rotas (App Router)
   ├─ api/auth/[...all]/route.ts   # handler better-auth (toNextJsHandler)
   ├─ login/page.tsx
   ├─ painel/page.tsx              # dispatcher por papel
   ├─ aluno/page.tsx               # área do aluno (student)
   └─ professor/page.tsx           # área do professor (professor)
```

`src/libs/` foi mantido de propósito para código que **não** pertence ao domínio
(`auth.ts` de servidor, `styles.ts`, `useResetOnLeave.ts`).

## 4. Result pattern (`Either`)

Toda operação que pode falhar por regra de negócio devolve
`Either<Erro, Sucesso>` (`@/core/either`), em vez de `throw`:

- `left(erro)` / `right(valor)`; classes `Left`/`Right` com narrowing
  (`isLeft()` / `isRight()` e `result.value` tipado).
- O domínio e a aplicação **nunca lançam** por falha esperada; a exceção é a
  fronteira de UI (ver `auth-context.tsx`), que converte `Left` em `throw` para
  que o formulário exiba a mensagem.
- Erros de domínio estendem `DomainError` (que estende `Error` e ajusta
  `.name` via `new.target.name`), então são seguros de lançar na UI.

## 5. Domínio de autenticação

### Papéis (`role.ts`)

- Vocabulário do domínio em **inglês**: `student` | `professor`.
- O banco persiste exatamente esses valores.
- Rótulos em português (`Aluno`/`Professor`) ficam na apresentação
  (`presentation/auth/role-label.ts`). As rotas seguem em PT (`/aluno`,
  `/professor`).

### `EmailAddress` (value object)

`@/domain/enterprise/entities/email-address.ts` normaliza o endereço (`trim().toLowerCase()`) e valida apenas o formato geral do e-mail. O domínio/sufixo não determina o tipo de usuário nem suas permissões. A criação e a alteração do papel são realizadas de forma explícita pelo painel administrativo.

### `User` (entidade)

`@/domain/enterprise/entities/user.ts` devolve `Either<InvalidEmailError, User>` e guarda o papel persistido na conta (`student`, `professor` ou `admin`). O papel não é inferido a partir do e-mail.

## 6. Casos de uso (camada de aplicação)

Cada caso de uso implementa `UseCase` e recebe a porta `AuthRepository` por
injeção no construtor:

- `SignInUseCase.execute(credentials)` — normaliza o e-mail e delega a
  `signInWithEmail`; devolve `Either<InvalidCredentialsError, { user }>`.
- `SignInWithMicrosoftUseCase.execute({ callbackURL, errorCallbackURL })` —
  delega a `signInWithMicrosoft`; devolve `Either<AuthenticationError, void>`.
- `SignOutUseCase.execute()` — delega a `signOut`.
- `RequestPasswordResetUseCase.execute({ email, redirectTo })` — normaliza o
  e-mail e delega a `requestPasswordReset`; devolve `Either<AuthenticationError, void>`.
- `ResetPasswordUseCase.execute({ token, newPassword })` — delega a
  `resetPassword`; devolve `Either<InvalidResetTokenError | AuthenticationError, void>`.
- `SendPasswordResetEmailUseCase.execute({ email, name, active, resetUrl })` —
  roda **no servidor** e recebe a porta `PasswordResetNotifier`. Não envia nada
  para contas inativas (devolve `right`), valida o destinatário com
  `EmailAddress` (`left(InvalidEmailError)`) e repassa o `Either` do notifier
  (`EmailDeliveryError` em falha).

Não há `GetSessionUseCase` de propósito: a assinatura reativa da sessão
(`authClient.useSession()`) é um detalhe de framework e permanece na
apresentação.

## 7. Infraestrutura (adaptadores)

- **Porta** (`domain/enterprise/repositories/auth-repository.ts`): interface
  `AuthRepository` com `signInWithEmail`, `signInWithMicrosoft`, `signOut`,
  `requestPasswordReset` e `resetPassword`. Define também `SignInCredentials`,
  `MicrosoftSignInInput`, `PasswordResetRequest`, `PasswordResetInput` e os
  tipos de resultado.
- **Adaptador** (`infrastructure/auth/better-auth-auth-repository.ts`,
  `'use client'`): implementa a porta usando `authClient`; traduz os erros do
  better-auth em erros de domínio (`toInvalidCredentials`; código
  `INVALID_TOKEN` → `InvalidResetTokenError`).
- **Porta** (`domain/enterprise/repositories/password-reset-notifier.ts`):
  `PasswordResetNotifier.notify({ to, name, resetUrl })` devolve
  `Either<EmailDeliveryError, void>`. Adaptadores em `infrastructure/email/`:
  `ResendPasswordResetNotifier` (SDK `resend`, renderiza o template e mapeia
  erros do Resend para `EmailDeliveryError`) e `ConsolePasswordResetNotifier`
  (desenvolvimento: imprime o link no console do servidor).
  `makePasswordResetNotifier()` é o único ponto que lê `RESEND_API_KEY` e
  `EMAIL_FROM`: com ambos usa o Resend; sem eles usa o console fora de produção e,
  em produção, um notifier que sempre devolve `EmailDeliveryError` (não lança no
  carregamento, para não quebrar o `next build`).
- **Templates de e-mail** (`infrastructure/email/templates/`): componentes
  **React Email** (`@react-email/components`) estilizados com **Tailwind** via
  `<Tailwind config={emailTailwindConfig}>` — use `className` com as mesmas
  classes do app (`bg-primary`, `text-text-secondary`, `border-border`…), nunca
  objetos `style`. No `render()`, as classes viram estilos inline (cores em `rgb()`,
  medidas em px graças ao `pixelBasedPreset` e aos raios fixos), pois clientes de
  e-mail não suportam folhas de estilo nem variáveis CSS. `<Head>` fica dentro de
  `<Tailwind>`. `renderPasswordResetEmail` gera o HTML e a versão em texto
  (`plainText: true`); o React escapa nome e URL. `brand.ts` exporta
  `emailTailwindConfig` — cores, raios e fonte (Plus Jakarta Sans, fallback Arial)
  que **espelham** os tokens de `src/app/globals.css`; ao mudar a paleta do app,
  atualize os dois — e `emailBrand` (textos da marca: "F", "Acervo Acadêmico",
  instituição).
  Visualize com `npm run email:dev` (http://localhost:3001); `PreviewProps` no
  componente define os dados de exemplo.
- **Mapper** (`infrastructure/auth/better-auth-user-mapper.ts`): `toDomainUser`
  converte o usuário do better-auth em `User` (ou `null` se o e-mail for
  inválido). Sem `'use client'`, então serve ao cliente **e** ao servidor.
- **Cliente better-auth** (`infrastructure/auth/auth-client.ts`): apenas
  `createAuthClient()`.

## 8. Apresentação e composição

`presentation/auth/auth-context.tsx` é o **composition root do cliente**: cria a
implementação concreta (`BetterAuthAuthRepository`), injeta nos casos de uso e
expõe `useAuth()` com `{ user, loading, signIn, signInWithMicrosoft, signOut }`.
Aqui os `Left` de regra de negócio são convertidos em `throw` para a UI.

- `AuthProvider` faz o wiring e usa `authClient.useSession()` para a sessão.
- `validation.ts` centraliza os schemas Zod e valida o formato geral de e-mail; nenhum sufixo específico é obrigatório.
- `AuthProvider` é montado em `src/app/layout.tsx`.
- Formulários usam **react-hook-form + Zod** (`zodResolver`, `mode: 'onTouched'`); não guarde
  valores de campo, "touched", carregamento ou erro em `useState`. Erros vindos do servidor vão
  em `setError('root.server', …)`, o carregamento vem de `formState.isSubmitting` e a mensagem de
  sucesso de `formState.isSubmitSuccessful` (com `reset(..., { keepIsSubmitSuccessful: true })`).

### Tela de perfil (`/perfil`)

`components/profile/ProfilePage.tsx` só compõe: guarda o `ProfileRecord` salvo (para o
resumo refletir o que o servidor devolveu) e renderiza `ProfilePageHeader`, `ProfileSummary`,
`ProfileForm` (dados da conta + links sociais, `PATCH /api/profile`) e `ChangePasswordForm`
(`authClient.changePassword`). Os schemas ficam em `presentation/profile/validation.ts`:
`createProfileSchema(isAdmin)` só valida nome/e-mail para administradores (os demais não podem
alterá-los e eles não são enviados), `socialProfileUrlSchema` reaproveita
`validateSocialProfileUrl` e devolve a URL normalizada ou `null`, e `changePasswordSchema`
reaproveita `newPasswordSchema` de `presentation/auth/validation.ts`, o mesmo usado em
`/redefinir-senha`. A API continua revalidando tudo no servidor.

## 9. Rotas e proteção (server-side)

- `login/page.tsx`: página pública; renderiza `LoginForm`/`LoginFeedback`.
- `painel/page.tsx`: **dispatcher**. Lê a sessão no servidor, exige autenticação
  e redireciona para `/professor` ou `/aluno` conforme o papel.
- `aluno/page.tsx` e `professor/page.tsx`: **áreas protegidas**. Além de exigir
  sessão, redirecionam quem não tem o papel correspondente.
- `api/auth/[...all]/route.ts`: `toNextJsHandler(auth)` expõe os endpoints do
  better-auth.

**Regra importante:** o papel (`student`, `professor` ou `admin`) é explícito e
vem do campo `role` persistido no banco, mapeado pela sessão. Nunca derive o
papel do domínio/sufixo do e-mail. As páginas usam `export const instant = false`
para leitura de sessão a cada requisição (bloqueia a rota).

## 10. Fluxos

### Login por e-mail/senha

1. `LoginForm` valida com `loginSchema` e chama `useAuth().signIn`.
2. `AuthProvider` chama `SignInUseCase.execute`.
3. O caso de uso normaliza o e-mail e chama `AuthRepository.signInWithEmail`.
4. `BetterAuthAuthRepository` usa `authClient.signIn.email`; em sucesso, mapeia
   para `User` e devolve `right({ user })`; em falha, `left(InvalidCredentialsError)`.
5. Em `left`, o provider lança; o formulário mostra a mensagem. Em sucesso, o
   formulário navega para `/painel`.

### Login com Microsoft (Entra ID)

1. `LoginForm` chama `signInWithMicrosoft`.
2. `SignInWithMicrosoftUseCase` → `AuthRepository.signInWithMicrosoft` →
   `authClient.signIn.social({ provider: 'microsoft', ... })`.
3. `callbackURL = /painel`, `errorCallbackURL = /login`.
4. No servidor, o better-auth usa `mapProfileToUser` (fallback do UPN `preferred_username` quando falta o claim `email`). O login com Microsoft **só entra em contas já cadastradas**: o provedor usa `disableSignUp: true` e `databaseHooks.user.create.before` em `src/libs/auth.ts` rejeita qualquer criação de usuário feita pelo better-auth (contas nascem apenas pelo cadastro do administrador ou pelo seed, que gravam direto no banco). Se o e-mail da conta Microsoft não existir em `users`, o callback volta para `/login?error=signup_disabled`. O papel persistido da conta é mantido.
5. `LoginFeedback` traduz os códigos de erro do callback OAuth com `resolveLoginErrorNotice` (`src/presentation/auth/login-error-notice.ts`). `signup_disabled`, `SIGNUP_DISABLED` e `unable_to_create_user` abrem o modal "Conta não cadastrada" (procure a secretaria e peça o cadastro); `USER_DISABLED` e `unable_to_create_session` abrem "Conta desativada". Textos vindos da URL (`error_description`) nunca são exibidos.

### Redefinição de senha (e-mail via Resend)

1. `/esqueci-senha`: `ForgotPasswordForm` valida com `forgotPasswordSchema` e
   chama `useAuth().requestPasswordReset(email)` →
   `RequestPasswordResetUseCase` → `authClient.requestPasswordReset({ email,
   redirectTo: '/redefinir-senha' })`. A tela sempre mostra a mesma mensagem
   genérica de sucesso, exista ou não a conta.
2. No servidor, o better-auth gera um token (1 hora, `resetPasswordTokenExpiresIn`)
   e chama `emailAndPassword.sendResetPassword` em `src/libs/auth.ts` (o
   *composition root* do servidor), que executa `SendPasswordResetEmailUseCase`
   com o notifier de `makePasswordResetNotifier()`. Um `Left` é apenas registrado
   com `console.error`, nunca lançado, para a resposta não revelar se o e-mail
   existe. Contas inativas não recebem e-mail.
3. O link do e-mail aponta para `/api/auth/reset-password/:token`, que redireciona
   para `/redefinir-senha?token=…` ou, se o token for inválido/expirado, para
   `/redefinir-senha?error=INVALID_TOKEN`.
4. `ResetPasswordForm` lê `token`/`error` com `useSearchParams()` (a página envolve
   o formulário em `<Suspense>`). Sem token ou com erro, renderiza
   `InvalidResetLink`. Caso contrário, valida com `resetPasswordSchema` e chama
   `useAuth().resetPassword(token, senha)` → `ResetPasswordUseCase` →
   `authClient.resetPassword`.
5. Em sucesso, o better-auth revoga todas as sessões da conta
   (`revokeSessionsOnPasswordReset`) e o modal leva para `/login`. Contas só da
   Microsoft ganham uma senha nesse processo (o better-auth cria a conta
   `credential`).

Variáveis: `RESEND_API_KEY` e `EMAIL_FROM` (remetente de um domínio verificado no
Resend). Sem elas, fora de produção, o link aparece no console do `npm run dev`.

## 11. Regra do papel e o bug do loop de redirecionamento

Problema histórico: contas tinham `role = 'aluno'` (valor antigo em PT),
enquanto o guard esperava `student`/`professor`; o guard estrito fazia
`/aluno` ↔ `/professor` entrar em loop.

Correções aplicadas (as duas, juntas):

1. **Migração de dados** `drizzle/20261011165539_rename_role_values`:
   `UPDATE "users" SET "role" = 'student' WHERE "role" = 'aluno'`.
2. **Papel persistido na leitura**: as páginas usam o papel definido na conta, sem derivá-lo do e-mail.

A escrita do papel é feita no servidor, por cadastro ou gestão administrativa, e aceita `student`, `professor` e `admin` independentemente do sufixo do e-mail.

## 12. Banco de dados e migrações

- `src/db/schema.ts` descreve as tabelas do better-auth (`users`, `sessions`,
  `accounts`, `verifications`) e as tabelas de domínio (`project_favorites`,
  `project_progress_tasks`, `project_progress_revisions`, `projects` e `project_images`). Os nomes físicos
  usam plural e as colunas usam `snake_case`.
- `users.role` é `text().$type<Role>()`, preenchido **apenas no servidor**; nunca vem do cliente.
- `users.registration_number`, `course`, `active`, `github_url` e `linkedin_url` armazenam os
  dados de matrícula, estado da conta e links públicos usados no perfil e nas páginas de projetos.
- **Fontes de migração:** `drizzle/` mantém as migrações Drizzle; os SQLs em
  `src/db/migrations/` provisionam/atualizam tabelas de domínio e extensões do usuário. `npm run
  db:migrate` executa as duas fontes em sequência: `drizzle-kit migrate` e depois
  `src/db/migrate-sql.ts`, que aplica em ordem de nome os SQLs ainda não registrados em
  `public.sql_migrations` (uma transação por arquivo, sem `BEGIN`/`COMMIT` nos scripts). Os SQLs
  precisam ser idempotentes. `npm run db:migrate:sql` roda só essa segunda etapa.
  Antes de gerar uma migração nova, revise o diff do Drizzle Kit: o snapshot histórico de `drizzle/`
  não registra todas as tabelas já gerenciadas por SQL manual, então gerar cegamente pode propor
  recriar objetos que já existem. Mantenha as definições de `schema.ts` refletidas no SQL manual.
- `src/db/seed.ts` pré-provisiona contas de desenvolvimento com papéis explícitos.
- Comandos: `npm run db:generate`, `db:migrate`, `db:push`, `db:seed`, `db:studio`, `db:check`.

## 13. Testes

- **Vitest** (`vitest.config.ts`); os testes ficam ao lado do código
  (`*.test.ts`). Rodar: `npm test` (ou `npm run test:watch`).
- Cobertura inclui `email-address.test.ts` (normalização, aceitação de domínios diversos e rejeição de formato inválido) e `user.test.ts` (criação da entidade e papel explícito).
  - `sign-in.test.ts` — normalização do e-mail e propagação de erro, usando um
    `InMemoryAuthRepository` (o que demonstra a testabilidade da porta).
  - `request-password-reset.test.ts`, `reset-password.test.ts` e
    `send-password-reset-email.test.ts` — normalização, token inválido/reuso,
    contas inativas e falha de entrega.
- As implementações *in-memory* das portas ficam em `src/test/repositories/`
  (`InMemoryAuthRepository`, `InMemoryPasswordResetNotifier`) e são
  compartilhadas pelos testes.
  - `presentation/profile/validation.test.ts` — links sociais, regras de nome/e-mail por
    papel e regras/confirmação da nova senha.

## 14. Como evoluir (receita para uma nova fatia)

1. **Domínio** (`src/domain/<contexto>/`): entidades/value objects (base de
   `core`), erros de domínio e a **porta** (interface de repositório).
2. **Aplicação** (`src/application/<contexto>/`): casos de uso que implementam
   `UseCase` e recebem portas por injeção.
3. **Infraestrutura** (`src/infrastructure/`): adaptador concreto que implementa
   a porta e um mapper para o formato externo.
4. **Apresentação** (`src/presentation/`): contexto/hooks e validação; faça o
   *composition root* injetar o adaptador no caso de uso.
5. **Rotas/UI** (`src/app`, `src/components`): consuma a apresentação.
6. **Testes** `*.test.ts` com implementações *in-memory* das portas.

Mantenha a regra de dependência, não importe framework em `core`/`domain`/
`application`, use `Either` para falhas esperadas e **não comente o código** —
documente aqui.

## 15. Comandos úteis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run start` | servir o build |
| `npm run lint` | checagem Biome (`biome check`) |
| `npm run lint:fix` | Biome com correções/format |
| `npm test` | testes (Vitest, one-shot) |
| `npm run test:watch` | testes em watch |
| `npm run db:migrate` | aplica migrações Drizzle e depois os SQLs de `src/db/migrations/` |
| `npm run db:migrate:sql` | aplica só os SQLs de `src/db/migrations/` pendentes |
| `npm run db:backfill-images` | gera as variações WebP das imagens já cadastradas |
| `npm run db:seed` | cria contas de desenvolvimento |
| `npm run email:dev` | preview dos templates React Email (porta 3001) |

## 16. Cadastro de projetos e filtros do painel

- **Persistência:** projetos criados pela interface ficam na tabela `projects`
  (`src/db/migrations/20261021_projects.sql`, espelhada em `db/schema.ts`). Não há projetos
  demonstrativos (os arquivos `mock-projects.ts` e `mock-project-repository.ts` foram removidos).
  `DbProjectRepository`
  (`infrastructure/projects/db-project-repository.ts`) lê somente registros persistidos e faz
  a busca por ID diretamente no banco. `CompositeProjectRepository` apenas delega ao adaptador de banco
  e é a raiz de composição usada pelas telas e APIs. Erros de banco não são ocultados.
- **Validação:** `application/projects/create-project.ts` (`parseCreateProjectInput`) valida e
  normaliza a entrada e devolve `Either<InvalidProjectError, CreateProjectInput>`. O formulário usa
  React Hook Form + Zod (`presentation/projects/validation.ts`, `mode: 'onTouched'`) e também valida
  no servidor. Exige título, resumo, ciclo `AAAA/1|2`, semestre 1–6, tema, orientador principal e ao menos um
  aluno. Ao cadastrar como administrador, o campo de orientador principal começa **vazio**
  (placeholder "Selecione o professor orientador"); o professor sempre entra como orientador
  principal e o campo fica travado. Orientadores adicionais são opcionais (veja a seção 18). As tarefas iniciais são opcionais e o responsável precisa pertencer à equipe.
- **Aplicação e persistência:** `CreateProjectUseCase` (`application/projects/create-project-use-case.ts`)
  valida o papel do usuário, revalida orientador e alunos ativos e monta as tarefas iniciais.
  `ProjectRepository` é a porta de escrita; `DbProjectCommandRepository` grava projeto, tarefas
  e revisões. `DbProjectUserDirectory` implementa a porta de consulta de contas e pessoas. Os casos
  de uso são testados com implementações in-memory; falhas esperadas retornam
  `Either<ProjectOperationError, ...>`.
- **Tela:** `/projetos/novo` e `/projetos/[id]/editar` usam o mesmo componente,
  `components/projects/ProjectFormPage.tsx` (`mode="create" | "edit"`), restrito a professor e
  administrador. O botão "Novo Projeto" do painel aponta para a criação.
- **Filtros do painel:** a seção de projetos de administrador e professor tem busca (título,
  orientador, tema, aluno), filtro de situação, filtro de semestre (1º ao 6º), filtro de orientador
  (inclui co-orientadores) e filtro de período letivo (`AAAA/1|2`), este último um
  `SelectDropdown` de seleção única montado a partir dos períodos letivos existentes na lista,
  com a contagem de projetos em cada opção (`Filters.cycle`, `presentation/projects/project-filters.ts`). A lista de usuários do
  administrador ganhou o filtro de status (ativo/inativo), ao lado do filtro de perfil.
- **Ícones em caixas:** todo contêiner decorativo de ícone (modais, blocos do painel, "Como
  funciona", formulários) tem borda na cor do fundo (`border-primary/25`, `border-accent/40`,
  `border-border`), para não se misturar ao fundo do modal. `dialogIconChipClass` e `Modal` já
  trazem a borda.
- **Dropdowns:** todo seletor usa `components/ui/SelectDropdown`. Dentro de modais, use
  `layer="modal"` apenas se precisar forçar; por padrão (`layer="auto"`) o menu detecta um
  ancestral `[role="dialog"][aria-modal="true"]` e sobe de camada sozinho.

## 17. Edição de projetos e artefatos

- **Quem edita:** `application/projects/project-permissions.ts` (`resolveProjectEditScope`) é a
  única fonte da regra, usada por `libs/project-edit-access.ts` (`resolveProjectEditAccess`) e pela
  página do projeto. **Qualquer** professor orientador do projeto (principal ou adicional) tem escopo
  `full` (todos os dados, equipe, tecnologias, orientadores adicionais e artefatos). O administrador
  tem escopo `admin` em qualquer projeto e edita **tudo** o que o escopo `full` edita (título, resumo,
  descrição, ciclo, semestre, tema, situação, equipe com funções e liderança, tecnologias, links e
  imagens) e ainda troca o orientador principal. O corpo do `PATCH` é o mesmo nos dois escopos
  (`parseUpdateProjectInput`); a única diferença é que, no `admin`, `advisorEmail` é aceito.
  Indicar o projeto continua exclusivo dos orientadores (`canVerifyProject`). Aluno nunca edita.
  Projeto desativado só pode ser editado por administrador.
- **Rota e tela:** `/projetos/[id]/editar` (servidor) carrega o projeto e renderiza
  `ProjectFormPage` com `mode="edit"` e o `scope` devolvido pelo acesso. A página do projeto
  mostra o botão vermelho "Editar projeto" quando `canEditProject` é verdadeiro.
- **Aplicação e API:** `POST /api/projects` e `PATCH /api/projects/[id]` delegam a orquestração a
  `CreateProjectUseCase` e `UpdateProjectUseCase` (`application/projects/`), que dependem das
  portas `ProjectRepository`, `ProjectUserDirectory` e `ProjectVerificationRepository`. Os testes
  usam implementações in-memory. No escopo `full`, a equipe é recalculada a partir dos alunos ativos
  e remover um aluno com tarefa individual atribuída devolve 409. `publicDetails` é mesclado para
  preservar o que o corpo não envia (por exemplo, `images` quando a lista não é enviada).
- **Tarefas:** não são editadas nesta tela. Na criação, as tarefas iniciais continuam opcionais; na
  edição, a tela aponta para a seção de progresso da página do projeto.
- **Botão de voltar:** `components/ui/BackButton.tsx` é o único botão de voltar das páginas
  internas e segue a jornada da pessoa: se ela já navegou dentro do app (`NavigationTracker` no
  layout marca isso em `libs/in-app-navigation.ts`), volta no histórico (`router.back()`); se
  entrou direto pela tela (link, recarregamento), vai para o `href` de reserva (ou `/`). Por isso
  nenhuma tela de formulário deve usar `replace` para voltar: home → projeto → editar → voltar
  → voltar termina na home. Salvar a edição volta ao projeto pelo histórico e atualiza a tela
  (`goBackAndRefresh`); salvar um cadastro novo substitui a entrada do formulário pelo projeto
  (`router.replace`), então voltar leva ao painel. "Cancelar" usa `goBackOrReplace`. O link
  "Voltar para o login" dentro dos cartões de autenticação é um link de texto e não faz parte do
  padrão.
- **Migrações de restrições:** `src/db/migrations/20261022_project_constraints.sql` garante que os índices e checks do schema existam também em bancos que receberam migrações manuais parciais. O script usa `IF NOT EXISTS`/consultas a `pg_constraint` para poder ser repetido sem recriar restrições já corretas. Os índices de usuários também estão em `20261014_admin_user_registration.sql`; os checks de progresso, em `20261014_project_progress.sql`; e os checks de semestre/status, em `20261021_projects.sql`. Os arquivos desta pasta são aplicados em ordem cronológica por `npm run db:migrate`, que registra cada um em `sql_migrations`; não há etapa manual no Neon.

## 18. Orientadores, desativação e exclusão

- **Vários orientadores:** o projeto tem um orientador principal (`projects.advisor_email/name`) e
  orientadores adicionais (`projects.co_advisors`, jsonb de `{ email, name }`), até 5 no total
  (`MAX_PROJECT_ADVISORS`). Todos têm exatamente as mesmas permissões: editar o projeto, criar
  tarefas, verificar e ver o projeto em andamento. Use sempre `getProjectAdvisors`,
  `isProjectAdvisor` (`domain/enterprise/entities/project-advisors.ts`) e `isAdvisorOf`
  (`project-permissions.ts`); não compare com `project.advisor` diretamente.
- **Quem altera a lista:** o professor adiciona e remove orientadores adicionais, mas não pode se
  remover (devolve 400) nem trocar o principal. O administrador também troca o principal (o antigo
  sai da lista, a menos que seja mantido como adicional). Orientadores novos são revalidados como
  professores ativos; os já existentes mantêm o nome gravado.
- **Desativar:** somente o administrador (`SetProjectActivationUseCase`,
  `PATCH /api/projects/[id]/activation` com `{ active: boolean }`). `projects.active` e
  `deactivated_at`. Projeto desativado fica oculto para todos, inclusive orientadores e alunos; só o
  administrador o vê, com selo "Desativado" no card e aviso na página (`canViewProject`). Também não
  pode ser favoritado.
- **Excluir:** somente o administrador e somente com o projeto desativado
  (`DeleteProjectUseCase`, `DELETE /api/projects/[id]`, 409 se ativo). A exclusão apaga, em um único
  lote, revisões, tarefas, favoritos e o projeto; as verificações saem por `ON DELETE CASCADE`.
- **Tarefas por autor:** `GET /api/projects/[id]/progress` devolve `createdByName`,
  `lastEditedByName`, `lastEditedAt` e `canEdit` por tarefa, e `changedByName` nas revisões. O
  professor só edita as tarefas que ele mesmo criou (`canEditProgressTask`, 403 no `PATCH` caso
  contrário); o administrador edita qualquer uma, em qualquer projeto (inclusive concluído ou
  desativado). Tarefas criadas por um administrador (por exemplo,
  as iniciais de um projeto criado por ele) só o administrador edita. Desde a reunião de 09/11/2026
  só o orientador principal (`project.advisor`) e o administrador criam e editam tarefas
  (`canManageProgress`); orientadores adicionais (satélites) apenas acompanham o cronograma e não
  editam nem as tarefas que criaram antes da mudança. `createdByName` continua exibido em cada
  tarefa.
- **Quem vê o cronograma:** administrador e qualquer professor veem as tarefas e o histórico de
  todos os projetos ativos (`canViewProgress`); o administrador também vê os desativados. Aluno vê
  apenas o projeto da própria equipe, com **todas** as tarefas e todo o histórico dele, inclusive as
  atribuídas a outros integrantes (o status ele só muda nas do grupo e nas atribuídas a ele; veja a
  seção 26). A edição não mudou: `POST` e `PATCH` devolvem 403 para aluno e para professor que
  não é o orientador principal do projeto (`isPrincipalAdvisorOf`), e o histórico continua
  registrando quem alterou o quê (`changedByName`). O painel do professor (`DashboardPage`)
  continua considerando só os projetos em que ele é orientador principal.

## 19. Indicação de projetos

Na interface o termo é **"indicado"** (antes "verificado"): o professor orientador _indica_ o
projeto como referência. O código e o banco mantêm os nomes `verified`, `verification` e
`project_verifications`; só os textos exibidos mudaram.

- **Quando existe:** somente para projetos concluídos (`status = 'publicado'`) e ativos. Professores
  orientadores e administradores veem o botão "Indicar projeto" ao lado de "Editar projeto";
  em andamento, ele não aparece.
- **Fluxo:** o botão abre um modal com os critérios em checkbox (`VERIFICATION_CRITERIA` em
  `domain/enterprise/entities/project-verification.ts`: código-fonte, documentação, resultado final,
  arquitetura, testes e qualidade, interface e usabilidade, processo de desenvolvimento). É preciso
  marcar ao menos um (o modal usa React Hook Form + `projectVerificationSchema` de
  `presentation/projects/validation.ts`). `POST /api/projects/[id]/verification` chama
  `VerifyProjectUseCase`; o orientador pode atualizar a própria indicação. Projeto desativado devolve
  404 para professores e 409 para o administrador (é preciso reativá-lo antes).
- **Gravação atômica:** `DbProjectVerificationRepository.save` trava a linha do projeto
  (`SELECT … FOR UPDATE`), grava a indicação e recalcula `projects.verified` em SQL na mesma transação
  (o projeto é indicado quando existe uma indicação com `verifier_role = 'admin'` ou quando todos os
  e-mails de `advisor_email` e `co_advisors` têm uma indicação de professor). Assim,
  dois orientadores indicando ao mesmo tempo não deixam o selo desatualizado. Ao editar o projeto,
  `UpdateProjectUseCase` chama `refreshVerified` depois de limpar as indicações, que repete o mesmo
  cálculo sob trava (o selo também exige `status = 'publicado'`). A regra espelha
  `buildVerificationSummary`; ao mudá-la, atualize os dois.
- **Sem tag para projeto não indicado:** o selo verde "Indicado" só aparece quando o projeto é
  indicado; projetos não indicados simplesmente não exibem nenhum selo de indicação na página.
- **Quando o projeto é indicado:** quando **todos** os orientadores atuais indicaram ou quando a
  secretaria indicou (`summary.complete = advisorsComplete || secretariat.verified`,
  `buildVerificationSummary`). Então `projects.verified` vira `true`, o selo "Indicado" aparece e a
  página mostra "Este projeto é indicado em: …" com os critérios marcados por pelo menos um
  orientador, como tags clicáveis (os que não foram unânimes mostram "N/M"). Os critérios dos
  orientadores só aparecem quando todos indicaram (`advisorsComplete`).
- **Detalhe do critério (qualquer visitante):** clicar na tag abre um cartão com a descrição do
  critério (`statement`, o mesmo texto do modal de indicação) e os nomes dos orientadores que o
  indicaram. Fecha com a própria tag, o botão de fechar ou `Esc`. Não depende de banco: a descrição
  vem de `VERIFICATION_CRITERIA` e os nomes de `summary.advisors[].criteria`.
- **Remover a própria indicação:** quem já indicou (orientador ou administrador) vê o botão
  "Remover minha indicação" ao lado de "Atualizar indicação", com confirmação.
  `DELETE /api/projects/[id]/verification` chama `RemoveProjectVerificationUseCase`, que apaga só o
  registro de quem pediu, recalcula o resumo e atualiza `projects.verified` (o projeto deixa de ser
  indicado se faltar algum orientador). Responde 404 se a pessoa ainda não indicou e 403 para quem
  não é orientador nem administrador.
- **Orientadores e administradores** veem também a barra de progresso e quem já indicou ou falta
  (oculta quando a secretaria já indicou).
- **Secretaria (administrador):** `canVerifyProject` vale também para o administrador. A indicação é
  gravada com `verifier_role = 'admin'` e, sozinha, basta para o projeto ser indicado, sem depender
  dos orientadores. O administrador escolhe os critérios de cada projeto, atualiza e remove a própria
  indicação (botões "Indicar pela secretaria", "Atualizar indicação da secretaria" e "Remover
  indicação da secretaria"). Em vários administradores, os critérios se somam. Na página só aparece
  "indicado pela secretaria" com os critérios, **nunca o nome ou e-mail** de quem indicou: o
  `ProjectVerificationSummary` expõe apenas `secretariat { verified, verifiedAt, criteria }`, e a
  própria indicação do visitante chega à tela por `GetProjectVerificationUseCase.findViewerCriteria`
  (`viewerVerification`). Havendo as duas indicações (orientadores completos e secretaria), a página
  mostra os dois blocos. Com a secretaria tendo indicado, a lista "aguardando indicação" dos
  orientadores é ocultada, para não parecer que o professor deixou de indicar. A indicação da
  secretaria também conta nos critérios do Melhor PI (`awardCriteria`).
- **Consistência:** adicionar um orientador a um projeto indicado volta o projeto para não
  indicado; remover um orientador apaga a indicação dele e recalcula; voltar o projeto para
  "em andamento" apaga todas as indicações. A tabela é `project_verifications`
  (`20261027_project_advisors_verification.sql`), uma linha por projeto e verificador.
- **Vários orientadores na página do projeto:** com mais de um, aparecem como cartões em grade
  (nome completo, GitHub e LinkedIn); com um só, mantém a linha compacta.

## 20. Tecnologias, links e imagens

- **Tecnologias:** o campo continua aberto. `TechnologyPicker` sugere itens do catálogo
  (`domain/enterprise/entities/technology-catalog.ts`) enquanto a pessoa digita e mostra os mais
  usados. A padronização acontece no servidor (`normalizeTechnologyList`): o nome digitado ou um
  apelido conhecido vira o nome oficial ("nodejs" → "Node.js") e duplicadas são removidas, mesmo
  escritas de formas diferentes. Nomes fora do catálogo são mantidos como digitados. Itens com mais
  de 60 caracteres (`MAX_TAG_LENGTH`) são descartados e cada lista aceita até 20 (`MAX_TAGS`). Para incluir uma
  tecnologia no catálogo, adicione uma entrada em `TECHNOLOGY_CATALOG` (o teste impede apelidos
  ambíguos entre tecnologias).
- **Links:** lista totalmente personalizável em `publicDetails.externalLinks`
  (`{ label, url, icon }`, até 12, HTTPS). A pessoa adiciona modelos (`PROJECT_LINK_PRESETS`:
  repositório, site no ar, protótipo, documentação, vídeo etc.) ou um link personalizado com título,
  endereço e ícone. O ícone vem do catálogo `PROJECT_LINK_ICONS` (classes `fi-rr-*` que existem no
  CSS carregado); um ícone fora do catálogo é trocado por `fi-rr-link` no servidor. Links antigos sem
  ícone usam o ícone do título conhecido. Não há migração.
- **Documentos anexados:** a opção foi removida do cadastro, da edição, do modelo
  (`ProjectAttachment`) e da página do projeto.
- **Imagens (disco local do servidor):** limites em `PROJECT_IMAGE_LIMITS`
  (`domain/enterprise/entities/project-images.ts`): PNG, JPG ou WEBP, até 5 MB, até 3 imagens, maior
  lado de até 6000 px (sem lado mínimo, para aceitar capturas mobile estreitas); `validateProjectImage` é pura e testada. `ProjectImagesEditor` valida no
  navegador e envia cada arquivo com `uploadProjectImage` (`presentation/projects/project-image-upload.ts`)
  para `POST /api/projects/images` (`multipart/form-data`, campo `file`; só professor e
  administrador ativos). No servidor, `UploadProjectImageUseCase`
  (`application/projects/upload-project-image.ts`) lê o cabeçalho real do arquivo com
  `readImageHeader` (`image-header.ts`, sem dependência), exige que o conteúdo bata com o tipo
  declarado, repete `validateProjectImage` com as dimensões reais e grava em
  `projects/AAAA/MM/<uuid>.<ext>` pela porta `ProjectImageStorage`
  (`domain/enterprise/repositories/project-image-storage.ts`). `SharpProjectImageProcessor` (`infrastructure/storage/sharp-project-image-processor.ts`, porta `ProjectImageProcessor`) gera também `<base>-thumb.webp` (480 px) e `<base>-display.webp` (1200 px), sem ampliar, com qualidade 78; original e variações recebem nomes imutáveis porque o Caddy marca `/uploads/*` como `immutable` por um ano. A resposta é `{ url, sources, width, height }` (201), com `sources` em `{ url, width }`; erros:
  400 validação, 403 perfil, 413 arquivo grande, 503 sem armazenamento configurado, 502 falha ao processar ou gravar. Se alguma gravação falhar, os arquivos já enviados são removidos.
  O adaptador é `LocalProjectImageStorage` (`infrastructure/storage/`): grava em
  `<IMAGE_STORAGE_DIR>/<chave>` (arquivo temporário e `rename`, recusa chaves com `..`) e devolve
  `<IMAGE_PUBLIC_URL>/<chave>`; `makeProjectImageStorage()` é o único ponto que lê `IMAGE_STORAGE_DIR`
  e `IMAGE_PUBLIC_URL` (HTTPS). Em produção o `docker-compose.yml` define as duas (`/app/uploads` e
  `https://<domínio>/uploads`) e o volume `uploads` é montado no `app` (escrita) e no `caddy`
  (somente leitura), que serve `/uploads/*` com `Cache-Control` imutável de 1 ano. Sem elas o
  armazenamento fica desligado: as páginas `/projetos/novo` e `/projetos/[id]/editar` passam
  `imageUploadEnabled={isProjectImageStorageConfigured()}` e o editor mostra "Envio em breve".
  Depois de enviar, a pessoa escolhe a orientação de cada imagem (`suggestImageOrientation` sugere
  pela proporção). No mesmo cartão, a pessoa escolhe a **ordem** da imagem (1ª, 2ª, 3ª); escolher uma posição troca a imagem de lugar com a que estava nela (`swapImagePositions`). A ordem da lista vira `project_images.position`, e a 1ª é a capa dos cartões e a imagem usada pelo site da Fatec. A galeria da página do projeto continua agrupando por orientação: `ProjectImageGallery` exibe as horizontais em 16:9 e as verticais em moldura de
  celular 9:16. **Persistência:** cada imagem é uma linha de `project_images` (`db/schema.ts`,
  migrations `20261130_project_images.sql` e `20261215_project_image_variants.sql`): `id`,
  `project_id` (FK para `projects`, `ON DELETE CASCADE`), `url` (única), `thumb_url` (única,
  opcional), `display_url` (única, opcional), `width` e `height` (opcionais), `title`, `orientation`
  (`horizontal`|`vertical`), `position` (ordem na galeria, a partir de 0) e `created_at`. A primeira
  migration cria a tabela, copia as imagens que estavam no jsonb `projects.public_details.images` e
  remove essa chave do jsonb; a segunda acrescenta as colunas das variações e dimensões. O domínio
  continua expondo `publicDetails.images` (`{ title, url, orientation, sources?, width?, height? }`,
  com `sources` em `{ url, width }`). Quem faz a
  ponte é a infraestrutura (`infrastructure/projects/project-image-rows.ts`, com testes):
  `DbProjectRepository` lê `project_images` e anexa as imagens em `publicDetails`; uma falha nessa
  leitura não é ocultada, para que uma edição nunca salve a lista vazia por engano.
  `DbProjectCommandRepository` tira `images` do jsonb antes de gravar o projeto e, na mesma
  transação (`db.transaction`), apaga as linhas que saíram da lista e faz upsert das demais pela `url` (o upsert só
  atualiza a linha se ela for do mesmo projeto, então uma URL de outro projeto não é transferida).
  Sem `images` no registro, as linhas não são tocadas.
  **Segurança e limpeza:** `CreateProjectUseCase` e `UpdateProjectUseCase` recusam (400) URL de
  imagem (incluindo as variações) que não seja do armazenamento (`isOwnUrl`), exceto as que o projeto
  já tinha. `listProjectImageUrls` reúne original e variações, então a edição apaga do disco todas as
  URLs retiradas e a exclusão apaga todas as do projeto. Falha ao apagar só vai para o log. Imagem
  enviada num formulário que nunca foi salvo fica órfã no disco (limpeza futura por script).
  **Renderização:** `IMAGE_PUBLIC_URL` só existe em tempo de execução, então `images.remotePatterns`
  não é usado. Os componentes usam `loader={makeProjectImageLoader(image)}` com `sizes`, sem
  `unoptimized`: o loader escolhe a menor variação que atende à largura pedida e cai para a URL
  original quando não há variações, então imagens antigas continuam funcionando até o backfill.
  Capas (`ProjectCoverImage`), galeria (`ProjectImageGallery`) e prévias do formulário usam esse
  loader; o visualizador em tela cheia continua com a original para manter o zoom de até 5x. Só a
  primeira capa visível da home usa `loading="eager"` com `fetchPriority="high"`; as demais seguem
  lazy. `npm run db:backfill-images` (`src/db/backfill-project-images.ts`) gera as variações das
  imagens já cadastradas e preenche as colunas novas; pode ser repetido e não apaga originais. Em
  produção, rode `cd /opt/acervo && TAG=$(cat .current_tag) docker compose --profile migrate run
  --rm migrate npm run db:backfill-images` depois da migration; o serviço `migrate` monta o volume
  `uploads` para isso.
  Até 01/12/2026 as imagens ficavam no Cloudflare R2; na mudança para o servidor próprio só o banco
  foi migrado e `project_images` foi esvaziada.
- **Ícones:** `fi-rr-code`, `fi-rr-server` e `fi-rr-folder-check` não existem no CSS instalado. O
  código novo usa apenas ícones verificados no catálogo `rounded.css`.

## 21. Dashboards de professor e administrador

- **Onde ficam:** o cálculo é puro e testado em `application/dashboard/dashboard-metrics.ts`
  (`buildProfessorDashboardMetrics`, `buildAdminDashboardMetrics`, `summarizeTasks`); as consultas
  ao banco estão em `infrastructure/dashboard/dashboard-queries.ts` (tarefas de progresso,
  indicações do professor, pessoas ativas e cadastros por mês). `DashboardPage` junta as duas
  partes e entrega as métricas ao `RoleDashboard`; se a consulta falhar, o erro vai para o log e o
  bloco extra simplesmente não aparece. Os gráficos são SVG/CSS em `DashboardWidgets.tsx`, sem
  biblioteca externa.
- **Regras de tarefas:** uma tarefa está _atrasada_ quando não está concluída e o prazo
  (`due_date`) é anterior a hoje (data em `America/Sao_Paulo`); _vence em 7 dias_ quando o prazo é
  hoje ou nos 7 dias seguintes. A taxa de conclusão é concluídas ÷ total. Um projeto em andamento
  está _parado_ quando tem tarefas abertas e nenhuma foi alterada há 14 dias (`STALLED_AFTER_DAYS`),
  _sem tarefas_ quando não tem nenhuma, e _pronto para concluir_ quando todas estão concluídas.
- **Professor** (`ProfessorOverview`): cartões (projetos acompanhados, em andamento, concluídos,
  taxa de conclusão, tarefas em aberto, atrasadas, vencendo em 7 dias, projetos parados); lista de
  atrasadas e próximos prazos (14 dias); progresso por projeto em andamento, ordenado por
  urgência; gráficos de tarefas por situação, projetos por semestre e situação/indicação; carga por
  aluno (tarefas atribuídas a cada um); projetos concluídos que o professor ainda não indicou. Só
  entram projetos ativos em que ele é orientador ou coorientador (`related`).
  As tarefas, prazos, carga de alunos, progresso por projeto e os alertas de parado/sem tarefas consideram só os projetos em que ele é orientador principal
  (`advisorEmail` em `buildProfessorDashboardMetrics`; `DashboardPage` também só carrega tarefas
  desses projetos); projetos em que ele é adicional continuam nas contagens de projetos e na lista
  de indicação, sem tarefas.
- **Administrador:** os cartões agora contam apenas projetos **ativos** (desativados aparecem na
  nota do primeiro cartão e em "Pendências"); "Projetos Indicados" é proporcional aos concluídos.
  `AdminInsights` adiciona projetos por situação e por semestre, tarefas do sistema, projetos que
  precisam de atenção (atrasados, parados ou sem tarefas), pendências (concluídos sem indicação,
  em andamento sem tarefas, alunos e professores sem projeto, desativados), carga dos orientadores
  (tabela com colunas Em andamento, Concluídos e Atrasadas, linhas separadas por traço fino e barra
  proporcional ao orientador com mais projetos; vermelha com tarefas atrasadas)
  e usuários por perfil com novos cadastros dos últimos 6 meses (o mês de cada cadastro é calculado
  em `America/Sao_Paulo`, tanto na janela quanto no `to_char` da consulta).
- **Exportação em planilha (só administrador):** o botão "Exportar planilha" fica em "Base de Usuários e Permissões" (`AdminUsersSection`) e ao lado de "Cadastrar em massa" na seção de projetos do painel do administrador (`RoleDashboard`). Ele chama `GET /api/admin/users/export` ou `GET /api/admin/projects/export` (401 sem sessão, 403 para quem não é admin) e baixa `usuarios-acervo-AAAA-MM-DD.xlsx` / `projetos-acervo-AAAA-MM-DD.xlsx` sem trocar de tela (`ExportSpreadsheetButton`, `libs/download-export.ts`; erro aparece abaixo do botão). **O arquivo exportado é o próprio modelo do cadastro em massa preenchido:** `application/users/user-export.ts` e `application/projects/project-export.ts` abrem `public/modelo-cadastro-*-acervo.xlsx` (lido por `libs/spreadsheet-template.ts`) com `exceljs` e escrevem os dados nele, então cabeçalhos coloridos, notas, listas suspensas, abas Instruções e Listas, larguras e congelamento de painel vêm do modelo. Colunas que o modelo não tem são acrescentadas no fim, com o estilo de cabeçalho opcional (cinza) e nota: usuários ganham Situação (e Curso na aba Professores) e a aba Administradores (antes de Instruções, só se houver); projetos ganham Curso, Outros links, Ativo, Indicado e Melhor PI. Linhas extras e abas novas recebem o estilo do modelo, e as instruções ganham linhas explicando as colunas novas. Projetos desativados entram; imagens e tarefas não. As colunas extras são ignoradas na importação (exceto Curso e Perfil), então o arquivo pode ser reimportado (`export-roundtrip.test.ts`). **Cuidado ao editar os modelos:** o `exceljs` só lê notas se a parte de comentários estiver em `xl/comments1.xml` e o VML em `xl/drawings/vmlDrawing1.vml` com alvos relativos (`../comments1.xml`); se regerar o modelo (por exemplo com openpyxl), renomeie essas partes, senão a exportação falha. Limites de importação continuam valendo: 100 projetos e 500 usuários por envio.
- **Importação de usuários:** as listas de linhas inválidas, ignoradas e usuários criados usam
  `scrollbar-danger`, `scrollbar-warning` e `scrollbar-success` (`globals.css`), com a mesma cor do
  cartão. A lista de criados mostra nome, e-mail e perfil, nunca a senha temporária.
- **Dropdown de período letivo (ciclo):** na home (`FilterPanel`), no filtro de ciclo da lista de
  projetos do painel e na escolha de ciclo da seção Melhor PI, o `SelectDropdown` é `searchable` e
  lista só os 6 mais recentes (`RECENT_SEMESTER_LIMIT`, opção "Todos" fixa via `pinnedCount`),
  com a dica "Pesquise para ver os demais". A pesquisa percorre todos os ciclos existentes; um ciclo
  selecionado fora dos 6 continua visível na lista. `limitOptions` em `libs/limit-options.ts`.
- **Sombras:** a escala fica em `globals.css` (e é redefinida em `accessibility-tokens.css` para o
  tema escuro e o alto contraste): `--shadow-1` (`shadow-sm`: cards e botões), `--shadow-3`
  (`shadow-md`: card em destaque no hover) e `--shadow-2` (`shadow-lg`/`xl`/`2xl`: menus, listas
  suspensas e modais). Não usar `shadow-[...]` com valores soltos; escolher um degrau da escala.
- **Excluir usuário:** `DELETE /api/admin/users` (`{ id }`, só admin) apaga a conta definitivamente. Só vale para usuário já desativado (409 se ativo) e nunca para a própria conta (400). Quem criou projetos, tarefas, revisões ou escolhas de melhor PI não pode ser excluído por causa das chaves `RESTRICT`: a API devolve 409 e a conta deve continuar desativada. Sessões, contas de login, favoritos, notificações, indicações e o histórico do próprio usuário saem por cascata. Na lista de usuários do painel, a lixeira (com `ConfirmationDialog`) só aparece em linhas inativas; a reativação continua pelo botão ao lado.
- **Histórico de ações do usuário:** a tabela `user_audit_events` (migration
  `20261117_user_audit_events.sql`) guarda, para cada usuário, quem fez o quê e quando. O cadastro
  individual ou por planilha e a edição/ativação/desativação em `app/api/admin/users/route.ts`
  chamam `buildUserCreationAudit`/`buildUserUpdateAudit` (`application/users/user-audit.ts`, que
  compara antes e depois e monta resumo e detalhes) e gravam com `recordUserAuditEvent`; uma falha
  ao gravar o histórico é logada e não desfaz a ação. `GET /api/admin/users/[id]/history` (só
  admin) alimenta o `UserHistoryModal`, aberto pelo botão Histórico da lista de usuários.
  Ações anteriores à migration não têm histórico.
- **Padrão de modais (reunião de 09/11/2026):** `components/ui/dialog-styles.ts` concentra fundo,
  largura (`sm` 460, `md` 520, `lg` 680), cabeçalho com ícone, eyebrow, botão de fechar, rodapé e
  botões. `ConfirmationDialog`, `ProjectVerificationPanel`, `ProgressTaskDialog` e o modal de editar
  usuário usam esse conjunto; `Modal` (aviso centralizado) usa o mesmo fundo e botão de fechar.
  Tons: `danger` e `primary` usam ícone vermelho claro; `award` usa ícone ciano/verde-azulado (positivo,
  como o `Modal` de sucesso). O botão de confirmar é sempre o vermelho primário; no celular o rodapé
  empilha os botões. O ícone do `Modal` é um único círculo colorido por variante (sucesso, erro,
  aviso e prêmio), sem o halo externo que existia antes.
- **Organização em blocos (reunião de 09/11/2026):** `RoleDashboard` agrupa as seções em
  `DashboardBlock` (cabeçalho com ícone e descrição, âncora `#id`) e mostra `DashboardSectionNav`
  (atalhos horizontais) no topo. Admin: `acompanhamento` (indicadores, com os filtros), `graficos`,
  `gestao` (usuários e cursos), `melhor-pi` e `projetos` (projetos e favoritos); professor e aluno
  usam `acompanhamento`, `melhor-pi` (só orientador principal) e `projetos`. `DashboardGroupLabel`
  separa os painéis dentro de `AdminInsights` e `ProfessorOverview`. Os painéis, indicadores e
  filtros não mudaram; só o agrupamento.

## 22. Dropdowns dentro de modais

- `SelectDropdown` renderiza o menu em um portal no `body`. O `z-index` é aplicado por estilo
  inline: 100 por padrão e `2147483647` com `layer="modal"`, acima dos modais (`2147483646`, como
  `ProgressTaskDialog` e `ProjectVerificationPanel`). A classe Tailwind arbitrária com variável CSS
  (`z-[var(--z-modal-dropdown)]`) foi removida porque o menu ficava atrás do modal e as opções (por
  exemplo "Responsável pela entrega" e "Situação da entrega") não apareciam. Com `layer="auto"`
  (padrão), `updatePosition` usa `closest('[role="dialog"][aria-modal="true"]')` no gatilho e aplica
  `2147483647` quando há modal, então nenhum dropdown novo precisa pedir a camada (o seletor
  "Perfil" do modal de editar usuário ficava atrás por não passar `layer="modal"`).

## 23. Identidade visual (Centro Paula Souza / Fatec)

A interface segue o Manual de Identidade Visual do CPS (jan/2026) e o Guia de Estilo do site CPS.
Como o sistema já era orientado a tokens, a repaginação concentra-se em `src/app/globals.css`.

- **Cores:** `--primary` `#b20000` (vermelho CPS) e `--primary-hover` `#7e0000`; `--secondary`
  `#005c6d` (azul), `--secondary-hover` `#004854` e `--accent` `#00c1cf`. Neutros do guia:
  `#333333` (texto), `#666666` (texto secundário), `#dadada`/`#e6e6e6` (bordas) e `#f8f8f8`
  (fundo). As paletas `emerald`, `amber` e `rose` do Tailwind foram redefinidas em `@theme` com as
  cores de feedback do guia (concluído, andamento, cancelado), então as classes de status
  existentes seguem o padrão sem alteração.
- **Tipografia:** Roboto (corpo, via `font-sans`) e Roboto Slab (títulos `h1`–`h3` e `font-slab`),
  carregadas com `next/font/google` em `src/app/layout.tsx`.
- **Sombras:** `shadow-sm`/`shadow-md` usam `box-shadow-1` do guia e `shadow-lg` usa `box-shadow-2`.
- **Logos:** ficam em `public/brand/` (`fatec-itaquera-*`, `cps-*`; `cor` para fundo claro, `br`
  para fundo escuro) e já estão recortadas sem margem transparente. Usar sempre com `h-auto`/`w-auto`
  proporcional (nunca distorcer, sem sombra, contorno ou transparência) e altura mínima de 44px
  para o CPS. A Fatec fica à esquerda e o CPS à direita, como na régua de logotipos do manual.
- **Onde aparecem:** `Header` (faixa vermelha/azul, Fatec e CPS), `Footer` (fundo `#004854`, logos
  brancas), página `/login` (painel azul com logo branca e padrão `formas-contorno.svg`),
  `AuthCardHeader` e o `Hero` da home.
- **Uso:** o manual restringe os logos CPS/Fatec a servidores e unidades de ensino; alunos e
  terceiros precisam de autorização prévia da unidade.
- **E-mail:** `src/infrastructure/email/templates/brand.ts` espelha os mesmos tokens.


### Convite para definir a senha (reunião de 09/11/2026)

1. Ao cadastrar um usuário (individual ou em lote), `app/api/admin/users/route.ts` cria a conta com
   uma senha aleatória que ninguém conhece e envia ao usuário um e-mail de convite
   (`SendAccountInviteEmailUseCase` → porta `AccountInviteNotifier` → Resend; sem `RESEND_API_KEY`
   em desenvolvimento, `ConsoleAccountInviteNotifier` imprime o link no console; em produção sem
   configuração o envio falha). Nenhuma senha é enviada, exibida ou devolvida pela API.
2. O convite é um token de redefinição do better-auth (`reset-password:<token>`, criado com
   `internalAdapter.createVerificationValue`) com validade de 7 dias (`libs/account-invite.ts`),
   então `resetPassword` o aceita sem código extra. Se o envio falhar, a conta é desfeita (502 no
   cadastro individual; linha com erro no lote).
   `ResendAccountInviteNotifier` repete o envio até 3 vezes (espera de 1 s × tentativa) quando o
   Resend responde `rate_limit_exceeded`, para que importações em lote não percam linhas por limite
   de taxa; outros erros falham na hora.
3. O botão do e-mail (`template account-invite-email.tsx`, textos "Segurança da conta" e
   "Bem-vindo ao Acervo Acadêmico") abre `/definir-senha?token=...` direto, sem passar pelo login.
   A página valida o token no servidor e mostra o nome e o e-mail da conta; reutiliza
   `ResetPasswordFields` com a prop `invite` (título "Defina sua senha inicial"). Token inválido ou
   expirado mostra `InvalidInviteLink`, que leva a `/esqueci-senha`.
4. Em `/definir-senha` o `Header` entra em modo foco: logo sem link, sem Início/Como funciona/Painel
   e, se houver sessão, só o menu da conta com "Sair".

### Ajustes de cor e rolagem

- **Indicado:** o selo "Indicado" (cartão, página do projeto, contador da home, chips de filtro) usa
  fundo azul claro (`bg-accent-light`, token `--accent-light` `#d9f6f9`) com texto `secondary-hover`
  e ícone vermelho (`text-primary`). O painel "Projeto indicado" da página do projeto segue o mesmo
  esquema: cabeçalho azul claro com ícone vermelho em quadrado, critérios como tags retangulares e
  cartão de detalhe com borda esquerda vermelha.
- **Concluído:** projetos com `status = 'publicado'` que ainda não são indicados exibem a tag
  "Concluído" em vermelho (`bg-primary`, texto branco) no cartão e na página do projeto. Projetos
  indicados mostram o selo "Indicado" à esquerda e a tag "Concluído" à direita.
- **Rolagem:** `html` usa `scrollbar-gutter: auto`, então a faixa lateral só ocupa espaço quando a
  página realmente rola (inclusive no login).
- **Card do projeto:** o selo "PI Indicado" fica no canto superior esquerdo; no direito fica só a
  situação (Concluído em vermelho, Em andamento em dourado ou Desativado).
- **Cores dos dashboards (admin e professor):** cada cor tem um único significado, definido em
  `TONE_STYLES` (`DashboardWidgets.tsx`): `ongoing`/`warning` dourado = em andamento ou prazo
  próximo; `done` vermelho = concluído(a), igual à tag "Concluído"; `indicated` azul = concluído e
  indicado; `awaiting` coral = concluído sem indicação; `pending` cinza = pendente; `alert` preto =
  atrasado, parado ou conta inativa; `info` ciano = totais e dados neutros; `violet` = professores
  nos gráficos de usuários; `neutral` = administradores. Barras de progresso e listas têm legenda
  (`ToneLegend`) explicando a cor.
- **Filtros dos dashboards:** `DashboardFiltersBar` filtra por semestre, situação (em andamento,
  concluídos, concluídos e indicados) e projeto; o administrador também filtra por orientador. O
  servidor (`DashboardPage`) envia tarefas e dados brutos, e `RoleDashboard` recalcula os
  indicadores com `buildAdminDashboardMetrics`/`buildProfessorDashboardMetrics` sobre os projetos
  filtrados por `filterDashboardProjects` (`application/dashboard/dashboard-filters.ts`). Para o
  administrador, dados de usuários e "alunos/professores sem projeto" ignoram o filtro. Mudar
  semestre, situação ou orientador volta o filtro de projeto para "Todos".
- **Ícones:** o pacote `@flaticon/flaticon-uicons` (estilo regular rounded) não tem
  `fi-rr-folder-check`; os cards de concluídos usam `fi-rr-flag-checkered`. Antes de usar um ícone
  novo, confira se a classe existe em `rounded.css`.

## 24. Cursos gerenciáveis pelo administrador

- A tabela `courses` (`id`, `name`, `abbreviation`, `active`) define os cursos que podem ser
  escolhidos. `users.course` continua guardando o **nome** do curso (sem chave estrangeira), então
  renomear um curso atualiza os usuários vinculados na mesma transação.
- Migração: `src/db/migrations/20261102_courses.sql` (idempotente, aplicada por `npm run db:migrate`).
  Ela cria a tabela, semeia **Desenvolvimento de Software Multiplataforma (DSM)**, padroniza
  variantes antigas como `D.S.M.` e transforma qualquer outro valor existente em `users.course` em
  curso, para ninguém ficar sem vínculo.
- Regras puras em `src/application/courses/course-rules.ts` (comparação sem acento/pontuação,
  unicidade de nome e sigla, `resolveUserCourse`). Só cursos **ativos** podem ser atribuídos; manter
  o curso atual de um usuário é sempre permitido (curso desativado não bloqueia outras edições).
- API `GET/POST/PATCH/DELETE /api/admin/courses` (somente admin). Excluir exige zero usuários
  vinculados; caso contrário, desativar.
- `POST/PATCH /api/admin/users` e a importação de planilha validam o curso contra a tabela. Na
  planilha, a coluna **Curso** aceita nome, sigla ou `Nome (SIGLA)`; vazio usa o único curso ativo,
  se houver só um.
- UI: `AdminCoursesSection` (painel do admin, âncora `#cursos`) e dropdowns de curso em
  `UserRegistrationPage` e `AdminUsersSection`, alimentados por `useAdminCourses`. Mudanças na lista
  disparam o evento `admin-courses-changed` para as outras seções recarregarem.
- Exibição: o curso aparece como `SIGLA - Nome completo` (ex.: `DSM - Desenvolvimento de Software
  Multiplataforma`) no perfil, nos dropdowns e na lista de usuários; sem sigla, só o nome. O perfil
  recebe `courseAbbreviation` de `findCourseAbbreviation` (que não falha se a tabela não existir).
- RA do aluno: exatamente 13 caracteres (`src/application/users/registration-number.ts`), validado
  no cadastro, na importação e na edição. Na edição, RA antigo fora do padrão só é exigido se for
  alterado ou se o usuário passar a ser aluno.
- Matrícula do professor: no máximo 5 caracteres (`PROFESSOR_REGISTRATION_MAX_LENGTH`), com a mesma
  regra do aluno no cadastro, na importação e na edição (matrícula antiga só é exigida se for
  alterada ou se o usuário passar a ser professor). Os campos têm `maxLength={5}`.
- Nomes importados: `parseUserWorkbook` aplica `formatPersonName`
  (`src/application/users/person-name.ts`) a cada nome, porque a Fatec exporta tudo em caixa alta.
  Só a primeira letra de cada nome fica maiúscula; "de", "da", "do", "das", "dos", "e", "di", "du" e
  "del" ficam minúsculos fora da primeira palavra; hífen e apóstrofo reiniciam a capitalização
  (`Ana-Clara`, `D'Ávila`). O cadastro individual não altera o que o administrador digita.
- Projetos também guardam o curso (`projects.course`); veja a seção 30.

## 25. Cadastro de projetos em massa por planilha

- **Quem usa:** professor e administrador. O botão "Cadastrar em massa" fica ao lado de "Novo Projeto"
  na seção de projetos do painel e leva a `/projetos/importar` (`ProjectBulkImportPage`, mesmo
  desenho da tela de cadastro de usuários: área de arrastar arquivo, relatório com criados,
  ignorados e inválidos, `ConfirmationDialog` antes de enviar). Aluno é redirecionado ao painel.
- **Modelo:** `public/modelo-cadastro-projetos-acervo.xlsx` tem a aba **Projetos** (uma linha por
  projeto; cabeçalho vermelho = obrigatória, cinza = opcional; Ciclo em formato texto para o Excel
  não converter em data; colunas obrigatórias com fundo levemente avermelhado e bordas nas 100
  linhas), a aba **Instruções** e a aba **Listas** (nenhuma das duas é importada, pois não têm as
  colunas Título e Resumo). **Listas suspensas** nas células: Ciclo (2025/1 a 2029/2, aceita outro
  valor com aviso), Semestre ("1º semestre" a "6º semestre", só esses valores; a leitura extrai o
  número), Situação (só Em andamento ou Concluído), Tema (os temas sugeridos do formulário),
  Linguagens e Tecnologias e ferramentas (nomes de `TECHNOLOGY_CATALOG`). Em Ciclo, Tema, Linguagens
  e Tecnologias a validação é só um aviso, então dá para digitar outro valor; para mais de uma
  linguagem ou tecnologia, o usuário acrescenta as demais separadas por vírgula. Cada coluna com
  lista tem uma nota no cabeçalho e uma mensagem ao selecionar a célula. E-mails (orientadores,
  alunos, líder) e links continuam digitados, pois dependem de quem está cadastrado. O arquivo é
  binário: ao mudar os temas ou o catálogo de tecnologias, atualize também a aba **Listas** e as
  referências das listas na aba **Projetos**. Colunas: título, resumo, descrição detalhada, ciclo (ou período letivo), semestre, curso, tema, situação,
  orientador principal, orientadores adicionais, e-mails dos alunos, líder do grupo, linguagens,
  tecnologias e ferramentas e os links de repositório, site, protótipo e vídeo. **Imagens e tarefas
  não fazem parte da planilha.**
- **Leitura:** `application/projects/project-import.ts` (`parseProjectGrid` e
  `parseProjectWorkbook`) reconhece os cabeçalhos sem acento, caixa ou asterisco (os helpers
  compartilhados com a importação de usuários estão em `application/spreadsheet/sheet-cells.ts`),
  converte semestre (`3`, `3º semestre`), situação (em branco = em andamento; concluído = publicado),
  ciclo (`2026-2` vira `2026/2`) e listas separadas por vírgula, ponto e vírgula ou quebra de linha.
  Links sem `https://` recebem o prefixo. O limite é `MAX_PROJECT_IMPORT_ROWS` (100 projetos) e 5 MB
  por envio; o limite fica em `project-import-limits.ts` para a tela não carregar a biblioteca
  `xlsx` no navegador.
- **Criação:** `BulkCreateProjectsUseCase` consulta uma única vez os alunos e professores ativos do
  lote, valida cada linha e delega a gravação ao `CreateProjectUseCase`, então valem exatamente as
  mesmas regras do formulário. O professor é sempre o orientador principal (deixar a coluna em
  branco; informar outro e-mail é erro de linha). O administrador precisa informar o e-mail do
  orientador principal em cada linha. O líder precisa estar entre os alunos.
- **Duplicidade e erros (mesmo modelo da importação de usuários):** projeto com o mesmo título
  (sem acento, caixa ou espaços repetidos), ciclo e semestre de um já cadastrado, ou repetido na
  própria planilha, é **ignorado**. Linha com dado inválido (semestre, situação, pessoa inexistente
  ou inativa, validação do projeto) é **inválida** e traz o motivo; uma linha com problema nunca
  impede as demais. Não há transação do lote: cada projeto é gravado de forma independente.
- **API:** `POST /api/projects/bulk` (`multipart/form-data`, campo `file`) devolve
  `{ summary, created, skipped, errors }`.

## 26. Tarefas do projeto: status automático, indicadores e atualização pelos alunos

- **Status armazenado x exibido:** o banco guarda só `pending`, `in_progress` e `completed`.
  **Atrasada** não é um status gravado: é calculada na hora (`getTaskDisplayStatus`, em
  `application/projects/task-status.ts`, reaproveitando `isTaskOverdue` do dashboard) quando a
  tarefa não está concluída e o prazo é anterior a hoje no fuso de São Paulo (`todayInSaoPaulo`).
  Quem muda o prazo ou conclui a tarefa tira o aviso sem nenhuma edição manual de status.
  Significado: Pendente = ainda não iniciada; Em andamento = já iniciada; Concluída = entregue;
  Atrasada = prazo vencido sem conclusão. A legenda aparece na própria lista de tarefas.
- **Barra de andamento:** no topo de "Progresso do Projeto" (`ProjectProgressSection`), para qualquer
  perfil que veja o cronograma: "X de Y tarefas concluídas", percentual, barra segmentada
  (concluídas, atrasadas, em andamento, pendentes, sem contar nenhuma duas vezes), contadores por
  situação e quantas vencem em 7 dias (`buildTaskProgressBar`). Quando tudo está concluído e o
  projeto ainda está em andamento, o orientador principal e o administrador recebem o aviso para
  concluir o projeto na edição. A lista tem filtros Todas, Em aberto, Atrasadas e Concluídas, e cada
  item mostra "Atrasada há N dias", "Vence hoje", "Vence amanhã" ou "Vence em N dias" (até 7 dias).
- **Quem muda o status** (`canChangeTaskStatus`): administrador (qualquer tarefa de qualquer
  projeto), orientador principal (projeto ativo em andamento) e **aluno da equipe** (somente
  tarefas do grupo ou atribuídas a ele, em projeto ativo em andamento). Satélites e alunos de outra
  equipe não mudam. O detalhe da tarefa mostra a ação principal conforme o estado (Iniciar tarefa,
  Marcar como concluída, Reabrir tarefa) e a secundária (Voltar para pendente).
- **API:** `PATCH /api/projects/[id]/progress/[taskId]/status` (`{ status, changeNote? }`). Grava a
  mudança como revisão menor (`vX.Y+1`) com a observação automática "Status alterado de A para B.",
  atribuída a quem mudou. `GET /api/projects/[id]/progress` devolve `canChangeStatus` por tarefa.
  Criar e editar tarefas continua só com o orientador principal e o administrador (seção 17).
- **Cores da seção:** `ProjectProgressSection` usa a paleta `--color-tone-*` dos dashboards, não
  `amber`/`emerald`/`rose`. Concluída = `tone-done`, Em andamento = `tone-ongoing` (a 60% na barra e
  no marcador; selo branco com borda), Pendente = `tone-pending`, Atrasada = `tone-alert`.
  `tone-warning` aparece só no aviso de prazo próximo, sem fundo amarelo. A barra é `h-2`, trilho
  `tone-pending-soft`, segmentos arredondados com separação de 2px, e o percentual usa
  `tone-done-ink`. Ajustes de tema próprios da seção (alto contraste claro em tons de cinza e "Em
  andamento" mais claro no tema escuro) ficam no fim de `accessibility-tokens.css`, escopados em
  `#progresso`.

## 27. Atribuir a mesma tarefa a vários projetos

- **Onde:** aba "Tarefas em lote" do painel do professor e do administrador
  (`BulkTaskAssignmentSection`, bloco `tarefas-em-lote` em `RoleDashboard`, entre "Melhor PI" e
  "Projetos e favoritos"). O professor só vê o bloco se acompanha algum projeto.
- **Fluxo:** 1) escolher os projetos (checkbox por projeto, "Selecionar os listados", "Limpar
  seleção" e o atalho "Todos em andamento"); 2) preencher título, descrição e prazo opcional; o
  botão abre um `ConfirmationDialog` com a lista dos projetos e, ao final, um `Modal` e um relatório
  com os projetos atendidos e os ignorados (com o motivo). Sucesso limpa o formulário e atualiza os
  indicadores (`router.refresh()`).
- **O que o professor vê e filtra:** só os projetos ativos que acompanha (principal ou satélite),
  com filtros de busca, semestre, ciclo e função (todos que acompanho, sou principal, sou
  satélite). Projetos de satélite aparecem desabilitados com o motivo. **O administrador** vê todos
  os projetos ativos do sistema e filtra também por orientador principal e por situação
  (padrão: em andamento). A regra de seleção e de filtro está em
  `application/projects/bulk-task-selection.ts`.
- **Projetos repetidos na lista:** a lista do painel vem de `CompositeProjectRepository` (somente
  banco). `bulkTaskCandidates` passa por `dedupeProjects` (`application/projects/dedupe-projects.ts`,
  mantém a primeira entrada por id e por título normalizado + ciclo + semestre) e
  `POST /api/projects/bulk-tasks` usa a mesma fonte do painel e do acesso ao progresso, então todo
  projeto listado é atribuível.
- **Quem pode atribuir** (`AssignTaskToProjectsUseCase`, mesma regra de `canManageProgress`):
  orientador principal em projeto ativo e em andamento; administrador em qualquer projeto. A
  verificação é refeita no servidor para cada projeto: projeto ignorado nunca impede os demais e
  vem com o motivo ("Projeto concluído", "Projeto desativado", "Somente o orientador principal cria
  tarefas", "Você não é orientador deste projeto", "Projeto não encontrado").
- **O que é criado:** uma tarefa independente por projeto, para o grupo todo (sem aluno
  específico), pendente, com a próxima versão principal do projeto (`vN.0`) e a revisão "Tarefa
  criada em lote para vários projetos". Depois de criada, cada cópia é editada separadamente. Limite
  de 100 projetos por envio. As tarefas e revisões são gravadas em uma única transação
  (`DbProjectTaskRepository`), então o lote é atômico.
- **API:** `POST /api/projects/bulk-tasks` com `{ projectIds, title, description, dueDate? }` devolve
  `{ summary, created, skipped }`. A validação de título (3 a 160), descrição (5 a 5.000) e data
  (`AAAA-MM-DD` real) fica em `application/projects/task-fields.ts`. O formulário usa React Hook Form + `bulkTaskSchema`
  (`presentation/projects/validation.ts`, `mode: 'onTouched'`) com as mesmas regras; a confirmação
  revalida antes de enviar.

## 28. Notificações no sistema

- **Escopo:** só notificações dentro da plataforma (sem e-mail), para **alunos e professores**. O
  administrador não recebe notificações: avisar tudo de todos os projetos seria ruído, e ele já tem
  o painel com indicadores. `GET /api/notifications` devolve lista vazia para ele e a interface não
  mostra o sino.
- **Tabela `notifications`** (`src/db/migrations/20261120_notifications.sql`, espelhada em
  `db/schema.ts`): uma linha por destinatário (`user_id`, `type`, `title`, `message`, `project_id`,
  `task_id`, `read_at`, `created_at`), `ON DELETE CASCADE` com o usuário, índice por usuário e data
  e índice parcial das não lidas. Tipos: `task_created`, `task_updated`, `task_status_changed`
  (`domain/enterprise/entities/notification.ts`).
- **Regras puras** (`application/notifications/task-notifications.ts`, com testes):
  `resolveTaskNotificationRecipients` e `buildTaskNotificationContent`. Nunca avisa quem fez a ação.
  Tarefa criada ou editada avisa o aluno responsável (ou toda a equipe, se for do grupo) e os
  orientadores do projeto. Mudança de status por **aluno** avisa só os orientadores; por
  **professor** avisa só os alunos; por **administrador** avisa alunos e orientadores.
  `presentation/notifications/relative-time.ts` formata "há 5 min" e o rótulo de quantidade para a
  interface.
- **Gravação:** `infrastructure/notifications/notify-task-event.ts` resolve e-mails para contas
  ativas (nunca administrador) e grava com `DbNotificationRepository`. Falha ao notificar só vai
  para o log e **nunca** desfaz a operação da tarefa.
- **Onde dispara:** `POST /api/projects/[id]/progress` (criada), `PATCH .../[taskId]` (editada),
  `PATCH .../[taskId]/status` (status), `AssignTaskToProjectsUseCase` (lote, uma por projeto) e
  `CreateProjectUseCase` (tarefas iniciais do cadastro pelo formulário; a importação em massa de
  projetos não tem tarefas e não passa notificador). Os casos de uso recebem o notificador pela porta
  opcional `TaskEventNotifier` (`domain/enterprise/repositories/task-event-notifier.ts`, junto com os
  tipos do evento), implementada por `DbTaskEventNotifier`.
- **API:** `GET /api/notifications` (lista as 30 mais recentes e `unreadCount`; `?resumo=1` devolve
  só a contagem, usada no recarregamento periódico) e `PATCH /api/notifications` com `{ all: true }`
  ou `{ ids: [...] }` (1 a 100) para marcar como lidas e `DELETE /api/notifications` para apagar
  todas (botão "Limpar notificações", com `ConfirmationDialog`). Sempre `Cache-Control: no-store` e só atua
  nas notificações do próprio usuário da sessão.
- **Interface** (`components/NotificationCenter.tsx`, dentro do `Header`, para aluno e professor;
  oculto para administrador e na tela de primeiro acesso): sino com contador (`99+` no máximo) e
  `aria-label` com a quantidade; painel com as 30 mais recentes (não lidas com fundo claro e selo
  "Nova", tempo relativo), "Marcar todas como lidas" e clique que marca como lida e abre
  `/projetos/[id]#progresso` (a seção de tarefas tem `id="progresso"`). No celular o painel ocupa a
  largura da tela. Ao entrar, se houver notificações não lidas, aparece um aviso ("Você tem N novas
  notificações", com "Ver notificações", fecha sozinho em 9 s) **uma vez por sessão do navegador**
  (`libs/notification-announcement.ts`, chave por usuário no `sessionStorage`, limpa ao sair). A
  contagem é atualizada a cada 60 s com a aba visível; se aumentar, mostra o aviso "Você recebeu uma
  nova notificação". O aviso usa `role="status"` e as cores e sombras do sistema.

## 29. Tela 404 personalizada

- `src/app/not-found.tsx` substitui a página padrão do Next para qualquer rota inexistente e para os
  `notFound()` das páginas de projeto (projeto que não existe ou que a conta não pode ver). Ela
  renderiza dentro do layout (cabeçalho, rodapé e acessibilidade), usa o cartão e os botões do
  sistema e oferece "Voltar ao acervo" (`/`) e "Ir para o meu painel" (`/painel`, que redireciona
  conforme o perfil ou leva ao login). O número 404 é decorativo (`aria-hidden`); o título da
  página é o `h1`.

## 30. Correções da reunião de 26/11/2026

- **Sem dados mocados:** `mock-projects.ts` e `mock-project-repository.ts` foram removidos. `CompositeProjectRepository` apenas delega ao `DbProjectRepository`; a página do projeto não consulta mais mocks para decidir permissões. Projetos reais vivem só na tabela `projects`.
- **Nomenclatura:** o período do ano (ex.: 2026/2) chama-se sempre **período letivo** na interface (home, painel, Melhor PI, cadastro, importação). No código continua `cycle`. **Semestre** é a etapa do curso (1º a 6º). A planilha de importação aceita as colunas "Ciclo", "Ciclo letivo" ou "Período letivo".
- **Curso do projeto:** `projects.course` guarda o nome do curso (migration `20261126_project_course.sql`, que preenche projetos antigos com DSM). `resolveProjectCourse` (`application/courses/course-rules.ts`) valida: só curso ativo, ou manter o atual na edição; com um único curso ativo ele é usado quando o campo vem vazio; com vários, a escolha é obrigatória. `POST /api/projects`, `PATCH /api/projects/[id]` e `POST /api/projects/bulk` passam a lista de `listCourses()` aos casos de uso. O formulário mostra um dropdown quando há mais de um curso ativo e um campo somente leitura quando há um só. A planilha tem a coluna "Curso" (nome, sigla ou `Nome (SIGLA)`), que pode ficar vazia só quando há um único curso ativo. Limitação: `semester_awards` continua único por período letivo e semestre, sem separar por curso.
- **Filtro da home:** o grupo "Semestre" lista 1º a 6º. O filtro "Curso" só aparece quando há mais de um curso ativo (`courses` vem de `listCourses()` na página inicial); o chip e a remoção usam o id `course`.
- **Paginação dos painéis:** "Projetos Cadastrados"/"Seus Projetos" e "Favoritos" paginam com o componente `Pagination`: 4 por página abaixo de 640px e 8 a partir dele (`PROJECTS_PAGE_SIZE`, `libs/usePageSize.ts`). Mudar qualquer filtro volta à página 1.
- **Dropdown de curso no mobile:** grids de formulários com `SelectDropdown` usam `grid-cols-1 sm:grid-cols-2` e filhos com `min-w-0`; o botão do dropdown e o corpo dos modais cortam o excesso de largura.

## Atualização da tela depois de salvar

- Toda ação no cliente que grava dados chama `router.refresh()` depois do sucesso, mesmo que o componente já recarregue a própria lista pela API. As etiquetas ("Indicado", "Melhor PI", situação, desativado), os indicadores dos painéis e as outras páginas guardadas pelo Next (Cache Components preserva as rotas visitadas com Activity) vêm do servidor e ficam velhos sem isso. Vale para indicação, melhor PI, ativação, edição de projeto, tarefas, usuários, cursos, importações e perfil.
- A seção "Melhor PI" da página do projeto é recriada quando mudam as indicações ou a ativação (`key` em `ProjectPublicView`), porque ela busca os dados pela API.
- O cabeçalho lê o nome pela sessão do cliente, então salvar o perfil também chama `refetch` de `authClient.useSession()`.
- A indicação só mostra a etiqueta quando todos os orientadores do projeto indicaram (seção 19).

## Acessibilidade (branch `feat/acessibilidade`)

- **Preferências globais**: `src/presentation/accessibility/` guarda tipos, validação e atributos (`preferences.ts`), o `AccessibilityProvider` (`accessibility-context.tsx`, `useSyncExternalStore` sobre `localStorage`, chave `acervo:a11y:v1`) e o script que aplica os atributos antes da hidratação (`no-flash-script.ts`, carregado com `next/script` `beforeInteractive` no `layout.tsx`). O `<html>` usa `suppressHydrationWarning` e já nasce com os atributos padrão. Qualquer mudança nos atributos deve ser feita nos dois lugares; `preferences.test.ts` compara o script com `preferencesToAttributes`.
- **Atributos em `<html>`**: `data-a11y-text` (100–200), `data-a11y-theme` (light|dark), `data-a11y-contrast` (normal|high), `data-a11y-colors` (default|achromatomaly|achromatopsia|deuteranomaly|deuteranopia|protanomaly|protanopia|tritanomaly|tritanopia, mesmos modos do site da Fatec), `data-a11y-underline`, `data-a11y-motion`, `data-a11y-focus`.
- **Estilos**: `src/app/accessibility.css` (texto, sublinhado, foco, movimento, links de atalho) e `src/app/accessibility-tokens.css` (gerado a partir das classes de cor realmente usadas em `src/`: tema escuro e daltonismo trocam fundo, texto e borda por papel, nunca as rampas inteiras, para que preenchimentos sólidos como `bg-emerald-600 text-white` não fiquem com a mesma cor do texto; modos de daltonismo definem apenas variáveis `--cb-*` e `--color-tone-*`). Ao usar uma nova combinação de classe de cor, regenere ou acrescente a regra correspondente nesse arquivo. O tamanho do texto escala via `font-size` do `<html>`, por isso fontes fixas em px foram convertidas para rem; evite `text-[Npx]`. `--color-white` não é sobrescrita: apenas as classes `bg-white` e variantes são remapeadas para `--surface` no tema escuro. O alto contraste escuro usa regras `!important` por prefixo de classe (`bg-*`, `text-*`), com links ciano e botões amarelos.
- **Daltonismo**: paletas trocam as rampas de sucesso (emerald), erro (rose/red) e atenção (amber) e os tons `done`, `alert` e `warning`. Nenhum estado pode depender só de cor; mantenha ícone ou texto junto de badges e indicadores.
- **Painel**: `components/accessibility/AccessibilityPanel.tsx` (botão flutuante de 48px no canto inferior direito, card no desktop; no celular, bottom sheet com fundo preto atrás e fechamento ao tocar fora; Escape fecha e devolve o foco). `SkipLinks.tsx` oferece atalhos para conteúdo, menu e busca (`#busca-projetos`).
- **VLibras**: `components/accessibility/VLibras.tsx` renderiza a marcação oficial e carrega `https://vlibras.gov.br/app/vlibras-plugin.js` uma vez (`next/script`, guarda `window.__acervoVLibrasStarted`), inicializando com `new window.VLibras.Widget('https://vlibras.gov.br/app')`. É independente do painel.
- **Diálogos**: usar `useRestoreFocus` (`src/libs/useRestoreFocus.ts`) para devolver o foco ao elemento de origem; manter Escape e prender Tab.
- **Formulários**: erros de campo usam `id="<campo>-error"` com `aria-describedby`; `Required` anuncia "(obrigatório)".
- **Dropdowns**: `SelectDropdown` aceita `searchable` (campo de pesquisa sem acento e sem diferenciar maiúsculas, `searchPlaceholder`, `emptyMessage`). Use em toda seleção de pessoa (professor, aluno, responsável). O seletor de modo de cores do painel também usa `SelectDropdown`; o painel ignora cliques dentro de `[role="listbox"]` ao decidir se fecha.
- **Daltonismo e marca**: os modos também trocam `--primary`, `--secondary` e `--accent` (e variantes) para o sistema inteiro, não só os tons dos dashboards; no escuro, `text-primary` e `text-secondary` usam `--cb-primary-text` e `--cb-secondary-text`.
- **Scrollbars**: `globals.css` define barras finas na cor primária para todos os elementos (exceções: `.modal-scrollbar` e `.scrollbar-success|warning|danger`) e esconde a barra principal da página em telas até 767px.
- **Responsividade do `SelectDropdown` e rolagem horizontal no mobile**: o rótulo do gatilho usa
  `w-0 flex-1 truncate` quando `width="full"` e a raiz tem `min-w-0 max-w-full`, então um nome longo
  (ex.: "Desenvolvimento de Software Multiplataforma") é cortado com reticências em vez de esticar a
  coluna do grid e alargar a página. As opções do menu quebram linha. Contêineres com rolagem
  horizontal (atalhos de `DashboardSectionNav`, tabelas de `AdminInsights` e da matriz de permissões)
  usam `.scrollbar-x-spaced`, que só define `scrollbar-width: thin`, `scrollbar-color` (primária) e um
  espaço inferior (`--scroll-x-gap`). Não use `::-webkit-scrollbar` nesses contêineres: estilizar a
  barra desliga a barra nativa, que no celular aparece ao rolar e some em seguida, e pode exibir
  setas. No desktop a barra ocupa espaço próprio e o espaço inferior é de 2px; em telas de toque
  (`hover: none` e `pointer: coarse`) a barra flutua sobre o conteúdo, então o espaço sobe para 8px
  para ela não cobrir os itens. Ajuste esse valor em `globals.css`.
- **Menu da conta no desktop e no modo foco**: `Header.tsx` mantém o dropdown ancorado no desktop (a
  partir de `sm`). No modo foco (`/definir-senha`) o menu da conta continua sendo um bottom sheet
  próprio em telas menores, renderizado via portal no `document.body` para escapar de
  `overflow: clip`; o painel prende o foco, fecha com Escape/toque fora e bloqueia a rolagem de
  fundo.
- **Navegação no mobile (menu hambúrguer)**: abaixo de `sm` o `Header` não tem mais a segunda linha
  de links. O botão de menu (`MobileNavMenu.tsx`) fica ao lado do logo do CPS e abre uma gaveta pela
  direita, via portal, com Início, Como Funciona e Painel (com o item atual marcado por
  `aria-current`), e no rodapé da gaveta os dados da conta com "Acessar perfil" e "Sair da conta",
  ou o botão "Entrar" para visitantes. A gaveta prende o foco, fecha com Escape, toque fora, troca de
  rota ou ao ampliar a tela para `sm`, bloqueia a rolagem de fundo e devolve o foco ao botão
  (`useRestoreFocus`). O fallback de carregamento no `app/layout.tsx` acompanha a altura de 64px do
  cabeçalho mobile.
- **Listagem administrativa**: `AdminUsersSection.tsx` mostra cartões com ações acessíveis em telas menores e preserva a tabela com rolagem horizontal a partir do breakpoint `sm`. O e-mail quebra linha (`wrap-anywhere`) quando faltaria espaço, para a coluna Ações continuar visível a partir de 1024px.
- **Paginação em telas estreitas**: `Pagination` usa container query; com menos de `21rem` de largura os textos "Anterior" e "Próxima" ficam só para leitores de tela (restam as setas).
- **Altura do menu do `SelectDropdown`**: o `maxHeight` é o espaço que sobra até a borda da janela; ao abrir para cima, o menu é ancorado por `bottom`, sem cobrir o gatilho.
- **Campos em telas de toque**: `globals.css` fixa `font-size: 1rem` em `input`, `textarea` e `select` quando `(hover: none) and (pointer: coarse)`. Abaixo de 16px o Safari do iPhone amplia a página ao focar o campo e não volta sozinho. Não use `maximum-scale` no viewport para isso, pois bloqueia o zoom do usuário.
- **Textos sem espaço**: títulos de projeto, resumos de auditoria e afins usam `break-words` para não estourar o cartão.
- **Capa dos cartões de projeto**: quando o projeto tem imagens, a primeira da galeria (`publicDetails.images[0]`) é a capa no `ProjectCard` (home) e na miniatura do `DashboardProjectCard` (painéis e favoritos), via `ProjectCoverImage`. Horizontal preenche a capa (`object-cover`, ancorada no topo); vertical aparece inteira numa moldura de celular 9:16. Sem imagem, continuam o ícone com o tema (home) e a prévia ilustrativa (painel). Na home o cartão se divide em três partes: a imagem em 16:9, sem filtro (`plain`) e sem nada por cima; uma faixa de etiquetas em uma só linha, sem empilhar, com peso por relevância: "Melhor PI" maior (duas linhas, com o semestre do curso e o período letivo, ex.: "1º sem - 2027/1"; a página do projeto usa "Melhor PI do 1º semestre - 2027/1") à esquerda, "PI Indicado" em contorno claro no meio (ou à esquerda, sem o prêmio) e a situação sempre à direita ("Concluído" em vermelho, "Em andamento" em amarelo claro, "Desativado" em cinza claro). Quando o projeto tem "Melhor PI" e "PI Indicado" ao mesmo tempo, a faixa vira uma grade de três colunas (`auto 1fr auto`): "Melhor PI" à esquerda, "PI Indicado" centralizado no espaço que sobra e a situação à direita; com só uma das duas, o "PI Indicado" continua à esquerda. Em faixas estreitas os ícones das etiquetas menores somem e o espaçamento diminui para as três caberem; e o conteúdo (semestre, período letivo, título, resumo, orientadores e tecnologias). Não ponha etiquetas sobre a imagem: a equipe testou com filtro e recusou. Na miniatura do painel a imagem leva o filtro uniforme `overlay-image`.
- **Camada de filtro (padrão único)**: toda camada escura sobre conteúdo usa a cor da tela de carregamento do login (`--overlay-rgb`, `#020617`), definida em `globals.css` com três intensidades: `overlay-image` (0,32, sobre a miniatura do painel e no destaque das imagens da galeria), `overlay-backdrop` (0,72, atrás de modais, menus, gavetas e do carregamento; `overlay-backdrop-mobile` só abaixo de 640px) e `overlay-viewer` (0,95, visualizador de imagens). Não use `bg-slate-950/*`, `bg-black/*` ou `rgba` soltos para isso: crie a camada com essas classes. Elas não começam com `bg-` de propósito, para o alto contraste escuro não as tornar opacas.
- **Visualizador de imagens**: na página do projeto, clicar em uma imagem de `ProjectImageGallery` abre `ProjectImageViewer` (tela cheia, em portal), na mesma ordem exibida (horizontais, depois verticais). O cursor sobre a imagem é o `pointer`. Zoom de 1x a 5x pela rolagem do mouse, pela pinça ou pelas teclas `+` e `-`; com zoom é possível arrastar, sem tirar a imagem da área, e as setas e o contador somem. Com mais de uma imagem há setas laterais (a partir de 768px) ou botões na barra inferior (celular), setas do teclado e arraste lateral no toque, sempre em ciclo. Fecha pelo botão, por `Esc` ou pelo voltar do navegador (a abertura acrescenta uma entrada no histórico), devolvendo o foco à miniatura. Os cálculos de zoom, limite e arraste são puros, em `presentation/projects/image-viewer.ts`, com testes.
- **Contadores da home**: o `Hero` de `ProjectsExplorer` mostra três contadores no mesmo padrão: "PIs no acervo", "Indicados" (azul claro) e "Melhores PIs" (`bg-secondary`, texto branco e troféu, as cores da etiqueta Melhor PI), este último com a contagem de projetos com `bestOfSemester`. No celular os três dividem a largura e os rótulos quebram em duas linhas.
- **Busca da home**: filtra a cada tecla (`SearchBar` é controlado pelo filtro, sem rascunho); o botão "Buscar" só fecha o teclado do celular. Um termo só com espaços não cria etiqueta de busca.
- **Filtros do catálogo**: tecnologias selecionadas usam o fundo `bg-primary` e texto branco, seguindo a mesma cor ativa dos demais filtros.
- **Camadas sobre os botões flutuantes (celular, abaixo de 640px)**: com rolagem de fundo travada (`body` com `overflow: hidden`, usado por modais, gavetas e folhas) o botão do VLibras é escondido (`accessibility.css`), e o botão de acessibilidade fica invisível enquanto o próprio painel está aberto, para não cobrir o conteúdo. A gaveta de notificações vive dentro do `Header`, então o cabeçalho sobe de camada (`has-[[data-notification-drawer]]`) enquanto ela está aberta.
- **Aviso de favorito**: a partir de 640px fica acima do botão; abaixo disso é fixo e centralizado perto do rodapé, para nunca sair da tela qualquer que seja a posição do botão.
- **Título no cabeçalho**: "Acervo Acadêmico" ao lado do logo da Fatec aparece a partir de 1024px; entre 768px e 1023px o menu não deixa espaço e o texto quebrava para fora da barra.
- **Arrastar para fechar**: `useSwipeToClose` (`src/libs/useSwipeToClose.ts`) fecha as folhas inferiores no celular. Dentro da área rolável (`scrollRef`) o gesto só começa quando ela está no topo; no cabeçalho e no rodapé da folha vale sempre.

## Tela "Como funciona" (`/como-funciona`)

- `app/como-funciona/page.tsx` lê a sessão e entrega o papel a `components/how-it-works/HowItWorksPage.tsx`. Visitante vê só a aba "Sobre o acervo"; aluno, professor e administrador também veem os guias dos perfis que lhes cabem (aluno vê o seu; professor, aluno e professor; administrador, os três).
- O texto fica em `how-it-works-content.ts`: `ROLE_GUIDES` (permissões, fluxo e limites por perfil), `PERMISSION_MATRIX` (tabela "Quem pode o quê", com `yes`, `partial` e `no`, sempre com texto além do ícone; só o administrador a vê na página) e `ACCESSIBILITY_FEATURES`. Ao mudar uma regra de permissão no código, atualize os três.
- Fonte de verdade das regras: `application/projects/project-permissions.ts`, não os textos antigos das seções 18 e 19 deste arquivo. Hoje: só professor orientador indica PI (o administrador não indica); desativar e reativar é do orientador principal e do administrador; excluir é só do administrador e só com o projeto desativado; o administrador edita todas as informações de qualquer projeto (dados, equipe, tecnologias, links, imagens e orientadores, inclusive o principal) e gerencia as tarefas de qualquer projeto, mas não indica; aluno vê todas as tarefas do projeto da sua equipe e atualiza o status das do grupo e das atribuídas a ele (não cria nem edita); só o orientador principal cria e edita tarefas (apenas as que criou); satélites só acompanham.
- O envio de imagens depende do armazenamento configurado (veja a seção 20); sem ele o formulário mostra "Envio em breve".

## Segurança (branch `chore/seguranca-login-microsoft`)

- **Next.js 16.4.6.** A versão 16.4.0 tinha vulnerabilidade conhecida. `package.json` fixa `16.4.6`; depois de qualquer alteração de versão rode `npm install` para o `package-lock.json` acompanhar.
- **Login Microsoft só para contas cadastradas.** Ver a seção 10. O tenant padrão é `organizations`; `MICROSOFT_TENANT_ID` vazio também resulta em `organizations` (`src/libs/microsoft-tenant.ts`; antes um valor vazio caía em `common`, que aceita contas pessoais). Em produção, informe o Tenant ID da Fatec: o e-mail do token do Entra não é verificado pela Microsoft e, com a vinculação automática de contas (`trustedProviders: ['microsoft']`), um tenant aberto permite que outra organização declare o e-mail de um usuário cadastrado. Com tenant aberto em produção o servidor registra um aviso no log.
- **Cabeçalhos HTTP** (`next.config.ts`): `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` e uma CSP enxuta (`frame-ancestors 'none'`, `base-uri`, `object-src`, `form-action`). A CSP não restringe `script-src` de propósito: o VLibras e os scripts inline do Next precisariam de nonce e de testes visuais antes.
- **Origem das escritas na API** (`src/proxy.ts` + `src/libs/request-origin.ts`): `POST/PUT/PATCH/DELETE` em `/api/*` (exceto `/api/auth/*`, protegida pelo better-auth) com `Origin` diferente do host respondem 403. `GET` e o CORS aberto de `/api/projects/recommended` não mudam.
- **Duração da sessão** (`session` em `src/libs/auth.ts`): a sessão dura 24 horas contadas a partir do login (`SESSION_MAX_AGE_SECONDS`) e depois a pessoa precisa entrar de novo. `updateAge` é igual a `expiresIn` de propósito: o padrão do better-auth (7 dias com renovação a cada uso) fazia a sessão ser estendida enquanto a pessoa usasse o sistema e nunca expirar. Sessões já existentes continuam valendo até o `expires_at` gravado, que pode ser de até 7 dias. Para mudar o prazo, altere só a constante.
- **Limite de tentativas** (`rateLimit.customRules` em `src/libs/auth.ts`): login por e-mail 10/min, pedido de redefinição 5/5 min, redefinição 10/5 min, por IP. O better-auth só aplica o limite em produção e, por padrão, guarda os contadores na memória de cada instância (na Vercel o limite vale por instância). Para um limite global será preciso `storage: 'database'` com a tabela de rate limit e uma migration SQL.

## Deploy (DigitalOcean + Docker + GitHub Actions)

- **Onde roda:** droplet `64.225.123.114` (Ubuntu 24.04, 25 GB de disco), em `/opt/acervo`, com Docker Compose (`deploy/docker-compose.yml`): `db` (`postgres:17-alpine`, volume `pg-data`, sem porta publicada), `app` (imagem `ghcr.io/estagio-dsm20262/pi-repository:sha-<commit>`, saída `standalone` do Next, usuário `node`, sistema de arquivos somente leitura, sem capabilities, porta 3000 só na rede interna, volume `uploads` em `/app/uploads`) e `caddy` (portas 80/443, HTTPS automático com Let's Encrypt, `deploy/Caddyfile`; serve `/uploads/*` direto do volume e repassa o resto ao `app`). Tudo roda no mesmo servidor: banco, aplicação e imagens. Até 01/12/2026 o app rodava em `143.110.194.162`, com banco no Neon e imagens no Cloudflare R2; esse servidor continua no ar em paralelo, sem receber deploys, e o que for gravado nele depois da cópia final (01/12/2026) não está no servidor novo.
- **Banco:** o código usa `drizzle-orm/node-postgres` com um `Pool` (`src/db/index.ts`); operações atômicas usam `db.transaction` (o `db.batch` era exclusivo do driver HTTP do Neon). `DATABASE_URL` no servidor aponta para `postgresql://<usuário>:<senha>@db:5432/<banco>`, com `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` no mesmo `.env`. Em desenvolvimento qualquer Postgres serve (local ou Neon com `sslmode=require`).
- **Backfill de imagens:** a migration `20261215_project_image_variants.sql` só cria as colunas. Depois do deploy, rode `cd /opt/acervo && TAG=$(cat .current_tag) docker compose --profile migrate run --rm migrate npm run db:backfill-images` para gerar as variações WebP das imagens antigas. O serviço `migrate` passou a montar o volume `uploads` em `/app/uploads` e a receber `IMAGE_STORAGE_DIR`/`IMAGE_PUBLIC_URL`; o comando é idempotente e pode ser repetido. As telas usam a URL original enquanto a linha não tem variações, então o backfill não bloqueia o deploy.
- **Domínio:** enquanto não houver domínio próprio, usa-se `64-225-123-114.sslip.io` (DNS público que aponta para o IP). Para trocar: crie o registro A, altere `APP_DOMAIN` e `BETTER_AUTH_URL` em `/opt/acervo/.env`, atualize a variável `APP_DOMAIN` do ambiente `production` no GitHub e a URI de redirecionamento da Microsoft (`https://<domínio>/api/auth/callback/microsoft`), e rode o deploy de novo. As URLs das imagens já gravadas em `project_images` contêm o domínio: ao trocá-lo, atualize `url`, `thumb_url` e `display_url` com `replace('https://<antigo>/', 'https://<novo>/')`.
- **Pipeline** (`.github/workflows/pipeline.yml`): em PR roda lint, testes e o build das imagens (sem publicar). Em `main`, publica as imagens `sha-<commit>` (app) e `sha-<commit>-migrate` (migrações) no GHCR e o job `deploy` (ambiente `production`, um deploy por vez) copia os arquivos de `deploy/` por SSH e executa `deploy.sh`, que baixa as imagens, sobe o `db`, roda `npm run db:migrate` (se falhar, o deploy para e a versão atual continua no ar), sobe os contêineres esperando o healthcheck e faz um teste em `https://<domínio>/login`.
- **Segredos:** nenhum segredo fica no repositório (que é público), nas imagens ou nos logs. As variáveis da aplicação ficam em `/opt/acervo/.env` no servidor (dono `deploy`, modo 600): `APP_DOMAIN`, `DATABASE_URL`, `POSTGRES_*`, `BETTER_AUTH_*`, `MICROSOFT_*`, `RESEND_API_KEY` e `EMAIL_FROM`. O build usa um `DATABASE_URL` fictício. No GitHub, como segredos e variáveis do repositório (não do ambiente `production`, que só controla a fila de deploy), ficam `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` (chave exclusiva de deploy) e `DEPLOY_KNOWN_HOSTS` (chave do host fixada) e a variável `APP_DOMAIN`. Os segredos `R2_*` e as variáveis `R2_BUCKET`/`R2_PUBLIC_URL` não são mais usados e podem ser apagados quando o servidor antigo for desligado. O servidor baixa as imagens com o `GITHUB_TOKEN` temporário do job (enviado por stdin e removido com `docker logout` ao final).
- **Servidor:** `ufw` liberando 22/80/443, `fail2ban`, atualizações automáticas de segurança e swap de 2 GB. O login do `root` por senha continua ativo por decisão da equipe; o usuário `deploy` (grupo `docker`, só chave) é o único usado pela pipeline.
- **Backup:** `deploy/backup.sh` (copiado a cada deploy) roda todo dia às 03:00 UTC (00:00 em Brasília) pelo crontab do `deploy` (`0 3 * * * /opt/acervo/backup.sh >> /opt/acervo/backups/backup.log 2>&1`). Gera `/opt/acervo/backups/db-AAAAMMDD-HHMM.dump` (`pg_dump -Fc`) e `uploads-AAAAMMDD-HHMM.tar.gz` (volume `acervo_uploads`), apaga os de mais de 14 dias (`KEEP_DAYS`) e registra o uso do disco em `/opt/acervo/backups/backup.log`. Os backups ficam no próprio servidor; copie-os para fora periodicamente. Restaurar o banco: `docker compose stop app && docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < backups/db-<data>.dump && docker compose start app`. Restaurar as imagens: `docker run --rm -i -v acervo_uploads:/data alpine:3 tar -xzf - -C /data < backups/uploads-<data>.tar.gz`.
- **Rollback:** `ssh deploy@<host> /opt/acervo/deploy.sh <tag-anterior>` (a tag anterior fica em `/opt/acervo/.previous_tag`), ou reexecute o workflow em um commit anterior. As migrações SQL são idempotentes e não são desfeitas no rollback.
- **Logs:** `cd /opt/acervo && docker compose logs -f app` (rotação de 10 MB × 5 arquivos).
