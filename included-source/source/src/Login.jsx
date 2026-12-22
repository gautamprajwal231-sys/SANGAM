import { useState } from 'react';
import { supabase } from './backend.js';

export default function Login({ toggle }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [isNew, setNew] = useState(false), [msg, setMsg] = useState('');
  const run = async (fn) => {
    if (!supabase) return setMsg('Add your Supabase keys first (see README).');
    const { data, error } = await fn(supabase.auth);
    if (error) return setMsg(error.message);
    if (data?.user && !data.session) setMsg('Verification email sent. Check your inbox and Spam folder.');
    else if (data?.session) location.reload();
  };
  const options = { emailRedirectTo: location.origin };
  return (
    <main className="shell access login">
      <nav className="topbar" aria-label="Trihub">
        <span className="wordmark"><i aria-hidden="true" />Trihub</span>
        <div className="actions">{toggle}</div>
      </nav>
      <div className="orbit" aria-hidden="true" />
      <section className="access-content">
        <h1>{isNew ? 'Create account' : 'Sign in to Trihub'}</h1>
        <p className="sub">All your GitHub, Lovable and Bolt projects in one place.</p>
        <div className="composer"><div className="inner">
          <input type="email" aria-label="Gmail address" placeholder="Gmail address" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" aria-label="Trihub password" placeholder="Trihub password (not your Gmail password)" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="big send" onClick={() => run((a) => (isNew ? a.signUp({ email, password, options }) : a.signInWithPassword({ email, password })))}>{isNew ? 'Sign up' : 'Sign in'}</button>
          <div className="auth-divider" aria-hidden="true" />
          <button className="big google" onClick={() => run((a) => a.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } }))}><i aria-hidden="true" />Continue with Google</button>
        </div></div>
        <button className="switch-auth" onClick={() => setNew(!isNew)}>{isNew ? 'I already have an account' : 'Create an account'}</button>
        {msg && <p className="answer" role="status">{msg}</p>}
      </section>
    </main>
  );
}
