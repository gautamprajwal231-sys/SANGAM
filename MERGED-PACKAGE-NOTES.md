# Merged Trihub package

This archive combines the previously supplied full-stack deployment package with the newly uploaded `trihub (1).zip`.

## Main deployable application

The files at the archive root are the full-stack Trihub Workspace application. They retain the Node.js/Express API, PostgreSQL/Prisma schema and migrations, React frontend, Supabase authentication integration, Docker setup, and Render Blueprint. For deployment, use only the files at this root as the repository root. `Dockerfile`, `render.yaml`, and `package.json` are intentionally at the top level.

## Included uploaded ZIP

The new uploaded project is preserved in two forms:

- `included-source/trihub-uploaded-source.zip` — the original uploaded ZIP, unchanged.
- `included-source/source/` — an extracted copy of that ZIP for convenient inspection/editing.

The uploaded source is kept separate because it has conflicting files such as `src/App.jsx`, `src/Login.jsx`, `src/styles.css`, `package.json`, and `supabase/migrations/001_init.sql`. It is a Vite-only frontend variant and does not contain the full Node API / Prisma deployment stack. Overwriting the root files with it would remove backend and deployment functionality. The root application therefore remains the deployable version, while the upload is included intact as additional source material.

## Deploy

Follow `START-HERE.txt` or `PUBLISH-ON-RENDER.md`. Do not move files out of `included-source/` into the root when publishing unless you intentionally want to replace the root app and reconfigure its backend.
