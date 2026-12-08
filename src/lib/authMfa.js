import { base44, supabase } from '@/api/base44Client';

// Sovereign sign-in helpers (Supabase Auth). The old version posted to
// Base44's platform auth endpoints and handed off to its hosted MFA page;
// both are gone. Password sign-in runs here, and when the account has a
// TOTP factor enrolled and a step-up is due, the caller gets an MFA
// challenge object in the same shape the /mfa page already consumes.

export async function loginWithMfa(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  const token = data.session?.access_token || null;
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.currentLevel === 'aal1' && aal.nextLevel === 'aal2') {
    return { mfa_required: true, mfa_session_token: token, mfa_methods: ['totp'] };
  }
  return { access_token: token };
}

// Hands the challenge to the app's own /mfa page (resumeMfa picks it up).
export async function continueMfa(result, returnTo) {
  sessionStorage.setItem('klepto-mfa-challenge', JSON.stringify(result));
  const url = new URL('/mfa', window.location.origin);
  if (returnTo) url.search = new URLSearchParams({ from_url: returnTo });
  window.location.assign(url.href);
}

// provider: 'google' | 'microsoft' | 'facebook' | 'apple'
export async function loginWithSocial(provider, returnTo) {
  return base44.auth.loginWithProvider(provider, returnTo);
}

export function loginWithGoogle(returnTo) {
  return loginWithSocial('google', returnTo);
}
