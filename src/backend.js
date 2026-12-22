import { createClient } from '@supabase/supabase-js';

const runtimeConfig = typeof window !== 'undefined' ? (window.__TRIHUB_CONFIG__ || {}) : {};
const url = runtimeConfig.supabaseUrl || import.meta.env.VITE_SUPABASE_URL;
const anonKey = runtimeConfig.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && anonKey ? createClient(url, anonKey, {
  auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
}) : null;

export async function request(path, method = 'GET', body) {
  if (!supabase) throw new Error('Supabase is not configured. Add the required VITE_SUPABASE values to .env.');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Your session has expired. Please sign in again.');
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || `Request failed (${response.status}).`);
  return payload.data;
}

export async function connectGithub() {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: identityData, error: identityError } = await supabase.auth.getUserIdentities();
  if (identityError) throw identityError;
  const linked = identityData?.identities?.some((identity) => identity.provider === 'github');
  const options = { scopes: 'repo read:user', redirectTo: `${location.origin}/?github=connected` };
  const result = linked
    ? await supabase.auth.signInWithOAuth({ provider: 'github', options })
    : await supabase.auth.linkIdentity({ provider: 'github', options });
  if (result.error) throw result.error;
}
