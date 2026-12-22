import { useState } from 'react';
import { supabase } from './backend.js';

export default function Login() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const submit = async (event) => {
    event.preventDefault(); setNotice(null);
    if (!supabase) { setNotice({ type: 'error', text: 'Authentication is not configured yet. Add the Supabase URL and anon key in your .env file.' }); return; }
    if (mode === 'signup' && password !== confirm) { setNotice({ type: 'error', text: 'The passwords do not match.' }); return; }
    setBusy(true);
    try {
      let result;
      if (mode === 'signup') result = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: location.origin } });
      else if (mode === 'reset') result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/` });
      else result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (mode === 'signup') setNotice({ type: 'success', text: 'Verification email sent. Open the email and confirm your address before signing in. Check Spam if it is missing.' });
      else if (mode === 'reset') setNotice({ type: 'success', text: 'Password reset instructions have been sent when this email is registered. Check your inbox and Spam folder.' });
      else if (result.data?.session) location.reload();
      else setNotice({ type: 'success', text: 'Check your email to complete verification.' });
    } catch (error) { setNotice({ type: 'error', text: error.message || 'Unable to complete authentication.' }); }
    finally { setBusy(false); }
  };

  const google = async () => {
    if (!supabase) return setNotice({ type: 'error', text: 'Supabase is not configured.' });
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } });
    if (error) setNotice({ type: 'error', text: error.message });
    setBusy(false);
  };

  return (
    <div className="auth-shell">
      <div className="auth-visual"><div className="auth-orb orb-one"/><div className="auth-orb orb-two"/><div className="auth-visual-inner">
        <div className="brand-lockup"><span className="brand-symbol"><i/><i/><i/></span><span>trihub</span></div>
        <div className="auth-headline">Every build.<br/><span>One workspace.</span></div>
        <p className="auth-caption">A clear memory for every project you create across the tools you use.</p>
        <div className="mini-platforms"><span className="platform-pill gh"><b>GH</b> GitHub</span><span className="platform-pill lv"><b>✦</b> Lovable</span><span className="platform-pill bt"><b>ϟ</b> Bolt</span></div>
        <div className="auth-footnote">PROJECT MEMORY · WORK HISTORY · SMART RESUME</div>
      </div></div>
      <div className="auth-panel"><div className="auth-panel-top"><span className="mobile-brand">trihub<span>.</span></span><span className="secure-label"><span/> PRIVATE WORKSPACE</span></div>
        <div className="auth-form-wrap">
          <div className="eyebrow">YOUR BUILDER WORKSPACE</div>
          <h1>{mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset password' : 'Welcome back'}</h1>
          <p className="auth-sub">{mode === 'signup' ? 'Start keeping all your AI projects in one place.' : mode === 'reset' ? 'We will email you a secure password reset link.' : 'Sign in to continue where you left off.'}</p>
          <form onSubmit={submit} className="auth-form">
            <label>Email address<input type="email" autoComplete="email" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} required/></label>
            {mode !== 'reset' && <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required/></label>}
            {mode === 'signup' && <label>Confirm password<input type="password" autoComplete="new-password" placeholder="Enter password again" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} required/></label>}
            {mode === 'login' && <button type="button" className="text-link forgot-link" onClick={() => { setMode('reset'); setNotice(null); }}>Forgot password?</button>}
            <button className="primary-btn auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create secure account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}<span>→</span></button>
          </form>
          {mode === 'login' && <><div className="auth-divider"><span/>OR CONTINUE WITH<span/></div><button className="google-btn" onClick={google} disabled={busy}><span className="google-g">G</span> Continue with Google</button></>}
          {notice && <div className={`notice ${notice.type}`} role="status">{notice.text}</div>}
          <p className="auth-switch">{mode === 'signup' ? 'Already have an account?' : mode === 'reset' ? 'Remembered your password?' : 'New to Trihub?'} <button className="text-link" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setNotice(null); }}>{mode === 'signup' || mode === 'reset' ? 'Sign in' : 'Create an account'}</button></p>
          <p className="privacy-note"><span>⌑</span> Your workspace is private. We never ask for or store your Gmail password.</p>
        </div>
        <div className="auth-bottom">© 2026 TRIHUB <span>BUILT FOR PEOPLE WHO BUILD</span></div>
      </div>
    </div>
  );
}
