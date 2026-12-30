'use strict';
// Checks the online setup against a real PostgreSQL database that may be erased.
// Run:  TEST_DATABASE_URL=postgresql://... node scripts/online-test.js
const { spawn } = require('child_process'), http = require('http'), path = require('path');
const URL_DB = process.env.TEST_DATABASE_URL; if (!URL_DB) { console.log('Set TEST_DATABASE_URL first.'); process.exit(1); }
const PORT = 3977, base = 'http://127.0.0.1:' + PORT, ADMIN = { email: 'boss@example.com', password: 'Boss-Pass-2026' };
let passed = 0, failed = 0; const ok = (c, n) => { c ? passed++ : failed++; console.log((c ? '  ok   ' : '  FAIL ') + n); };
const env = { ...process.env, PORT, DATABASE_URL: URL_DB, REQUIRE_DATABASE: 'true', TRUST_PROXY: 'true', COOKIE_SECURE: 'true', TRIAL_MODE: 'true', ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password };
let logs = '';
const run = (e = env) => { const p = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: e }); p.stdout.on('data', (d) => { logs += d; }); p.stderr.on('data', (d) => { logs += d; }); p.done = new Promise((r) => p.on('exit', (c) => r(c))); return p; };
const up = async () => { for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/api/health')).ok) return; } catch (e) {} await new Promise((r) => setTimeout(r, 150)); } throw new Error('server did not start\n' + logs); };
const client = () => { let cookie = ''; return async (m, u, b) => { const r = await fetch(base + u, { method: m, headers: { 'content-type': 'application/json', 'x-requested-with': 'yb', cookie }, body: b ? JSON.stringify(b) : undefined }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, cookie: c, json: await r.json().catch(() => null) }; }; };
const raw = (p) => new Promise((res) => { const q = http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => { r.resume(); res(r.statusCode); }); q.on('error', () => res(0)); });
(async () => {
  const { Client } = require('pg'); const c = new Client({ connectionString: URL_DB }); await c.connect(); await c.query('DROP TABLE IF EXISTS yb_docs');
  let p = run({ ...env, DATABASE_URL: '' }); ok((await p.done) === 1, 'refuses to start without a database');
  p = run({ ...env, SEED_DEMO: 'true', DEMO_PASSWORD: 'Whatever-123' }); ok((await p.done) === 1, 'refuses demo accounts in the real database');
  p = run(); await up();
  const adm = client(); let r = await adm('POST', '/api/auth/login', ADMIN); ok(r.status === 200 && /Secure/.test(r.cookie), 'first administrator signs in with a secure cookie');
  ok((await client()('POST', '/api/auth/login', { email: 'admin@youthbridge.local', password: 'Demo-Pass-2026!' })).status === 401, 'no demo accounts exist');
  for (const x of ['/%zz', '/%00', '//', '/api/students/%zz', '/..%2f..%2fserver.js']) await raw(x);
  ok((await raw('/api/health')) === 200, 'broken web addresses do not crash the server');
  const reg = (email, country) => client()('POST', '/api/auth/register', { role: 'student', email, password: 'Student-Pass-1', name: 'Zoë \u0000 N’Dri 🙂', country, dob: '2008-01-05', codeOfConduct: true, guardianName: 'G', guardianPhone: '+1', guardianConsent: true });
  const many = await Promise.all(Array.from({ length: 25 }, (_, i) => reg('s' + i + '@example.com', i % 2 ? 'LR' : 'GH'))); ok(many.every((x) => x.status === 201), '25 students register at the same moment');
  ok(+(await c.query("SELECT count(*) FROM yb_docs WHERE col='users'")).rows[0].count === 26, 'every registration is in the database once answered');
  p.kill('SIGKILL'); await p.done; p = run(); await up();
  r = await adm('GET', '/api/users?role=student'); ok(r.status === 200 && r.json.users.length === 25 && r.json.users.some((u) => u.name.includes('🙂')), 'accounts and sign-in survive a sudden crash');
  const uid = (e) => r.json.users.find((u) => u.email === e).id, s0 = uid('s0@example.com'), s1 = uid('s1@example.com');
  for (const [cc, e] of [['LR', 'lr'], ['GH', 'gh'], ['BJ', 'bj']]) await adm('POST', '/api/users', { name: e, email: e + '@example.com', role: 'coordinator', country: cc, password: 'Coord-Pass-123' });
  await adm('PATCH', '/api/students/' + s1, { status: 'active', hostCountry: 'CI' });
  await client()('POST', '/api/auth/register', { role: 'host', email: 'h@example.com', password: 'Host-Pass-123', name: 'H', country: 'CI', area: 'A', vettingConsent: true, codeOfConduct: true });
  const h = (await adm('GET', '/api/hosts')).json.hosts[0]; ok((await adm('PATCH', '/api/students/' + s1, { hostId: h.id })).status === 400, 'a student cannot be placed with an unvetted family');
  await adm('PATCH', '/api/hosts/' + h.id, { vetted: true }); await adm('PATCH', '/api/hosts/' + h.id, { status: 'active' }); ok((await adm('PATCH', '/api/students/' + s1, { hostId: h.id })).status === 200, 'a vetted family works');
  const st = client(); await st('POST', '/api/auth/login', { email: 's1@example.com', password: 'Student-Pass-1' }); await st('PATCH', '/api/me', { journal: 'my secret' });
  ok((await st('GET', '/api/me')).json.user.journal === 'my secret', 'student reads own journal');
  ok(![await adm('GET', '/api/students'), await adm('GET', '/api/students/' + s1), await adm('GET', '/api/users')].some((x) => JSON.stringify(x.json).includes('my secret')), 'staff cannot read the journal');
  const lr = client(), bj = client(); await lr('POST', '/api/auth/login', { email: 'lr@example.com', password: 'Coord-Pass-123' }); const bjl = await bj('POST', '/api/auth/login', { email: 'bj@example.com', password: 'Coord-Pass-123' }), lrl = await lr('POST', '/api/auth/login', { email: 'lr@example.com', password: 'Coord-Pass-123' });
  const listen = async (l) => { const out = []; const e = await fetch(base + '/api/events', { headers: { cookie: l.cookie.split(';')[0] } }); (async () => { try { for await (const x of e.body) out.push(Buffer.from(x).toString()); } catch (er) {} })(); return out; };
  const evL = await listen(lrl), evB = await listen(bjl);
  const cn = (await st('POST', '/api/concerns', { topic: 'T', message: 'm' })).json.id; ok((await bj('PATCH', '/api/concerns/' + cn, { status: 'seen' })).status === 404, 'a coordinator cannot open another country’s concern');
  const sos = (await st('POST', '/api/sos', {})).json; await st('POST', '/api/sos/' + sos.id + '/location', { location: { lat: 5, lng: -4, acc: 9 } }); await new Promise((x) => setTimeout(x, 300));
  ok(sos.delivered.online === 1, 'SOS reaches the student’s coordinator'); ok(evL.join('').includes('"lat":5') && !evB.join('').includes('"lat":5'), 'SOS location goes only to the right coordinator');
  ok((await adm('DELETE', '/api/users/' + s1)).status === 400, 'an active account cannot be deleted by accident'); ok((await adm('DELETE', '/api/users/' + s0)).status === 200, 'administrator deletes an account');
  // database drops out for a moment
  await c.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()"); r = await reg('after@example.com', 'LR'); ok(r.status === 201, 'keeps working after the database connection drops');
  p.kill('SIGTERM'); ok((await p.done) === 0, 'stops cleanly'); ok(+(await c.query("SELECT count(*) FROM yb_docs WHERE col='users' AND (id=$1 OR data LIKE '%after@example.com%')", [s0])).rows[0].count === 1, 'deletion and last change are stored');
  await c.end(); console.log(`\n${passed} passed, ${failed} failed\n`); if (failed) console.log(logs); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e, logs); process.exit(1); });
