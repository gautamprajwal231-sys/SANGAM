# Trihub — AI Workspace & Project Tracker

Trihub keeps the projects you create across GitHub, Lovable, Bolt, and other AI development tools in one private workspace. It remembers which Gmail identity and AI tools were used for each project, records work sessions, and gives you a **Continue where you left off** summary.

This ZIP contains a React/Vite frontend, a Node.js + TypeScript + Express API, a PostgreSQL/Prisma database schema and migration, and Supabase Auth integration.

## What is included

- **Real authentication:** email/password sign-up and sign-in, email verification, password reset, password change, optional Google sign-in, and Supabase-managed sessions.
- **Multiple Gmail identities:** add several addresses, label them, and associate multiple addresses with one project. These are workspace labels; Trihub does not store Gmail passwords or read inboxes.
- **Projects:** create, edit, delete, search, filter, and track projects with status, category, repository, deployment, documentation, tags, and multiple linked accounts and tools.
- **GitHub import:** connect with GitHub OAuth and import up to 100 repositories per sync using the GitHub API. The OAuth token is passed to the API for that sync and is not stored in Trihub's application tables.
- **Lovable and Bolt tracking:** add a project manually or import its GitHub repository. Repositories are classified as Lovable/Bolt when repository metadata identifies the builder.
- **Natural-language search:** searches project names, descriptions, repository URLs, tools, and linked Gmail identities. It recognizes platform and date phrases such as `hijo Lovable ma banako`, `Bolt projects`, and `GitHub ma kun project banako` (date matching uses Asia/Kathmandu).
- **Work sessions:** record what you did, what is complete, blockers, decisions, links, and your next task.
- **Smart resume:** see the latest email identity, AI tool, completed work, remaining work, problems, and next step for a project.
- **Dashboard and usage:** live counts from PostgreSQL, activity history, sessions, and optional manually recorded AI credits/costs.
- **API docs:** Swagger UI at `/api/docs`.
- **Security:** Supabase JWT verification on protected API routes, per-user ownership filters, Zod validation, rate limiting, CORS allow-list, Helmet headers, structured logs with credential redaction, parameterized Prisma queries, and PostgreSQL RLS enabled with no direct client access policies.

## Important integration limits

GitHub repository import uses GitHub's supported REST API. Lovable and Bolt do not have a configured integration in this project that can read private workspace project lists directly. For those platforms, either add the project record in Trihub or sync the project to GitHub; Trihub will use repository metadata to classify it when the metadata indicates Lovable or Bolt. Do not assume every imported repository can be attributed automatically.

Gmail addresses added to a project are labels only. Adding an address does not verify mailbox ownership or give Trihub inbox access. The email used to sign in is separately verified by Supabase Auth. **Never enter your Gmail password in Trihub.**

Credit usage is manual unless a provider adds a supported integration later. No credit synchronization is claimed.

## 1. Requirements

