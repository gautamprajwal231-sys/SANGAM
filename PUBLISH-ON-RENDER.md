# Publish Trihub on Render

This project is packaged as one full-stack Docker service: the Node server serves the React UI and `/api` endpoints from the same public URL. PostgreSQL stores projects, work sessions, Gmail labels, AI-tool links, and usage records. Supabase Auth handles verified sign-in and password reset email.

## Before you publish

You need:
- A GitHub account to store the unzipped project in a repository.
- A Render account.
- A Supabase project for email/password authentication and the public browser key.

The ZIP itself is not a public website and cannot be deployed by simply opening it. Extract it, upload the extracted files to a GitHub repository, then deploy the repository as a Render Blueprint.

## Publish steps

1. Extract `merged Trihub deployment ZIP` on your computer.
2. Create a new GitHub repository (for example `trihub-workspace`). Upload all extracted files and folders to the repository root. Make sure `Dockerfile` and `render.yaml` are at the root.
3. In Render, choose **New → Blueprint**, connect GitHub, and select that repository.
4. Render reads `render.yaml`. It creates the Docker web service and PostgreSQL database. During setup, supply:
   - `SUPABASE_URL`: your Supabase Project URL.
   - `SUPABASE_ANON_KEY`: your Supabase anon/public key (not the service-role key).
5. Apply the Blueprint and wait for the first deployment to finish. Open the Render service URL.
6. In Supabase, open **Authentication → URL Configuration**. Set the Site URL to your Render URL and add the same URL (plus `/**` if the dashboard accepts wildcard paths) to the Redirect URLs allow-list.
7. In Supabase, enable Email provider and email confirmation. Configure custom SMTP for reliable verification and password-reset delivery. For Google sign-in, also configure the Google provider and its OAuth credentials. For GitHub repository connection, enable the GitHub provider and configure its OAuth app in Supabase.
8. Test sign-up with an email address you control, confirm the verification email, sign in, create a project, and reload the page to verify persistence.

## Important database note

The included Render Blueprint uses a free PostgreSQL database so you can preview the app. Render's free Postgres databases expire after 30 days and are not intended for production. **Before entering real project history, upgrade the database to a paid plan or change `render.yaml` to use a durable PostgreSQL provider.** The free web service can also sleep when idle. Check Render's current plans and charges before applying the Blueprint.

## Alternative: run locally with Docker

1. Copy `.env.example` to `.env`.
2. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.env`.
3. Run `docker compose up --build`.
4. Open `http://localhost:10000`.

The Docker Compose database uses a local-only sample password. Do not reuse it for a public deployment.

## Environment values

- `SUPABASE_URL` — Supabase project URL, safe to expose as a project endpoint.
- `SUPABASE_ANON_KEY` — Supabase anon/public key; safe for browser use when your Supabase Auth and database security are configured correctly.
- `DATABASE_URL` — private PostgreSQL connection string. Render injects this from its database resource. Never add it to frontend variables or expose it in browser code.
- `PORT` — service HTTP port. Render injects/configures this as `10000` in the included Blueprint.

Never publish `.env`, database credentials, Supabase service-role keys, OAuth client secrets, or personal tokens.

## Hosting compatibility

This is a full-stack app and needs a Node/Docker web service plus PostgreSQL and Supabase Auth. A static-only host such as GitHub Pages or a static Netlify/Vercel export cannot run the included Express API or Prisma migrations by itself. Use the included Render Blueprint or another Docker-capable full-stack host, and configure the equivalent environment variables there.
