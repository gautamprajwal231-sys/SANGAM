import { useCallback, useEffect, useMemo, useState } from 'react';
import Login from './Login.jsx';
import { connectGithub, request, supabase } from './backend.js';

const NAV = [
  { id: 'overview', label: 'Overview', icon: '◫', group: 'WORKSPACE' },
  { id: 'projects', label: 'All projects', icon: '▦', group: 'WORKSPACE' },
  { id: 'accounts', label: 'Gmail accounts', icon: '✉', group: 'MANAGE' },
  { id: 'sessions', label: 'Work sessions', icon: '◷', group: 'MANAGE' },
  { id: 'tools', label: 'AI tools', icon: '✧', group: 'MANAGE' },
  { id: 'usage', label: 'Usage tracking', icon: '⌁', group: 'MANAGE' },
];
const SOURCES = { github: { label: 'GitHub', mark: 'GH', className: 'github' }, lovable: { label: 'Lovable', mark: '✦', className: 'lovable' }, bolt: { label: 'Bolt', mark: 'ϟ', className: 'bolt' }, manual: { label: 'Manual', mark: '✧', className: 'manual' }, antigravity: { label: 'Antigravity', mark: 'AG', className: 'antigravity' } };
const STATUS = { PLANNING: 'Planning', NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', PAUSED: 'Paused', COMPLETED: 'Completed', ARCHIVED: 'Archived' };
const COLORS = ['#8b9cff', '#32c9b1', '#ff9a72', '#c49bff', '#e4b65e'];
const niceDate = (date) => date ? new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kathmandu' }).format(new Date(date)) : '—';
const kathmanduDay = (date) => { const p = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kathmandu',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(date)); const g = t => Number(p.find(x=>x.type===t)?.value || 0); return Date.UTC(g('year'),g('month')-1,g('day')); };
const dateAgo = (date) => {
  if (!date) return 'No activity yet';
  const days = Math.floor((kathmanduDay(new Date()) - kathmanduDay(date)) / 86400000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
};
const initials = (v = 'U') => v.split('@')[0].split(/[ ._-]/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('') || 'U';

function SourceIcon({ source, size = 'md' }) {
  const s = SOURCES[source] || SOURCES.manual;
  const logo = ['github','lovable','bolt'].includes(source) ? `/logos/${source}.svg` : null;
  return <span className={`source-icon ${s.className} ${size}`} aria-label={s.label}>{logo ? <img src={logo} alt=""/> : s.mark}</span>;
}
function SourcePill({ source }) { const s = SOURCES[source] || SOURCES.manual; return <span className={`source-pill ${s.className}`}><SourceIcon source={source} size="xs"/>{s.label}</span>; }
function StatusPill({ status }) { return <span className={`status-pill ${String(status || '').toLowerCase()}`}>{STATUS[status] || status || 'In progress'}</span>; }
function Empty({ icon = '▦', title, text, action }) { return <div className="empty-state"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{text}</p>{action}</div>; }
function Field({ label, children, hint }) { return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }

function ProjectCard({ project, onOpen, onDelete }) {
  const tools = project.aiTools?.map(x => x.aiTool?.name).filter(Boolean) || [];
  const emails = project.gmailAccounts?.map(x => x.gmailAccount?.email).filter(Boolean) || [];
  return <article className="project-card" onClick={() => onOpen(project)} tabIndex="0" onKeyDown={e => e.key === 'Enter' && onOpen(project)}>
    <div className="project-card-top"><SourceIcon source={project.source}/><div className="project-card-actions"><button className="icon-button" title="Open project details" onClick={e => { e.stopPropagation(); onOpen(project); }}>↗</button><button className="icon-button danger-quiet" title="Delete project" onClick={e => { e.stopPropagation(); onDelete(project); }}>×</button></div></div>
    <div className="project-title-row"><h3>{project.name}</h3><StatusPill status={project.status}/></div>
    <p className="project-description">{project.description || 'No description has been added yet.'}</p>
    <div className="project-chips"><SourcePill source={project.source}/>{tools.slice(0, 2).map((t, i) => <span className="soft-chip" key={i}>{t}</span>)}{tools.length > 2 && <span className="soft-chip">+{tools.length - 2}</span>}</div>
    <div className="project-meta"><span><i>◷</i>{dateAgo(project.lastActivityAt || project.updatedAt)}</span><span><i>▤</i>{project._count?.workSessions ?? 0} sessions</span></div>
    <div className="project-footer"><span className="email-dot" style={{ '--dot': COLORS[(project.name.length + (project.id?.length || 0)) % COLORS.length] }}>{emails.length ? initials(emails[0]) : '—'}</span><span className="account-label">{emails[0] || 'No email linked'}{emails.length > 1 ? ` +${emails.length - 1}` : ''}</span><span className="arrow-go">→</span></div>
  </article>;
}

function ProjectForm({ initial, accounts, tools, onCancel, onSave, saving }) {
  const [form, setForm] = useState(() => ({ name: initial?.name || '', description: initial?.description || '', source: initial?.source || 'lovable', category: initial?.category || 'Web app', status: initial?.status || 'IN_PROGRESS', priority: initial?.priority || 'MEDIUM', repositoryUrl: initial?.repositoryUrl || '', deploymentUrl: initial?.deploymentUrl || '', documentationUrl: initial?.documentationUrl || '', gmailAccountIds: initial?.gmailAccounts?.map(x => x.gmailAccountId) || [], aiToolIds: initial?.aiTools?.map(x => x.aiToolId) || [] }));
  const update = (key, value) => setForm(v => ({ ...v, [key]: value }));
  const toggle = (key, id) => update(key, form[key].includes(id) ? form[key].filter(x => x !== id) : [...form[key], id]);
  return <form className="modal-form" onSubmit={e => { e.preventDefault(); onSave(form); }}>
    <div className="form-grid"><Field label="Project name"><input autoFocus value={form.name} onChange={e => update('name', e.target.value)} placeholder="e.g. Aawaz AI" required minLength={2}/></Field><Field label="Where was it built?"><select value={form.source} onChange={e => update('source', e.target.value)}><option value="github">GitHub</option><option value="lovable">Lovable</option><option value="bolt">Bolt</option><option value="antigravity">Google Antigravity</option><option value="manual">Other / Manual</option></select></Field></div>
    <Field label="What does this project do?"><textarea rows="3" value={form.description} onChange={e => update('description', e.target.value)} placeholder="A short summary so you can remember this build later…"/></Field>
    <div className="form-grid"><Field label="Category"><select value={form.category} onChange={e => update('category', e.target.value)}>{['Web app','Mobile app','Website','Dashboard','Backend / API','AI product','Automation','Other'].map(x => <option key={x}>{x}</option>)}</select></Field><Field label="Status"><select value={form.status} onChange={e => update('status', e.target.value)}>{Object.entries(STATUS).filter(([k]) => k !== 'ARCHIVED').map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></Field></div>
    <div className="form-grid"><Field label="Repository URL"><input type="url" value={form.repositoryUrl} onChange={e => update('repositoryUrl', e.target.value)} placeholder="https://github.com/…"/></Field><Field label="Live app URL"><input type="url" value={form.deploymentUrl} onChange={e => update('deploymentUrl', e.target.value)} placeholder="https://…"/></Field></div>
    <Field label="Documentation URL"><input type="url" value={form.documentationUrl} onChange={e => update('documentationUrl', e.target.value)} placeholder="https://…"/></Field>
    <div className="pick-group"><div className="pick-heading"><b>Gmail identities used</b><small>Select all that apply</small></div><div className="choice-grid">{accounts.length ? accounts.map(a => <button type="button" key={a.id} className={`choice ${form.gmailAccountIds.includes(a.id) ? 'selected' : ''}`} onClick={() => toggle('gmailAccountIds', a.id)}><span className="choice-check">{form.gmailAccountIds.includes(a.id) ? '✓' : ''}</span><span>{a.email}</span></button>) : <span className="muted tiny">Add a Gmail identity to link it to a project.</span>}</div></div>
    <div className="pick-group"><div className="pick-heading"><b>AI tools used</b><small>You can select more than one</small></div><div className="choice-grid">{tools.map(t => <button type="button" key={t.id} className={`choice ${form.aiToolIds.includes(t.id) ? 'selected' : ''}`} onClick={() => toggle('aiToolIds', t.id)}><span className="choice-check">{form.aiToolIds.includes(t.id) ? '✓' : ''}</span><span>{t.name}</span></button>)}</div></div>
    <div className="modal-actions"><button type="button" className="secondary-btn" onClick={onCancel}>Cancel</button><button className="primary-btn" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save changes' : 'Add project'}<span>→</span></button></div>
  </form>;
}

function SessionForm({ projects, accounts, tools, initialProject, onCancel, onSave, saving }) {
  const [form, setForm] = useState({ projectId: initialProject?.id || projects[0]?.id || '', gmailAccountId: initialProject?.gmailAccounts?.[0]?.gmailAccountId || '', aiToolId: initialProject?.aiTools?.[0]?.aiToolId || '', title: '', description: '', completed: '', incomplete: '', problems: '', decisions: '', conversationUrl: '', repositoryUrl: initialProject?.repositoryUrl || '', nextTask: '', notes: '' });
  const update = (key, value) => setForm(v => ({ ...v, [key]: value }));
  return <form className="modal-form" onSubmit={e => { e.preventDefault(); onSave({ ...form, gmailAccountId: form.gmailAccountId || null, aiToolId: form.aiToolId || null, startedAt: new Date().toISOString() }); }}>
    <Field label="Project"><select value={form.projectId} onChange={e => update('projectId', e.target.value)} required>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
    <div className="form-grid"><Field label="Gmail identity"><select value={form.gmailAccountId} onChange={e => update('gmailAccountId', e.target.value)}><option value="">Not selected</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.email}</option>)}</select></Field><Field label="AI tool"><select value={form.aiToolId} onChange={e => update('aiToolId', e.target.value)}><option value="">Not selected</option>{tools.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field></div>
    <Field label="Session title"><input autoFocus value={form.title} onChange={e => update('title', e.target.value)} placeholder="e.g. Built login and dashboard" required minLength={2}/></Field>
    <Field label="What were you working on?"><textarea rows="2" value={form.description} onChange={e => update('description', e.target.value)} placeholder="Describe the task…"/></Field>
    <Field label="Completed"><textarea rows="2" value={form.completed} onChange={e => update('completed', e.target.value)} placeholder="What is finished?"/></Field>
    <Field label="Still to do"><textarea rows="2" value={form.incomplete} onChange={e => update('incomplete', e.target.value)} placeholder="What is left unfinished?"/></Field>
    <Field label="Problems / blockers"><textarea rows="2" value={form.problems} onChange={e => update('problems', e.target.value)} placeholder="Any errors or blockers?"/></Field>
    <Field label="Important decisions"><textarea rows="2" value={form.decisions} onChange={e => update('decisions', e.target.value)} placeholder="Decisions you should remember…"/></Field>
    <Field label="Next task (important)"><textarea rows="2" value={form.nextTask} onChange={e => update('nextTask', e.target.value)} placeholder="Exactly what should you do next?"/></Field>
    <div className="form-grid"><Field label="AI chat URL"><input type="url" value={form.conversationUrl} onChange={e => update('conversationUrl', e.target.value)} placeholder="https://…"/></Field><Field label="Repository URL"><input type="url" value={form.repositoryUrl} onChange={e => update('repositoryUrl', e.target.value)} placeholder="https://github.com/…"/></Field></div>
    <Field label="Extra notes"><textarea rows="2" value={form.notes} onChange={e => update('notes', e.target.value)} placeholder="Anything else worth remembering…"/></Field>
    <div className="modal-actions"><button type="button" className="secondary-btn" onClick={onCancel}>Cancel</button><button className="primary-btn" disabled={saving || !projects.length}>{saving ? 'Saving…' : 'Save work session'}<span>→</span></button></div>
  </form>;
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><section className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><div className="modal-header"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="close-button" onClick={onClose} aria-label="Close">×</button></div>{children}</section></div>;
}

export default function App() {
  const [session, setSession] = useState(undefined);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [page, setPage] = useState('overview');
  const [dark, setDark] = useState(() => localStorage.getItem('trihub-theme') !== 'light');
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dashboard, setDashboard] = useState(null);
  const [projects, setProjects] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [tools, setTools] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [credits, setCredits] = useState([]);
  const [query, setQuery] = useState('');
  const [searchText, setSearchText] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [modal, setModal] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [resume, setResume] = useState(null);
  const [sessionProject, setSessionProject] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncAccountId, setSyncAccountId] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('trihub-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    if (!supabase) { setSession(null); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => { if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true); setSession(nextSession); });
    return () => subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) { setBusy(true); setError(''); }
    try {
      const aiTools = await request('/ai-tools');
      const [dash, proj, accts, workSessions, usage] = await Promise.all([
        request('/dashboard'), request('/projects?limit=100'), request('/gmail-accounts'), request('/work-sessions?limit=100'), request('/credits'),
      ]);
      setDashboard(dash); setProjects(proj.items || []); setAccounts(accts || []); setTools(aiTools || []); setSessions(workSessions.items || []); setCredits(usage || []);
    } catch (e) { setError(e.message || 'Unable to load your workspace.'); }
    finally { if (!quiet) setBusy(false); }
  }, []);

  useEffect(() => { if (session?.access_token) refresh(); }, [session?.access_token, refresh]);

  useEffect(() => {
    const token = session?.provider_token;
    if (!token || !session?.user?.id) return;
    const marker = `${session.user.id}:${token.slice(-12)}:${syncAccountId || 'unassigned'}`;
    if (sessionStorage.getItem('trihub-ghsync') === marker) return;
    sessionStorage.setItem('trihub-ghsync', marker);
    request('/integrations/github/sync', 'POST', { providerToken: token, gmailAccountId: syncAccountId || null }).then(result => {
      setNotice(`GitHub connected · ${result.imported} repositories imported.`); refresh(true);
    }).catch(e => setError(e.message));
  }, [session?.provider_token, session?.user?.id, syncAccountId, refresh]);

  const runSearch = async (value = query) => {
    const text = value.trim(); setQuery(value); setSearchText(text); setPage('projects'); setSourceFilter('all');
    if (!text) { await refresh(true); return; }
    setBusy(true); setError('');
    try { const result = await request(`/projects?q=${encodeURIComponent(text)}&limit=100`); setProjects(result.items || []); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const signOut = async () => { await supabase?.auth.signOut(); setDashboard(null); setProjects([]); setPage('overview'); };
  const action = async (fn, successText) => {
    setBusy(true); setError('');
    try { await fn(); if (successText) setNotice(successText); await refresh(true); setModal(''); setEditTarget(null); }
    catch (e) { setError(e.message || 'That action could not be completed.'); }
    finally { setBusy(false); }
  };
  const openProject = async (project) => {
    setSelectedProject(project); setResume(null); setModal('project');
    try { const result = await request(`/projects/${project.id}/resume`); setResume(result); }
    catch (e) { setError(e.message); }
  };
  const syncGithub = async () => {
    setSyncing(true); setError('');
    try { await connectGithub(); }
    catch (e) { setError(e.message); }
    finally { setSyncing(false); }
  };

  const currentEmail = session?.user?.email || 'My workspace';
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const visibleProjects = useMemo(() => projects.filter(p => sourceFilter === 'all' || p.source === sourceFilter), [projects, sourceFilter]);
  const activeNav = NAV.find(x => x.id === page)?.label || 'Overview';
  const performProjectSave = (form) => action(async () => {
    if (editTarget) await request(`/projects/${editTarget.id}`, 'PATCH', form);
    else await request('/projects', 'POST', form);
  }, editTarget ? 'Project updated.' : 'Project added to your workspace.');
  const performSessionSave = (form) => action(async () => { await request('/work-sessions', 'POST', form); }, 'Work session saved. Your resume notes are ready.');

  if (session === undefined) return <div className="boot-screen"><div className="boot-mark">t.</div><span>Preparing your workspace…</span></div>;
  if (recoveryMode) return <ResetPassword onDone={() => { setRecoveryMode(false); setNotice('Password updated successfully.'); }} />;
  if (!session) return <Login/>;

  const renderSidebar = () => <aside className="sidebar">
    <div className="sidebar-brand"><span className="brand-symbol"><i/><i/><i/></span><span>trihub</span><span className="version-tag">WORKSPACE</span></div>
    <div className="workspace-switch"><div className="workspace-avatar">{initials(currentEmail)}</div><div className="workspace-info"><b>Personal workspace</b><span>{currentEmail}</span></div><span className="switch-chevron">⌄</span></div>
    {['WORKSPACE','MANAGE'].map(group => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{NAV.filter(x => x.group === group).map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); setSearchText(''); setQuery(''); setError(''); }}><span className="nav-icon">{item.icon}</span>{item.label}{item.id === 'projects' && <span className="nav-count">{projects.length}</span>}</button>)}</div>)}
    <div className="sidebar-bottom"><div className="sidebar-tip"><div className="tip-icon">✦</div><b>Never lose your place.</b><p>Save a work session to remember exactly what to do next.</p><button onClick={() => { setSessionProject(null); setModal('session'); }}>＋ Log a session</button></div><button className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')}><span className="nav-icon">⚙</span>Settings & connections</button><div className="profile-row"><div className="profile-avatar">{initials(currentEmail)}</div><div className="profile-text"><b>{currentEmail.split('@')[0]}</b><span>Free workspace</span></div><button className="profile-menu" title="Sign out" onClick={signOut}>⋯</button></div></div>
  </aside>;

  const renderTopbar = () => <header className="topbar"><div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{activeNav}</strong></div><div className="topbar-right"><div className="global-search"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && runSearch()} placeholder="Search your project memory…"/><kbd>↵</kbd></div><button className="icon-button theme-toggle" onClick={() => setDark(!dark)} title="Toggle theme">{dark ? '☼' : '◐'}</button><button className="top-avatar" title="Account settings" onClick={() => setPage('settings')}>{initials(currentEmail)}</button></div></header>;

  const renderOverview = () => <>
    <div className="welcome-row"><div><div className="eyebrow">YOUR BUILDING TIMELINE</div><h1>{greeting}, <span>{currentEmail.split('@')[0]}.</span></h1><p>Everything you have made, connected, and still need to finish.</p></div><button className="primary-btn" onClick={() => { setEditTarget(null); setModal('project-form'); }}>＋ New project</button></div>
    <div className="metric-grid">
      <div className="metric-card"><div className="metric-top"><span>All projects</span><span className="metric-icon indigo">▦</span></div><strong>{dashboard?.totals?.projects ?? 0}</strong><small>Across all platforms</small><div className="metric-line"><span style={{ width: `${Math.min(100, (dashboard?.totals?.projects || 0) * 8)}%` }}/></div></div>
      <div className="metric-card"><div className="metric-top"><span>In progress</span><span className="metric-icon green">◷</span></div><strong>{dashboard?.totals?.active ?? 0}</strong><small>Projects to keep moving</small><div className="metric-line green-line"><span style={{ width: `${dashboard?.totals?.projects ? (dashboard.totals.active / dashboard.totals.projects) * 100 : 0}%` }}/></div></div>
      <div className="metric-card"><div className="metric-top"><span>Completed</span><span className="metric-icon purple">✓</span></div><strong>{dashboard?.totals?.completed ?? 0}</strong><small>Finished builds</small><div className="metric-line purple-line"><span style={{ width: `${dashboard?.totals?.projects ? (dashboard.totals.completed / dashboard.totals.projects) * 100 : 0}%` }}/></div></div>
      <div className="metric-card"><div className="metric-top"><span>Work sessions</span><span className="metric-icon orange">◴</span></div><strong>{dashboard?.totals?.sessions ?? 0}</strong><small>Saved build checkpoints</small><div className="metric-line orange-line"><span style={{ width: `${Math.min(100, (dashboard?.totals?.sessions || 0) * 5)}%` }}/></div></div>
    </div>
    <div className="platform-section"><div className="section-heading"><div><h2>Your platforms</h2><p>One place for every AI builder and repository.</p></div><button className="subtle-link" onClick={() => setPage('settings')}>Manage connections ↗</button></div>
      <div className="platform-grid">{['github','lovable','bolt'].map(source => <button className={`platform-card ${source}`} key={source} onClick={() => { setPage('projects'); setSourceFilter(source); setSearchText(''); setQuery(''); }}><div className="platform-card-top"><SourceIcon source={source} size="lg"/><span className="platform-arrow">↗</span></div><b>{SOURCES[source].label}</b><strong>{projects.filter(p => p.source === source).length}</strong><small>tracked projects</small><div className="platform-card-foot"><span>{source === 'github' ? 'Repository sync available' : 'Manual / GitHub-linked tracking'}</span><span>→</span></div></button>)}</div>
    </div>
    <div className="content-two-col"><section className="panel recent-panel"><div className="section-heading"><div><h2>Recent projects</h2><p>Your latest active builds.</p></div><button className="subtle-link" onClick={() => setPage('projects')}>View all →</button></div>
      {projects.length ? <div className="recent-list">{projects.slice(0, 5).map(p => <button className="recent-project" key={p.id} onClick={() => openProject(p)}><SourceIcon source={p.source}/><span className="recent-main"><b>{p.name}</b><small>{p.description || p.category}</small></span><span className="recent-date">{dateAgo(p.lastActivityAt)}</span><span className="recent-arrow">↗</span></button>)}</div> : <Empty title="Your project memory starts here" text="Add a project or connect GitHub to see your builds appear here." action={<button className="primary-btn small-btn" onClick={() => setModal('project-form')}>Add your first project</button>}/>}
    </section><section className="panel resume-panel"><div className="resume-art"><div className="resume-orbit orbit-a"/><div className="resume-orbit orbit-b"/><span>↗</span></div><div className="eyebrow">SMART RESUME</div><h2>Pick up right<br/>where you left off.</h2><p>Save what you completed, the blockers you hit, and the exact next step. Your future self will thank you.</p><button className="secondary-btn" onClick={() => { setSessionProject(null); setModal('session'); }}>Save a checkpoint <span>→</span></button></section></div>
    <div className="section-heading activity-head"><div><h2>Latest activity</h2><p>A timeline of changes in your workspace.</p></div><button className="subtle-link" onClick={() => setPage('sessions')}>View sessions →</button></div>
    <div className="activity-list">{(dashboard?.recentActivity || []).length ? dashboard.recentActivity.slice(0, 4).map(item => <div className="activity-item" key={item.id}><span className="activity-dot"/><div><b>{item.detail}</b><small>{item.project?.name || 'Workspace'} · {niceDate(item.createdAt)}</small></div></div>) : <p className="muted small-pad">No activity yet. Add a project or save a work session to create your first checkpoint.</p>}</div>
  </>;

  const renderProjects = () => <>
    <div className="page-title-row"><div><div className="eyebrow">YOUR PROJECT LIBRARY</div><h1>All projects<span className="title-count">{visibleProjects.length}</span></h1><p>Search what you built, where you built it, and which Gmail identity you used.</p></div><button className="primary-btn" onClick={() => { setEditTarget(null); setModal('project-form'); }}>＋ New project</button></div>
    <div className="smart-search-panel"><div className="smart-search-input"><span>✦</span><input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && runSearch()} placeholder="Try: maile hijo lovable ya bolt ma kun project banako?"/><button onClick={() => runSearch()}>Search <span>↗</span></button></div><div className="search-examples"><span>TRY A SEARCH</span>{['hijo Lovable ma banako', 'GitHub projects', 'Bolt ma banako', 'aaja active projects'].map(x => <button key={x} onClick={() => { setQuery(x); runSearch(x); }}>{x}</button>)}</div></div>
    {searchText && <div className="search-summary"><span className="summary-star">✦</span><span>Showing results for <b>“{searchText}”</b> · {projects.length} matching project{projects.length === 1 ? '' : 's'}</span><button onClick={() => { setSearchText(''); setQuery(''); refresh(true); }}>Clear search ×</button></div>}
    <div className="filter-row"><div className="filter-tabs">{[['all','All platforms'],['github','GitHub'],['lovable','Lovable'],['bolt','Bolt'],['manual','Other']].map(([id,label]) => <button key={id} className={sourceFilter === id ? 'selected' : ''} onClick={() => setSourceFilter(id)}>{label}<span>{id === 'all' ? projects.length : projects.filter(p => p.source === id).length}</span></button>)}</div><button className="secondary-btn compact-btn" onClick={() => { setSearchText(''); setQuery(''); setSourceFilter('all'); refresh(true); }}>↻ Refresh</button></div>
    {visibleProjects.length ? <div className="projects-grid">{visibleProjects.map(p => <ProjectCard key={p.id} project={p} onOpen={openProject} onDelete={project => { if (confirm(`Delete “${project.name}”? This also deletes its saved sessions.`)) action(() => request(`/projects/${project.id}`, 'DELETE'), 'Project deleted.'); }}/>)}</div> : <Empty icon="⌕" title="No matching projects" text={searchText ? 'Try a different platform, Gmail address, project name, or date phrase.' : 'Projects you create or import will appear here.'} action={<button className="primary-btn small-btn" onClick={() => setModal('project-form')}>＋ Add a project</button>}/>}
  </>;

  const renderAccounts = () => <>
    <div className="page-title-row"><div><div className="eyebrow">IDENTITY MANAGER</div><h1>Gmail accounts</h1><p>Remember which Google email you used for each build.</p></div><button className="primary-btn" onClick={() => setModal('account')}>＋ Add Gmail identity</button></div>
    <div className="security-callout"><span>i</span><div><b>Workspace labels, not mailbox access</b><p>These email addresses help you remember which account you used on Lovable, Bolt, or GitHub. They do not connect to inboxes, and you should never enter a Gmail password here.</p></div></div>
    {accounts.length ? <div className="accounts-grid">{accounts.map((a,i) => <article className="account-card" key={a.id}><div className="account-card-top"><div className="account-big-avatar" style={{'--account-color': a.color || COLORS[i%COLORS.length]}}>{initials(a.email)}</div><span className={`account-state ${a.status.toLowerCase()}`}>{a.status === 'ACTIVE' ? '● Active' : '○ Inactive'}</span></div><h3>{a.displayName || a.email.split('@')[0]}</h3><p className="account-email">{a.email}</p>{a.description && <p className="account-description">{a.description}</p>}<div className="account-stats"><span><b>{a._count?.projects ?? projects.filter(p => p.gmailAccounts?.some(x => x.gmailAccountId === a.id)).length}</b> projects</span><span><b>{a._count?.sessions ?? 0}</b> sessions</span></div><div className="account-card-bottom"><small>Added {niceDate(a.createdAt)}</small><button className="text-link" onClick={() => { setEditTarget(a); setModal('account'); }}>Edit details</button></div></article>)}</div> : <Empty icon="✉" title="No Gmail identities yet" text="Add the Google accounts you use across your AI development platforms. You can connect more than one account to a project." action={<button className="primary-btn small-btn" onClick={() => setModal('account')}>＋ Add first identity</button>}/>}
  </>;

  const renderSessions = () => <>
    <div className="page-title-row"><div><div className="eyebrow">YOUR BUILD HISTORY</div><h1>Work sessions</h1><p>Keep a reliable record of what you did and where you should continue.</p></div><button className="primary-btn" onClick={() => { setSessionProject(null); setModal('session'); }}>＋ Save a session</button></div>
    <div className="session-intro"><div className="session-intro-icon">◷</div><div><b>Make the next session easier.</b><p>Every checkpoint captures the project, Gmail identity, AI tool, completed work, blockers, and your next task.</p></div></div>
    {sessions.length ? <div className="session-timeline">{sessions.map(s => <article className="session-card" key={s.id}><div className="timeline-stem"><span/></div><div className="session-card-main"><div className="session-card-top"><div><small>{niceDate(s.startedAt)}</small><h3>{s.title}</h3></div><SourcePill source={s.project?.source || 'manual'}/></div><p className="session-project-name">{s.project?.name || 'Project'}</p>{s.completed && <div className="session-note"><b>✓ Completed</b><p>{s.completed}</p></div>}{s.incomplete && <div className="session-note"><b>↗ Still to do</b><p>{s.incomplete}</p></div>}{s.nextTask && <div className="next-task"><span>UP NEXT</span><b>{s.nextTask}</b></div>}<div className="session-badges">{s.gmailAccount?.email && <span>✉ {s.gmailAccount.email}</span>}{s.aiTool?.name && <span>✦ {s.aiTool.name}</span>}</div></div></article>)}</div> : <Empty icon="◷" title="No sessions saved yet" text="Save a work session after building to capture your progress and exact next step." action={<button className="primary-btn small-btn" onClick={() => setModal('session')}>Save first session</button>}/>}
  </>;

  const renderTools = () => <>
    <div className="page-title-row"><div><div className="eyebrow">CONNECTED WORKBENCH</div><h1>AI tools</h1><p>Track the builders, coding tools, and AI assistants used in your projects.</p></div><button className="primary-btn" onClick={() => setModal('tool')}>＋ Add custom tool</button></div>
    <div className="tools-grid">{tools.map(t => <article className="tool-card" key={t.id}><div className="tool-card-head"><SourceIcon source={t.slug}/><span className={`tool-status ${t.status.toLowerCase()}`}>{t.status}</span></div><h3>{t.name}</h3><p>{t.description || t.category}</p><div className="tool-counts"><span><b>{t._count?.projects ?? projects.filter(p => p.aiTools?.some(x => x.aiToolId === t.id)).length}</b> projects</span><span><b>{t._count?.sessions ?? 0}</b> sessions</span></div><div className="tool-card-foot">{t.websiteUrl ? <a href={t.websiteUrl} target="_blank" rel="noreferrer">Open website ↗</a> : <span>Custom tool</span>}<button className="text-link" onClick={() => { setEditTarget(t); setModal('tool'); }}>Edit</button></div></article>)}</div>
  </>;

  const renderUsage = () => <>
    <div className="page-title-row"><div><div className="eyebrow">MANUAL USAGE LOG</div><h1>Usage tracking</h1><p>Keep a record of credits and estimated costs across the tools you use.</p></div><button className="primary-btn" onClick={() => setModal('credit')}>＋ Record usage</button></div>
    <div className="usage-summary-grid"><div className="metric-card"><div className="metric-top"><span>Total credits recorded</span><span className="metric-icon indigo">⌁</span></div><strong>{Number(dashboard?.totals?.credits || 0).toLocaleString()}</strong><small>Manually entered usage</small></div><div className="metric-card"><div className="metric-top"><span>Estimated cost</span><span className="metric-icon green">$</span></div><strong>${Number(dashboard?.totals?.estimatedCost || 0).toFixed(2)}</strong><small>Based on your entries</small></div></div>
    {credits.length ? <div className="table-wrap"><table><thead><tr><th>Date</th><th>Tool</th><th>Project</th><th>Credits</th><th>Estimated cost</th><th>Notes</th></tr></thead><tbody>{credits.map(c => <tr key={c.id}><td>{niceDate(c.usageDate)}</td><td>{c.aiTool?.name || '—'}</td><td>{c.project?.name || '—'}</td><td>{c.creditsUsed}</td><td>${Number(c.estimatedCost || 0).toFixed(2)}</td><td>{c.notes || '—'}</td></tr>)}</tbody></table></div> : <Empty icon="⌁" title="No usage recorded" text="Add a manual usage entry when you want to track credits or estimated cost." action={<button className="primary-btn small-btn" onClick={() => setModal('credit')}>Record first entry</button>}/>}
    <p className="muted usage-footnote">Usage is manual. Trihub does not claim to automatically read or synchronize credits from external AI providers.</p>
  </>;

  const renderSettings = () => <>
    <div className="page-title-row"><div><div className="eyebrow">WORKSPACE CONFIGURATION</div><h1>Settings & connections</h1><p>Connect source repositories and keep your workspace secure.</p></div></div>
    <div className="integration-note"><span>✦</span><div><b>About Lovable and Bolt</b><p>They are tracked here when you add the project manually or sync the project's repository to GitHub. Direct private-workspace sync is not enabled because no official provider connection is configured.</p></div></div><div className="settings-grid"><section className="settings-card"><div className="settings-card-heading"><SourceIcon source="github" size="lg"/><div><h3>GitHub connection</h3><p>Import your repositories and detect Lovable/Bolt projects synced to GitHub.</p></div></div><div className="connection-state"><span className="connection-dot"/><span>Connect using GitHub OAuth</span></div><Field label="Attribute imported projects to Gmail identity"><select value={syncAccountId} onChange={e=>setSyncAccountId(e.target.value)}><option value="">Do not link an email automatically</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.email}</option>)}</select></Field><button className="primary-btn" onClick={syncGithub} disabled={syncing}>{syncing ? 'Opening GitHub…' : 'Connect / sync GitHub'} <span>↗</span></button><small className="settings-help">Trihub requests repository read access. The temporary access token is sent to the API for a sync and is not saved in the project database.</small></section>
      <section className="settings-card"><div className="settings-card-heading"><span className="settings-icon email-icon">✉</span><div><h3>Email verification</h3><p>Your sign-in email is managed by Supabase Auth.</p></div></div><div className="connection-state"><span className="connection-dot success"/><span>{session.user?.email_confirmed_at ? 'Email confirmed' : 'Check email verification status'}</span></div><button className="secondary-btn" onClick={async () => { const { error } = await supabase.auth.resend({ type: 'signup', email: currentEmail }); setNotice(error ? error.message : 'Verification email sent.'); }}>Resend verification email</button><small className="settings-help">For dependable delivery in production, configure a trusted SMTP provider in your Supabase project settings.</small></section>
      <section className="settings-card"><div className="settings-card-heading"><span className="settings-icon lock-icon">⌑</span><div><h3>Private workspace</h3><p>Project records are scoped to your authenticated user ID on every API request.</p></div></div><div className="connection-state"><span className="connection-dot success"/><span>Session verified by Supabase Auth</span></div><div className="settings-actions"><button className="secondary-btn" onClick={() => setModal('password')}>Change password</button><button className="secondary-btn" onClick={() => setDark(!dark)}>Switch to {dark ? 'light' : 'dark'} appearance</button></div><small className="settings-help">Never share your access token. Trihub does not store Gmail or AI-tool passwords.</small></section>
      <section className="settings-card"><div className="settings-card-heading"><span className="settings-icon info-icon">⌘</span><div><h3>API & documentation</h3><p>Backend health and OpenAPI reference.</p></div></div><div className="connection-state"><span className="connection-dot success"/><span>Node.js / Express API</span></div><a className="secondary-btn as-button" href="/api/docs" target="_blank" rel="noreferrer">Open API documentation ↗</a><small className="settings-help">The API uses PostgreSQL through Prisma, input validation, rate limiting, and per-user ownership checks.</small></section></div>
    <div className="danger-zone"><div><b>Sign out of Trihub</b><p>This ends your current authenticated session on this device.</p></div><button className="danger-btn" onClick={signOut}>Sign out</button></div>
  </>;

  const renderModal = () => {
    if (modal === 'project-form') return <Modal title={editTarget ? 'Edit project' : 'Add a project'} subtitle="Capture the important details so you can find this build again." onClose={() => { setModal(''); setEditTarget(null); }} wide><ProjectForm initial={editTarget} accounts={accounts} tools={tools} onCancel={() => { setModal(''); setEditTarget(null); }} onSave={performProjectSave} saving={busy}/></Modal>;
    if (modal === 'session') return <Modal title="Save a work session" subtitle="Leave yourself a clear checkpoint for next time." onClose={() => setModal('')} wide><SessionForm projects={projects} accounts={accounts} tools={tools} initialProject={sessionProject} onCancel={() => setModal('')} onSave={performSessionSave} saving={busy}/></Modal>;
    if (modal === 'account') return <AccountModal initial={editTarget} onClose={() => { setModal(''); setEditTarget(null); }} onSave={async form => action(async () => { if(editTarget) await request(`/gmail-accounts/${editTarget.id}`,'PATCH',form); else await request('/gmail-accounts','POST',form); }, editTarget ? 'Gmail identity updated.' : 'Gmail identity added.')} onDelete={async () => { if(confirm('Remove this workspace email label?')) await action(() => request(`/gmail-accounts/${editTarget.id}`,'DELETE'),'Gmail identity removed.'); }}/>
    if (modal === 'tool') return <ToolModal initial={editTarget} onClose={() => { setModal(''); setEditTarget(null); }} onSave={async form => action(async () => { if(editTarget) await request(`/ai-tools/${editTarget.id}`,'PATCH',form); else await request('/ai-tools','POST',form); }, editTarget ? 'Tool updated.' : 'Custom tool added.')}/>
    if (modal === 'password') return <PasswordModal onClose={() => setModal('')} onSave={async password => { const { error } = await supabase.auth.updateUser({ password }); if (error) throw error; setModal(''); setNotice('Password changed successfully.'); }}/>;
    if (modal === 'credit') return <CreditModal projects={projects} accounts={accounts} tools={tools} onClose={() => setModal('')} onSave={async form => action(() => request('/credits','POST',form),'Usage recorded.')}/>
    if (modal === 'project') return <Modal title={selectedProject?.name || 'Project details'} subtitle="Project memory and resume context" onClose={() => { setModal(''); setSelectedProject(null); }} wide><div className="project-detail"><div className="project-detail-head"><SourcePill source={selectedProject?.source}/><StatusPill status={selectedProject?.status}/><button className="text-link" onClick={() => { setEditTarget(selectedProject); setModal('project-form'); }}>Edit project details ↗</button></div><p>{selectedProject?.description || 'No project description saved.'}</p><div className="detail-links">{selectedProject?.repositoryUrl && <a href={selectedProject.repositoryUrl} target="_blank" rel="noreferrer">Repository ↗</a>}{selectedProject?.deploymentUrl && <a href={selectedProject.deploymentUrl} target="_blank" rel="noreferrer">Live app ↗</a>}{selectedProject?.documentationUrl && <a href={selectedProject.documentationUrl} target="_blank" rel="noreferrer">Documentation ↗</a>}</div><div className="resume-box"><div className="eyebrow">CONTINUE WHERE YOU LEFT OFF</div>{resume ? <><div className="resume-facts"><div><small>Last used Gmail</small><b>{resume.lastUsedGmail || 'Not recorded'}</b></div><div><small>Last used tool</small><b>{resume.lastUsedTool || 'Not recorded'}</b></div><div><small>Last session</small><b>{niceDate(resume.lastSessionDate)}</b></div></div>{[['WHAT YOU WERE WORKING ON',resume.whatWasWorkingOn],['COMPLETED',resume.completed],['STILL TO DO',resume.incomplete],['BLOCKERS',resume.problems],['IMPORTANT DECISIONS',resume.importantDecisions],['NEXT TASK',resume.nextTask],['NOTES',resume.notes]].filter(([k,v]) => v).map(([k,v]) => <div className="resume-field" key={k}><small>{k}</small><p>{v}</p></div>)}{resume.conversationUrl && <a className="resume-conversation" href={resume.conversationUrl} target="_blank" rel="noreferrer">Open previous AI conversation ↗</a>}{resume.repositoryUrl && <a className="resume-conversation" href={resume.repositoryUrl} target="_blank" rel="noreferrer">Open repository ↗</a>}</> : <div className="muted">{error ? 'Resume details could not be loaded.' : 'Loading project memory…'}</div>}</div><button className="primary-btn" onClick={() => { setSessionProject(selectedProject); setModal('session'); }}>＋ Save next work session</button></div></Modal>;
    return null;
  };

  return <div className="app-shell">{renderSidebar()}<div className="main-area">{renderTopbar()}<main className="page-content">
    {error && <div className="toast error-toast"><span>!</span>{error}<button onClick={() => setError('')}>×</button></div>}
    {notice && <div className="toast success-toast"><span>✓</span>{notice}<button onClick={() => setNotice('')}>×</button></div>}
    {busy && <div className="loading-line"><span/></div>}
    {page === 'overview' && renderOverview()}{page === 'projects' && renderProjects()}{page === 'accounts' && renderAccounts()}{page === 'sessions' && renderSessions()}{page === 'tools' && renderTools()}{page === 'usage' && renderUsage()}{page === 'settings' && renderSettings()}
    <footer className="app-footer"><span>TRIHUB WORKSPACE</span><span>YOUR BUILDS, REMEMBERED.</span><span>Asia/Kathmandu · UTC+05:45</span></footer>
  </main></div>{renderModal()}</div>;
}

