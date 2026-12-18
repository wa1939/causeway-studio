/**
 * Fixture-only stand-in for the Supabase client (dev/test, never in the production bundle).
 * Implements just enough of the PostgREST builder + auth + rpc surface for the real pages and
 * hooks to render with the synthetic dataset in ./data.ts. Everything is in-memory.
 */
import * as D from './data';

type Row = Record<string, unknown>;
type Filter = (r: Row) => boolean;

export const TABLES: Record<string, Row[]> = {
  members: [...D.members] as Row[],
  user_roles: [...D.user_roles] as Row[],
  terms_acceptance: [...D.terms_acceptance] as Row[],
  task_categories: [...D.task_categories] as Row[],
  tasks: [...D.tasks] as Row[],
  point_rules: [...D.point_rules] as Row[],
  point_transactions: [...D.point_transactions] as Row[],
  checkin_logs: [...D.checkin_logs] as Row[],
  certificates: [...D.certificates] as Row[],
  track_preferences: [...D.track_preferences] as Row[],
  development_plans: [...D.development_plans] as Row[],
  invitations: [...D.invitations] as Row[],
  task_lead_invitations: [...D.task_lead_invitations] as Row[],
  cost_settings: [...D.cost_settings] as Row[],
  cost_ledger: [...D.cost_ledger] as Row[],
  app_settings: [...D.app_settings] as Row[],
  sessions: [...D.sessions] as Row[],
  activity_events: [...D.activity_events] as Row[],
  points_reset_log: [...D.points_reset_log] as Row[],
  admin_notes: [...D.admin_notes] as Row[],
  audit_log: [...D.audit_log] as Row[],
  notification_log: [...D.notification_log] as Row[],
};

export const CALLS: { rpc: string[]; functions: string[]; oauth: unknown[]; sso: unknown[] } = { rpc: [], functions: [], oauth: [], sso: [] };

/** ?as=member|task_lead|admin|none — which fictional identity the fake session belongs to. */
export function currentPersona(): keyof typeof D.PERSONAS | 'none' {
  const as = new URLSearchParams(location.search).get('as');
  return (as === 'task_lead' || as === 'coordinator' || as === 'admin' || as === 'none' ? as : 'member');
}

function sessionFor(persona: ReturnType<typeof currentPersona>) {
  if (persona === 'none') return null;
  const p = D.PERSONAS[persona];
  const user = { id: p.id, email: p.email, aud: 'authenticated', role: 'authenticated', created_at: D.daysAgo(90), app_metadata: {}, user_metadata: { name: p.name } };
  return {
    access_token: 'fixture-token-not-a-jwt', refresh_token: 'fixture-refresh', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user,
  };
}

const memberIdFor = (persona: ReturnType<typeof currentPersona>) => (persona === 'member' ? D.PERSONAS.member.id : null);

