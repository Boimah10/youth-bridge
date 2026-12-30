'use strict';
// Creates demo data so you can test every screen straight away.
// Run:  node scripts/seed.js         (refuses to overwrite existing data)
//       node scripts/seed.js --force (wipes data/ first)
const store = require('../lib/store');
const auth = require('../lib/auth');

const PASSWORD = process.env.DEMO_PASSWORD || 'Demo-Pass-2026!';
function seed() {
  const hash = auth.hashPassword(PASSWORD);
  const iso = (d) => d.toISOString().slice(0, 10);
  const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
  const at = (n, h, m) => { const d = daysAgo(n); d.setHours(h, m, 0, 0); return d.toISOString(); };

  const schools = {};
  [['LR', 'Demo High School, Monrovia', 'Monrovia', 'English'], ['GH', 'Demo Senior High School, Accra', 'Accra', 'English'], ['SL', 'Demo Secondary School, Freetown', 'Freetown', 'English'], ['CI', 'Demo Lycée, Abidjan', 'Abidjan', 'French'], ['BJ', 'Demo Lycée, Cotonou', 'Cotonou', 'French']]
    .forEach(([c, name, city, language]) => { schools[c] = store.insert('schools', { name, country: c, city, language, contact: '' }); });
  const prog = store.insert('programmes', { name: 'Cohort 1 (pilot)', start: iso(daysAgo(14)), end: iso(daysAgo(-42)), notes: 'Eight-week reciprocal exchange. Demo data.' });

  const mk = (o) => store.insert('users', { passHash: hash, status: 'active', uiLang: 'en', demo: true, ...o });
  const admin = mk({ role: 'admin', email: 'admin@youthbridge.local', name: 'Admin (demo)', phone: '+000 000 0001' });
  const sg = mk({ role: 'safeguarding', email: 'safeguarding@youthbridge.local', name: 'Safeguarding Lead (demo)', phone: '+000 000 0002' });
  mk({ role: 'funder', email: 'funder@youthbridge.local', name: 'Funder (demo)' });
  const coords = {};
  [['LR', 'Esther Kollie'], ['GH', 'Kofi Mensah'], ['SL', 'Fatmata Bangura'], ['CI', 'Mariam Koné'], ['BJ', 'Gildas Houngbo']].forEach(([c, n], i) => { coords[c] = mk({ role: 'coordinator', email: `coord.${c.toLowerCase()}@youthbridge.local`, name: n + ' (demo)', country: c, phone: '+000 000 01' + String(i + 1).padStart(2, '0') }); });

  const hostDefs = [['CI', 'The Kouassi family', 'Cocody, Abidjan'], ['CI', 'The N’Guessan family', 'Yopougon, Abidjan'], ['LR', 'The Dolo family', 'Sinkor, Monrovia'], ['GH', 'The Owusu family', 'East Legon, Accra'], ['SL', 'The Kamara family', 'Lumley, Freetown'], ['BJ', 'The Adjovi family', 'Cotonou']];
  const hosts = hostDefs.map(([c, n, area], i) => mk({ role: 'host', email: `host${i + 1}@youthbridge.local`, name: n, country: c, area, address: 'Street address kept private (demo)', phone: '+000 000 02' + String(i + 1).padStart(2, '0'), vetted: true, capacity: 2,
    household: '2 adults, 2 children', languagesSpoken: c === 'CI' || c === 'BJ' ? 'French, local languages' : 'English, local languages', houseRules: 'Home by 7 pm on school days. Meals together. Phones away at dinner.',
    accommodation: { bedrooms: '3', ownBed: true, privateSpace: true, water: true, electricity: true, internet: i % 2 === 0, notes: 'Separate room for the student, shared bathroom, 10 minutes’ walk to school.' } }));
  mk({ role: 'host', email: 'host.pending@youthbridge.local', name: 'The Mensah family (awaiting vetting)', country: 'GH', area: 'Tema', phone: '+000 000 0299', status: 'pending', vetted: false, capacity: 1, accommodation: { bedrooms: '2', ownBed: true, privateSpace: false, water: true, electricity: true, internet: false, notes: '' }, houseRules: '' });
  const H = (n) => hosts[n].id;

  const S = [ // name, email, home, host country, host idx, dob age, minor?, xp, lessons
    ['Amara Johnson', 'amara@youthbridge.local', 'LR', 'CI', 0, 16], ['Prince Doe', 'prince@youthbridge.local', 'LR', 'CI', 1, 17], ['Mercy Kpoto', 'mercy@youthbridge.local', 'LR', 'CI', 0, 19],
    ['Yao Kouamé', 'yao@youthbridge.local', 'CI', 'LR', 2, 16], ['Aïcha Traoré', 'aicha@youthbridge.local', 'CI', 'LR', 2, 18], ['Koffi N’Dri', 'koffi@youthbridge.local', 'CI', 'SL', 4, 17],
    ['Fatmata Sesay', 'fatmata@youthbridge.local', 'SL', 'CI', 1, 16], ['Ibrahim Conteh', 'ibrahim@youthbridge.local', 'SL', 'BJ', 5, 17], ['Kwame Boateng', 'kwame@youthbridge.local', 'GH', 'BJ', 5, 16],
    ['Abena Owusu', 'abena@youthbridge.local', 'GH', 'BJ', 5, 18], ['Sèdjro Dossou', 'sedjro@youthbridge.local', 'BJ', 'GH', 3, 17], ['Chantal Agbo', 'chantal@youthbridge.local', 'BJ', 'SL', 4, 20]];
  const students = S.map(([name, email, c, hc, hi, age], i) => {
    const dob = new Date(); dob.setFullYear(dob.getFullYear() - age); dob.setMonth(2); dob.setDate(14);
    return mk({ role: 'student', email, name, country: c, hostCountry: hc, hostId: H(hi), schoolId: schools[c].id, programmeId: prog.id, dob: dob.toISOString().slice(0, 10), minor: age < 18, arrived: true, insurance: true,
      guardian: age < 18 ? { name: 'Parent or guardian of ' + name.split(' ')[0], phone: '+000 000 03' + String(i + 1).padStart(2, '0'), email: '', consent: true } : { name: '', phone: '', email: '', consent: false },
      emergency: { name: 'Family contact', phone: '+000 000 04' + String(i + 1).padStart(2, '0'), relation: 'Parent' }, course: c === 'CI' || c === 'BJ' ? 'en' : 'fr', bio: '', interests: 'Football, music', languages: c === 'CI' || c === 'BJ' ? 'French' : 'English', xp: 0, streak: 0, consentAccepted: at(20, 10, 0), journal: '' });
  });
  const pend = (name, email, c, age) => { const dob = new Date(); dob.setFullYear(dob.getFullYear() - age); return mk({ role: 'student', status: 'pending', email, name, country: c, dob: dob.toISOString().slice(0, 10), minor: age < 18, guardian: { name: 'Guardian of ' + name.split(' ')[0], phone: '+000 000 0399', email: '', consent: true }, emergency: { name: '', phone: '', relation: '' }, schoolId: schools[c].id, programmeId: prog.id, course: c === 'CI' || c === 'BJ' ? 'en' : 'fr', xp: 0, streak: 0, consentAccepted: at(1, 9, 0) }); };
  pend('Blessing Tubman', 'blessing@youthbridge.local', 'LR', 16); pend('Grace Adu', 'grace@youthbridge.local', 'GH', 17);

  // check-ins today for most students, a few earlier days
  students.forEach((s, i) => {
    for (let d = 1; d <= 6; d++) if ((i + d) % 7 !== 0) store.insert('checkins', { studentId: s.id, studentName: s.name, status: (i * d) % 11 === 0 ? 'warn' : 'ok', day: iso(daysAgo(d)), at: at(d, 8, 10 + i) });
    if (i < 9) store.insert('checkins', { studentId: s.id, studentName: s.name, status: i === 5 ? 'warn' : i === 7 ? 'bad' : 'ok', day: iso(new Date()), at: at(0, 7, 40 + i) });
    const les = (i * 3) % 9; for (let l = 0; l < Math.min(les, 4); l++) store.insert('progress', { studentId: s.id, lessonId: ['u1l1', 'u1l2', 'u2l1', 'u2l2'][l], gain: 50, accuracy: 70 + ((i * 7 + l * 5) % 28), day: iso(daysAgo(l)) });
    if (les) store.update('users', s.id, { xp: Math.min(les, 4) * 50, streak: 1 + (i % 5), lastDay: iso(new Date()) });
  });

  // activities for today in each host country
  Object.keys(coords).forEach((c) => {
    [['07:30', 'Breakfast with your host family', 'Petit déjeuner avec ta famille d’accueil', 'At home', 'À la maison'], ['09:00', 'Classes at your host school', 'Cours à ton école d’accueil', 'School', 'École'],
     ['13:30', 'Joint project: climate and our cities', 'Projet commun : climat et nos villes', 'Library', 'Bibliothèque'], ['16:30', 'Language café', 'Café des langues', 'Courtyard', 'Cour']]
      .forEach(([time, titleEn, titleFr, placeEn, placeFr]) => store.insert('activities', { country: c, date: iso(new Date()), time, titleEn, titleFr, placeEn, placeFr, programmeId: prog.id, createdBy: coords[c].id }));
  });

  store.insert('incidents', { level: 1, summary: 'Homesickness in week 1; coordinator call and invitation to the language café.', country: 'CI', studentId: students[0].id, status: 'resolved', reportedBy: coords.CI.name });
  store.insert('incidents', { level: 2, summary: 'Disagreement about curfew with host family; mediation planned.', country: 'BJ', studentId: students[7].id, status: 'in-progress', reportedBy: coords.BJ.name });
  const s1 = store.insert('sos', { studentId: students[3].id, studentName: students[3].name, country: 'CI', hostCountry: 'LR', status: 'resolved', note: 'Test alert (drill)', location: null, hostId: H(2), ackBy: coords.LR.name, ackAt: at(5, 9, 3), resolvedBy: coords.LR.name, resolvedAt: at(5, 9, 20), resolution: 'Safety drill completed.' });
  store.insert('concerns', { studentId: students[2].id, studentName: students[2].name, country: 'CI', topic: 'Something else', message: 'I would like to change my seat at the dinner table. Nothing serious.', status: 'seen', handledBy: coords.CI.name });
  store.insert('messages', { from: coords.CI.id, to: hosts[0].id, text: 'Welcome! Please remember the orientation call on Friday at 5 pm.', read: true });
  store.insert('messages', { from: hosts[0].id, to: coords.CI.id, text: 'Thank you, we will be there. Amara is settling in well.', read: false });
  store.insert('audit', { actor: 'system', action: 'seed.completed', detail: { users: store.all('users').length } });
  return { admin, sg, students, hosts, coords, prog, schools };
}
module.exports = { seed, PASSWORD };
if (require.main === module) {
  if (process.env.DATABASE_URL) { console.error('\n  Demo data is for local testing only. DATABASE_URL is set, so nothing was changed.\n'); process.exit(1); }
  const force = process.argv.includes('--force');
  if (store.all('users').length && !force) { console.log('\n  Data already exists in data/. Run  node scripts/seed.js --force  to wipe it and start again.\n'); process.exit(0); }
  if (force) store.reset();
  const r = seed();
  console.log(`\n  Demo data created: ${store.all('users').length} accounts, ${r.students.length} active students.\n\n  Every demo account uses the password:  ${PASSWORD}\n\n  Student ........ amara@youthbridge.local\n  Host family .... host1@youthbridge.local\n  Coordinator .... coord.ci@youthbridge.local   (also coord.lr / gh / sl / bj)\n  Safeguarding ... safeguarding@youthbridge.local\n  Admin .......... admin@youthbridge.local\n  Funder ......... funder@youthbridge.local\n\n  These are for local testing only. Never use them on a public server.\n`);
}
