// Sovereign data layer for Cloud Klepto.
// Drop-in replacement for the old @base44/sdk client: same `base44` surface
// (entities / auth / functions / integrations / analytics) backed by Brad's
// own Supabase project (ref nrvxfjnpfiuutuuepjxj). No Base44 dependency
// remains here.
//
// Owner order, 2026-12-08 (Brad): Cloud Klepto is item-for-item only.
// Monetary features are stripped from this build — no Polar checkout, no
// payments, no premium tier. The LeasePayment and PremiumStatus entities are
// NOT wired up, and the stripped server functions throw a "removed" error
// instead of the phase-two error. The original code remains in git history.
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const TABLE_MAP = {
  "LoanItem": "klepto_loan_items",
  "TradeLedgerEntry": "klepto_trade_ledger_entries",
  "ItemRequest": "klepto_item_requests",
  "ContactEntry": "klepto_contact_entries",
  "BorrowerRating": "klepto_borrower_ratings",
  "PushSubscription": "klepto_push_subscriptions",
  "SheetExportConfig": "klepto_sheet_export_configs",
  "User": "klepto_users"
};
const COLUMNS = {
  "LoanItem": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "item_name", "item_description", "item_photo", "tag",
    "lender_email", "lender_name", "borrower_email", "borrower_name",
    "status", "loan_date", "due_date", "return_date", "return_photo",
    "notes", "late_fee", "is_lease", "lease_frequency", "lease_amount",
    "condition_at_loan", "condition_at_return",
    "tracker_type", "tracker_url", "tracker_location",
    "kind", "trade_item_name", "trade_item_photo", "keep_for_good"
  ],
  "TradeLedgerEntry": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "party_a_email", "party_b_email", "party_a_name", "party_b_name",
    "loan_id", "item_name", "event_type", "event_detail", "initiated_by_email",
    "confirmed_by_a", "confirmed_by_b", "requires_confirmation",
    "event_date", "description"
  ],
  "ItemRequest": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "requester_name", "requester_email", "lender_name", "lender_email",
    "item_name", "item_description", "requested_from_date", "requested_to_date",
    "status", "message", "description"
  ],
  "ContactEntry": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "owner_email", "name", "email", "phone", "kleptokontact",
    "on_klepto", "source", "description"
  ],
  "BorrowerRating": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "loan_id", "lender_email", "lender_name", "borrower_email", "borrower_name",
    "item_name", "stars", "condition_feedback", "reliability",
    "comment", "description"
  ],
  "PushSubscription": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "user_email", "subscription_json", "endpoint", "description"
  ],
  "SheetExportConfig": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "user_email", "spreadsheet_id", "spreadsheet_url",
    "active_sheet", "history_sheet", "description"
  ],
  "User": [
    "id", "created_date", "updated_date", "created_by", "created_by_id",
    "email", "full_name", "role", "kleptokontact"
  ]
};

const cleanPayload = (entity, data) => {
  const allowed = new Set(COLUMNS[entity] || []);
  const out = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (allowed.has(k) && k !== 'id') out[k] = v;
  }
  return out;
};

const applySort = (query, sort) => {
  const s = sort || '-created_date';
  const desc = s.startsWith('-');
  const col = s.replace(/^-/, '');
  return query.order(col, { ascending: !desc });
};

async function currentAuthUser() {
  const { data } = await supabase.auth.getUser();
  return data?.user || null;
}

