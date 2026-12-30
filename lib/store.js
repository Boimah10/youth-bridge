'use strict';
// Data store. Everything is kept in memory for speed and saved in one of two places:
//   DATABASE_URL set      -> PostgreSQL (use this online: data survives restarts)
//   DATABASE_URL not set  -> JSON files in data/ (local testing, or the throw-away demo)
// Run only ONE copy of the server per database: each copy keeps its own memory.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COLS = ['users', 'sessions', 'schools', 'programmes', 'checkins', 'sos', 'incidents', 'concerns', 'messages', 'activities', 'progress', 'audit', 'interest'];
const PG = !!process.env.DATABASE_URL;
const db = {};
for (const c of COLS) db[c] = [];

// ---------------- JSON files ----------------
const DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
let timer = null;
if (!PG) {
  fs.mkdirSync(DIR, { recursive: true });
  for (const c of COLS) { try { db[c] = JSON.parse(fs.readFileSync(path.join(DIR, c + '.json'), 'utf8')); } catch (e) { db[c] = []; } }
  process.on('exit', () => { try { writeFiles(); } catch (e) {} });
}
function writeFiles() {
  clearTimeout(timer); timer = null;
  for (const c of COLS) {
    const f = path.join(DIR, c + '.json'), tmp = f + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db[c], null, 2));
    fs.renameSync(tmp, f);
  }
}

// ---------------- PostgreSQL ----------------
let pool = null, dirty = new Map(), gen = 0, savedGen = 0, running = false, waiters = [], lastError = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function initPg() {
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 15000 });
  pool.on('error', (e) => console.error('[db] idle connection closed:', e.message)); // normal when a free database goes to sleep
  for (let i = 1; ; i++) {
    try {
      // "data" is text, not jsonb, so that any characters a person types can be stored
      await pool.query('CREATE TABLE IF NOT EXISTS yb_docs (seq bigserial, col text NOT NULL, id text NOT NULL, data text NOT NULL, PRIMARY KEY (col, id))');
      const r = await pool.query('SELECT col, data FROM yb_docs ORDER BY seq');
      for (const c of COLS) db[c] = [];
      for (const row of r.rows) if (db[row.col]) db[row.col].push(JSON.parse(row.data));
      return;
    } catch (e) {
      if (i >= 5) throw new Error('Could not open the database (check DATABASE_URL): ' + e.message);
      console.error('[db] not ready, trying again:', e.message); await sleep(i * 1500);
    }
  }
}
async function writeBatch(batch) {
  const up = [...batch.values()].filter((x) => x.obj), del = [...batch.values()].filter((x) => !x.obj);
  const cl = await pool.connect(); let bad;
  try {
    await cl.query('BEGIN');
    if (up.length) await cl.query('INSERT INTO yb_docs (col, id, data) SELECT c, i, d FROM unnest($1::text[], $2::text[], $3::text[]) WITH ORDINALITY AS t(c, i, d, n) ORDER BY n ON CONFLICT (col, id) DO UPDATE SET data = EXCLUDED.data', [up.map((x) => x.c), up.map((x) => x.id), up.map((x) => JSON.stringify(x.obj))]);
    if (del.length) await cl.query('DELETE FROM yb_docs USING unnest($1::text[], $2::text[]) AS t(c, i) WHERE col = t.c AND id = t.i', [del.map((x) => x.c), del.map((x) => x.id)]);
    await cl.query('COMMIT');
  } catch (e) { bad = e; throw e; } finally { cl.release(bad); }
}
async function pump() {
  if (running || !pool) return; running = true; let wait = 500;
  while (dirty.size) {
    const batch = dirty, upTo = gen; dirty = new Map();
    try { await writeBatch(batch); savedGen = upTo; lastError = null; wait = 500; waiters = waiters.filter((w) => { if (w.gen > savedGen) return true; w.done(true); return false; }); }
    catch (e) {
      lastError = e.message; console.error('[db] save failed, will retry:', e.message);
      for (const [k, v] of batch) if (!dirty.has(k)) dirty.set(k, v); // keep newer changes
      await sleep(wait); wait = Math.min(wait * 2, 15000);
    }
  }
  running = false;
}

// ---------------- shared ----------------
function changed(c, id, obj) {
  if (!PG) { if (!timer) timer = setTimeout(writeFiles, 150); return; }
  gen++; dirty.set(c + '/' + id, { c, id, obj }); setImmediate(pump);
}
// Resolves true once everything changed so far is safely stored, or false after ms.
function saved(ms = 5000) {
  if (!PG || savedGen >= gen) return Promise.resolve(true);
  return new Promise((resolve) => {
    const w = { gen, done: (v) => { clearTimeout(t); resolve(v); } };
    const t = setTimeout(() => { waiters = waiters.filter((x) => x !== w); resolve(false); }, ms);
    waiters.push(w); pump();
  });
}
let ready = null;
const newId = (c) => c.slice(0, 3) + '_' + crypto.randomBytes(6).toString('hex');
module.exports = {
  DIR, saved,
  init: () => (ready = ready || (PG ? initPg() : Promise.resolve())),
  flush: async () => { if (PG) return saved(20000); writeFiles(); return true; },
  close: async () => { if (pool) await pool.end(); },
  status: () => ({ storage: PG ? 'database' : 'files', saving: PG && lastError ? 'failing' : 'ok' }),
  all: (c) => db[c],
  get: (c, id) => db[c].find((x) => x.id === id),
  find: (c, fn) => db[c].find(fn),
  filter: (c, fn) => db[c].filter(fn),
  insert(c, obj) { const o = { id: newId(c), createdAt: new Date().toISOString(), ...obj }; db[c].push(o); changed(c, o.id, o); return o; },
  update(c, id, patch) { const o = db[c].find((x) => x.id === id); if (!o) return null; Object.assign(o, patch, { updatedAt: new Date().toISOString() }); changed(c, id, o); return o; },
  remove(c, id) { const i = db[c].findIndex((x) => x.id === id); if (i < 0) return false; db[c].splice(i, 1); changed(c, id, null); return true; },
  removeWhere(c, fn) { const gone = db[c].filter(fn); if (!gone.length) return; db[c] = db[c].filter((x) => !gone.includes(x)); gone.forEach((o) => changed(c, o.id, null)); },
  reset() { for (const c of COLS) { const old = db[c]; db[c] = []; old.forEach((o) => changed(c, o.id, null)); } if (!PG) writeFiles(); },
};