- Node.js 20 or later
- npm 10 or later
- A Supabase project (for authentication)
- A PostgreSQL database (Supabase's PostgreSQL database can be used)

## 2. Install the app

Unzip the project, open a terminal in the project folder, then run:

```bash
npm install
```

Create your local environment file:

```bash
cp .env.example .env
```

On Windows PowerShell you can use:

```powershell
Copy-Item .env.example .env
```

## 3. Configure Supabase Auth

1. Create a new project at [Supabase](https://supabase.com/).
2. Open **Project Settings → API** and copy the Project URL and anon/public key.
3. Open **Authentication → URL Configuration**. For local development set the Site URL to `http://localhost:5173`. Add your production URL to the redirect allow-list before publishing.
4. Open **Authentication → Providers** and enable Email. Keep email confirmation enabled.
5. Optional: enable Google for Google sign-in. Optional: enable GitHub and configure the OAuth app using the callback URL provided by Supabase. GitHub OAuth requests the `repo` scope so private repositories can be included; review the permissions shown by GitHub and only connect an account whose repositories you are allowed to import. Trihub only calls repository/user read endpoints and does not store the OAuth token in its application tables.
6. Configure a custom SMTP provider in **Project Settings → Authentication → SMTP Settings** before real use, so confirmation and password-reset messages are reliably delivered to all users.
7. Copy the Project URL and anon key to both `VITE_SUPABASE_URL` / `SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY` in `.env`.

Do not put a Supabase service-role key in the browser or in this repository.

## 4. Configure PostgreSQL

Set `DATABASE_URL` in `.env` to your PostgreSQL connection string. For a Supabase database, use the connection string from **Project Settings → Database**. Keep `sslmode=require` for hosted PostgreSQL.

Generate the Prisma client and apply the migration:

```bash
npm run db:generate
npm run db:migrate
```

The initial migration creates the user, Gmail account, AI tool, project, project-link, work-session, credit-usage, and activity tables. It enables RLS on application tables and intentionally does not add public Data API policies. The Node API uses the configured database connection and applies user ownership filters to every user-scoped query.

## 5. Run locally

Run frontend and API together:

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- API health check: `http://localhost:4000/api/v1/health`
- API docs: `http://localhost:4000/api/docs`

The Vite development server proxies `/api` requests to port `4000`.

## 6. Publish as one full-stack service

The deployment package includes a multi-stage `Dockerfile`, `docker-compose.yml`, and `render.yaml` Blueprint. In production, Express serves the built React UI, `/config.js`, API, and Swagger docs from the same origin. This avoids a separate frontend/backend proxy configuration.

**Easiest hosted deployment:** follow [`PUBLISH-ON-RENDER.md`](./PUBLISH-ON-RENDER.md). Extract the ZIP, upload its contents to a GitHub repository, then choose **New → Blueprint** in Render and select that repository. Render provisions the web service and PostgreSQL database. You must provide your own Supabase Project URL and anon/public key.

**Run the whole stack locally with Docker:**

```bash
cp .env.example .env
# Set SUPABASE_URL and SUPABASE_ANON_KEY in .env first.
docker compose up --build
```

Then open `http://localhost:10000`. Docker starts PostgreSQL, builds the frontend/API container, applies Prisma migrations, and serves the app. This local compose setup uses a sample local-only database password; do not reuse it publicly.

For persistent real user data, use a durable managed PostgreSQL plan with backups. The included Render Blueprint intentionally selects free resources for preview/testing; Render's free PostgreSQL database expires after 30 days. Upgrade it or choose another durable PostgreSQL provider before relying on it for long-term storage.

## Environment variables

| Variable | Used by | Description |
|---|---|---|
| `VITE_SUPABASE_URL` | Browser/dev | Optional Vite development fallback; production uses `/config.js` runtime config |
| `VITE_SUPABASE_ANON_KEY` | Browser/dev | Optional Vite development fallback; production uses `/config.js` runtime config |
| `SUPABASE_URL` | API | Supabase project URL used to verify sessions |
| `SUPABASE_ANON_KEY` | API | Supabase anon/public key used with `auth.getUser()` |
| `DATABASE_URL` | API/Prisma | PostgreSQL connection string |
| `PORT` | API | API listen port (default `4000`; `10000` in the included Docker deployment) |
| `WEB_ORIGIN` | API | Allowed browser origin (default `http://localhost:5173`) |
| `NODE_ENV` | API | `development`, `test`, or `production` |
| `LOG_LEVEL` | API | Pino log level (default `info`) |

## API route groups

All routes below `/api/v1` except health require `Authorization: Bearer <Supabase access token>`.

| Route | Purpose |
|---|---|
| `GET /health` | Health check |
| `GET /me` | Current signed-in user |
| `GET /dashboard` | Database-backed dashboard counts and recent activity |
| `/gmail-accounts` | `GET`, `POST`, `PATCH /:id`, `DELETE /:id` |
| `/ai-tools` | `GET`, `POST`, `PATCH /:id`, `DELETE /:id` |
| `/projects` | `GET`, `POST`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| `GET /projects/:id/resume` | Continue-where-you-left-off context |
| `/work-sessions` | `GET`, `POST`, `PATCH /:id`, `DELETE /:id` |
| `/credits` | `GET`, `POST` |
| `GET /activity` | Recent activity records |
| `POST /integrations/github/sync` | Import GitHub repositories using a temporary OAuth token |
| `GET /openapi.json` | OpenAPI document |

Swagger UI: `GET /api/docs`.

## Search phrase examples

- `maile hijo lovable ma kun project banako` — Lovable projects with activity yesterday.
- `github ma kun project banako` — projects tracked from GitHub.
- `bolt projects` — projects classified as Bolt.
- `aaja website project` — projects active today whose searchable details match `website`.

Natural-language search is a lightweight intent parser and database retrieval layer, not a generative AI model or vector-embedding RAG engine. It searches stored projects, linked account/tool labels, and saved session notes. It only returns records already stored in your workspace; it does not invent project history. A future generative RAG answer layer would need an embedding/LLM provider key and explicit user configuration.

## Verification and testing

Run the unit tests:

```bash
npm test
```

Run the production build:

```bash
npm run build
```

The ZIP was assembled without live Supabase/PostgreSQL credentials. Database migrations, real email delivery, OAuth callbacks, and end-to-end API flows must be verified after you configure your own Supabase and PostgreSQL projects. Do not treat an unconfigured local build as a production deployment.

## Project layout

```text
src/                         React frontend and Supabase Auth client
server/src/config/           API environment, logger, Prisma client
server/src/middleware/       JWT auth and error handling
server/src/routes/           REST API route modules
server/src/services/         Search and activity services
prisma/schema.prisma         Normalized PostgreSQL data model
prisma/migrations/           Database migrations
supabase/README.md           Supabase Auth setup
public/logos/                GitHub, Lovable, Bolt logo assets
```

## Additional source included in the merged ZIP

The merged distribution also carries the newly uploaded Vite source in `included-source/source/` and preserves the original upload at `included-source/trihub-uploaded-source.zip`. These are kept separate from the deployable root because the uploaded variant has conflicting frontend/configuration files and does not include the root package's full Express/Prisma backend. Publish the files at the archive root; retain `included-source/` as supplementary source.
