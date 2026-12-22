import { useState, useEffect } from 'react';
import { PLATFORMS as P, COLORS } from './data.js';
import { search } from './search.js';
import Login from './Login.jsx';
import { request, supabase, connectGithub } from './backend.js';
import { surge } from './wave.js';

const ICONS = {
  github: 'M7 4v16M7 14c6 0 10-2 10-7M7 4h.01M7 20h.01M17 7h.01',
  lovable: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  bolt: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
};

export default function App() {
  const [dark, setDark] = useState(() => {
    try { const t = localStorage.getItem('theme'); if (t) return t === 'dark'; } catch (e) {}
    return !matchMedia('(prefers-color-scheme: light)').matches;
  });
  const [ask, setAsk] = useState('');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
    surge(0.8);
  }, [dark]);
  const toggle = <button className="theme" onClick={() => setDark(!dark)}>{dark ? '☀ Light mode' : '☾ Dark mode'}</button>;
  const load = (d) => { setData(d); setOn(d.apps); };
  const api = async (url, method = 'GET') => {
    let d;
    try { d = await request(url, method); } catch (e) { return alert(e.message); }
    if (!d) return setStep('login');
    load(d);
    setStep((x) => (x === 'login' ? (d.apps.github && !window.location.search.includes('connect') ? 'list' : 'connect') : x));
    return true;
  };
  useEffect(() => { if (supabase) api('/api/me'); }, []);
  const [on, setOn] = useState({});
  useEffect(() => {
    if (!on.github) return;
    const timer = setInterval(() => api('/api/sync', 'POST'), 600000);
    return () => clearInterval(timer);
  }, [on.github]);
  useEffect(() => { if (on.github && !data.projects.length) api('/api/sync', 'POST'); }, [on.github]);
  const disconnect = (k) => {
    api(`/api/apps/${k}`, 'DELETE');
    
    setSel('all'); setAsk('');
  };
  const [step, setStep] = useState('login');
  const [data, setData] = useState({ accounts: [], projects: [] });
  const [sel, setSel] = useState('all');
  const [text, setText] = useState('');
  const [sync, setSync] = useState('Check for new projects');
  const accounts = data.accounts;
  const [acct, setAcct] = useState('');
  const [open, setOpen] = useState('');
  const keys = Object.keys(P);
  const midnight = (d) => new Date(d).setHours(0, 0, 0, 0);
  const all = data.projects.map((p) => ({ ...p, ago: Math.round((midnight(Date.now()) - midnight(p.last)) / 864e5) }))
    .filter((p) => on[p.src] && (!acct || p.acct === acct));
  const found = search(all, text);
  const { apps, day } = found;
  const rows = found.rows.filter((p) => sel === 'all' || apps.length || p.src === sel);
  const missing = apps.filter((k) => !on[k]);
  const hours = rows.reduce((n, p) => n + p.hours, 0);
  const when = (n) => (n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${n} days ago`);
  const addAccount = () => { supabase.auth.signOut().then(() => setStep('login')); };
  const reset = () => { setText(''); setSel('all'); };
  const show = () => { surge(1); document.getElementById('results').scrollIntoView({ behavior: 'smooth' }); };
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); show(); } };

  if (step === 'login') return <Login toggle={toggle} />;
  if (step === 'connect') return (
    <main className="shell access">
      <nav className="topbar" aria-label="Trihub">
        <span className="wordmark"><i aria-hidden="true" />Trihub</span>
        <div className="actions">{toggle}</div>
      </nav>
      <div className="orbit" aria-hidden="true" />
      <section className="access-content">
        <h1>Connect your apps</h1>
        <p className="sub">You approve this once. Start with GitHub.</p>
        <div className="connection-list">
          {[['github', 'Lists your repositories'], ['lovable', 'Through projects you sync to GitHub'], ['bolt', 'Through projects you sync to GitHub']].map(([k, info]) => (
            <div className="card row" key={k}>
              <div><b>{P[k]}</b><span>{info}</span></div>
              {!on[k] ? <button disabled={k !== 'github' && !on.github} onClick={() => { if (k === 'github') connectGithub(); else api(`/api/apps/${k}`, 'POST'); }}>Connect</button>
                : ask === k ? <div className="confirm">
                    {k === 'github' && <span>This also disconnects Lovable and Bolt.</span>}
                    <button className="danger" onClick={() => disconnect(k)}>Yes, disconnect</button>
                    <button onClick={() => setAsk('')}>Keep</button>
                  </div>
                : <button onClick={() => setAsk(k)}>Disconnect</button>}
            </div>
          ))}
          <button className="big send" disabled={!on.github} onClick={() => setStep('list')}>See my projects</button>
        </div>
      </section>
    </main>
  );

  return (
    <main className="shell dashboard">
      <nav className="topbar" aria-label="Trihub"><span className="wordmark"><i aria-hidden="true" />Trihub</span><div className="actions">{toggle}<button className="manage" onClick={() => setStep('connect')}>Manage apps</button></div></nav>
      <div className="orbit" aria-hidden="true" />
      <section className="search-area">
        <header className="intro">
          <h1>Find any of your projects</h1>
          <p className="sub">Your GitHub, Lovable and Bolt work in one place. Type a name below, or pick an app to see its projects.</p>
        </header>
        <div className="accounts">
          <select aria-label="Google account" value={acct} onChange={(e) => setAcct(e.target.value)}>
            <option value="">All {accounts.length} Google accounts</option>
            {accounts.map((x) => <option key={x}>{x}</option>)}
          </select>
          <button onClick={addAccount}>+ Add account</button>
        </div>
        <div className="stats">
          {['github', 'lovable', 'bolt'].map((k) => (
            <button key={k} className="stat" style={{ '--c': COLORS[k] }} aria-pressed={sel === k} onClick={() => on[k] ? setSel(sel === k ? 'all' : k) : setStep('connect')}>
              <i className="logo" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ICONS[k]} /></svg><img src={`/logos/${k}.png`} alt="" onError={(e) => e.target.remove()} /></i>
              <span className="stat-name">{P[k]}</span><strong>{on[k] ? all.filter((p) => p.src === k).length : '+'}</strong><span className="stat-caption">{on[k] ? 'projects' : 'Connect'}</span>
            </button>
          ))}
        </div>
        <div className="composer"><div className="inner">
          <textarea aria-label="Type a project name" placeholder="Type a project name here…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
          <div className="bar">
            <span className="hint">Try:</span>
            {['github ma kun project banako the', 'bolt ma kun project banako the'].map((w) => <button key={w} onClick={() => { setText(w); setSel('all'); surge(1); }}>{w}</button>)}
            <button className="send" onClick={show}>Show results ↓</button>
          </div>
        </div></div>
      </section>
      <section className="results-area">
        <div className="tabs">
          {keys.map((k) => <button key={k} aria-pressed={sel === k} onClick={() => setSel(k)}>{P[k]}</button>)}
          <button className="sync" onClick={() => { surge(1.2); setSync('Checking…'); api('/api/sync', 'POST').then((ok) => setSync(ok ? 'Up to date' : 'Try again')); }}>{sync}</button>
        </div>
        <p id="results" className="count" aria-live="polite">{rows.length} projects, about {hours} hours {(text || sel !== 'all' || acct) && <button onClick={() => { reset(); setAcct(''); }}>Show all</button>}</p>
        {missing.map((k) => <p className="answer" key={k}>{P[k]} is not connected. <button onClick={() => setStep('connect')}>Connect {P[k]}</button></p>)}
        {text && rows.length > 0 && <p className="answer">{rows.length === 1 ? `${rows[0].name} was made` : `${rows.length} projects were made`}{day !== null && ` ${when(day).toLowerCase()}`} from {[...new Set(rows.map((p) => p.acct))].join(', ')}: {rows.map((p) => p.name).join(', ')}.</p>}
        <div className="grid">
          {rows.length ? rows.map((p) => (
            <div className="card" key={p.id} style={{ '--c': COLORS[p.src] }}>
              <b>{p.name}</b><span>{p.type} · about {p.hours} h · {when(p.ago)}</span>
              <span className="acct">{p.acct}</span>
              <em>{P[p.src]}</em>
              <button onClick={() => setOpen(open === p.id ? '' : p.id)} aria-expanded={open === p.id}>{open === p.id ? 'Hide files' : `Files (${p.files.length})`}</button>
              {open === p.id && <ul>{p.files.map((f) => <li key={f}>{f}</li>)}</ul>}
            </div>
          )) : <p>No matching project. Press “Show all” to start again.</p>}
        </div>
      </section>
    </main>
  );
}