class Query {
  private filters: Filter[] = [];
  private orders: [string, boolean][] = [];
  private limitN?: number;
  private rangeA?: number; private rangeB?: number;
  private mode: 'many' | 'single' | 'maybe' = 'many';
  private countMode: 'exact' | null = null;
  private embeds: string[] = [];
  constructor(private table: string, private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert', private payload?: unknown) {}
  select(cols?: string, opts?: { count?: 'exact' | 'planned' | 'estimated' | null }) {
    if (opts?.count) this.countMode = 'exact';
    if (cols) this.embeds = [...cols.matchAll(/([A-Za-z_]+)\s*\(([^)]*)\)/g)].map((m) => m[1]);
    return this;
  }
  eq(c: string, v: unknown) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: unknown) { this.filters.push((r) => r[c] !== v); return this; }
  gt(c: string, v: unknown) { this.filters.push((r) => String(r[c]) > String(v)); return this; }
  gte(c: string, v: unknown) { this.filters.push((r) => String(r[c]) >= String(v)); return this; }
  lt(c: string, v: unknown) { this.filters.push((r) => String(r[c]) < String(v)); return this; }
  lte(c: string, v: unknown) { this.filters.push((r) => String(r[c]) <= String(v)); return this; }
  in(c: string, v: unknown[]) { this.filters.push((r) => v.includes(r[c] as never)); return this; }
  contains(c: string, v: unknown) {
    this.filters.push((r) => Array.isArray(r[c]) && (Array.isArray(v) ? v.some((x) => (r[c] as unknown[]).includes(x)) : (r[c] as unknown[]).includes(v))); return this;
  }
  is(c: string, v: unknown) { this.filters.push((r) => (v === null ? r[c] == null : r[c] === v)); return this; }
  not(c: string, v: unknown) { return this.neq(c, v); }
  match(obj: Record<string, unknown>) { Object.entries(obj).forEach(([k, v]) => this.eq(k, v)); return this; }
  filter(c: string, _op: string, v: unknown) { return this.eq(c, v); }
  order(c: string, opts?: { ascending?: boolean }) { this.orders.push([c, opts?.ascending !== false]); return this; }
  limit(n: number) { this.limitN = n; return this; }
  range(a: number, b: number) { this.rangeA = a; this.rangeB = b; return this; }
  abortSignal() { return this; }
  returns() { return this; }
  overrideTypes() { return this; }
  single() { this.mode = 'single'; return this.exec(); }
  maybeSingle() { this.mode = 'maybe'; return this.exec(); }
  // thenable — matches how supabase-js builders are awaited
  then<R>(res?: (v: { data: unknown; error: unknown; count: number | null }) => R, rej?: (e: unknown) => R) { return this.exec().then(res, rej); }

  private async exec() {
    const table = (TABLES[this.table] ??= []);
    const matching = table.filter((r) => this.filters.every((f) => f(r)));
    let rows: Row[] = matching;
    if (this.op === 'insert') {
      const items = (Array.isArray(this.payload) ? this.payload : [this.payload]).filter(Boolean) as Row[];
      rows = items.map((p) => ({ id: `fx-${Math.random().toString(36).slice(2, 8)}`, created_at: new Date().toISOString(), ...p }));
      table.push(...rows);
    } else if (this.op === 'upsert') {
      const items = (Array.isArray(this.payload) ? this.payload : [this.payload]).filter(Boolean) as Row[];
      rows = items.map((p) => { const ex = table.find((r) => r.id === p.id); if (ex) return Object.assign(ex, p); const n = { id: `fx-${Math.random().toString(36).slice(2, 8)}`, ...p }; table.push(n); return n; });
    } else if (this.op === 'update') {
      matching.forEach((r) => Object.assign(r, this.payload as Row));
      rows = matching;
    } else if (this.op === 'delete') {
      TABLES[this.table] = table.filter((r) => !matching.includes(r));
      rows = [];
    }
    for (const [c, asc] of [...this.orders].reverse()) rows = [...rows].sort((a, b) => (a[c] > b[c] ? (asc ? 1 : -1) : a[c] < b[c] ? (asc ? -1 : 1) : 0));
    const total = rows.length;
    if (this.rangeA != null && this.rangeB != null) rows = rows.slice(this.rangeA, this.rangeB + 1);
    if (this.limitN != null) rows = rows.slice(0, this.limitN);
    // Embedded relations (PostgREST `rel(cols)` syntax) — the real client returns these nested.
    const singular = (t: string) => t.replace(/s$/, '').replace(/ie$/, 'y');
    const withEmbeds = rows.map((r) => {
      const out = { ...r };
      for (const rel of this.embeds) {
        const relRows = TABLES[rel] ?? [];
        const fkOnRel = `${singular(this.table)}_id`;
        if (relRows.length && fkOnRel in relRows[0]) {
          const matches = relRows.filter((x) => x[fkOnRel] === r.id);
          out[rel] = rel === 'terms_acceptance' ? (matches[0] ?? null) : matches; // terms_acceptance.member_id is UNIQUE
        } else {
          const fkOnRow = `${singular(rel)}_id`;
          out[rel] = fkOnRow in r ? (relRows.find((x) => x.id === r[fkOnRow]) ?? null) : null;
        }
      }
      return out;
    });
    const count = this.countMode ? total : null;
    if (this.mode === 'single') return { data: withEmbeds[0] ?? null, error: null, count };
    if (this.mode === 'maybe') return { data: withEmbeds[0] ?? null, error: null, count };
    return { data: withEmbeds, error: null, count };
  }
}