async function ensureProfile(authUser) {
  const { data: existing } = await supabase
    .from('klepto_users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();
  if (existing) return existing;
  const profile = {
    id: authUser.id,
    email: authUser.email,
    full_name: authUser.user_metadata?.full_name || authUser.user_metadata?.name || '',
    role: 'user',
  };
  const { data: created, error } = await supabase
    .from('klepto_users')
    .insert(profile)
    .select()
    .single();
  if (error) throw error;
  return created;
}

function makeEntity(entity) {
  const table = TABLE_MAP[entity];
  return {
    async list(sort, limit) {
      let q = supabase.from(table).select('*');
      q = applySort(q, sort);
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    async filter(criteria = {}, sort, limit) {
      const clean = cleanPayload(entity, criteria);
      const filters = { ...clean };
      if (criteria && criteria.id) filters.id = criteria.id;
      let q = supabase.from(table).select('*');
      for (const [k, v] of Object.entries(filters)) q = q.eq(k, v);
      q = applySort(q, sort);
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    async get(id) {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    async create(data) {
      const payload = cleanPayload(entity, data);
      const u = await currentAuthUser();
      if (u) {
        payload.created_by = u.email;
        payload.created_by_id = u.id;
      }
      const { data: row, error } = await supabase
        .from(table)
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return row;
    },
    async bulkCreate(items) {
      const u = await currentAuthUser();
      const payloads = (items || []).map((item) => {
        const payload = cleanPayload(entity, item);
        if (u) {
          payload.created_by = u.email;
          payload.created_by_id = u.id;
        }
        return payload;
      });
      if (!payloads.length) return [];
      const { data, error } = await supabase.from(table).insert(payloads).select();
      if (error) throw error;
      return data || [];
    },
    async update(id, data) {
      const payload = cleanPayload(entity, data);
      payload.updated_date = new Date().toISOString();
      const { data: row, error } = await supabase
        .from(table)
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return row;
    },
    async bulkUpdate(items) {
      const results = [];
      for (const item of items || []) {
        if (!item?.id) continue;
        results.push(await this.update(item.id, item));
      }
      return results;
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      return { id, deleted: true };
    },
    subscribe(callback) {
      const channel = supabase
        .channel(`klepto-${table}-${Math.random().toString(36).slice(2, 9)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
          const typeMap = { INSERT: 'create', UPDATE: 'update', DELETE: 'delete' };
          const row = payload.new && Object.keys(payload.new).length ? payload.new : payload.old;
          callback({ type: typeMap[payload.eventType] || 'update', id: row?.id, data: payload.new });
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    },
  };
}

const entities = {};
for (const name of Object.keys(TABLE_MAP)) entities[name] = makeEntity(name);

const PROVIDER_MAP = {
  google: 'google',
  microsoft: 'azure',
  facebook: 'facebook',
  apple: 'apple',
};

const auth = {
  async me() {
    const u = await currentAuthUser();
    if (!u) {
      const err = new Error('Not authenticated');
      err.status = 401;
      throw err;
    }
    return ensureProfile(u);
  },
  async isAuthenticated() {
    const { data } = await supabase.auth.getSession();
    return !!data?.session;
  },
  async updateMe(data) {
    const u = await currentAuthUser();
    if (!u) { const e = new Error('Not authenticated'); e.status = 401; throw e; }
    await ensureProfile(u);
    const payload = cleanPayload('User', data);
    payload.updated_date = new Date().toISOString();
    const { data: row, error } = await supabase
      .from('klepto_users')
      .update(payload)
      .eq('id', u.id)
      .select()
      .single();
    if (error) throw error;
    return row;
  },
  // Email + password registration. Supabase sends the confirmation email;
  // the Register page then collects the 6-digit code via verifyOtp.
  async register({ email, password, ...rest }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin + '/',
        data: { full_name: rest.full_name || rest.fullName || '' },
      },
    });
    if (error) throw error;
    return data;
  },
  async verifyOtp({ email, otpCode }) {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: otpCode,
      type: 'signup',
    });
    if (error) throw error;
    return {
      access_token: data?.session?.access_token,
      refresh_token: data?.session?.refresh_token,
      user: data?.user,
    };
  },
  async resendOtp(email) {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: window.location.origin + '/' },
    });
    if (error) throw error;
    return true;
  },
  async loginViaEmailPassword(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },
  // OAuth providers run on Supabase Auth. A provider only completes once its
  // client ID/secret are configured in the Supabase project (Brad's
  // dashboard step); until then Supabase returns a clear provider error.
  async loginWithProvider(provider, fromUrl) {
    const mapped = PROVIDER_MAP[provider];
    if (!mapped) {
      throw new Error(`Sign-in provider "${provider}" is not available on the sovereign stack.`);
    }
    const redirectTo = new URL(fromUrl || '/', window.location.origin).href;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: mapped,
      options: { redirectTo },
    });
    if (error) throw error;
    return data;
  },
  // Supabase sessions are established by the auth calls themselves (signUp,
  // verifyOtp, signInWithPassword, OAuth). Base44's setToken existed to adopt
  // a token minted by its platform endpoints; here it simply confirms the
  // session the matching call already stored.
  async setToken(accessToken) {
    const { data } = await supabase.auth.getSession();
    if (data?.session) return data.session;
    if (accessToken) {
      const err = new Error('No active session to attach this token to. Sign in again.');
      err.status = 401;
      throw err;
    }
    return null;
  },
  async resetPasswordRequest(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password?token=recovery',
    });
    if (error) throw error;
    return true;
  },
  // The recovery link lands back in the app with a Supabase recovery session
  // (established from the URL by the client), so setting the password is an
  // updateUser on that session. The legacy resetToken value is accepted for
  // signature compatibility and not used.
  async resetPassword({ newPassword }) {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) {
      throw new Error('This reset link has expired or already been used. Request a new one.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return true;
  },
  async logout(redirectUrl) {
    await supabase.auth.signOut();
    if (redirectUrl) window.location.href = redirectUrl;
  },
  redirectToLogin(nextUrl) {
    void nextUrl;
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
  },
};

// Monetary functions removed by Brad's item-for-item order (2026-12-08).
const STRIPPED_FUNCTIONS = new Set([
  'polarCheckout',
  'polarWebhook',
  'confirmPayment',
  'generateLeasePayments',
]);

const functions = {
  // Every Base44 server function is sovereign phase two: a Railway service
  // Brad owns. Until it exists, invokes fail loudly — nothing is sent to
  // Base44. The monetary functions are not phase two; they are removed.
  async invoke(name, _args) {
    if (STRIPPED_FUNCTIONS.has(name)) {
      throw new Error(
        `Function "${name}" was removed: Cloud Klepto is item-for-item only ` +
        '(owner order 2026-12-08). Monetary features are stripped from this build.'
      );
    }
    throw new Error(
      `Function "${name}" has not been migrated yet: it runs in phase two on ` +
      'a sovereign service (Railway). Nothing was sent to Base44.'
    );
  },
};

const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 365 * 10; // ~10 years: stored photo links keep working

const integrations = {
  Core: {
    async UploadFile({ file }) {
      const u = await currentAuthUser();
      const path = `${u?.id || 'anon'}/${Date.now()}-${(file?.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error } = await supabase.storage.from('klepto-vault').upload(path, file);
      if (error) throw error;
      const { data, error: signError } = await supabase.storage
        .from('klepto-vault')
        .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
      if (signError) throw signError;
      return { file_url: data.signedUrl, file_path: path };
    },
    async UploadPrivateFile({ file }) {
      const u = await currentAuthUser();
      const path = `${u?.id || 'anon'}/${Date.now()}-${(file?.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error } = await supabase.storage.from('klepto-vault').upload(path, file);
      if (error) throw error;
      return { file_path: path };
    },
    async CreateFileSignedUrl({ file_path, expires_in }) {
      const { data, error } = await supabase.storage
        .from('klepto-vault')
        .createSignedUrl(file_path, expires_in || SIGNED_URL_TTL_SECONDS);
      if (error) throw error;
      return { signed_url: data.signedUrl };
    },
    async SendEmail() {
      throw new Error(
        'SendEmail has not been migrated yet: email runs in phase two on a ' +
        'sovereign service (Railway) with Brad\'s own mail credentials. Nothing was sent.'
      );
    },
    async InvokeLLM() {
      throw new Error(
        'InvokeLLM has not been migrated yet: it needs a sovereign service ' +
        '(Railway) holding Brad\'s own LLM API key. Nothing was sent to Base44.'
      );
    },
  },
};

// Base44's analytics tracker was a platform service with no sovereign
// replacement in this build; track() is a deliberate no-op so call sites
// keep working without sending data anywhere.
const analytics = {
  track() {},
};

export const base44 = { entities, auth, functions, integrations, analytics };
