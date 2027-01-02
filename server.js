'use strict';
/*
  Youth Bridge platform: local server (no npm packages needed, Node 18+).
  Run:  node server.js     then open http://localhost:3000
*/
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---- optional .env file (simple KEY=VALUE lines) ----
try {
  fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach((l) => {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !l.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch (e) { /* no .env, fine */ }

const store = require('./lib/store');
const auth = require('./lib/auth');
const bri = require('./lib/bri');
const notify = require('./lib/notify');
const UNITS = require('./lib/lessons.data');
const { localPhrases } = require('./lib/local-phrases.data');

const PORT = +process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const COUNTRIES = { LR: 'Liberia', GH: 'Ghana', SL: 'Sierra Leone', CI: 'Côte d’Ivoire', BJ: 'Benin' };
const ESCALATE_MIN = +process.env.SOS_ESCALATE_MINUTES || 3;
const SECURE = process.env.COOKIE_SECURE === 'true';
const TRUST_PROXY = process.env.TRUST_PROXY === 'true'; // set when a hosting service sits in front of this server
const TRIAL = process.env.TRIAL_MODE === 'true';        // shows "trial version" notices
const DEMO = process.env.SEED_DEMO === 'true';          // public demo with invented people, never real data
const LOCAL = localPhrases({ drafts: DEMO });          // unchecked phrases are shown on the demo only
const LESSON_VERSION = 'v1-' + crypto.createHash('md5').update(JSON.stringify([UNITS, LOCAL])).digest('hex').slice(0, 8);

// ---------------- helpers ----------------
const send = (res, code, obj, headers) => { if (res.headersSent) return; const b = JSON.stringify(obj); res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }); res.end(b); };
// After a change, answer only once it is stored (waits 5 seconds at most; saving keeps retrying after that).
const json = (res, code, obj, headers = {}) => { if (!res.ybChange) return send(res, code, obj, headers); store.saved().then((ok) => { if (!ok) console.error('[db] answered before the change was stored'); send(res, code, obj, headers); }); };
const fail = (res, code, message, extra = {}) => json(res, code, { error: message, ...extra });
const readJSON = (req) => new Promise((resolve, reject) => {
  let n = 0; const chunks = [];
  req.on('data', (c) => { n += c.length; if (n > 1e6) { reject(Object.assign(new Error('too big'), { code: 413 })); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(Object.assign(new Error('bad json'), { code: 400 })); } });
  req.on('error', reject);
});
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
const today = () => new Date().toISOString().slice(0, 10);
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const ageOn = (dob, d = new Date()) => { const b = new Date(dob); if (isNaN(b)) return null; let a = d.getFullYear() - b.getFullYear(); const m = d.getMonth() - b.getMonth(); if (m < 0 || (m === 0 && d.getDate() < b.getDate())) a--; return a; };
const STAFF = ['coordinator', 'safeguarding', 'admin'];

function publicUser(u) {
  if (!u) return null;
  const { passHash, ...rest } = u; return rest;
}
// What staff may see: the student's journal is private ("Only you can read this").
function staffView(u) { const { journal, ...rest } = publicUser(u); return rest; }
function audit(actor, action, detail = {}) { store.insert('audit', { actorId: actor ? actor.id : null, actor: actor ? actor.email : 'system', role: actor ? actor.role : '', action, detail }); }
const programmeFor = (u) => store.get('programmes', u.programmeId) || store.all('programmes')[0] || null;
function weekOf(p) { if (!p) return 1; const w = Math.floor((Date.now() - new Date(p.start).getTime()) / (7 * 864e5)) + 1; return Math.max(1, Math.min(8, w)); }
function inScope(u, s) { // can staff user u see student s?
  if (u.role === 'admin' || u.role === 'safeguarding') return true;
  if (u.role === 'coordinator') return s.country === u.country || s.hostCountry === u.country;
  return false;
}
const students = (u) => store.filter('users', (x) => x.role === 'student' && inScope(u, x));
function latestCheckin(id, day = today()) {
  const list = store.filter('checkins', (c) => c.studentId === id && c.day === day);
  return list.sort((a, b) => b.at.localeCompare(a.at))[0] || null;
}
function recipientsForStudent(s) {
  const coords = store.filter('users', (u) => u.role === 'coordinator' && u.status === 'active' && (u.country === s.hostCountry || u.country === s.country)).sort((a, b) => (b.country === s.hostCountry) - (a.country === s.hostCountry));
  const sg = store.filter('users', (u) => u.role === 'safeguarding' && u.status === 'active');
  return { coords, sg, all: [...coords, ...sg] };
}

// ---------------- live events (Server-Sent Events) ----------------
const clients = new Set();
function pushTo(filter, event, data) {
  const people = new Set(); // one person with two windows open counts once
  for (const c of clients) {
    const u = store.get('users', c.user.id); if (!u || u.status !== 'active' || !filter(u)) continue;
    c.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); people.add(u.id);
  }
  return people.size;
}
setInterval(() => { for (const c of clients) c.res.write(': ping\n\n'); }, 25000).unref();
const forUsers = (list) => { const ids = new Set(list.map((u) => u.id)); return (u) => ids.has(u.id); };

// ---------------- SOS ----------------
const timers = new Map();
function scheduleEscalation(sos) {
  const ms = Math.max(5000, ESCALATE_MIN * 60000 - (Date.now() - new Date(sos.createdAt).getTime()));
  clearTimeout(timers.get(sos.id));
  timers.set(sos.id, setTimeout(() => escalate(sos.id), ms).unref());
}
async function escalate(id) {
  const sos = store.get('sos', id); if (!sos || sos.status !== 'new') return;
  store.update('sos', id, { escalated: true, escalatedAt: new Date().toISOString() });
  const admins = store.filter('users', (u) => u.role === 'admin' && u.status === 'active');
  const sg = store.filter('users', (u) => u.role === 'safeguarding' && u.status === 'active');
  const n = pushTo(forUsers([...admins, ...sg]), 'sos', { ...store.get('sos', id), escalation: true });
  const text = `ESCALATED SOS (no response in ${ESCALATE_MIN} min): ${sos.studentName} (${COUNTRIES[sos.hostCountry] || ''}). Please respond now.`;
  const res = await notify.alertStaff({ text, data: { type: 'sos-escalation', sosId: id }, phones: [...admins, ...sg].map((u) => u.phone) });
  audit(null, 'sos.escalated', { id, online: n, channels: res });
}

