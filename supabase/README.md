# Supabase Auth setup

Trihub uses Supabase Auth for email/password registration, email verification, password reset, optional Google sign-in, and GitHub OAuth identity linking. Workspace application data is stored in the PostgreSQL database managed by Prisma migrations in `/prisma`.

1. Create a Supabase project.
2. In **Authentication → URL Configuration**, set the local Site URL to `http://localhost:5173` and add the deployed app URL to the redirect allow-list.
3. In **Authentication → Providers**, enable Email. Enable Google if you want Google sign-in. Enable GitHub if you want repository import; configure OAuth credentials and the callback URL shown by Supabase.
4. Keep email confirmation enabled. Configure custom SMTP in **Project Settings → Authentication → SMTP Settings** before production so verification and reset emails are reliably delivered.
5. Set the frontend and backend Supabase environment variables shown in `.env.example`.

The Gmail addresses added inside the Trihub workspace are account labels for project attribution. They do not grant inbox access and no Gmail password is requested or stored.
