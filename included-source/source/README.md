# Trihub

1. Import this project into Bolt (or push it to GitHub and import from there) and connect a Supabase project.
2. In Supabase SQL Editor, edit the team emails at the bottom of `supabase/migrations/001_init.sql` and run it once.
3. Deploy the Edge Function `supabase/functions/sync` (ask Bolt/Lovable to "deploy the sync edge function").
4. Supabase > Authentication: keep "Confirm email" on, enable Google and GitHub providers (each needs a client ID and secret), turn on manual identity linking, and add your published address to the redirect URLs.
5. Add custom SMTP in Supabase, so verification emails reach the whole team.
6. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example), then publish.

Never put the service role key in the front end. Syncs while the app is open. Lovable and Bolt projects are detected from GitHub repos.