// ---------------- router ----------------
const routes = [];
const R = (method, pattern, opts, handler) => { if (typeof opts === 'function') { handler = opts; opts = {}; } const keys = []; const re = new RegExp('^' + pattern.replace(/:([a-z]+)/gi, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$'); routes.push({ method, re, keys, opts, handler }); };

// ---- public ----
R('GET', '/api/health', (req, res) => json(res, 200, { ok: true, time: new Date().toISOString(), ...store.status() }));
R('GET', '/api/public/config', (req, res) => json(res, 200, {
  schools: store.all('schools').map((s) => ({ id: s.id, name: s.name, country: s.country })),
  programmes: store.all('programmes').map((p) => ({ id: p.id, name: p.name, start: p.start, end: p.end })),
  countries: COUNTRIES, aiEnabled: bri.hasKey(), trial: TRIAL, demo: DEMO,
}));
R('POST', '/api/bri/public', async (req, res, ctx) => {
  if (auth.limited('bripub:' + ctx.ip, 40, 10 * 60e3)) return fail(res, 429, 'Too many questions. Please wait a few minutes.');
  const b = ctx.body; const r = await bri.chat({ messages: b.messages, pub: true, ui: b.ui === 'fr' ? 'fr' : 'en' });
  json(res, 200, { text: r.text, mode: r.mode });
});

// ---- auth ----
R('POST', '/api/auth/register', (req, res, ctx) => {
  // a whole class often shares one internet address, so this limit is generous
  if (auth.limited('reg:' + ctx.ip, 80, 3600e3)) return fail(res, 429, 'Too many sign-ups from this device. Try again later.');
  const b = ctx.body, role = b.role === 'host' ? 'host' : b.role === 'student' ? 'student' : null;
  if (!role) return fail(res, 400, 'Choose student or host family registration.');
  const email = str(b.email, 200).toLowerCase(), name = str(b.name, 120);
  if (!isEmail(email)) return fail(res, 400, 'Please enter a valid email address.');
  if (!name) return fail(res, 400, 'Please enter your name.');
  if (!auth.strongEnough(b.password)) return fail(res, 400, 'Password must be at least 10 characters and include letters and numbers.');
  if (store.find('users', (u) => u.email === email)) return fail(res, 409, 'An account with this email already exists.');
  const country = COUNTRIES[b.country] ? b.country : null;
  if (!country) return fail(res, 400, 'Please choose your country.');
  const base = { email, passHash: auth.hashPassword(b.password), role, name, country, phone: str(b.phone, 40), status: 'pending', uiLang: b.uiLang === 'fr' ? 'fr' : 'en', emergency: { name: str(b.emergencyName, 120), phone: str(b.emergencyPhone, 40), relation: str(b.emergencyRelation, 60) } };
  let u;
  if (role === 'student') {
    const age = ageOn(b.dob); if (age === null) return fail(res, 400, 'Please enter your date of birth.');
    if (age < 15 || age > 20) return fail(res, 400, 'Youth Bridge is for students aged 15 to 20. Please contact us if you think this is a mistake.');
    const minor = age < 18; const g = { name: str(b.guardianName, 120), phone: str(b.guardianPhone, 40), email: str(b.guardianEmail, 200), consent: b.guardianConsent === true };
    if (minor && (!g.name || !g.phone || !g.consent)) return fail(res, 400, 'Students under 18 need a parent or guardian’s name, phone and consent.');
    if (b.codeOfConduct !== true) return fail(res, 400, 'Please accept the Code of Conduct.');
    u = store.insert('users', { ...base, dob: b.dob, minor, guardian: g, schoolId: store.get('schools', b.schoolId) ? b.schoolId : null, programmeId: (store.all('programmes')[0] || {}).id || null, course: country === 'CI' || country === 'BJ' ? 'en' : 'fr', bio: '', interests: '', languages: '', xp: 0, streak: 0, journal: '', consentAccepted: new Date().toISOString() });
  } else {
    if (!str(b.area, 120)) return fail(res, 400, 'Please enter your neighbourhood or town.');
    if (b.vettingConsent !== true || b.codeOfConduct !== true) return fail(res, 400, 'Please agree to the home visit, reference checks and the Code of Conduct.');
    u = store.insert('users', { ...base, area: str(b.area, 120), address: str(b.address, 240), household: str(b.household, 400), accommodation: { bedrooms: str(b.bedrooms, 10), ownBed: b.ownBed === true, privateSpace: b.privateSpace === true, water: b.water === true, electricity: b.electricity === true, internet: b.internet === true, notes: str(b.accNotes, 400) }, houseRules: str(b.houseRules, 600), languagesSpoken: str(b.languages, 120), vetted: false, capacity: 1 });
  }
  audit(null, 'user.registered', { id: u.id, role, country });
  pushTo((x) => x.role === 'coordinator' && x.country === country || x.role === 'admin', 'pending', { id: u.id, name, role });
  json(res, 201, { ok: true, status: 'pending', message: 'Thank you! Your account is waiting for approval by a coordinator. You will be able to sign in once it is approved.' });
});
R('POST', '/api/auth/login', (req, res, ctx) => {
  const email = str(ctx.body.email, 200).toLowerCase();
  if (auth.limited('login:' + ctx.ip + email, 8, 15 * 60e3)) return fail(res, 429, 'Too many attempts. Please wait 15 minutes and try again.');
  if (auth.limited('loginip:' + ctx.ip, 200, 15 * 60e3)) return fail(res, 429, 'Too many attempts. Please wait 15 minutes and try again.');
  const u = store.find('users', (x) => x.email === email);
  if (!u || !auth.verifyPassword(String(ctx.body.password || ''), u.passHash)) return fail(res, 401, 'Email or password is not correct.');
  if (u.status === 'pending') return fail(res, 403, 'Your account is still waiting for approval. Your coordinator will be in touch.', { code: 'pending' });
  if (u.status !== 'active') return fail(res, 403, 'This account is not active. Please contact Youth Bridge.', { code: 'suspended' });
  const token = auth.createSession(u.id, { ua: str(req.headers['user-agent'], 120) });
  store.update('users', u.id, { lastLogin: new Date().toISOString() });
  audit(u, 'login');
  json(res, 200, { user: publicUser(u) }, { 'set-cookie': `yb_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${auth.SESSION_DAYS * 86400}${SECURE ? '; Secure' : ''}` });
});
R('POST', '/api/auth/logout', (req, res, ctx) => { auth.destroySession(ctx.token); json(res, 200, { ok: true }, { 'set-cookie': 'yb_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' }); });
R('GET', '/api/me', { auth: true }, (req, res, ctx) => {
  const u = ctx.user, p = programmeFor(u), out = { user: publicUser(u), programme: p, week: weekOf(p), countries: COUNTRIES, aiEnabled: bri.hasKey(), trial: TRIAL || DEMO };
  if (u.role === 'host') out.guests = store.filter('users', (s) => s.hostId === u.id).map((s) => ({ id: s.id, name: s.name, country: s.country, minor: s.minor, emergency: s.emergency, guardianPhone: s.guardian && s.guardian.phone }));
  json(res, 200, out);
});
R('PATCH', '/api/me', { auth: true }, (req, res, ctx) => {
  const b = ctx.body, u = ctx.user, p = {};
  if ('name' in b) p.name = str(b.name, 120) || u.name;
  if ('phone' in b) p.phone = str(b.phone, 40);
  if (b.uiLang) p.uiLang = b.uiLang === 'fr' ? 'fr' : 'en';
  if (u.role === 'student') {
    if ('bio' in b) p.bio = str(b.bio, 400); if ('interests' in b) p.interests = str(b.interests, 200); if ('languages' in b) p.languages = str(b.languages, 200);
    if (b.avatar && /^[a-z]{2,10}$/.test(b.avatar)) p.avatar = b.avatar; if ('journal' in b) p.journal = str(b.journal, 4000);
    if (b.course === 'fr' || b.course === 'en') p.course = b.course;
    if (b.emergency) p.emergency = { name: str(b.emergency.name, 120), phone: str(b.emergency.phone, 40), relation: str(b.emergency.relation, 60) };
  }
  if (u.role === 'host') {
    for (const k of ['area', 'address', 'household', 'houseRules', 'languagesSpoken']) if (k in b) p[k] = str(b[k], k === 'houseRules' || k === 'household' ? 600 : 240);
    if (b.accommodation) { const a = b.accommodation; p.accommodation = { bedrooms: str(a.bedrooms, 10), ownBed: a.ownBed === true, privateSpace: a.privateSpace === true, water: a.water === true, electricity: a.electricity === true, internet: a.internet === true, notes: str(a.notes, 400) }; }
  }
  const nu = store.update('users', u.id, p); json(res, 200, { user: publicUser(nu) });
});
R('POST', '/api/me/password', { auth: true }, (req, res, ctx) => {
  const b = ctx.body; if (!auth.verifyPassword(String(b.current || ''), ctx.user.passHash)) return fail(res, 400, 'Current password is not correct.');
  if (!auth.strongEnough(b.next)) return fail(res, 400, 'New password must be at least 10 characters with letters and numbers.');
  store.update('users', ctx.user.id, { passHash: auth.hashPassword(b.next) }); audit(ctx.user, 'password.changed'); json(res, 200, { ok: true });
});

// ---- lessons and progress ----
R('GET', '/api/lessons', { auth: true }, (req, res) => json(res, 200, { version: LESSON_VERSION, units: UNITS, local: LOCAL }, { 'cache-control': 'private, max-age=60' }));
R('GET', '/api/progress', { auth: ['student'] }, (req, res, ctx) => {
  const rows = store.filter('progress', (p) => p.studentId === ctx.user.id); const done = {}; rows.forEach((r) => { done[r.lessonId] = true; });
  const t = today(), dayXp = rows.filter((r) => r.day === t).reduce((s, r) => s + r.gain, 0);
  json(res, 200, { xp: ctx.user.xp || 0, streak: ctx.user.streak || 0, last: ctx.user.lastDay || null, dayXp, done });
});
function applyProgress(u, item) {
  const lessons = UNITS.flatMap((x) => x.lessons.map((l) => l.id)); if (!lessons.includes(item.lessonId)) return false;
  const gain = Math.max(0, Math.min(120, +item.gain || 0)), day = item.ts ? dayKey(item.ts) : today();
  store.insert('progress', { studentId: u.id, lessonId: item.lessonId, gain, accuracy: Math.max(0, Math.min(100, +item.accuracy || 0)), day });
  const cur = store.get('users', u.id); let streak = cur.streak || 0; const last = cur.lastDay;
  if (last !== day) { const y = new Date(day); y.setDate(y.getDate() - 1); streak = last === dayKey(y) ? streak + 1 : 1; }
  store.update('users', u.id, { xp: (cur.xp || 0) + gain, streak, lastDay: day > (last || '') ? day : last }); return true;
}
R('POST', '/api/progress', { auth: ['student'] }, (req, res, ctx) => {
  const items = Array.isArray(ctx.body.items) ? ctx.body.items.slice(0, 50) : [ctx.body];
  let n = 0; for (const it of items) if (applyProgress(ctx.user, it)) n++; json(res, 200, { ok: true, saved: n });
});

// ---- student: check-in, schedule, host, arrival, SOS, concerns, Bri ----
R('GET', '/api/checkins/today', { auth: ['student'] }, (req, res, ctx) => json(res, 200, { checkin: latestCheckin(ctx.user.id) }));
R('POST', '/api/checkins', { auth: ['student'] }, (req, res, ctx) => {
  const s = ctx.body.status; if (!['ok', 'warn', 'bad'].includes(s)) return fail(res, 400, 'Invalid status.');
  const u = ctx.user, c = store.insert('checkins', { studentId: u.id, studentName: u.name, status: s, day: today(), at: new Date().toISOString(), note: str(ctx.body.note, 300) });
  const rec = recipientsForStudent(u);
  if (s !== 'ok') pushTo(forUsers(s === 'bad' ? rec.all : rec.coords), 'checkin', { ...c, country: u.hostCountry });
  else pushTo(forUsers(rec.coords), 'checkin', { ...c, country: u.hostCountry });
  if (s === 'bad') audit(u, 'checkin.red', { id: c.id });
  json(res, 201, { checkin: c, notified: s === 'bad' ? rec.all.length : 0 });
});
const DEFAULT_DAY = [['07:30', ['Breakfast with your host family', 'Petit déjeuner avec ta famille d’accueil'], ['At home', 'À la maison']], ['09:00', ['Classes at your host school', 'Cours à ton école d’accueil'], ['School', 'École']], ['13:30', ['Joint project with your team', 'Projet commun avec ton équipe'], ['School', 'École']], ['16:30', ['Language café', 'Café des langues'], ['School', 'École']]];
R('GET', '/api/schedule', { auth: ['student'] }, (req, res, ctx) => {
  const u = ctx.user, d = today(); let list = store.filter('activities', (a) => a.date === d && (!a.country || a.country === u.hostCountry)).sort((a, b) => a.time.localeCompare(b.time));
  const items = list.length ? list.map((a) => [a.time, [a.titleEn, a.titleFr || a.titleEn], [a.placeEn || '', a.placeFr || a.placeEn || '']]) : DEFAULT_DAY;
  json(res, 200, { date: d, items, custom: list.length > 0 });
});
R('GET', '/api/host', { auth: ['student'] }, (req, res, ctx) => {
  const u = ctx.user, h = u.hostId && store.get('users', u.hostId);
  const coord = store.find('users', (x) => x.role === 'coordinator' && x.status === 'active' && x.country === u.hostCountry);
  json(res, 200, {
    host: h ? { name: h.name, area: h.area, phone: h.phone, accommodation: h.accommodation, houseRules: h.houseRules, languagesSpoken: h.languagesSpoken } : null,
    coordinator: coord ? { name: coord.name, phone: coord.phone } : null, hostCountry: u.hostCountry || null, arrived: !!u.arrived,
    docs: [['consent', u.guardian && u.guardian.consent || !u.minor], ['medical', !!(u.emergency && u.emergency.phone)], ['insurance', !!u.insurance], ['agreement', !!h], ['conduct', !!u.consentAccepted]],
  });
});
R('GET', '/api/contacts', { auth: ['student'] }, (req, res, ctx) => {
  const u = ctx.user, out = []; const c = store.find('users', (x) => x.role === 'coordinator' && x.status === 'active' && x.country === u.hostCountry);
  if (c) out.push({ key: 'coordinator', name: c.name, phone: c.phone });
  const sg = store.find('users', (x) => x.role === 'safeguarding' && x.status === 'active'); if (sg) out.push({ key: 'safeguarding', name: sg.name, phone: sg.phone });
  const h = u.hostId && store.get('users', u.hostId); if (h) out.push({ key: 'host', name: h.name, phone: h.phone });
  json(res, 200, { contacts: out, emergencyNumber: process.env.LOCAL_EMERGENCY_NUMBER || '' });
});
R('POST', '/api/arrival', { auth: ['student'] }, (req, res, ctx) => {
  store.update('users', ctx.user.id, { arrived: true, arrivedAt: new Date().toISOString() });
  pushTo(forUsers(recipientsForStudent(ctx.user).coords), 'arrival', { studentName: ctx.user.name, at: new Date().toISOString() }); json(res, 200, { ok: true });
});
R('POST', '/api/sos', { auth: ['student'] }, async (req, res, ctx) => {
  const u = ctx.user;
  if (auth.limited('sos:' + u.id, 12, 10 * 60e3)) return fail(res, 429, 'Alert already sent several times. Staff have been notified.');
  const loc = ctx.body.location && isFinite(+ctx.body.location.lat) && isFinite(+ctx.body.location.lng) ? { lat: +(+ctx.body.location.lat).toFixed(4), lng: +(+ctx.body.location.lng).toFixed(4), acc: Math.round(+ctx.body.location.acc || 0) } : null;
  const rec = recipientsForStudent(u);
  const sos = store.insert('sos', { studentId: u.id, studentName: u.name, country: u.country, hostCountry: u.hostCountry || u.country, status: 'new', note: str(ctx.body.note, 300), location: loc, hostId: u.hostId || null });
  const online = pushTo(forUsers(rec.all), 'sos', sos);
  scheduleEscalation(sos);
  const text = `SOS from ${u.name} (${COUNTRIES[sos.hostCountry] || ''}) at ${new Date().toLocaleTimeString()}${loc ? `. Location: https://maps.google.com/?q=${loc.lat},${loc.lng}` : ''}. Open the Youth Bridge portal.`;
  const channels = await notify.alertStaff({ text, data: { type: 'sos', sosId: sos.id, student: u.name, country: sos.hostCountry }, phones: rec.all.map((x) => x.phone) });
  audit(u, 'sos.created', { id: sos.id, online, channels: channels.map((c) => c.channel + ':' + c.ok) });
  const contacts = []; const c0 = rec.coords[0]; if (c0) contacts.push({ name: c0.name, phone: c0.phone });
  json(res, 201, { id: sos.id, delivered: { online, total: rec.all.length, channels }, escalateMinutes: ESCALATE_MIN, contacts, emergencyNumber: process.env.LOCAL_EMERGENCY_NUMBER || '' });
});
R('POST', '/api/concerns', { auth: ['student'] }, (req, res, ctx) => {
  const u = ctx.user, topic = str(ctx.body.topic, 80), message = str(ctx.body.message, 1500); if (!topic) return fail(res, 400, 'Please choose what it is about.');
  const c = store.insert('concerns', { studentId: u.id, studentName: u.name, country: u.hostCountry || u.country, topic, message, status: 'new' });
  const rec = recipientsForStudent(u); pushTo(forUsers(rec.all), 'concern', c); audit(u, 'concern.created', { id: c.id });
  json(res, 201, { ok: true, id: c.id });
});
R('POST', '/api/bri', { auth: ['student'] }, async (req, res, ctx) => {
  const u = ctx.user; if (auth.limited('bri:' + u.id, 40, 10 * 60e3)) return fail(res, 429, 'Bri needs a short rest. Try again in a few minutes.');
  const b = ctx.body, p = programmeFor(u); const r = await bri.chat({ messages: b.messages, ui: b.ui === 'fr' ? 'fr' : 'en', ctx: { name: (u.name || '').split(' ')[0], country: COUNTRIES[u.country], hostCountry: COUNTRIES[u.hostCountry], week: weekOf(p), course: b.course, ui: b.ui } });
  json(res, 200, { text: r.text, mode: r.mode, risk: r.risk });
});

const ownCountry = (u, x) => u.role !== 'coordinator' || x.country === u.country;
// ---- staff: dashboard, students, activities, sos, incidents, concerns ----
R('GET', '/api/dashboard', { auth: STAFF }, (req, res, ctx) => {
  const list = students(ctx.user).filter((s) => s.status === 'active'), d = today();
  const rows = list.map((s) => ({ id: s.id, name: s.name, country: s.country, hostCountry: s.hostCountry || null, checkin: latestCheckin(s.id), minor: s.minor, xp: s.xp || 0, streak: s.streak || 0 }));
  const by = (k) => rows.filter((r) => r.checkin && r.checkin.status === k).length;
  const open = store.filter('sos', (x) => x.status !== 'resolved').filter((x) => ctx.user.role !== 'coordinator' || x.hostCountry === ctx.user.country || x.country === ctx.user.country);
  const series = []; for (let i = 13; i >= 0; i--) { const dd = new Date(); dd.setDate(dd.getDate() - i); const k = dd.toISOString().slice(0, 10); const n = list.filter((s) => store.find('checkins', (c) => c.studentId === s.id && c.day === k)).length; series.push({ day: k, pct: list.length ? Math.round(100 * n / list.length) : 0 }); }
  json(res, 200, { date: d, total: rows.length, ok: by('ok'), warn: by('warn'), bad: by('bad'), missing: rows.filter((r) => !r.checkin).length, pending: students(ctx.user).filter((s) => s.status === 'pending').length,
    openSos: open.length, openIncidents: store.filter('incidents', (i) => i.status !== 'resolved' && ownCountry(ctx.user, i)).length, openConcerns: store.filter('concerns', (c) => c.status === 'new' && ownCountry(ctx.user, c)).length, series, rows });
});
R('GET', '/api/students', { auth: STAFF }, (req, res, ctx) => json(res, 200, { students: students(ctx.user).map((s) => ({ ...staffView(s), checkin: latestCheckin(s.id) })) }));
R('GET', '/api/students/:id', { auth: STAFF }, (req, res, ctx) => {
  const s = store.get('users', ctx.params.id); if (!s || s.role !== 'student' || !inScope(ctx.user, s)) return fail(res, 404, 'Student not found.');
  audit(ctx.user, 'student.viewed', { id: s.id });
  const cks = store.filter('checkins', (c) => c.studentId === s.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
  const prog = store.filter('progress', (p) => p.studentId === s.id); const done = [...new Set(prog.map((p) => p.lessonId))];
  json(res, 200, { student: staffView(s), checkins: cks, lessonsDone: done.length, accuracy: prog.length ? Math.round(prog.reduce((a, p) => a + p.accuracy, 0) / prog.length) : null, sos: store.filter('sos', (x) => x.studentId === s.id).length });
});
R('PATCH', '/api/students/:id', { auth: STAFF }, (req, res, ctx) => {
  const s = store.get('users', ctx.params.id); if (!s || s.role !== 'student' || !inScope(ctx.user, s)) return fail(res, 404, 'Student not found.');
  const b = ctx.body, p = {};
  if (['active', 'pending', 'suspended'].includes(b.status)) p.status = b.status;
  if (b.hostCountry && COUNTRIES[b.hostCountry]) p.hostCountry = b.hostCountry;
  if ('hostId' in b) { const h = b.hostId && store.get('users', b.hostId); if (b.hostId && (!h || h.role !== 'host')) return fail(res, 400, 'Host family not found.'); if (h && h.id !== s.hostId && (h.status !== 'active' || !h.vetted)) return fail(res, 400, 'This family is not vetted and active yet, so a student can’t be placed there.'); p.hostId = b.hostId || null; if (h && !p.hostCountry && !s.hostCountry) p.hostCountry = h.country; }
  if ('schoolId' in b) p.schoolId = store.get('schools', b.schoolId) ? b.schoolId : null;
  if ('insurance' in b) p.insurance = !!b.insurance;
  const nu = store.update('users', s.id, p); audit(ctx.user, 'student.updated', { id: s.id, ...p }); json(res, 200, { student: staffView(nu) });
});
R('GET', '/api/hosts', { auth: STAFF }, (req, res, ctx) => {
  const list = store.filter('users', (u) => u.role === 'host' && (ctx.user.role !== 'coordinator' || u.country === ctx.user.country));
  json(res, 200, { hosts: list.map((h) => ({ ...publicUser(h), guests: store.filter('users', (s) => s.hostId === h.id).map((s) => s.name) })) });
});
R('PATCH', '/api/hosts/:id', { auth: STAFF }, (req, res, ctx) => {
  const h = store.get('users', ctx.params.id); if (!h || h.role !== 'host' || (ctx.user.role === 'coordinator' && h.country !== ctx.user.country)) return fail(res, 404, 'Host family not found.');
  const p = {}; if (['active', 'pending', 'suspended'].includes(ctx.body.status)) p.status = ctx.body.status; if ('vetted' in ctx.body) p.vetted = !!ctx.body.vetted;
  if (p.status === 'active' && !(('vetted' in p ? p.vetted : h.vetted))) return fail(res, 400, 'Mark the family as vetted (home visit and references done) before activating.');
  const nu = store.update('users', h.id, p); audit(ctx.user, 'host.updated', { id: h.id, ...p }); json(res, 200, { host: publicUser(nu) });
});
R('GET', '/api/activities', { auth: ['coordinator', 'admin', 'safeguarding'] }, (req, res, ctx) => {
  const list = store.all('activities').filter((a) => ctx.user.role !== 'coordinator' || !a.country || a.country === ctx.user.country).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 80);
  json(res, 200, { activities: list });
});
R('POST', '/api/activities', { auth: ['coordinator', 'admin'] }, (req, res, ctx) => {
  const b = ctx.body, country = ctx.user.role === 'coordinator' ? ctx.user.country : (COUNTRIES[b.country] ? b.country : null);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') || !/^\d{2}:\d{2}$/.test(b.time || '') || !str(b.titleEn)) return fail(res, 400, 'Please enter a date, a time and a title.');
  const a = store.insert('activities', { country, date: b.date, time: b.time, titleEn: str(b.titleEn, 120), titleFr: str(b.titleFr, 120), placeEn: str(b.placeEn, 80), placeFr: str(b.placeFr, 80), createdBy: ctx.user.id, programmeId: (store.all('programmes')[0] || {}).id });
  audit(ctx.user, 'activity.created', { id: a.id }); json(res, 201, { activity: a });
});
R('DELETE', '/api/activities/:id', { auth: ['coordinator', 'admin'] }, (req, res, ctx) => {
  const a = store.get('activities', ctx.params.id); if (!a || (ctx.user.role === 'coordinator' && a.country !== ctx.user.country)) return fail(res, 404, 'Not found.');
  store.remove('activities', a.id); json(res, 200, { ok: true });
});
const sosWatcher = (s) => (u) => STAFF.includes(u.role) && (u.role !== 'coordinator' || s.hostCountry === u.country || s.country === u.country);
const sosScope = (u) => store.all('sos').filter((x) => u.role !== 'coordinator' || x.hostCountry === u.country || x.country === u.country).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
R('GET', '/api/sos', { auth: STAFF }, (req, res, ctx) => json(res, 200, { sos: sosScope(ctx.user), escalateMinutes: ESCALATE_MIN }));
R('POST', '/api/sos/:id/location', { auth: ['student'] }, (req, res, ctx) => {
  const s = store.get('sos', ctx.params.id), l = ctx.body.location; if (!s || s.studentId !== ctx.user.id || Date.now() - new Date(s.createdAt) > 30 * 60e3) return fail(res, 404, 'Alert not found.');
  if (!l || !isFinite(+l.lat) || !isFinite(+l.lng)) return fail(res, 400, 'Invalid location.');
  const n = store.update('sos', s.id, { location: { lat: +(+l.lat).toFixed(4), lng: +(+l.lng).toFixed(4), acc: Math.round(+l.acc || 0) } });
  pushTo(sosWatcher(n), 'sos-update', n); json(res, 200, { ok: true });
});
R('POST', '/api/sos/:id/:action', { auth: STAFF }, (req, res, ctx) => {
  const s = store.get('sos', ctx.params.id); if (!s || !sosScope(ctx.user).some((x) => x.id === s.id)) return fail(res, 404, 'Alert not found.');
  const a = ctx.params.action; if (!['ack', 'resolve'].includes(a)) return fail(res, 400, 'Unknown action.');
  const p = a === 'ack' ? { status: s.status === 'new' ? 'acknowledged' : s.status, ackBy: s.ackBy || ctx.user.name, ackAt: s.ackAt || new Date().toISOString() } : { status: 'resolved', resolvedBy: ctx.user.name, resolvedAt: new Date().toISOString(), resolution: str(ctx.body.note, 600) };
  const n = store.update('sos', s.id, p); if (a === 'ack' || a === 'resolve') clearTimeout(timers.get(s.id));
  audit(ctx.user, 'sos.' + a, { id: s.id }); pushTo(sosWatcher(n), 'sos-update', n); pushTo((u) => u.id === n.studentId, 'sos-ack', { status: n.status, by: ctx.user.name }); json(res, 200, { sos: n });
});
R('GET', '/api/incidents', { auth: STAFF }, (req, res, ctx) => json(res, 200, { incidents: store.filter('incidents', (i) => ctx.user.role !== 'coordinator' || i.country === ctx.user.country).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }));
R('POST', '/api/incidents', { auth: STAFF }, (req, res, ctx) => {
  const b = ctx.body, lv = +b.level; if (![1, 2, 3].includes(lv) || !str(b.summary)) return fail(res, 400, 'Choose a level and describe what happened.');
  const country = ctx.user.role === 'coordinator' ? ctx.user.country : (COUNTRIES[b.country] ? b.country : null);
  const i = store.insert('incidents', { level: lv, summary: str(b.summary, 1500), country, studentId: str(b.studentId, 40) || null, status: 'open', reportedBy: ctx.user.name });
  audit(ctx.user, 'incident.created', { id: i.id, level: lv });
  if (lv === 3) pushTo((u) => u.role === 'safeguarding' || u.role === 'admin', 'incident', i);
  json(res, 201, { incident: i });
});
R('PATCH', '/api/incidents/:id', { auth: STAFF }, (req, res, ctx) => {
  const i = store.get('incidents', ctx.params.id); if (!i || (ctx.user.role === 'coordinator' && i.country !== ctx.user.country)) return fail(res, 404, 'Not found.');
  const st = ctx.body.status; if (!['open', 'in-progress', 'resolved'].includes(st)) return fail(res, 400, 'Invalid status.');
  const n = store.update('incidents', i.id, { status: st }); audit(ctx.user, 'incident.updated', { id: i.id, status: st }); json(res, 200, { incident: n });
});
R('GET', '/api/concerns', { auth: STAFF }, (req, res, ctx) => json(res, 200, { concerns: store.filter('concerns', (c) => ctx.user.role !== 'coordinator' || c.country === ctx.user.country).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }));
R('PATCH', '/api/concerns/:id', { auth: STAFF }, (req, res, ctx) => {
  const c = store.get('concerns', ctx.params.id); if (!c || !ownCountry(ctx.user, c)) return fail(res, 404, 'Not found.'); const n = store.update('concerns', c.id, { status: ctx.body.status === 'closed' ? 'closed' : 'seen', handledBy: ctx.user.name }); audit(ctx.user, 'concern.updated', { id: c.id }); json(res, 200, { concern: n });
});

// ---- messages (host <-> coordinator, staff <-> staff; never student <-> adult) ----
const canChat = (a, b) => a.role !== 'student' && b.role !== 'student' && a.id !== b.id && (!(a.role === 'host' && b.role === 'host')) &&
  ((a.role === 'host' && b.role === 'coordinator' && a.country === b.country) || (b.role === 'host' && a.role === 'coordinator' && a.country === b.country) || (STAFF.includes(a.role) && STAFF.includes(b.role)));
R('GET', '/api/threads', { auth: ['host', ...STAFF] }, (req, res, ctx) => {
  const u = ctx.user, ids = new Set(); store.all('messages').forEach((m) => { if (m.from === u.id) ids.add(m.to); if (m.to === u.id) ids.add(m.from); });
  store.filter('users', (x) => x.status === 'active' && canChat(u, x)).forEach((x) => ids.add(x.id));
  const people = [...ids].map((id) => store.get('users', id)).filter((x) => x && canChat(u, x)).map((x) => { const ms = store.filter('messages', (m) => (m.from === u.id && m.to === x.id) || (m.from === x.id && m.to === u.id)); const last = ms.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]; return { id: x.id, name: x.name, role: x.role, country: x.country, last: last ? { text: last.text, at: last.createdAt, mine: last.from === u.id } : null, unread: ms.filter((m) => m.to === u.id && !m.read).length }; });
  json(res, 200, { people });
});
R('GET', '/api/messages', { auth: ['host', ...STAFF] }, (req, res, ctx) => {
  const other = store.get('users', ctx.query.with); if (!other || !canChat(ctx.user, other)) return fail(res, 403, 'You can’t message this person.');
  const ms = store.filter('messages', (m) => (m.from === ctx.user.id && m.to === other.id) || (m.from === other.id && m.to === ctx.user.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  ms.forEach((m) => { if (m.to === ctx.user.id && !m.read) store.update('messages', m.id, { read: true }); }); json(res, 200, { messages: ms });
});
R('POST', '/api/messages', { auth: ['host', ...STAFF] }, (req, res, ctx) => {
  const other = store.get('users', ctx.body.to), text = str(ctx.body.text, 2000); if (!other || !canChat(ctx.user, other)) return fail(res, 403, 'You can’t message this person.'); if (!text) return fail(res, 400, 'Write a message first.');
  const m = store.insert('messages', { from: ctx.user.id, to: other.id, text, read: false }); pushTo((u) => u.id === other.id, 'message', { from: ctx.user.name, fromId: ctx.user.id, text }); json(res, 201, { message: m });
});

// ---- admin ----
const ADMIN = ['admin'];
R('GET', '/api/users', { auth: ADMIN }, (req, res, ctx) => { let l = store.all('users'); if (ctx.query.role) l = l.filter((u) => u.role === ctx.query.role); if (ctx.query.status) l = l.filter((u) => u.status === ctx.query.status); json(res, 200, { users: l.map(staffView) }); });
R('POST', '/api/users', { auth: ADMIN }, (req, res, ctx) => {
  const b = ctx.body, email = str(b.email, 200).toLowerCase(); if (!isEmail(email) || !str(b.name)) return fail(res, 400, 'Name and valid email are required.');
  if (!['coordinator', 'safeguarding', 'admin', 'funder'].includes(b.role)) return fail(res, 400, 'Choose a staff role.'); if (store.find('users', (u) => u.email === email)) return fail(res, 409, 'Email already in use.');
  if (b.role === 'coordinator' && !COUNTRIES[b.country]) return fail(res, 400, 'Coordinators need a country.'); if (!auth.strongEnough(b.password)) return fail(res, 400, 'Temporary password must be at least 10 characters with letters and numbers.');
  const u = store.insert('users', { email, passHash: auth.hashPassword(b.password), role: b.role, name: str(b.name, 120), country: COUNTRIES[b.country] ? b.country : null, phone: str(b.phone, 40), status: 'active', uiLang: 'en' }); audit(ctx.user, 'user.created', { id: u.id, role: u.role }); json(res, 201, { user: publicUser(u) });
});
R('PATCH', '/api/users/:id', { auth: ADMIN }, (req, res, ctx) => {
  const u = store.get('users', ctx.params.id); if (!u) return fail(res, 404, 'User not found.'); if (u.id === ctx.user.id && ctx.body.status && ctx.body.status !== 'active') return fail(res, 400, 'You can’t suspend your own account.');
  const b = ctx.body, p = {}; if (['active', 'pending', 'suspended'].includes(b.status)) p.status = b.status; if (b.country && COUNTRIES[b.country]) p.country = b.country; if (str(b.name)) p.name = str(b.name, 120); if ('phone' in b) p.phone = str(b.phone, 40);
  if (b.password) { if (!auth.strongEnough(b.password)) return fail(res, 400, 'Password too weak.'); p.passHash = auth.hashPassword(b.password); store.removeWhere('sessions', (s) => s.userId === u.id); }
  const nu = store.update('users', u.id, p); audit(ctx.user, 'user.updated', { id: u.id, ...Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'passHash')), passwordReset: !!b.password }); json(res, 200, { user: staffView(nu) });
});
// Erase a person and what they entered (needed when a family asks for deletion, and to clean up after a trial).
R('DELETE', '/api/users/:id', { auth: ADMIN }, (req, res, ctx) => {
  const u = store.get('users', ctx.params.id); if (!u) return fail(res, 404, 'User not found.');
  if (u.id === ctx.user.id) return fail(res, 400, 'You can’t delete your own account.');
  if (u.status === 'active') return fail(res, 400, 'Suspend the account first, then delete it.');
  if (store.find('sos', (s) => s.studentId === u.id && s.status !== 'resolved')) return fail(res, 400, 'This student has an open SOS alert. Resolve it first.');
  store.removeWhere('sessions', (s) => s.userId === u.id);
  for (const col of ['checkins', 'progress', 'concerns', 'sos']) store.removeWhere(col, (x) => x.studentId === u.id);
  store.removeWhere('messages', (m) => m.from === u.id || m.to === u.id);
  store.filter('users', (s) => s.hostId === u.id).forEach((s) => store.update('users', s.id, { hostId: null }));
  store.remove('users', u.id); audit(ctx.user, 'user.deleted', { id: u.id, role: u.role }); json(res, 200, { ok: true });
});
const crud = (col, fields, label) => {
  R('GET', `/api/${col}`, { auth: ['admin', 'coordinator', 'safeguarding'] }, (req, res) => json(res, 200, { [col]: store.all(col) }));
  R('POST', `/api/${col}`, { auth: ADMIN }, (req, res, ctx) => { const o = {}; for (const [k, t] of Object.entries(fields)) { o[k] = t === 'date' ? str(ctx.body[k], 10) : str(ctx.body[k], 160); } if (!o.name) return fail(res, 400, 'Please enter a name.'); const r = store.insert(col, o); audit(ctx.user, label + '.created', { id: r.id }); json(res, 201, { [label]: r }); });
  R('PATCH', `/api/${col}/:id`, { auth: ADMIN }, (req, res, ctx) => { const p = {}; for (const [k, t] of Object.entries(fields)) if (k in ctx.body) p[k] = str(ctx.body[k], t === 'date' ? 10 : 160); const r = store.update(col, ctx.params.id, p); if (!r) return fail(res, 404, 'Not found.'); audit(ctx.user, label + '.updated', { id: r.id }); json(res, 200, { [label]: r }); });
  R('DELETE', `/api/${col}/:id`, { auth: ADMIN }, (req, res, ctx) => { if (!store.remove(col, ctx.params.id)) return fail(res, 404, 'Not found.'); audit(ctx.user, label + '.deleted', { id: ctx.params.id }); json(res, 200, { ok: true }); });
};
crud('schools', { name: 'text', country: 'text', city: 'text', contact: 'text', language: 'text' }, 'school');
crud('programmes', { name: 'text', start: 'date', end: 'date', notes: 'text' }, 'programme');
const csv = (rows) => rows.map((r) => r.map((c) => { let v = String(c ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
const sendCsv = (res, name, rows) => { res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' }); res.end('\ufeff' + csv(rows)); };
R('GET', '/api/summary', { auth: ['admin', 'safeguarding', 'funder', 'coordinator'] }, (req, res, ctx) => {
  const st = students(ctx.user.role === 'funder' ? { role: 'admin' } : ctx.user).filter((s) => s.status === 'active'), p = programmeFor(ctx.user);
  const ci = st.map((s) => latestCheckin(s.id)).filter(Boolean), prog = store.all('progress');
  json(res, 200, { students: st.length, weekOf8: weekOf(p), checkinRate: st.length ? Math.round(100 * ci.length / st.length) : 0, redToday: ci.filter((c) => c.status === 'bad').length, sosTotal: store.all('sos').length, sosOpen: store.filter('sos', (x) => x.status !== 'resolved').length,
    incidents: { l1: store.filter('incidents', (i) => i.level === 1).length, l2: store.filter('incidents', (i) => i.level === 2).length, l3: store.filter('incidents', (i) => i.level === 3).length }, lessonsCompleted: new Set(prog.map((x) => x.studentId + x.lessonId)).size,
    avgAccuracy: prog.length ? Math.round(prog.reduce((a, x) => a + x.accuracy, 0) / prog.length) : null, hosts: store.filter('users', (u) => u.role === 'host' && u.status === 'active').length });
});
R('GET', '/api/reports/:name', { auth: ['admin', 'safeguarding'] }, (req, res, ctx) => {
  const n = ctx.params.name.replace(/\.csv$/, ''); audit(ctx.user, 'report.exported', { report: n });
  if (n === 'students' && ctx.user.role === 'admin') return sendCsv(res, 'students.csv', [['Name', 'Email', 'Home country', 'Host country', 'Status', 'Age group', 'XP', 'Streak', 'Guardian consent', 'Registered'], ...store.filter('users', (u) => u.role === 'student').map((u) => [u.name, u.email, COUNTRIES[u.country], COUNTRIES[u.hostCountry] || '', u.status, u.minor ? 'under 18' : '18-20', u.xp || 0, u.streak || 0, u.guardian && u.guardian.consent ? 'yes' : (u.minor ? 'no' : 'n/a'), u.createdAt])]);
  if (n === 'checkins') return sendCsv(res, 'checkins.csv', [['Date', 'Time', 'Student', 'Status', 'Note'], ...store.all('checkins').map((c) => [c.day, c.at.slice(11, 19), c.studentName, c.status, c.note])]);
  if (n === 'sos') return sendCsv(res, 'sos-alerts.csv', [['Created', 'Student', 'Host country', 'Status', 'Acknowledged by', 'Acknowledged at', 'Resolved by', 'Escalated'], ...store.all('sos').map((s) => [s.createdAt, s.studentName, COUNTRIES[s.hostCountry] || '', s.status, s.ackBy || '', s.ackAt || '', s.resolvedBy || '', s.escalated ? 'yes' : 'no'])]);
  if (n === 'incidents') return sendCsv(res, 'incidents.csv', [['Created', 'Level', 'Country', 'Status', 'Summary', 'Reported by'], ...store.all('incidents').map((i) => [i.createdAt, i.level, COUNTRIES[i.country] || '', i.status, i.summary, i.reportedBy])]);
  fail(res, 404, 'Unknown report.');
});
R('POST', '/api/interest', (req, res, ctx) => {
  if (auth.limited('int:' + ctx.ip, 20, 3600e3)) return fail(res, 429, 'Too many messages from this device. Please try again later.');
  const b = ctx.body, email = str(b.email, 200).toLowerCase(); if (!str(b.name) || !isEmail(email)) return fail(res, 400, 'Please enter your name and a valid email.');
  store.insert('interest', { name: str(b.name, 160), email, type: str(b.type, 120), country: str(b.country, 60), message: str(b.message, 2000), status: 'new' });
  pushTo((u) => u.role === 'admin', 'interest', { name: str(b.name, 160) }); json(res, 201, { ok: true });
});
R('GET', '/api/interest', { auth: ['admin'] }, (req, res) => json(res, 200, { interest: store.all('interest').slice().reverse() }));
R('PATCH', '/api/interest/:id', { auth: ['admin'] }, (req, res, ctx) => { const n = store.update('interest', ctx.params.id, { status: ctx.body.status === 'done' ? 'done' : 'new' }); if (!n) return fail(res, 404, 'Not found.'); json(res, 200, { interest: n }); });
R('GET', '/api/audit', { auth: ['admin', 'safeguarding'] }, (req, res) => json(res, 200, { audit: store.all('audit').slice(-200).reverse() }));

// ---- live events ----
R('GET', '/api/events', { auth: true, raw: true }, (req, res, ctx) => {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
  res.write('retry: 3000\n\n'); const c = { res, user: ctx.user }; clients.add(c);
  res.write(`event: hello\ndata: ${JSON.stringify({ role: ctx.user.role, online: clients.size })}\n\n`);
  req.on('close', () => clients.delete(c));
});

// ---------------- static files ----------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
function serveStatic(req, res, pathname) {
  let p = decodeURIComponent(pathname); if (p.endsWith('/')) p += 'index.html';
  let file = path.normalize(path.join(PUBLIC, p)); if (!file.startsWith(PUBLIC + path.sep)) return fail(res, 403, 'Forbidden');
  if (!path.extname(file)) { if (fs.existsSync(file + '.html')) file += '.html'; else if (fs.existsSync(path.join(file, 'index.html'))) { res.writeHead(302, { location: pathname + '/' }); return res.end(); } }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); return res.end('<!doctype html><meta charset=utf-8><title>Not found</title><body style="font-family:system-ui;padding:40px"><h1>Page not found</h1><p><a href="/">Back to Youth Bridge</a></p>'); }
    const ext = path.extname(file).toLowerCase(); const h = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ['.jpg', '.jpeg', '.png', '.webp', '.woff2', '.mp3'].includes(ext) ? 'public, max-age=86400' : 'no-cache' };
    if (file.endsWith('sw.js')) h['service-worker-allowed'] = '/';
    h.etag = '"' + crypto.createHash('sha1').update(data).digest('base64url').slice(0, 16) + '"';
    if (req.headers['if-none-match'] === h.etag) { res.writeHead(304, h); return res.end(); } // saves data on slow connections
    if (ext === '.mp3') { // iPhones ask for sound files in parts
      h['accept-ranges'] = 'bytes'; const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (m) { const a = +m[1], z = Math.min(m[2] ? +m[2] : data.length - 1, data.length - 1);
        if (a > z) { res.writeHead(416, { 'content-range': 'bytes */' + data.length }); return res.end(); }
        h['content-range'] = `bytes ${a}-${z}/${data.length}`; h['content-length'] = z - a + 1; res.writeHead(206, h); return res.end(data.subarray(a, z + 1)); }
    }
    res.writeHead(200, h); res.end(data);
  });
}

// ---------------- main handler ----------------
const SEC = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(self), geolocation=(self)',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" };
if (DEMO) SEC['x-robots-tag'] = 'noindex'; // search engines should list the real site, not the demo
if (SECURE) SEC['strict-transport-security'] = 'max-age=15552000';
const clientIp = (req) => (TRUST_PROXY && (req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim())) || req.socket.remoteAddress || '';
const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SEC)) res.setHeader(k, v);
  let url, pathname;
  try { url = new URL('http://x' + req.url); pathname = url.pathname; if (decodeURIComponent(pathname).includes('\0')) throw new Error('bad path'); } catch (e) { return fail(res, 400, 'Bad request.'); }
  try {
    if (!pathname.startsWith('/api/')) { if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); } return serveStatic(req, res, pathname); }
    const route = routes.find((r) => r.method === req.method && r.re.test(pathname));
    if (!route) return fail(res, 404, 'Not found.');
    const m = pathname.match(route.re), params = {}; route.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    const cookies = auth.parseCookies(req), token = cookies.yb_session, user = auth.userFromToken(token);
    const ctx = { params, query: Object.fromEntries(url.searchParams), user, token, ip: clientIp(req), body: {} };
    if (route.opts.auth) { if (!user) return fail(res, 401, 'Please sign in.', { code: 'auth' }); if (Array.isArray(route.opts.auth) && !route.opts.auth.includes(user.role)) return fail(res, 403, 'You do not have access to this.'); }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      if (req.headers['x-requested-with'] !== 'yb') return fail(res, 403, 'Bad request origin.');
      res.ybChange = true;
      ctx.body = await readJSON(req); if (typeof ctx.body !== 'object' || ctx.body === null || Array.isArray(ctx.body) && !route.opts.allowArray) ctx.body = Array.isArray(ctx.body) ? { items: ctx.body } : {};
    }
    await route.handler(req, res, ctx);
  } catch (e) {
    if (e.code === 413 || e.code === 400) return fail(res, e.code, e.code === 413 ? 'Request too large.' : 'Bad request.');
    console.error('[error]', e); if (!res.headersSent) fail(res, 500, 'Something went wrong on the server.');
  }
});

