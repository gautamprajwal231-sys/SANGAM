import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;

// GitHub returns its token once, right after linking. Hand it to the server function.
supabase?.auth.onAuthStateChange((_e, s) => {
  if (s?.provider_token && sessionStorage.getItem('linking')) {
    sessionStorage.removeItem('linking');
    setTimeout(async () => { await supabase.functions.invoke('sync', { body: { token: s.provider_token } }); location.replace('/?connect'); });
  }
});
export async function connectGithub() {
  sessionStorage.setItem('linking', '1');
  const options = { scopes: 'repo', redirectTo: location.origin };
  const { data } = await supabase.auth.getUserIdentities();
  const linked = data?.identities.some((i) => i.provider === 'github');
  const { error } = linked ? await supabase.auth.signInWithOAuth({ provider: 'github', options }) : await supabase.auth.linkIdentity({ provider: 'github', options });
  if (error) alert(error.message);
}
const check = ({ data, error }) => { if (error) throw error; return data; };
export async function request(path, method) {
  if (!supabase) throw new Error('Add your Supabase keys first (see README).');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const id = session.user.id;
  if (path === '/api/sync') check(await supabase.functions.invoke('sync', { body: {} }));
  if (path.startsWith('/api/apps/')) {
    const app = path.split('/').pop();
    if (app === 'github') check(await supabase.functions.invoke('sync', { body: { disconnect: true } }));
    else {
      const p = check(await supabase.from('profiles').select('apps').eq('id', id).single());
      check(await supabase.from('profiles').update({ apps: { ...p.apps, [app]: method === 'POST' } }).eq('id', id));
    }
  }
  const profiles = check(await supabase.from('profiles').select('*'));
  const projects = check(await supabase.from('projects').select('*'));
  const mine = profiles.find((p) => p.id === id);
  if (!mine) throw new Error('This email is not on the team list.');
  return { apps: mine.apps, accounts: profiles.map((p) => p.email),
    projects: projects.filter((p) => profiles.find((u) => u.id === p.owner)?.apps[p.src]) };
}