function AccountModal({ initial, onClose, onSave, onDelete }) {
  const [form, setForm] = useState({ email: initial?.email || '', displayName: initial?.displayName || '', description: initial?.description || '', color: initial?.color || '#8b9cff', notes: initial?.notes || '', status: initial?.status || 'ACTIVE' });
  const update = (k,v) => setForm(f => ({...f,[k]:v}));
  return <Modal title={initial ? 'Edit Gmail identity' : 'Add Gmail identity'} subtitle="Add an address you use on AI development platforms." onClose={onClose}><form className="modal-form" onSubmit={e => {e.preventDefault(); onSave(form);}}><Field label="Gmail address"><input type="email" value={form.email} onChange={e => update('email',e.target.value)} placeholder="you@gmail.com" required/></Field><Field label="Display name"><input value={form.displayName} onChange={e => update('displayName',e.target.value)} placeholder="Personal / Study / Client"/></Field><Field label="Description"><input value={form.description} onChange={e => update('description',e.target.value)} placeholder="What do you use this account for?"/></Field><div className="form-grid"><Field label="Color label"><input type="color" value={form.color} onChange={e => update('color',e.target.value)}/></Field><Field label="Status"><select value={form.status} onChange={e => update('status',e.target.value)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></Field></div><Field label="Private notes"><textarea rows="2" value={form.notes} onChange={e => update('notes',e.target.value)}/></Field><div className="inline-warning">This only saves an account label. It does not verify mailbox ownership or connect to Gmail.</div><div className="modal-actions">{initial && <button type="button" className="danger-btn" onClick={onDelete}>Remove</button>}<span className="modal-spacer"/><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button className="primary-btn">{initial ? 'Save changes' : 'Add account'} →</button></div></form></Modal>;
}
function ToolModal({ initial, onClose, onSave }) {
 const [form,setForm] = useState({name:initial?.name||'',websiteUrl:initial?.websiteUrl||'',logoUrl:initial?.logoUrl||'',description:initial?.description||'',category:initial?.category||'AI development'}); const update=(k,v)=>setForm(f=>({...f,[k]:v}));
 return <Modal title={initial?'Edit AI tool':'Add custom AI tool'} subtitle="Add an AI tool that you use in your workflow." onClose={onClose}><form className="modal-form" onSubmit={e=>{e.preventDefault();onSave(form);}}><Field label="Tool name"><input value={form.name} onChange={e=>update('name',e.target.value)} placeholder="e.g. Firebase Studio" minLength={2} required/></Field><Field label="Website URL"><input type="url" value={form.websiteUrl} onChange={e=>update('websiteUrl',e.target.value)} placeholder="https://…"/></Field><Field label="Logo URL (optional)"><input type="url" value={form.logoUrl} onChange={e=>update('logoUrl',e.target.value)} placeholder="https://…"/></Field><Field label="Description"><textarea rows="2" value={form.description} onChange={e=>update('description',e.target.value)}/></Field><Field label="Category"><input value={form.category} onChange={e=>update('category',e.target.value)}/></Field><div className="modal-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button className="primary-btn">Save tool →</button></div></form></Modal>;
}
function CreditModal({ projects, accounts, tools, onClose, onSave }) {
 const [form,setForm]=useState({projectId:'',gmailAccountId:'',aiToolId:'',creditsUsed:'',estimatedCost:'',notes:''}); const update=(k,v)=>setForm(f=>({...f,[k]:v}));
 return <Modal title="Record AI usage" subtitle="Enter usage details manually. External provider data is not automatically synchronized." onClose={onClose}><form className="modal-form" onSubmit={e=>{e.preventDefault();onSave({...form,projectId:form.projectId||null,gmailAccountId:form.gmailAccountId||null,aiToolId:form.aiToolId||null,creditsUsed:Number(form.creditsUsed),estimatedCost:Number(form.estimatedCost||0)});}}><Field label="AI tool"><select value={form.aiToolId} onChange={e=>update('aiToolId',e.target.value)}><option value="">Not selected</option>{tools.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></Field><Field label="Project"><select value={form.projectId} onChange={e=>update('projectId',e.target.value)}><option value="">Not selected</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field><Field label="Gmail account"><select value={form.gmailAccountId} onChange={e=>update('gmailAccountId',e.target.value)}><option value="">Not selected</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.email}</option>)}</select></Field><div className="form-grid"><Field label="Credits used"><input type="number" min="0" step="any" value={form.creditsUsed} onChange={e=>update('creditsUsed',e.target.value)} required/></Field><Field label="Estimated cost ($)"><input type="number" min="0" step="0.01" value={form.estimatedCost} onChange={e=>update('estimatedCost',e.target.value)}/></Field></div><Field label="Notes"><textarea rows="2" value={form.notes} onChange={e=>update('notes',e.target.value)}/></Field><div className="modal-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button className="primary-btn">Save usage →</button></div></form></Modal>;
}