// First start online: create the administrator from ADMIN_EMAIL and ADMIN_PASSWORD.
function ensureAdmin() {
  if (store.find('users', (u) => u.role === 'admin')) return;
  const email = str(process.env.ADMIN_EMAIL, 200).toLowerCase(), pw = process.env.ADMIN_PASSWORD || '';
  if (!email && !pw) { if (process.env.DATABASE_URL) console.error('\n  WARNING: there is no administrator. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.\n'); return; }
  if (!isEmail(email)) throw new Error('ADMIN_EMAIL is not a valid email address.');
  if (!auth.strongEnough(pw)) throw new Error('ADMIN_PASSWORD must have at least 10 characters, with letters and numbers.');
  if (store.find('users', (u) => u.email === email)) throw new Error('ADMIN_EMAIL already belongs to an account that is not an administrator.');
  const u = store.insert('users', { email, passHash: auth.hashPassword(pw), role: 'admin', name: 'Administrator', country: null, phone: '', status: 'active', uiLang: 'en' });
  audit(null, 'admin.created', { id: u.id }); console.log('  Administrator account created.');
}
async function start(port = PORT) {
  if (process.env.REQUIRE_DATABASE === 'true' && !process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing. Without it every account would be lost at each restart, so the server will not start.');
  if (DEMO && process.env.DATABASE_URL) throw new Error('SEED_DEMO and DATABASE_URL must not be used together: demo accounts do not belong in the real database.');
  if (DEMO && !auth.strongEnough(process.env.DEMO_PASSWORD)) throw new Error('SEED_DEMO needs a DEMO_PASSWORD with at least 10 characters, with letters and numbers.');
  await store.init();
  if (DEMO && !store.all('users').length) require('./scripts/seed').seed();
  ensureAdmin(); await store.flush();
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, () => {
    // re-arm escalation timers for alerts that were still unanswered when the server stopped
    store.filter('sos', (s) => s.status === 'new').forEach(scheduleEscalation);
    console.log(`\n  Youth Bridge is running:  http://localhost:${server.address().port}\n  Data: ${store.status().storage}\n  Bri AI: ${bri.hasKey() ? 'connected (' + (process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5') + ')' : 'offline mode (no ANTHROPIC_API_KEY set)'}\n  Press Ctrl+C to stop.\n`);
    resolve(server);
  }); });
}
let stopping = false;
async function stop() { // hosting services send SIGTERM before a restart: save first
  if (stopping) return; stopping = true; server.close(); for (const c of clients) c.res.end();
  const ok = await store.flush().catch(() => false); if (!ok) console.error('[db] some changes could not be saved before stopping'); process.exit(ok ? 0 : 1);
}
if (require.main === module) {
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
  process.on('unhandledRejection', (e) => console.error('[error]', e)); // log it, keep serving
  start().catch((e) => { console.error('\n  Youth Bridge could not start: ' + e.message + '\n'); process.exit(1); });
}
module.exports = { start, server };
