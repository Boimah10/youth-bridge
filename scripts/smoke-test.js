'use strict';
// Automatic check of the main features. Run:  npm test
// It uses a temporary data folder, so your real data/ is never touched.
const fs = require('fs'), os = require('os'), path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-test-'));
delete process.env.ANTHROPIC_API_KEY; delete process.env.SOS_WEBHOOK_URL;
const { seed, PASSWORD } = require('./seed');
const store = require("../lib/store");
const { start } = require('../server');
let passed = 0, failed = 0, base;
const ok = (c, name) => { if (c) { passed++; console.log('  ok   ' + name); } else { failed++; console.log('  FAIL ' + name); } };
function client() {
  let cookie = '';
  const call = async (method, url, body) => {
    const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json', 'x-requested-with': 'yb', cookie }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { status: r.status, json: j, text: t };
  };
  return { call, login: (email) => call('POST', '/api/auth/login', { email, password: PASSWORD }), cookie: () => cookie };
}
async function sseListen(c, onEvent) {
  const ctl = new AbortController();
  const r = await fetch(base + '/api/events', { headers: { cookie: c.cookie(), 'x-requested-with': 'yb' }, signal: ctl.signal });
  (async () => { try { const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const ev = (blk.match(/event: (.*)/) || [])[1], data = (blk.match(/data: (.*)/) || [])[1]; if (ev) onEvent(ev, data ? JSON.parse(data) : null); } } } catch (e) {} })();
  return () => ctl.abort();
}
(async () => {
  await store.init(); seed(); const srv = await start(0); base = 'http://localhost:' + srv.address().port;
  console.log('\nYouth Bridge smoke test on ' + base + '\n');
  let a = client(), r;
  ok((await a.call('GET', '/api/health')).json.ok, 'server health');
  ok((await a.call('GET', '/api/me')).status === 401, 'private API refuses anonymous users');
  r = await a.call('POST', '/api/me/password', {}); ok(r.status === 401, 'POST also protected');
  r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); ok(r.status === 403, 'requests without the app header are rejected (CSRF guard)');

  // registration rules
  const reg = { role: 'student', email: 'new.student@example.com', password: 'LongEnough123', name: 'New Student', country: 'LR', dob: '2010-01-01', codeOfConduct: true };
  const y = new Date(); const dobMinor = `${y.getFullYear() - 16}-03-03`, dobTooYoung = `${y.getFullYear() - 12}-03-03`;
  ok((await a.call('POST', '/api/auth/register', { ...reg, dob: dobTooYoung })).status === 400, 'under 15 rejected');
  ok((await a.call('POST', '/api/auth/register', { ...reg, dob: dobMinor })).status === 400, 'under 18 without guardian consent rejected');
  ok((await a.call('POST', '/api/auth/register', { ...reg, dob: dobMinor, password: 'short' })).status === 400, 'weak password rejected');
  r = await a.call('POST', '/api/auth/register', { ...reg, dob: dobMinor, guardianName: 'Parent', guardianPhone: '+231000', guardianConsent: true }); ok(r.status === 201, 'student registers (pending approval)');
  ok((await a.call('POST', '/api/auth/register', { ...reg, dob: dobMinor, guardianName: 'Parent', guardianPhone: '+231000', guardianConsent: true })).status === 409, 'duplicate email rejected');
  r = await a.call('POST', '/api/auth/login', { email: reg.email, password: reg.password }); ok(r.status === 403 && r.json.code === 'pending', 'pending account cannot sign in');
  ok((await a.call('POST', '/api/auth/login', { email: 'amara@youthbridge.local', password: 'wrong-password' })).status === 401, 'wrong password rejected');

  // coordinator approves
  const coord = client(); ok((await coord.login('coord.lr@youthbridge.local')).status === 200, 'coordinator signs in');
  r = await coord.call('GET', '/api/students'); const pend = r.json.students.find((s) => s.email === reg.email); ok(!!pend && pend.status === 'pending', 'coordinator sees the pending student');
  ok((await coord.call('PATCH', '/api/students/' + pend.id, { status: 'active', hostCountry: 'CI' })).status === 200, 'coordinator approves the student');
  ok((await a.call('POST', '/api/auth/login', { email: reg.email, password: reg.password })).status === 200, 'approved student can sign in');

  // student features
  const st = client(); ok((await st.login('amara@youthbridge.local')).status === 200, 'student signs in');
  r = await st.call('GET', '/api/me'); ok(r.json.user.role === 'student' && !r.json.user.passHash, 'profile returned without password hash');
  ok((await st.call('PATCH', '/api/me', { bio: 'Hello from Monrovia' })).json.user.bio === 'Hello from Monrovia', 'student edits profile');
  ok((await st.call('GET', '/api/lessons')).json.units.length === 4, 'lessons available (for offline download)');
  { const { LOCAL, localPhrases } = require('../lib/local-phrases.data'), shown = (await st.call('GET', '/api/lessons')).json.local;
    ok(shown && Object.values(shown).flat().every((p) => p.checked), 'real site never shows unchecked local phrases');
    ok(Object.keys(localPhrases({ drafts: true })).length === 5 && Object.values(LOCAL).flat().every((p) => p.length >= 5 && p.slice(0, 4).every(Boolean)), 'demo has local phrases for all five countries');
    const clips = Object.values(LOCAL).flat().map((p) => p[5]).filter(Boolean), got = await Promise.all(clips.map((c) => fetch(base + c)));
    ok(clips.length > 0 && got.every((r) => r.status === 200 && r.headers.get('content-type') === 'audio/mpeg'), 'every voice clip can be played');
    const slug = (t) => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), dir = path.join(__dirname, '../public/audio/words');
    const missing = require('../lib/lessons.data').flatMap((u) => u.lessons).flatMap((l) => l.items).flatMap((i) => [['fr', i[0]], ['en', i[1]]]).filter(([l, t]) => !fs.existsSync(path.join(dir, l, slug(t) + '.mp3')));
    ok(!missing.length, 'every lesson word has a sound file' + (missing.length ? ': missing ' + missing.join('; ') : ''));
    const part = await fetch(base + '/audio/words/fr/bonjour.mp3', { headers: { range: 'bytes=0-1' } }); ok(part.status === 206 && (await part.arrayBuffer()).byteLength === 2, 'sound files can be sent in parts (iPhone)');
    const mix = localPhrases({ data: { LR: [['a', 'b', 'c', 'd', true], ['e', 'b', 'c', 'd', false]], GH: [['a', 'b', 'c', 'd', false]] } });
    ok(mix.LR.length === 1 && mix.LR[0].text === 'a' && !mix.GH, 'only checked phrases are published'); }
  r = await st.call('POST', '/api/progress', { lessonId: 'u1l1', gain: 40, accuracy: 90 }); ok(r.json.saved === 1, 'lesson progress saved');
  ok((await st.call('GET', '/api/progress')).json.xp >= 40, 'xp updated');
  ok((await st.call('POST', '/api/progress', { items: [{ lessonId: 'nope', gain: 999 }] })).json.saved === 0, 'invalid offline-sync items ignored');
  ok((await st.call('POST', '/api/checkins', { status: 'ok' })).status === 201, 'student check-in');
  r = await st.call('GET', '/api/schedule'); ok(r.json.items.length > 0, 'schedule loads');
  r = await st.call('GET', '/api/host'); ok(r.json.host && r.json.host.name, 'host family details load');
  r = await st.call('POST', '/api/bri', { messages: [{ role: 'user', content: 'Bonjour' }], ui: 'en', course: 'fr' }); ok(r.json.mode === 'offline' && r.json.text.includes('Hello'), 'Bri answers (offline fallback without API key)');
  r = await st.call('POST', '/api/bri', { messages: [{ role: 'user', content: 'I feel unsafe at home' }], ui: 'en' }); ok(r.json.risk === true && /SOS|Help/i.test(r.json.text), 'Bri flags safety messages and points to SOS');
  ok((await st.call('GET', '/api/students')).status === 403, 'students cannot read staff data');
  ok((await st.call('POST', '/api/messages', { to: coord.cookie() ? 'x' : 'y', text: 'hi' })).status === 403, 'students cannot message adults');

  // SOS end to end with live push
  const cci = client(); await cci.login('coord.ci@youthbridge.local'); const sgc = client(); await sgc.login('safeguarding@youthbridge.local'); const other = client(); await other.login('coord.gh@youthbridge.local');
  const got = { ci: [], sg: [], gh: [] };
  const stops = [await sseListen(cci, (e, d) => got.ci.push(e + ':' + (d && d.studentName))), await sseListen(sgc, (e, d) => got.sg.push(e + ':' + (d && d.studentName))), await sseListen(other, (e, d) => got.gh.push(e))];
  await new Promise((r) => setTimeout(r, 400));
  r = await st.call('POST', '/api/sos', { location: { lat: 5.3, lng: -4.0, acc: 30 } }); ok(r.status === 201 && r.json.delivered.online >= 2, 'SOS created and pushed to online staff (' + (r.json.delivered && r.json.delivered.online) + ' online)');
  const sosId = r.json.id; await new Promise((r) => setTimeout(r, 400));
  ok(got.ci.some((x) => x.startsWith('sos:')), 'host-country coordinator received the SOS live');
  ok(got.sg.some((x) => x.startsWith('sos:')), 'safeguarding lead received the SOS live');
  ok(!got.gh.includes('sos'), 'unrelated coordinator did NOT receive it');
  ok((await cci.call('POST', '/api/sos/' + sosId + '/ack', {})).json.sos.status === 'acknowledged', 'coordinator acknowledges');
  ok((await cci.call('POST', '/api/sos/' + sosId + '/resolve', { note: 'Test' })).json.sos.status === 'resolved', 'coordinator resolves with a note');
  stops.forEach((s) => s());

  // dashboards
  r = await cci.call('GET', '/api/dashboard'); ok(r.json.total > 0 && Array.isArray(r.json.rows), 'coordinator dashboard');
  ok((await cci.call('POST', '/api/activities', { date: new Date().toISOString().slice(0, 10), time: '18:00', titleEn: 'Evening football' })).status === 201, 'coordinator adds an exchange activity');
  ok((await cci.call('GET', '/api/users')).status === 403, 'coordinator cannot use admin functions');
  const adm = client(); await adm.login('admin@youthbridge.local');
  ok((await adm.call('GET', '/api/users')).json.users.length > 20, 'admin lists users');
  ok((await adm.call('POST', '/api/schools', { name: 'Test School', country: 'GH' })).status === 201, 'admin adds a school');
  ok((await adm.call('POST', '/api/programmes', { name: 'Cohort 2', start: '2027-01-10', end: '2027-03-10' })).status === 201, 'admin adds a programme');
  r = await adm.call('GET', '/api/reports/students.csv'); ok(r.status === 200 && r.text.includes('Amara'), 'admin exports student report (CSV)');
  ok((await adm.call('GET', '/api/audit')).json.audit.some((x) => x.action === 'sos.created'), 'audit log records SOS');
  const fun = client(); await fun.login('funder@youthbridge.local'); r = await fun.call('GET', '/api/summary'); ok(r.json.students > 0 && !r.json.rows, 'funder gets aggregated numbers only');
  ok((await fun.call('GET', '/api/students')).status === 403, 'funder cannot see individual students');

  // host portal + messaging
  const host = client(); await host.login('host1@youthbridge.local'); r = await host.call('GET', '/api/me'); ok(r.json.guests && r.json.guests.length > 0, 'host family sees assigned student');
  ok((await host.call('PATCH', '/api/me', { houseRules: 'Be kind.' })).json.user.houseRules === 'Be kind.', 'host edits profile');
  r = await host.call('GET', '/api/threads'); const th = r.json.people.find((p) => p.role === 'coordinator'); ok(!!th, 'host sees coordinator thread');
  ok((await host.call('POST', '/api/messages', { to: th.id, text: 'Hello coordinator' })).status === 201, 'host messages coordinator');
  ok((await cci.call('GET', '/api/messages?with=' + (await host.call('GET', '/api/me')).json.user.id)).json.messages.length > 0, 'coordinator reads message');
  ok((await host.call('GET', '/api/dashboard')).status === 403, 'host cannot open staff dashboard');

  // static pages
  for (const p of ['/', '/login/', '/app/', '/portal/', '/sw.js', '/robots.txt', '/sitemap.xml']) { r = await fetch(base + p); ok(r.status === 200, 'page ' + p); }
  ok((await fetch(base + '/../server.js')).status !== 200, 'path traversal blocked');
  ok((await fetch(base + '/data/users.json')).status === 404, 'data folder is not served');

  console.log(`\n${passed} passed, ${failed} failed\n`);
  srv.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
