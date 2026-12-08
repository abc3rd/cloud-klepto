import { base44, supabase } from '@/api/base44Client';

// Sovereign MFA, backed by Supabase Auth's built-in TOTP factors.
// The old version drove Base44's platform MFA endpoints
// (/api/apps/<id>/auth/mfa/...) through a PKCE handoff. Those endpoints are
// gone. What Supabase supports — authenticator-app (TOTP) enrollment,
// challenge and verification, factor removal — is wired here behind the
// same exported functions and result shapes the components already use.
// What it does not support — SMS factors, remembered/trusted devices, the
// platform handoff page — throws a clear MfaError instead of calling out.

export class MfaError extends Error {
  constructor(message, status, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
  // The challenge or grant is gone (expired or used up): sign in again.
  get mustSignInAgain() {
    return this.status === 401;
  }
}

const SMS_UNSUPPORTED = 'Text-message two-factor is not available on the sovereign stack. Use your authenticator app instead.';

async function verifiedTotpFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new MfaError(error.message);
  const all = data?.all || data?.totp || [];
  return all.filter((f) => f.factor_type === 'totp' && (f.status === 'verified' || !f.status));
}

async function sessionTokens(manage) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token || null;
  return manage
    ? { access_token: token, mfa_management_token: token }
    : { access_token: token };
}

async function challengeAndVerify(factorId, code) {
  const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
  if (challengeError) throw new MfaError(challengeError.message);
  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code,
  });
  if (verifyError) throw new MfaError(verifyError.message);
}

// One MFA credential (the live Supabase session) and every call made with it.
// `challenge` is the object produced by signInToManageMfa / loginWithMfa:
// { mfa_session_token, mfa_methods, next_step?, manage? }.
export function mfaSession(challenge) {
  const manage = !!challenge?.manage;
  let pendingFactorId = null;
  return {
    // Sign-in with an enrolled method. method: 'totp' | 'sms'
    async verify(code, method) {
      if (method && method !== 'totp') throw new MfaError(SMS_UNSUPPORTED, 400);
      const factors = await verifiedTotpFactors();
      if (!factors.length) throw new MfaError('No authenticator is enrolled for this account.', 400);
      await challengeAndVerify(factors[0].id, code);
      return sessionTokens(manage);
    },
    async sendSignInCode() {
      throw new MfaError(SMS_UNSUPPORTED, 400);
    },
    // Enrollment, and adding or replacing a method during management.
    async setupAuthenticator() {
      // An abandoned enrollment leaves an unverified factor behind, and
      // Supabase refuses a second one — clear it before starting fresh.
      const { data: listed } = await supabase.auth.mfa.listFactors();
      const stale = (listed?.all || []).filter(
        (f) => f.factor_type === 'totp' && f.status === 'unverified'
      );
      for (const factor of stale) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Cloud Klepto',
      });
      if (error) throw new MfaError(error.message);
      pendingFactorId = data.id;
      const secret = data.totp.secret;
      return {
        secret,
        secret_formatted: secret.replace(/(.{4})/g, '$1 ').trim(),
        qr_code: data.totp.qr_code,
        factor_id: data.id,
      };
    },
    async confirmAuthenticator(code) {
      if (!pendingFactorId) throw new MfaError('Start authenticator setup again.', 400);
      await challengeAndVerify(pendingFactorId, code);
      pendingFactorId = null;
      return sessionTokens(manage);
    },
    async sendPhoneCode() {
      throw new MfaError(SMS_UNSUPPORTED, 400);
    },
    async confirmPhone() {
      throw new MfaError(SMS_UNSUPPORTED, 400);
    },
    // Management only.
    async status() {
      const factors = await verifiedTotpFactors();
      return { methods: factors.length ? ['totp'] : [], phone_hint: null };
    },
    async sendProofCode() {
      throw new MfaError(SMS_UNSUPPORTED, 400);
    },
    async removeMethod(method, code) {
      if (method !== 'totp') throw new MfaError(SMS_UNSUPPORTED, 400);
      const factors = await verifiedTotpFactors();
      if (!factors.length) throw new MfaError('No authenticator is enrolled for this account.', 400);
      // A fresh code from the method itself is the proof, then unenroll.
      await challengeAndVerify(factors[0].id, code);
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factors[0].id });
      if (error) throw new MfaError(error.message);
      return {};
    },
    async forgetDevices() {
      throw new MfaError('Remembered devices are not part of the sovereign stack.', 400);
    },
  };
}

// Password sign-in that opens factor management instead of signing in.
export async function signInToManageMfa(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new MfaError(error.message, 401);
  const factors = await verifiedTotpFactors();
  const token = data.session?.access_token || null;
  if (!factors.length) {
    return { mfa_session_token: token, next_step: 'enroll', mfa_methods: [], manage: true };
  }
  return { mfa_session_token: token, mfa_methods: ['totp'], manage: true };
}

let resumed;

// Picks up the challenge continueMfa stashed before navigating to /mfa.
// There is no platform handoff code on the sovereign stack: OAuth providers
// return straight into the app with a session, so without a stashed
// challenge this resolves to null and /mfa shows its sign-in form.
export function resumeMfa() {
  resumed ||= (async () => {
    const raw = sessionStorage.getItem('klepto-mfa-challenge');
    if (raw) {
      sessionStorage.removeItem('klepto-mfa-challenge');
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return null;
  })();
  return resumed;
}

// The app's own sign-in settings on the sovereign stack. MFA is optional
// (per-user enrollment), and provider availability is decided by the
// Supabase project's configured providers, so no enable_* flags are
// returned — the /mfa page's defaults then offer Google, matching the
// primary provider button on /login and /register.
export async function loadSignInOptions() {
  return { name: 'Cloud Klepto', auth_config: { mfa_policy: 'optional' } };
}

// provider: 'google' | 'microsoft' | 'facebook' | 'apple'. Enterprise SSO
// has no sovereign equivalent and throws. With manage, the sign-in lands
// back in the app signed in; factor management then starts from /mfa's
// password form (the platform's manage handoff no longer exists).
export async function signInWithProvider(provider, returnTo, { manage = false } = {}) {
  void manage;
  if (provider === 'sso') {
    throw new MfaError('Enterprise SSO is not available on the sovereign stack.', 400);
  }
  return base44.auth.loginWithProvider(provider, returnTo);
}

// After MFA: a popup sign-in hands the session to the window that opened it; otherwise go on.
export function finishSignIn(accessToken, returnTo) {
  if (new URLSearchParams(window.location.search).get('popup') === '1' && window.opener) {
    window.opener.postMessage({ access_token: accessToken }, window.location.origin);
    window.close();
    return;
  }
  window.location.href = returnTo;
}
