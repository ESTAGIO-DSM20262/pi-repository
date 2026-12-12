<div align="center">

<img src="public/brand/fatec-itaquera-cor.png" alt="Fatec Itaquera" height="64" />
&nbsp;&nbsp;&nbsp;&nbsp;
<img src="public/brand/cps-cor.png" alt="Centro Paula Souza" height="64" />

# Acervo Acadêmico Fatec

**O lar dos Projetos Integradores da Fatec Itaquera.**
Cadastre, acompanhe, indique e divulgue os PIs do curso em um só lugar.

[![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Drizzle](https://img.shields.io/badge/Drizzle_ORM-C5F74F?logo=drizzle&logoColor=black)](https://orm.drizzle.team)
[![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev)
[![Biome](https://img.shields.io/badge/lint-Biome-60A5FA?logo=biome&logoColor=white)](https://biomejs.dev)

[Funcionalidades](#funcionalidades) ·
[Arquitetura](#arquitetura) ·
[Como executar](#como-executar) ·
[API pública](#-api-pública-melhor-pi) ·
[Deploy](#deploy) ·
[Integrantes](#integrantes)

</div>

---

## Sobre

O **Acervo Acadêmico** centraliza os Projetos Integradores (PIs) do curso de
Desenvolvimento de Software Multiplataforma da Fatec Itaquera. Visitantes exploram o acervo;
alunos acompanham as tarefas do próprio grupo; professores orientam, indicam e escolhem o
**Melhor PI** de cada período letivo e semestre, disponibilizado por uma API pública para o
site da Fatec Itaquera.

A interface segue o Manual de Identidade Visual do Centro Paula Souza e foi pensada para ser
acessível: tema escuro, alto contraste, modos para daltonismo, ajuste de texto e VLibras.

## Funcionalidades

<table>
<tr>
<td width="50%" valign="top">

### Acervo público
- Busca, filtros (período letivo, semestre, curso, tema, tecnologia, orientador) e ordenação
- Página de cada projeto com equipe, tecnologias, links e galeria com zoom
- Selos **Indicado** e **Melhor PI do semestre**
- Favoritos para quem está conectado

### Aluno
- Vê todas as tarefas e o histórico do projeto da sua equipe
- Atualiza o status das tarefas do grupo e das atribuídas a ele
- Notificações dentro da plataforma

</td>
<td width="50%" valign="top">

### Professor
- Cadastra projetos (formulário ou planilha `.xlsx`)
- Envia até 3 imagens por projeto, define a orientação, a legenda e a ordem (a 1ª é a capa)
- Como orientador, indica projetos por critérios (o selo **Indicado** aparece quando todos os
  orientadores indicam)
- Como orientador principal, cria tarefas (inclusive a mesma para vários projetos) e escolhe o
  Melhor PI
- Notificações dentro da plataforma
- Painel com prazos, atrasos, projetos parados e carga dos alunos

### Administrador
- Gerencia usuários (individual ou por planilha), cursos e projetos
- Ativa, desativa e exclui projetos
- Indica projetos concluídos como **secretaria**, escolhendo os critérios; aparece só "indicado pela
  secretaria", sem o nome de quem indicou, e basta para o selo **Indicado**. Os critérios também
  contam na sugestão do Melhor PI
- Painel com indicadores do sistema e histórico de ações dos usuários

</td>
</tr>
</table>

**Contas e acesso**

- Não há autocadastro: as contas são criadas pelo administrador e recebem um **convite por
  e-mail** para definir a senha.
- Login com **e-mail e senha** ou com **Microsoft (Entra ID)**, este apenas para contas já
  cadastradas.
- O papel (`student`, `professor` ou `admin`) fica no banco e nunca é deduzido do e-mail.
- Redefinição de senha por e-mail ([Resend](https://resend.com)), com link válido por 1 hora.

## Arquitetura

O núcleo segue **DDD + Clean Architecture**: as dependências apontam sempre para dentro e as
camadas internas não conhecem React, Next.js, better-auth, Drizzle nem Zod. Falhas esperadas
são devolvidas como `Either`, em vez de exceções.

```mermaid
flowchart LR
    subgraph Externas
      APP["app / components<br/><sub>rotas e UI</sub>"]
      PRES["presentation<br/><sub>contexto React, Zod</sub>"]
      INFRA["infrastructure<br/><sub>better-auth, Drizzle, Resend</sub>"]
    end
    subgraph Núcleo
      APPL["application<br/><sub>casos de uso</sub>"]
      DOM["domain<br/><sub>entidades e portas</sub>"]
      CORE["core<br/><sub>Either, Entity</sub>"]
    end
    APP --> PRES --> APPL
    APP --> INFRA --> APPL
    APPL --> DOM --> CORE
```

```
src/
├─ core/            blocos agnósticos (Either, Entity, ValueObject, UseCase)
├─ domain/          entidades, value objects, erros e portas
├─ application/     casos de uso (auth, projetos, cursos, usuários, dashboard…)
├─ infrastructure/  adaptadores: better-auth, Drizzle, Resend, imagens em disco, e-mails
├─ presentation/    contexto de auth, validação de formulários, acessibilidade
├─ components/      componentes visuais
├─ app/             rotas do App Router e route handlers da API
├─ db/              schema Drizzle, migrações SQL e seed
└─ test/            repositórios in-memory usados nos testes
```

> A documentação completa de regras, fluxos e decisões fica em [`AGENTS.md`](AGENTS.md).

### Stack

| Camada | Tecnologias |
| --- | --- |
| Front-end | Next.js 16 (App Router, React Compiler, Cache Components), React 19, Tailwind CSS 4 |
| Formulários | React Hook Form + Zod |
| Autenticação | [better-auth](https://www.better-auth.com/) (e-mail/senha e Microsoft Entra ID) |
| Banco de dados | PostgreSQL 17 + Drizzle ORM |
| Imagens | Disco do servidor, entregues pelo Caddy |
| E-mail | Resend + React Email |
| Qualidade | Vitest, Biome, Husky, lint-staged e Commitlint |
| Infra | Docker, Caddy, GitHub Actions e DigitalOcean |

## Como executar

### Pré-requisitos

- **Node.js 20.9+** (a imagem de produção usa Node 24) e npm
- Um banco **PostgreSQL**: um contêiner local ou um serviço hospedado

### 1. Instale e configure

```bash
git clone https://github.com/ESTAGIO-DSM20262/pi-repository.git
cd pi-repository
npm install
cp .env.example .env
```

Use o arquivo `.env` (não `.env.local`): os scripts do banco carregam só o `.env`.

### 2. Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | :---: | --- |
| `DATABASE_URL` | Sim | String de conexão do Postgres (serviços hospedados costumam exigir `?sslmode=require`) |
| `BETTER_AUTH_SECRET` | Sim | Segredo da sessão. Gere com `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Sim | URL base da aplicação, ex.: `http://localhost:3000` |
| `RESEND_API_KEY` | Produção | Chave do Resend. Sem ela, em desenvolvimento, os links saem no console |
| `EMAIL_FROM` | Produção | Remetente de um domínio verificado, ex.: `Acervo Acadêmico <no-reply@seu-dominio>` |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | Não | Liga o login com Microsoft |
| `MICROSOFT_TENANT_ID` | Não | Padrão `organizations`. **Em produção, use o Tenant ID da Fatec** |
| `IMAGE_STORAGE_DIR` / `IMAGE_PUBLIC_URL` | Produção | Pasta das imagens e URL HTTPS que aponta para ela. Sem as duas, o envio fica desligado |

<details>
<summary><b>Banco local com Docker</b></summary>

```bash
docker run -d --name pi-postgres \
  -e POSTGRES_USER=pi -e POSTGRES_PASSWORD=pi -e POSTGRES_DB=pi \
  -p 5432:5432 postgres:17
```

`DATABASE_URL=postgresql://pi:pi@localhost:5432/pi`

</details>

<details>
<summary><b>Login com Microsoft (Entra ID)</b></summary>

1. Registre o redirecionamento `{BETTER_AUTH_URL}/api/auth/callback/microsoft`.
2. Conceda as permissões delegadas `openid`, `profile`, `email`, `offline_access` e `User.Read`.
3. O login só entra em contas já cadastradas; quem não tem cadastro vê o aviso para procurar a
   secretaria. Quando o token não traz `email`, o UPN (`preferred_username`) é usado.

</details>

### 3. Prepare o banco e rode

```bash
npm run db:migrate   # migrações do Drizzle + scripts SQL de src/db/migrations/
npm run db:seed      # contas de desenvolvimento
npm run dev          # http://localhost:3000
```

`db:migrate` aplica primeiro as migrações de `drizzle/` e depois os scripts SQL de
`src/db/migrations/`, em ordem de nome. Cada script fica registrado em `sql_migrations`, roda
uma única vez e é idempotente, então nada precisa ser executado à mão no banco.

### Comandos

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm run start` | Build e servidor de produção |
| `npm run lint` / `npm run lint:fix` | Verifica / corrige com o Biome |
| `npm test` / `npm run test:watch` | Testes com Vitest |
| `npm run db:migrate` | Aplica todas as migrações pendentes |
| `npm run db:migrate:sql` | Aplica só os scripts SQL pendentes |
| `npm run db:seed` | Cria as contas de desenvolvimento |
| `npm run db:generate` | Gera migrações a partir do schema (revise o diff!) |
| `npm run db:studio` | Abre o Drizzle Studio |
| `npm run email:dev` | Pré-visualiza os e-mails em `http://localhost:3001` |

## Qualidade e convenções

- **Testes** ficam ao lado do código (`*.test.ts`) e usam repositórios in-memory de
  `src/test/repositories/`.
- **Commits** seguem o [Conventional Commits](https://www.conventionalcommits.org)
  (`feat: …`, `fix: …`), validados pelo Commitlint; o pre-commit roda o Biome.
- **Estilo:** 2 espaços, 100 colunas, aspas simples, sem ponto e vírgula, imports com `@/`,
  apenas exports nomeados e **sem comentários no código**: as explicações ficam no
  [`AGENTS.md`](AGENTS.md).

## 🏆 API pública: Melhor PI

`GET /api/projects/recommended` lista os vencedores do **Melhor PI** de cada período letivo e
semestre, do mais recente para o mais antigo. Ela alimenta a página *Projetos Integradores*
do site da Fatec Itaquera, feita em um plugin de WordPress que não está neste repositório.

- Sem autenticação, com CORS aberto (`Access-Control-Allow-Origin: *`) e `OPTIONS` respondendo 204.
- Cache: `public, max-age=120, s-maxage=300, stale-while-revalidate=600`. Erros usam `no-store`.
- Só projetos ativos. E-mails e IDs de usuário nunca são expostos.

<details>
<summary><b>Campos e exemplo de resposta</b></summary>

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | `string` | Identificador do projeto |
| `title` / `summary` | `string` | Título e resumo |
| `cycle` | `string` | Período letivo, ex.: `2026/2` |
| `semester` | `number` | Semestre do curso (1 a 6) |
| `advisorName` | `string` | Orientador principal |
| `languages` / `stack` | `string[]` | Linguagens e tecnologias |
| `theme` | `string` | Tema do projeto |
| `status` | `string` | Sempre `publicado` |
| `selectedAt` | `string` | Data ISO da escolha |
| `images` | `object[]` | Imagens na ordem escolhida (`title`, `url`, `orientation`); a primeira é a capa |
| `projectUrl` | `string` | Página do projeto, montada com a origem da requisição |

```json
[
  {
    "id": "c69a7c21-34c8-4d1c-88b6-6c44956cdada",
    "title": "SALA - Sistema de Agendamento de Laboratórios",
    "summary": "Plataforma web para agendamento de laboratórios acadêmicos.",
    "cycle": "2026/1",
    "semester": 6,
    "advisorName": "Prof. Dr. Carlos Oliveira",
    "languages": ["TypeScript"],
    "stack": ["React", "Node.js", "PostgreSQL"],
    "theme": "Gestão de laboratórios",
    "status": "publicado",
    "selectedAt": "2026-07-15T10:30:00.000Z",
    "images": [
      {
        "title": "Tela de agendamento",
        "url": "https://seu-dominio/uploads/projects/2026/07/imagem.png",
        "orientation": "horizontal"
      }
    ],
    "projectUrl": "https://seu-dominio/projetos/c69a7c21-34c8-4d1c-88b6-6c44956cdada"
  }
]
```

</details>

## Deploy

A produção roda em um droplet da **DigitalOcean** com Docker Compose (`deploy/`): aplicação
(saída `standalone` do Next.js), **PostgreSQL** e **Caddy**, que cuida do HTTPS automático e
entrega as imagens enviadas. Banco, aplicação e imagens ficam no mesmo servidor.

```mermaid
flowchart LR
    PR["Pull request"] -->|lint, testes, build| CI["GitHub Actions"]
    MAIN["Push na main"] --> CI
    CI -->|imagens sha-commit| GHCR["GHCR"]
    GHCR --> DEPLOY["deploy.sh no servidor"]
    DEPLOY -->|1. npm run db:migrate| DB[("PostgreSQL")]
    DEPLOY -->|2. sobe app + Caddy| APP["Acervo em HTTPS"]
```

- Em todo PR, a pipeline roda lint, testes e o build das imagens.
- Na `main`, publica as imagens no GHCR e executa `deploy.sh`, que **aplica as migrações antes
  de trocar a versão**. Se a migração falhar, a versão atual continua no ar.
- Os segredos ficam só no `.env` do servidor; o repositório e as imagens não guardam nenhum.
- Um backup diário do banco e das imagens roda no próprio servidor (`deploy/backup.sh`).
- Rollback: `ssh deploy@<host> /opt/acervo/deploy.sh <tag-anterior>`.

Os detalhes (domínio, segredos do GitHub, logs e servidor) estão na seção *Deploy* do
[`AGENTS.md`](AGENTS.md).

## Integrantes

<table>
<tr>
<td align="center"><a href="https://github.com/AlvaroSena"><img src="https://github.com/AlvaroSena.png" width="80" alt="" /><br /><sub><b>Alvaro Barbosa Sena</b></sub></a></td>
<td align="center"><a href="https://github.com/Ianesamanda"><img src="https://github.com/Ianesamanda.png" width="80" alt="" /><br /><sub><b>Amanda Ianes da Fonseca</b></sub></a></td>
<td align="center"><a href="https://github.com/deletrr"><img src="https://github.com/deletrr.png" width="80" alt="" /><br /><sub><b>Danilo da Silva Paulino</b></sub></a></td>
</tr>
<tr>
<td align="center"><a href="https://github.com/FelipeRCod"><img src="https://github.com/FelipeRCod.png" width="80" alt="" /><br /><sub><b>Felipe Rocha de Oliveira</b></sub></a></td>
<td align="center"><a href="https://github.com/GustavoJoia"><img src="https://github.com/GustavoJoia.png" width="80" alt="" /><br /><sub><b>Gustavo de Souza Costa Joia</b></sub></a></td>
<td align="center"><a href="https://github.com/Lucas-Retanero"><img src="https://github.com/Lucas-Retanero.png" width="80" alt="" /><br /><sub><b>Lucas Retanero A. R. de Oliveira</b></sub></a></td>
</tr>
</table>

<div align="center">
<sub>Projeto Integrador · Desenvolvimento de Software Multiplataforma · Fatec Itaquera · Centro Paula Souza</sub>
</div>