function ResetPassword({ onDone }) {
  const [password,setPassword] = useState(''); const [confirm,setConfirm] = useState(''); const [busy,setBusy] = useState(false); const [error,setError] = useState(''); const [done,setDone] = useState(false);
  const submit = async e => { e.preventDefault(); setError(''); if(password.length < 8) return setError('Use at least 8 characters.'); if(password !== confirm) return setError('Passwords do not match.'); setBusy(true); const { error: updateError } = await supabase.auth.updateUser({password}); setBusy(false); if(updateError) setError(updateError.message); else { setDone(true); setTimeout(() => { onDone(); location.replace('/'); }, 900); } };
  return <div className="auth-shell reset-shell"><div className="auth-panel reset-panel"><div className="auth-panel-top"><span className="mobile-brand">trihub<span>.</span></span><span className="secure-label"><span/> SECURE PASSWORD RESET</span></div><div className="auth-form-wrap"><div className="eyebrow">ACCOUNT SECURITY</div><h1>Set a new password</h1><p className="auth-sub">Choose a new password for your Trihub account.</p>{done ? <div className="notice success">Password updated. Redirecting to your workspace…</div> : <form className="auth-form" onSubmit={submit}><label>New password<input type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><label>Confirm new password<input type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label><button className="primary-btn auth-submit" disabled={busy}>{busy?'Updating…':'Update password'} <span>→</span></button>{error && <div className="notice error">{error}</div>}</form>}</div><div className="auth-bottom">© 2026 TRIHUB <span>ACCOUNT SECURITY</span></div></div></div>;
}
function PasswordModal({ onClose, onSave }) {
 const [password,setPassword]=useState(''); const [confirm,setConfirm]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 return <Modal title="Change password" subtitle="Use at least 8 characters for your new password." onClose={onClose}><form className="modal-form" onSubmit={async e=>{e.preventDefault();if(password!==confirm)return setError('Passwords do not match.');setBusy(true);try{await onSave(password);setBusy(false);}catch(e){setBusy(false);setError(e.message || 'Password could not be changed.');}}}><Field label="New password"><input type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="new-password"/></Field><Field label="Confirm new password"><input type="password" minLength={8} value={confirm} onChange={e=>setConfirm(e.target.value)} required autoComplete="new-password"/></Field>{error && <div className="notice error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button className="primary-btn" disabled={busy}>{busy?'Updating…':'Update password'} →</button></div></form></Modal>;
}
