# Intranet Corporativa

Portal interno de suporte e informação da empresa. O sistema reúne ferramentas
de consulta para as unidades e uma área administrativa para gerenciar conteúdo,
usuários e dados operacionais.

## Funcionalidades

- Consulta de ramais e endereços de e-mail por unidade; a área administrativa
  permite importar e exportar esses dados.
- Publicação de notícias e recados, com solicitações, categorias e auditoria.
- Agenda de eventos e consulta ao histórico de alterações.
- Administração de usuários, unidades e atribuição de papéis e permissões.
- Guias de suporte para balanças, impressoras térmicas, leitores, Windows e
  sistemas TanureSoft, além de uma página de links úteis.
- Autenticação por e-mail e senha na área administrativa.

## Tecnologias

- Next.js 16 com App Router, React 19 e TypeScript.
- PostgreSQL com Prisma ORM 6.
- Better Auth para autenticação.
- Tailwind CSS e componentes Radix UI.
- Docker Compose para execução e deploy no servidor.

## Requisitos

- Node.js 22 ou compatível com a versão usada pelo Dockerfile.
- npm (o repositório inclui `package-lock.json`).
- PostgreSQL acessível pela aplicação.
- Docker e Docker Compose, caso vá executar ou publicar com containers.

## Executar localmente

1. Instale as dependências:

   ```bash
   npm ci
   ```

2. Crie um arquivo `.env` na raiz e configure as variáveis necessárias:

   | Variável | Finalidade |
   | --- | --- |
   | `DATABASE_URL` | URL de conexão com o PostgreSQL, no formato `postgresql://usuario:senha@host:5432/banco`. |
   | `BETTER_AUTH_SECRET` | Segredo forte e exclusivo usado pelo Better Auth. |
   | `BETTER_AUTH_URL` | URL base da aplicação, por exemplo `http://localhost:3000`. |
   | `NEXT_PUBLIC_APP_URL` | URL pública da aplicação usada na configuração do build. |
   | `NEXT_PUBLIC_API_URL` | URL da API de autenticação; localmente, use `http://localhost:3000/admin/api/auth`. |
   | `MEDIA_STORAGE_DIR` | Diretório para uploads. É opcional; por padrão, os arquivos ficam em `storage/uploads`. |

   O arquivo `.example.env` pode ser consultado como referência. Não reutilize
   valores de exemplo em produção nem versione o `.env`.

3. Gere o cliente Prisma e aplique as migrations no banco de desenvolvimento:

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

   O Prisma pode solicitar um nome para a migration quando houver alterações
   no schema. Para um banco que já tenha migrations versionadas, consulte
   primeiro `npm run db:status`.

4. Inicie o servidor:

   ```bash
   npm run dev
   ```

   Acesse [http://localhost:3000](http://localhost:3000). A rota inicial
   encaminha para o dashboard; a área de autenticação administrativa fica em
   `/admin`.

## Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento na porta 3000. |
| `npm run build` | Gera o build de produção do Next.js. |
| `npm run start` | Inicia o build de produção na porta 5050. |
| `npm run db:generate` | Gera o cliente Prisma. |
| `npm run db:migrate` | Cria/aplica migrations em desenvolvimento (`prisma migrate dev`). |
| `npm run db:status` | Mostra o estado das migrations. |
| `npm run db:deploy` | Aplica migrations já versionadas (`prisma migrate deploy`). |
| `npm run db:studio` | Abre o Prisma Studio. |
| `npm run db:check:docker` | Verifica migrations e diferenças entre o schema e o banco usando Docker. |
| `npm run db:deploy:docker` | Aplica migrations no banco usando Docker. |

## Banco de dados e migrations

O PostgreSQL pode ser executado fora do Docker. Configure `DATABASE_URL` para
um endereço acessível a partir do processo da aplicação. Dentro de um
container, `localhost` aponta para o próprio container; se o banco estiver no
mesmo host Docker, use `host.docker.internal` (o Compose configura o mapeamento
necessário para Linux). Para um banco em outro servidor, use o hostname ou IP
desse servidor e confirme que a porta está liberada e que o PostgreSQL aceita
conexões do host Docker.

Para criar uma migration durante o desenvolvimento, altere
`prisma/schema.prisma` e execute:

```bash
npm run db:migrate -- --name nome_da_mudanca
```

Revise e versione os arquivos criados em `prisma/migrations`. Antes de aplicar
migrations em produção:

1. Faça backup do banco.
2. Confirme a `DATABASE_URL` e revise as migrations.
3. Atualize a imagem e recrie o serviço da aplicação:

   ```bash
   docker compose -p intranet-corporativa pull app
   docker compose -p intranet-corporativa up -d --force-recreate app
   ```

O serviço `app` depende da conclusão bem-sucedida do serviço `migrate`, que
executa `prisma migrate deploy` antes de iniciar a aplicação. Se a migration
falhar, consulte os logs:

```bash
docker compose -p intranet-corporativa logs migrate
```

`npm run db:check:docker` executa verificações sem alterar o banco.
`npm run db:deploy:docker` altera o banco e deve ser usado somente após revisar
as migrations e confirmar a conexão. **Não execute `prisma migrate reset` em
produção.**

## Execução com Docker Compose

O `compose.yml` publica a aplicação na porta 5050 do host e mantém o PostgreSQL
externo aos containers. Configure as variáveis do `.env` antes de iniciar:

```bash
docker compose up -d --build
```

A aplicação fica disponível em `http://localhost:5050`. O Compose também
configura o serviço de backup do PostgreSQL; ele depende das variáveis
`PGHOST`, `PGPORT`, `POSTGRES_DB`, `POSTGRES_USER` e `POSTGRES_PASSWORD`.
Os uploads devem permanecer em armazenamento persistente: no Compose, o
diretório `./uploads` do host é montado no caminho definido por
`MEDIA_STORAGE_DIR` (por padrão, `/app/storage/uploads`).

## Estrutura do projeto

```text
src/
  app/          páginas, layouts e rotas da aplicação e da API
  components/   componentes de interface reutilizáveis
  lib/          autenticação, permissões, Prisma e utilitários
  types/        tipos compartilhados
prisma/
  schema.prisma modelo do banco de dados
  migrations/   migrations versionadas
scripts/        scripts auxiliares de administração
public/         arquivos estáticos
```

As páginas e rotas seguem o App Router do Next.js. A API administrativa está
organizada em `src/app/admin/api`; páginas públicas e guias ficam em rotas como
`/ramais`, `/emails`, `/noticias`, `/recados` e `/agenda`.
