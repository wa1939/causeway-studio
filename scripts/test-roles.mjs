// Role names, route-scope decisions and next-action selection — pure contract checks with synthetic data.
// These prove the code's decisions (src/lib/access.ts, src/lib/nextAction.ts, src/types/auth.ts) without a
// database or browser; coordinator *data* scoping is enforced by the query filters and rendered by fixtures.
import { transform } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'causeway-roles-'));
async function load(rel) {
  const src = resolve(here, '..', rel);
  const js = await transform(readFileSync(src, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022' });
  const mod = join(dir, rel.replace(/[\\/]/g, '_') + '.mjs');
  writeFileSync(mod, js.code);
  return import(pathToFileURL(mod).href);
}
const access = await load('src/lib/access.ts');
const next = await load('src/lib/nextAction.ts');
const auth = await load('src/types/auth.ts');
const typesSrc = readFileSync(resolve(here, '..', 'src/types/auth.ts'), 'utf8');
rmSync(dir, { recursive: true, force: true });
const { decideAccess, postLoginPath, memberScope } = access;
const { pickNextAction, NO_TASKS_TEXT } = next;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; console.log(`  PASS  ${label}`); } else { failed++; console.log(`  FAIL  ${label}`); } };
const union = (name) => (typesSrc.match(new RegExp(`export type ${name} =\\s*([^;]+);`))?.[1] ?? '').match(/'([a-z_]+)'/g).map((s) => s.replace(/'/g, ''));
const base = { isAuthenticated: true, isAdmin: false, isCoordinator: false, isTaskLead: false, hasMemberRecord: true, termsAccepted: true, profileCompleted: true, currentPath: '/member' };

console.log('\n[1] role names and enums');
const roles = union('AppRole');
ok(JSON.stringify(roles) === JSON.stringify(['admin', 'member', 'task_lead', 'coordinator']), `AppRole is exactly member · task_lead · coordinator · admin (${roles.join(', ')})`);
ok(roles.every((r) => ['member', 'task_lead', 'coordinator', 'admin'].includes(r)) && roles.length === 4, 'role enum is the four program roles');
const tracks = union('TrackType');
ok(JSON.stringify(Object.keys(auth.TRACK_LABELS)) === JSON.stringify(tracks) && tracks.length === 6, `TRACK_LABELS covers every TrackType (${tracks.join(', ')})`);
ok(JSON.stringify(tracks) === JSON.stringify(['group_projects', 'learning_circles', 'mentoring', 'workshops', 'challenges', 'tasks']), 'track keys are exactly the six program tracks');
const statuses = union('MemberStatus');
ok(JSON.stringify(Object.keys(auth.STATUS_LABELS)) === JSON.stringify(statuses), `STATUS_LABELS covers every MemberStatus (${statuses.join(', ')})`);
ok(['completed', 'withdrawn', 'invited', 'joined', 'active'].every((s) => statuses.includes(s)), 'status enum includes invited · joined · active · completed · withdrawn');
ok(auth.TRACK_OPTIONS.length === 6 && auth.TRACK_OPTIONS.every((o) => tracks.includes(o.value)), 'TRACK_OPTIONS derived from TRACK_LABELS');
ok(/member_code/.test(typesSrc) && /bio/.test(typesSrc) && /attachment_url/.test(typesSrc) && /skills/.test(typesSrc), 'member record fields are the generic program fields (member_code, bio, attachment_url, skills)');

console.log('\n[2] scope is preserved, not widened');
const ADMIN = { requireAdmin: true }, LEAD = { requireTaskLead: true }, MEMBER = { requireMember: true, requireTerms: true, requireProfile: true };
ok(decideAccess({ ...base, isAdmin: true }, ADMIN).allowed, 'admin → admin routes');
ok(decideAccess({ ...base, isAdmin: true }, LEAD).allowed, 'admin → task-lead routes');
ok(decideAccess({ ...base, isCoordinator: true }, ADMIN).allowed, 'coordinator → admin routes (data scoped by hooks to assigned members)');
ok(decideAccess({ ...base, isCoordinator: true }, MEMBER).allowed, 'coordinator → member routes in preview mode');
ok(decideAccess({ ...base, isTaskLead: true }, LEAD).allowed, 'task lead → task-lead routes');
ok(!decideAccess({ ...base, isTaskLead: true }, ADMIN).allowed && decideAccess({ ...base, isTaskLead: true }, ADMIN).redirectTo === '/member', 'task lead → admin routes denied (→ /member)');
ok(!decideAccess({ ...base }, LEAD).allowed, 'member → task-lead routes denied');
ok(!decideAccess({ ...base }, ADMIN).allowed, 'member → admin routes denied');
ok(!decideAccess({ ...base, hasMemberRecord: false }, MEMBER).allowed && decideAccess({ ...base, hasMemberRecord: false }, MEMBER).redirectTo === '/login', 'no member record → /login');
ok(!decideAccess({ ...base, termsAccepted: false }, MEMBER).allowed && decideAccess({ ...base, termsAccepted: false }, MEMBER).redirectTo === '/member/terms', 'member without terms → /member/terms');
ok(decideAccess({ ...base, termsAccepted: false, currentPath: '/member/terms' }, MEMBER).allowed, 'terms page itself is reachable');
ok(!decideAccess({ ...base, profileCompleted: false }, MEMBER).allowed && decideAccess({ ...base, profileCompleted: false }, MEMBER).redirectTo === '/member/profile', 'member without profile → /member/profile');
ok(decideAccess({ ...base, termsAccepted: false, profileCompleted: false }, MEMBER).redirectTo === '/member/terms', 'terms gate comes before profile gate');
ok(decideAccess({ ...base, isAuthenticated: false }, ADMIN).redirectTo === '/login', 'signed-out → /login');
ok(!decideAccess({ ...base, isCoordinator: true }, { requireMember: true, requireTerms: true, requireProfile: true }).redirectTo, 'coordinator is not pushed through member onboarding (preview)');

console.log('\n[3] post-login landing by role');
ok(postLoginPath({ isAdmin: true, isCoordinator: false, isTaskLead: false, hasMemberRecord: false, termsAccepted: false }) === '/admin', 'admin → /admin');
ok(postLoginPath({ isAdmin: false, isCoordinator: true, isTaskLead: false, hasMemberRecord: false, termsAccepted: false }) === '/coordinator', 'coordinator → /coordinator (assigned group)');
ok(postLoginPath({ isAdmin: false, isCoordinator: false, isTaskLead: true, hasMemberRecord: false, termsAccepted: false }) === '/task-lead', 'task lead → /task-lead');
ok(postLoginPath({ isAdmin: false, isCoordinator: false, isTaskLead: false, hasMemberRecord: true, termsAccepted: false }) === '/member/terms', 'member without terms → /member/terms');
ok(postLoginPath({ isAdmin: false, isCoordinator: false, isTaskLead: false, hasMemberRecord: true, termsAccepted: true }) === '/member', 'member → /member');

console.log('\n[4] data scope labels');
ok(memberScope({ isAdmin: true, isCoordinator: true }) === 'all', 'admin scope = all');
ok(memberScope({ isAdmin: false, isCoordinator: true }) === 'assigned', 'coordinator scope = assigned members only');
ok(memberScope({ isAdmin: false, isCoordinator: false }) === 'own', 'others = own record (RLS)');

console.log('\n[5] next-action selection on the member home');
const T = (title, status) => ({ title, status });
ok(pickNextAction({ myTasks: [T('a', 'in_progress'), T('b', 'claimed'), T('c', 'submitted')], availableTasks: [T('d', 'available')], profilePercent: 100 }).label === 'أرسل للمراجعة', 'in-progress task wins → أرسل للمراجعة');
ok(pickNextAction({ myTasks: [T('b', 'claimed'), T('c', 'submitted')], availableTasks: [], profilePercent: 100 }).label === 'ابدأ المهمة', 'claimed task next → ابدأ المهمة');
ok(pickNextAction({ myTasks: [T('c', 'submitted')], availableTasks: [T('d', 'available')], profilePercent: 100 }).text.startsWith('بانتظار المراجعة'), 'awaiting review is surfaced before new work');
ok(pickNextAction({ myTasks: [], availableTasks: [T('d', 'available')], profilePercent: 100 }).text === 'مهمة متاحة: d', 'open task offered when nothing is in flight');
ok(pickNextAction({ myTasks: [], availableTasks: [], profilePercent: 40 }).href === '/member/profile', 'empty and incomplete profile → profile');
const empty = pickNextAction({ myTasks: [], availableTasks: [], profilePercent: 100 });
ok(empty.href === '/member/tracks' && empty.text === NO_TASKS_TEXT && NO_TASKS_TEXT === 'لا توجد مهام متاحة حاليًا. تصفّح المسارات لاختيار نشاط آخر.', 'empty state copy is the documented sentence and points to tracks');
ok(pickNextAction({ myTasks: [T('x', 'approved'), T('y', 'rejected')], availableTasks: [], profilePercent: 100 }).href === '/member/tracks', 'finished/rejected tasks do not count as in flight');
ok(pickNextAction({ myTasks: undefined, availableTasks: undefined, profilePercent: 0 }).label === 'أكمل ملفك', 'tolerates missing data');

console.log(`\n${failed === 0 ? 'ALL PASS' : 'FAILURES'}: ${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
