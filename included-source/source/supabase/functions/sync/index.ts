import { createClient } from 'npm:@supabase/supabase-js@2';
function estimateHours(dates) { // commits under 2 h apart count as one session, plus 0.5 h per session
  const t = dates.map(Date.parse).sort((a, b) => a - b);
  let h = t.length ? 0.5 : 0;
  for (let i = 1; i < t.length; i++) { const gap = (t[i] - t[i - 1]) / 36e5; h += gap <= 2 ? gap : 0.5; }
  return Math.round(h * 10) / 10;
}
const detectSource = (topics, files, pkg) =>
  topics.includes('lovable') || pkg.includes('lovable-tagger') ? 'lovable'
    : topics.includes('bolt') || files.some((f) => f.startsWith('.bolt/')) ? 'bolt' : 'github';
const detectType = (files, pkg) => pkg.includes('react-native') ? 'Mobile app' : pkg.includes('"react"') ? 'Web app'
  : files.some((f) => f.endsWith('.html')) ? 'Website' : files.some((f) => /server\.|api\//.test(f)) ? 'API' : 'Code';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const reply = (body, status = 200) => Response.json(body, { status, headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  const { data: { user } } = await db.auth.getUser(req.headers.get('Authorization')?.replace('Bearer ', ''));
  const { data: member } = user?.email_confirmed_at ? await db.from('team').select().eq('email', user.email.toLowerCase()).maybeSingle() : { data: null };
  if (!member) return reply({ error: 'Not allowed' }, 403);
  const body = await req.json();
  if (body.disconnect) {
    await db.from('tokens').delete().eq('id', user.id);
    await db.from('projects').delete().eq('owner', user.id);
    await db.from('profiles').update({ apps: {} }).eq('id', user.id);
    return reply({ ok: true });
  }
  if (body.token) {
    await db.from('tokens').upsert({ id: user.id, token: body.token });
    const { data: p } = await db.from('profiles').select('apps').eq('id', user.id).single();
    await db.from('profiles').update({ apps: { ...p.apps, github: true } }).eq('id', user.id);
  }
  const { data: row } = await db.from('tokens').select().eq('id', user.id).maybeSingle();
  if (!row) return reply({ error: 'Connect GitHub first' }, 400);
  const gh = async (path, raw) => {
    const r = await fetch(`https://api.github.com${path}`, { headers: { Authorization: `Bearer ${row.token}`, 'User-Agent': 'trihub', Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } });
    if (r.status === 404 || r.status === 409) return null;
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    return raw ? r.text() : r.json();
  };
  try {
    const me = await gh('/user'), list = [];
    for (const repo of await gh('/user/repos?sort=pushed&per_page=30')) {
      const commits = await gh(`/repos/${repo.full_name}/commits?author=${me.login}&per_page=100`);
      if (!commits?.length) continue;
      const tree = await gh(`/repos/${repo.full_name}/git/trees/${repo.default_branch}?recursive=1`);
      const files = (tree?.tree || []).filter((f) => f.type === 'blob').map((f) => f.path);
      const pkg = (await gh(`/repos/${repo.full_name}/contents/package.json`, true)) || '';
      const dates = commits.map((c) => c.commit.author.date);
      list.push({ id: `${user.id}:${repo.id}`, owner: user.id, src: detectSource(repo.topics || [], files, pkg), name: repo.name,
        type: detectType(files, pkg), files: files.slice(0, 100), acct: user.email, hours: estimateHours(dates), last: dates[0] });
    }
    const { error } = await db.from('projects').upsert(list);
    if (error) throw error;
    return reply({ count: list.length });
  } catch (e) { return reply({ error: e.message }, 502); }
});