const persona = () => currentPersona();

export const supabase = {
  from(table: string) {
    return {
      select: (c?: string, o?: { count?: 'exact' }) => new Query(table, 'select').select(c, o),
      insert: (p: unknown) => new Query(table, 'insert', p),
      update: (p: unknown) => new Query(table, 'update', p),
      upsert: (p: unknown) => new Query(table, 'upsert', p),
      delete: () => new Query(table, 'delete'),
    };
  },
  async rpc(name: string, args: Record<string, unknown> = {}) {
    CALLS.rpc.push(name);
    const p = persona();
    const myId = memberIdFor(p);
    switch (name) {
      case 'get_member_points': {
        const id = (args._member_id as string) ?? (myId ? D.members.find((x) => x.user_id === myId)?.id : null);
        const sum = D.point_transactions.filter((t) => t.member_id === id).reduce((a, t) => a + t.points_awarded, 0);
        return { data: sum, error: null };
      }
      case 'get_member_id': {
        const row = myId ? D.members.find((x) => x.user_id === myId) : null;
        return { data: row?.id ?? null, error: null };
      }
      case 'calculate_profile_completion': {
        const row = D.members.find((x) => x.id === (args._member_id as string));
        return { data: row?.profile_completion_percent ?? 0, error: null };
      }
      case 'link_member_by_email': {
        const row = myId ? D.members.find((x) => x.user_id === myId) : null;
        return { data: row?.id ?? null, error: null };
      }
      case 'award_points': return { data: true, error: null };
      case 'increment_popup_views': return { data: null, error: null };
      case 'get_invitation_by_token':
      case 'get_task_lead_invitation_by_token': return { data: [], error: null };
      default: return { data: null, error: null };
    }
  },
  auth: {
    async getSession() { return { data: { session: sessionFor(persona()) }, error: null }; },
    async getUser() { const s = sessionFor(persona()); return { data: { user: s?.user ?? null }, error: null }; },
    onAuthStateChange(cb: (event: string, session: unknown) => void) {
      const s = sessionFor(persona());
      setTimeout(() => cb(s ? 'SIGNED_IN' : 'INITIAL_SESSION', s), 0);
      return { data: { subscription: { unsubscribe() {} } } };
    },
    async signInWithPassword() { return { data: { session: null, user: null }, error: { message: 'Password sign-in is disabled in the fixture harness.' } }; },
    async signUp() { return { data: { session: null, user: null }, error: { message: 'Sign-up is disabled in the fixture harness.' } }; },
    async signInWithOAuth(a: unknown) { CALLS.oauth.push(a); return { data: { url: 'http://localhost:4731/fixtures/oauth-not-actually-redirected' }, error: null }; },
    async signInWithSSO(a: unknown) { CALLS.sso.push(a); return { data: { url: 'http://localhost:4731/fixtures/sso-not-actually-redirected' }, error: null }; },
    async signOut() { return { error: null }; },
    async resend() { return { data: {}, error: null }; },
  },
  functions: {
    async invoke(name: string, options?: { body?: { user_ids?: string[] } }) {
      CALLS.functions.push(name);
      const lead = D.PERSONAS.task_lead;
      if (name === 'get-task-users-info' && options?.body?.user_ids?.includes(lead.id)) {
        return { data: { users: { [lead.id]: { name_ar: lead.name, email: lead.email } } }, error: null };
      }
      return { data: { success: false, error: 'Fixtures never call services.' }, error: null };
    },
  },
  storage: { from() { return { async createSignedUrl() { return { data: { signedUrl: '/fixtures/sample.pdf' }, error: null }; } }; } },
};

export default supabase;
