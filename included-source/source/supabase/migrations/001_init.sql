create table team (email text primary key);
create table profiles (id uuid primary key references auth.users on delete cascade, email text, apps jsonb not null default '{}');
create table projects (id text primary key, owner uuid references profiles on delete cascade, src text, name text, type text, files jsonb, acct text, hours numeric, last timestamptz);
create table tokens (id uuid primary key references profiles on delete cascade, token text not null);
alter table team enable row level security;
alter table profiles enable row level security;
alter table projects enable row level security;
alter table tokens enable row level security; -- no policy: only the server function can read tokens

create function is_member() returns boolean language sql security definer set search_path = public as
$$ select exists (select 1 from team t join auth.users u on lower(u.email) = lower(t.email) where u.id = auth.uid() and u.email_confirmed_at is not null) $$;

create policy read_profiles on profiles for select using (is_member());
create policy edit_own on profiles for update using (id = auth.uid() and is_member());
create policy read_projects on projects for select using (is_member());

create function new_user() returns trigger language plpgsql security definer set search_path = public as
$$ begin insert into profiles (id, email) values (new.id, new.email); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

-- Put your group's addresses here:
insert into team values ('you@gmail.com');
