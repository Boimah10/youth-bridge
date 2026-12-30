/* Youth Bridge portal: coordinator, safeguarding, administrator, host family and funder views */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = YB.esc, api = YB.api, toast = YB.toast;
  let ME = null, CFG = null, view = null, sosOpen = [], es = null, chat = { with: null };
  let C = {}; // small cache for current view data
  const CN = () => CFG.countries || {};
  const fmt = (iso) => iso ? new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const ROLE = { admin: 'Administrator', coordinator: 'Country coordinator', safeguarding: 'Safeguarding lead', host: 'Host family', funder: 'Funder or partner' };
  const IC = { grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>', users: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3.5 2.7-6 6-6s6 2.5 6 6M16 6a3 3 0 0 1 0 6M18 14c2 .6 3 2.4 3 5"/>', home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9a1 1 0 0 0 1 1H10v-5h4v5h3.5a1 1 0 0 0 1-1v-9"/>', shield: '<path d="M12 3l7 3v5c0 5-3.2 8.5-7 10-3.8-1.5-7-5-7-10V6z"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', chat: '<path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"/>', file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>', school: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5"/>', flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3.1-6.5 7-6.5s7 2.5 7 6.5z"/>', log: '<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/>' };
  const ico = (k) => `<svg class="i" viewBox="0 0 24 24">${IC[k]}</svg>`;
  const pill = (t, k) => `<span class="pill ${k}">${esc(t)}</span>`;
  const stPill = (s) => s ? ({ ok: pill('Checked in', 'ok'), warn: pill('Not sure', 'warn'), bad: pill('Needs help', 'bad') }[s.status] || '') : pill('Missing', 'gr');
  const accPill = (s) => ({ active: pill('Active', 'ok'), pending: pill('Pending', 'warn'), suspended: pill('Suspended', 'bad') }[s] || '');
  const sosPill = (s) => ({ new: pill('NEW', 'bad'), acknowledged: pill('Acknowledged', 'warn'), resolved: pill('Resolved', 'ok') }[s] || '');

  const VIEWS = {
    ov: { label: 'Overview', icon: 'grid', roles: ['coordinator', 'safeguarding', 'admin'], fn: vOverview },
    sm: { label: 'Summary', icon: 'grid', roles: ['funder'], fn: vSummary },
    al: { label: 'Alerts', icon: 'shield', roles: ['coordinator', 'safeguarding', 'admin'], fn: vAlerts },
    st: { label: 'Students', icon: 'users', roles: ['coordinator', 'safeguarding', 'admin'], fn: vStudents },
    ho: { label: 'Host families', icon: 'home', roles: ['coordinator', 'admin', 'safeguarding'], fn: vHosts },
    ac: { label: 'Activities', icon: 'cal', roles: ['coordinator', 'admin'], fn: vActivities },
    ms: { label: 'Messages', icon: 'chat', roles: ['host', 'coordinator', 'safeguarding', 'admin'], fn: vMessages },
    us: { label: 'Users and approvals', icon: 'user', roles: ['admin'], fn: vUsers },
    sc: { label: 'Schools', icon: 'school', roles: ['admin'], fn: (vw) => vSchools(vw) },
    pr: { label: 'Programmes', icon: 'flag', roles: ['admin'], fn: (vw) => vProgrammes(vw) },
    rp: { label: 'Reports', icon: 'file', roles: ['admin', 'safeguarding'], fn: vReports },
    lg: { label: 'Audit log', icon: 'log', roles: ['admin', 'safeguarding'], fn: vAudit },
    hm: { label: 'My home', icon: 'home', roles: ['host'], fn: vHostHome },
    gu: { label: 'My student', icon: 'users', roles: ['host'], fn: vGuest },
  };
  const myViews = () => Object.entries(VIEWS).filter(([, v]) => v.roles.includes(ME.role));

  /* ---------------- layout ---------------- */
  function shell() {
    const vs = myViews(); if (!view || !vs.some(([k]) => k === view)) view = vs[0][0];
    $('#dash').innerHTML = `<nav class="side" aria-label="Sections">${vs.map(([k, v]) => `<button class="nv2" data-v="${k}" ${view === k ? 'aria-current="page"' : ''}>${ico(v.icon)}${v.label}${k === 'al' && sosOpen.length ? `<span class="bell">${sosOpen.length}</span>` : ''}</button>`).join('')}
      <div class="who" style="margin-top:auto;flex-direction:column;align-items:flex-start;border-radius:18px;gap:2px"><b>${esc(ME.name)}</b><small>${ROLE[ME.role]}${ME.country ? ' · ' + esc(CN()[ME.country]) : ''}</small><button class="btn gh sm" id="pwb" style="margin-top:10px">Change password</button><button class="btn gh sm" id="out" style="margin-top:6px">Log out</button></div></nav>
      <main class="main">${CFG.trial ? '<p class="trial">Trial version. Do not rely on SOS alerts for a real emergency.</p>' : ''}<div class="pt"><div><h1>${VIEWS[view].label}</h1><p id="sub"></p></div><div id="ptools"></div></div><div id="vw"><p class="empty">Loading…</p></div></main>`;
    $('#whon').textContent = ME.name.split(' ')[0]; $('#whor').textContent = ROLE[ME.role]; $('#whoav').textContent = ME.name.trim().charAt(0).toUpperCase();
    render();
  }
  async function render() { const vw = $('#vw'); vw.innerHTML = '<p class="empty">Loading…</p>'; try { await VIEWS[view].fn(vw); } catch (e) { vw.innerHTML = `<div class="pc"><p class="empty">${esc(e.message)}</p></div>`; } }
  const go = (v) => { view = v; chat = { with: null }; shell(); scrollTo(0, 0); };

  /* ---------------- charts ---------------- */
  function line(vals, labels) {
    const W = 520, H = 190, p = 30, mx = 100, mn = Math.max(0, Math.min(...vals) - 10), pts = vals.map((v, i) => [p + i * (W - 2 * p) / Math.max(1, vals.length - 1), H - 28 - (v - mn) / Math.max(1, mx - mn) * (H - 56)]);
    const d = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Check-in completion over 14 days"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E47C23" stop-opacity=".35"/><stop offset="1" stop-color="#E47C23" stop-opacity="0"/></linearGradient></defs>${[0, 1, 2, 3].map((i) => `<line x1="${p}" x2="${W - p}" y1="${28 + i * (H - 56) / 3}" y2="${28 + i * (H - 56) / 3}" stroke="var(--line)"/>`).join('')}<path d="${d}L${pts[pts.length - 1][0]} ${H - 28}L${pts[0][0]} ${H - 28}Z" fill="url(#lg)"/><path d="${d}" fill="none" stroke="#E47C23" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${pts.map((q, i) => i % 3 === 0 || i === pts.length - 1 ? `<text x="${q[0]}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>` : '').join('')}<circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="5" fill="#E47C23" stroke="var(--surface)" stroke-width="3"/></svg>`;
  }
  const kpi = (l, v, s, k = '') => `<div class="pc kpi"><span>${l}</span><b>${v}</b><i class="${k}">${s}</i></div>`;

  /* ---------------- views ---------------- */
  async function vOverview(vw) {
    const d = await api('GET', '/api/dashboard'); C.dash = d;
    $('#sub').textContent = (ME.role === 'coordinator' ? 'Students linked to ' + CN()[ME.country] : 'All countries') + ' · today ' + d.date;
    const rate = d.total ? Math.round(100 * (d.total - d.missing) / d.total) : 0;
    vw.innerHTML = `<div class="grid g4">${kpi('Active students', d.total, d.pending ? d.pending + ' waiting for approval' : 'No approvals waiting', d.pending ? 'w' : '')}${kpi('Checked in today', rate + '%', `${d.total - d.missing} of ${d.total}`, rate < 85 ? 'w' : '')}${kpi('Need help today', d.bad, d.bad ? 'Follow up now' : 'None', d.bad ? 'b' : '')}${kpi('Open SOS alerts', d.openSos, d.openSos ? 'See Alerts' : 'None', d.openSos ? 'b' : '')}</div>
    <div class="grid g2" style="margin-top:16px"><div class="pc"><h3>Today’s check-ins</h3><p class="sub">Live status of each student</p><div class="scrollx"><table class="tbl"><thead><tr><th>Student</th><th>Route</th><th>Status</th><th>Time</th></tr></thead><tbody>${d.rows.map((r) => `<tr class="row" data-stu="${r.id}"><td>${esc(r.name)}${r.minor ? '<small>Under 18</small>' : ''}</td><td>${esc(CN()[r.country] || '')} to ${esc(CN()[r.hostCountry] || '?')}</td><td>${stPill(r.checkin)}</td><td>${r.checkin ? esc(fmt(r.checkin.at).split(', ').pop()) : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No active students yet.</td></tr>'}</tbody></table></div></div>
    <div class="pc"><h3>Check-in completion, last 14 days</h3><p class="sub">Percent of students who checked in</p>${line(d.series.map((x) => x.pct), d.series.map((x, i) => i === d.series.length - 1 ? 'Today' : x.day.slice(5)))}
      <div class="legend" style="margin-top:14px"><span><i style="background:var(--ok)"></i>OK ${d.ok}</span><span><i style="background:var(--warn)"></i>Not sure ${d.warn}</span><span><i style="background:var(--bad)"></i>Needs help ${d.bad}</span><span><i style="background:#9AA7B8"></i>Missing ${d.missing}</span></div>
      <p class="sub" style="margin-top:14px">Open incidents: <b>${d.openIncidents}</b> · New concerns: <b>${d.openConcerns}</b></p></div></div>`;
  }
  async function vSummary(vw) {
    const s = await api('GET', '/api/summary'); $('#sub').textContent = 'Aggregated results across all countries. No personal data.';
    vw.innerHTML = `<div class="grid g4">${kpi('Active students', s.students, 'Week ' + s.weekOf8 + ' of 8')}${kpi('Check-in rate today', s.checkinRate + '%', s.redToday + ' asked for help')}${kpi('Host families active', s.hosts, 'Vetted and approved')}${kpi('Lessons completed', s.lessonsCompleted, s.avgAccuracy ? 'Average accuracy ' + s.avgAccuracy + '%' : '')}</div>
    <div class="grid g2b" style="margin-top:16px"><div class="pc"><h3>Safeguarding</h3><p class="sub">Alerts and incidents to date</p><div class="kv"><span>SOS alerts</span><b>${s.sosTotal} (${s.sosOpen} open)</b><span>Level 1 incidents</span><b>${s.incidents.l1}</b><span>Level 2 incidents</span><b>${s.incidents.l2}</b><span>Level 3 incidents</span><b>${s.incidents.l3}</b></div></div>
    <div class="pc"><h3>About this view</h3><p class="sub">Funders and partners see summary figures only. Individual students, host families and alerts are not shown.</p></div></div>`;
  }
  async function vAlerts(vw) {
    const [s, c, i] = await Promise.all([api('GET', '/api/sos'), api('GET', '/api/concerns'), api('GET', '/api/incidents')]); sosOpen = s.sos.filter((x) => x.status !== 'resolved'); drawSosBar(); $('#sub').textContent = 'SOS alerts, student concerns and incidents';
    vw.innerHTML = `<div class="pc"><h3>SOS alerts</h3><p class="sub">Unanswered alerts escalate to the safeguarding lead and administrators after ${s.escalateMinutes} minutes.</p>${s.sos.length ? `<div class="scrollx"><table class="tbl"><thead><tr><th>When</th><th>Student</th><th>Host country</th><th>Status</th><th>Location</th><th></th></tr></thead><tbody>${s.sos.map((x) => `<tr><td>${esc(fmt(x.createdAt))}${x.escalated ? '<small style="color:var(--bad)">Escalated</small>' : ''}</td><td>${esc(x.studentName)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</td><td>${esc(CN()[x.hostCountry] || '')}</td><td>${sosPill(x.status)}${x.ackBy ? `<small>by ${esc(x.ackBy)}</small>` : ''}${x.resolution ? `<small>${esc(x.resolution)}</small>` : ''}</td><td>${x.location ? `<a href="https://www.openstreetmap.org/?mlat=${x.location.lat}&mlon=${x.location.lng}#map=16/${x.location.lat}/${x.location.lng}" target="_blank" rel="noopener">Map (±${x.location.acc}m)</a>` : '<small>Not shared</small>'}</td><td>${x.status === 'new' ? `<button class="btn pri sm" data-sos="ack" data-id="${x.id}">Acknowledge</button>` : ''} ${x.status !== 'resolved' ? `<button class="btn gh sm" data-sos="resolve" data-id="${x.id}">Resolve</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No SOS alerts. Good news.</p>'}</div>
    <div class="grid g2b" style="margin-top:16px"><div class="pc"><h3>Student concerns</h3><p class="sub">Sent by students from the Help tab</p>${c.concerns.length ? c.concerns.map((x) => `<div class="alert"><span class="dot" style="background:${x.status === 'new' ? 'var(--bad)' : 'var(--muted)'}"></span><div class="t"><b>${esc(x.studentName)}: ${esc(x.topic)}</b><span>${esc(x.message || 'No details')} · ${esc(fmt(x.createdAt))}</span></div>${x.status === 'new' ? `<button class="btn gh sm" data-concern="${x.id}">Mark seen</button>` : pill(x.status, 'gr')}</div>`).join('') : '<p class="empty">No concerns.</p>'}</div>
    <div class="pc"><h3>Incidents</h3><p class="sub">Level 1 minor · 2 serious · 3 critical</p>${i.incidents.length ? i.incidents.map((x) => `<div class="alert"><span class="pill ${x.level === 1 ? 'ok' : x.level === 2 ? 'warn' : 'bad'}">L${x.level}</span><div class="t"><b>${esc(x.summary)}</b><span>${esc(CN()[x.country] || '')} · ${esc(fmt(x.createdAt))} · ${esc(x.reportedBy || '')}</span></div><select data-inc="${x.id}" aria-label="Status">${['open', 'in-progress', 'resolved'].map((s2) => `<option ${x.status === s2 ? 'selected' : ''}>${s2}</option>`).join('')}</select></div>`).join('') : '<p class="empty">No incidents recorded.</p>'}
      <form class="frm" id="incf" style="margin-top:14px"><h3 style="font-size:14px;color:var(--head)">Record an incident</h3><div class="r2"><label>Level<select name="level"><option value="1">1: minor</option><option value="2">2: serious</option><option value="3">3: critical</option></select></label>${ME.role === 'coordinator' ? '' : `<label>Country<select name="country">${Object.entries(CN()).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>`}</div><label>What happened (facts only)<textarea name="summary" rows="3" required></textarea></label><button class="btn pri sm" type="submit">Add to log</button></form></div></div>`;
  }
  async function vStudents(vw) {
    const r = await api('GET', '/api/students'); C.students = r.students; C.q = C.q || ''; C.f = C.f || 'all'; $('#sub').textContent = r.students.length + ' students';
    const draw = () => {
      const q = C.q.toLowerCase(), list = C.students.filter((s) => (C.f === 'all' || s.status === C.f) && (!q || (s.name + s.email).toLowerCase().includes(q)));
      $('#stb').innerHTML = list.map((s) => `<tr class="row" data-stu="${s.id}"><td>${esc(s.name)}${s.minor ? '<small>Under 18</small>' : ''}</td><td>${esc(CN()[s.country] || '')} to ${esc(CN()[s.hostCountry] || 'not set')}</td><td>${accPill(s.status)}</td><td>${s.status === 'active' ? stPill(s.checkin) : ''}</td><td>${s.xp || 0} XP</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No students match.</td></tr>';
    };
    vw.innerHTML = `<div class="tools2"><input id="q" placeholder="Search by name or email" value="${esc(C.q)}" aria-label="Search"><select id="fs" aria-label="Filter"><option value="all">All accounts</option><option value="pending">Pending approval</option><option value="active">Active</option><option value="suspended">Suspended</option></select></div><div class="pc"><div class="scrollx"><table class="tbl"><thead><tr><th>Student</th><th>Route</th><th>Account</th><th>Today</th><th>Lessons</th></tr></thead><tbody id="stb"></tbody></table></div></div>`;
    $('#fs').value = C.f; draw();
    $('#q').oninput = (e) => { C.q = e.target.value; draw(); }; $('#fs').onchange = (e) => { C.f = e.target.value; draw(); };
  }
  async function openStudent(id) {
    const [r, h] = await Promise.all([api('GET', '/api/students/' + id), api('GET', '/api/hosts')]); const s = r.student, g = s.guardian || {}, e = s.emergency || {};
    const hostOpts = h.hosts.filter((x) => x.status === 'active').map((x) => `<option value="${x.id}" ${s.hostId === x.id ? 'selected' : ''}>${esc(x.name)} (${esc(CN()[x.country] || '')})</option>`).join('');
    drawer(`<h2 style="font-size:22px;color:var(--head)">${esc(s.name)}</h2><p class="sub" style="color:var(--muted);font-size:13px;margin-bottom:10px">${accPill(s.status)} ${s.minor ? pill('Under 18', 'warn') : pill('18 to 20', 'nv')}</p>
    <div class="kv"><span>Email</span><b>${esc(s.email)}</b><span>Phone</span><b>${esc(s.phone || '-')}</b><span>Home country</span><b>${esc(CN()[s.country] || '')}</b><span>Born</span><b>${esc(s.dob || '')}</b><span>Emergency contact</span><b>${esc(e.name || '-')} ${esc(e.phone || '')}</b>${s.minor ? `<span>Parent or guardian</span><b>${esc(g.name || '-')} ${esc(g.phone || '')} ${g.consent ? pill('Consent given', 'ok') : pill('No consent', 'bad')}</b>` : ''}</div>
    <h3 style="font-size:14px;color:var(--head);margin:16px 0 8px">Last 30 check-ins</h3><div class="strip">${r.checkins.slice(0, 30).reverse().map((c) => `<i class="${c.status}" title="${esc(c.day)}"></i>`).join('') || '<small>None yet</small>'}</div>
    <div class="kv" style="margin-top:12px"><span>Lessons done</span><b>${r.lessonsDone}/8${r.accuracy ? ' · accuracy ' + r.accuracy + '%' : ''}</b><span>SOS alerts</span><b>${r.sos}</b></div>
    <h3 style="font-size:14px;color:var(--head);margin:16px 0 8px">Placement</h3><form class="frm" id="stf" data-id="${s.id}"><div class="r2"><label>Host country<select name="hostCountry"><option value="">Not set</option>${Object.entries(CN()).map(([k, v]) => `<option value="${k}" ${s.hostCountry === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label><label>Host family<select name="hostId"><option value="">Not assigned</option>${hostOpts}</select></label></div><label class="chk"><input type="checkbox" name="insurance" ${s.insurance ? 'checked' : ''}> Travel and medical insurance confirmed</label><button class="btn nv sm" type="submit">Save placement</button></form>
    <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">${s.status !== 'active' ? `<button class="btn pri sm" data-setst="active" data-id="${s.id}">Approve account</button>` : ''}${s.status === 'active' ? `<button class="btn gh sm" data-setst="suspended" data-id="${s.id}">Suspend</button>` : ''}${s.status === 'suspended' ? `<button class="btn gh sm" data-setst="active" data-id="${s.id}">Reactivate</button>` : ''}<button class="btn gh sm" data-msgfrom="${s.hostId || ''}">Message host family</button></div><p class="sub" style="margin-top:14px;color:var(--muted);font-size:12px">Opening this record is logged.</p>`);
  }
  async function vHosts(vw) {
    const r = await api('GET', '/api/hosts'); $('#sub').textContent = r.hosts.length + ' host families';
    vw.innerHTML = `<div class="pc"><div class="scrollx"><table class="tbl"><thead><tr><th>Family</th><th>Area</th><th>Account</th><th>Vetted</th><th>Student</th><th></th></tr></thead><tbody>${r.hosts.map((h) => `<tr class="row" data-host="${h.id}"><td>${esc(h.name)}<small>${esc(h.phone || '')}</small></td><td>${esc(h.area || '')}<small>${esc(CN()[h.country] || '')}</small></td><td>${accPill(h.status)}</td><td>${h.vetted ? pill('Yes', 'ok') : pill('Not yet', 'warn')}</td><td>${esc(h.guests.join(', ') || '-')}</td><td><button class="btn gh sm" data-hostview="${h.id}">View</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No host families yet.</td></tr>'}</tbody></table></div></div>`;
    C.hosts = r.hosts;
  }
  function openHost(id) {
    const h = (C.hosts || []).find((x) => x.id === id); if (!h) return; const a = h.accommodation || {}; const yes = (b) => b ? 'Yes' : 'No';
    drawer(`<h2 style="font-size:22px;color:var(--head)">${esc(h.name)}</h2><p style="margin:6px 0 12px">${accPill(h.status)} ${h.vetted ? pill('Vetted', 'ok') : pill('Not vetted yet', 'warn')}</p>
    <div class="kv"><span>Email</span><b>${esc(h.email)}</b><span>Phone</span><b>${esc(h.phone || '-')}</b><span>Area</span><b>${esc(h.area || '')}</b><span>Address (private)</span><b>${esc(h.address || '-')}</b><span>Household</span><b>${esc(h.household || '-')}</b><span>Languages</span><b>${esc(h.languagesSpoken || '-')}</b></div>
    <h3 style="font-size:14px;color:var(--head);margin:16px 0 6px">Accommodation</h3><div class="kv"><span>Bedrooms</span><b>${esc(a.bedrooms || '-')}</b><span>Own bed</span><b>${yes(a.ownBed)}</b><span>Private space</span><b>${yes(a.privateSpace)}</b><span>Clean water</span><b>${yes(a.water)}</b><span>Electricity</span><b>${yes(a.electricity)}</b><span>Internet</span><b>${yes(a.internet)}</b><span>Notes</span><b>${esc(a.notes || '-')}</b></div>
    <h3 style="font-size:14px;color:var(--head);margin:16px 0 6px">House rules</h3><p class="sub">${esc(h.houseRules || 'None entered')}</p>
    <h3 style="font-size:14px;color:var(--head);margin:16px 0 6px">Vetting</h3><p class="sub">Tick when the home visit, references and background enquiries are complete.</p>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn nv sm" data-vet="${h.id}" data-v="${h.vetted ? 0 : 1}">${h.vetted ? 'Remove vetted mark' : 'Mark as vetted'}</button>${h.status !== 'active' ? `<button class="btn pri sm" data-hst="active" data-id="${h.id}">Activate</button>` : `<button class="btn gh sm" data-hst="suspended" data-id="${h.id}">Suspend</button>`}</div>`);
  }
  async function vActivities(vw) {
    const r = await api('GET', '/api/activities'); const t = new Date().toISOString().slice(0, 10); $('#sub').textContent = 'What students see on their Today screen';
    vw.innerHTML = `<div class="grid g2"><div class="pc"><h3>Scheduled activities</h3><p class="sub">Students in the host country see today’s items in their app.</p>${r.activities.length ? `<div class="scrollx"><table class="tbl"><thead><tr><th>Date</th><th>Time</th><th>Activity</th><th>Where</th><th></th></tr></thead><tbody>${r.activities.map((a) => `<tr><td>${esc(a.date)}</td><td>${esc(a.time)}</td><td>${esc(a.titleEn)}<small>${esc(a.titleFr || '')}</small></td><td>${esc(a.placeEn || '')}<small>${esc(CN()[a.country] || 'All')}</small></td><td><button class="btn gh sm" data-delact="${a.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Nothing scheduled.</p>'}</div>
    <div class="pc"><h3>Add an activity</h3><form class="frm" id="actf"><div class="r2"><label>Date<input type="date" name="date" value="${t}" required></label><label>Time<input type="time" name="time" value="09:00" required></label></div><label>Title (English)<input name="titleEn" required></label><label>Title (French)<input name="titleFr"></label><div class="r2"><label>Place (English)<input name="placeEn"></label><label>Place (French)<input name="placeFr"></label></div>${ME.role === 'admin' ? `<label>Country<select name="country">${Object.entries(CN()).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>` : ''}<button class="btn pri sm" type="submit">Add activity</button></form></div></div>`;
  }
  async function vMessages(vw) {
    const r = await api('GET', '/api/threads'); $('#sub').textContent = 'Host families and staff. Students never have private chats with adults.';
    vw.innerHTML = `<div class="chatwrap"><div class="people">${r.people.map((p) => `<button data-chat="${p.id}" ${chat.with === p.id ? 'aria-current="true"' : ''}><b>${esc(p.name)}${p.unread ? `<span class="bell">${p.unread}</span>` : ''}</b><small>${esc(ROLE[p.role] || p.role)}${p.country ? ' · ' + esc(CN()[p.country] || '') : ''}</small><small>${p.last ? esc((p.last.mine ? 'You: ' : '') + p.last.text) : 'No messages yet'}</small></button>`).join('') || '<p class="empty">No one to message yet.</p>'}</div>
    <div class="pchat"><div class="msgs" id="mm">${chat.with ? '' : '<p class="empty">Choose a person to start.</p>'}</div>${chat.with ? '<form class="cmp" id="mf"><input id="mi" placeholder="Write a message…" autocomplete="off" aria-label="Message"><button aria-label="Send"><svg class="i" viewBox="0 0 24 24"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg></button></form>' : ''}</div></div>`;
    if (chat.with) loadChat();
  }
  async function loadChat() { const r = await api('GET', '/api/messages?with=' + chat.with); const box = $('#mm'); if (!box) return; box.innerHTML = r.messages.map((m) => `<div class="m ${m.from === ME.id ? 'u' : 'b'}">${esc(m.text)}<br><small style="opacity:.6;font-size:10.5px">${esc(fmt(m.createdAt))}</small></div>`).join('') || '<p class="empty">Say hello.</p>'; box.lastElementChild && box.lastElementChild.scrollIntoView({ block: 'end' }); }
  async function vUsers(vw) {
    const r = await api('GET', '/api/users'); const pend = r.users.filter((u) => u.status === 'pending'); $('#sub').textContent = r.users.length + ' accounts';
    const row = (u) => `<tr><td>${esc(u.name)}<small>${esc(u.email)}</small></td><td>${esc(ROLE[u.role] || u.role)}</td><td>${esc(CN()[u.country] || '')}</td><td>${accPill(u.status)}</td><td style="white-space:nowrap">${u.status !== 'active' ? `<button class="btn pri sm" data-uset="active" data-id="${u.id}">Approve</button>` : `<button class="btn gh sm" data-uset="suspended" data-id="${u.id}">Suspend</button>`} <button class="btn gh sm" data-pw="${u.id}">Reset password</button>${u.status !== 'active' ? ` <button class="btn gh sm" data-udel="${u.id}">Delete</button>` : ''}</td></tr>`;
    vw.innerHTML = `${pend.length ? `<div class="pc" style="margin-bottom:16px;border-left:5px solid var(--orange)"><h3>Waiting for approval (${pend.length})</h3><p class="sub">Check consent and vetting before approving. Hosts need the “vetted” mark first (Host families).</p><div class="scrollx"><table class="tbl"><tbody>${pend.map(row).join('')}</tbody></table></div></div>` : ''}
    <div class="grid g2"><div class="pc"><h3>All accounts</h3><div class="scrollx"><table class="tbl"><thead><tr><th>Name</th><th>Role</th><th>Country</th><th>Status</th><th></th></tr></thead><tbody>${r.users.map(row).join('')}</tbody></table></div></div>
    <div class="pc"><h3>Create a staff account</h3><form class="frm" id="usf"><label>Name<input name="name" required></label><label>Email<input type="email" name="email" required></label><div class="r2"><label>Role<select name="role"><option value="coordinator">Country coordinator</option><option value="safeguarding">Safeguarding lead</option><option value="admin">Administrator</option><option value="funder">Funder or partner</option></select></label><label>Country (coordinators)<select name="country"><option value="">-</option>${Object.entries(CN()).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label></div><label>Phone (used for SOS text alerts)<input name="phone"></label><label>Temporary password<input name="password" type="text" required placeholder="10+ characters, letters and numbers"></label><button class="btn pri sm" type="submit">Create account</button></form></div></div>`;
  }
  function crudView(col, label, fields, cols) {
    return async (vw) => {
      const r = await api('GET', '/api/' + col); $('#sub').textContent = r[col].length + ' ' + label.toLowerCase() + 's';
      vw.innerHTML = `<div class="grid g2"><div class="pc"><h3>${label}s</h3><div class="scrollx"><table class="tbl"><thead><tr>${cols.map((c) => `<th>${c[0]}</th>`).join('')}<th></th></tr></thead><tbody>${r[col].map((o) => `<tr>${cols.map((c) => `<td>${esc(c[2] ? c[2](o[c[1]]) : o[c[1]] || '')}</td>`).join('')}<td><button class="btn gh sm" data-del="${col}" data-id="${o.id}">Delete</button></td></tr>`).join('') || `<tr><td colspan="${cols.length + 1}" class="empty">None yet.</td></tr>`}</tbody></table></div></div>
      <div class="pc"><h3>Add a ${label.toLowerCase()}</h3><form class="frm" id="cf" data-col="${col}">${fields.map((f) => `<label>${f[1]}${f[2] === 'country' ? `<select name="${f[0]}">${Object.entries(CN()).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>` : `<input name="${f[0]}" ${f[2] === 'date' ? 'type="date"' : ''} ${f[3] ? 'required' : ''}>`}</label>`).join('')}<button class="btn pri sm" type="submit">Add</button></form></div></div>`;
    };
  }
  const vSchools = crudView('schools', 'School', [['name', 'School name', 'text', 1], ['country', 'Country', 'country'], ['city', 'City'], ['language', 'Language of instruction'], ['contact', 'Contact person or email']], [['Name', 'name'], ['Country', 'country', (c) => CN()[c] || c], ['City', 'city'], ['Language', 'language']]);
  const vProgrammes = crudView('programmes', 'Programme', [['name', 'Programme or cohort name', 'text', 1], ['start', 'Start date', 'date', 1], ['end', 'End date', 'date', 1], ['notes', 'Notes']], [['Name', 'name'], ['Start', 'start'], ['End', 'end'], ['Notes', 'notes']]);
  async function vReports(vw) {
    const s = await api('GET', '/api/summary'); const it = ME.role === 'admin' ? await api('GET', '/api/interest') : { interest: [] }; $('#sub').textContent = 'Summary figures and downloads';
    vw.innerHTML = `<div class="grid g4">${kpi('Active students', s.students, 'Week ' + s.weekOf8 + ' of 8')}${kpi('Check-in rate', s.checkinRate + '%', s.redToday + ' red today')}${kpi('SOS alerts', s.sosTotal, s.sosOpen + ' open', s.sosOpen ? 'b' : '')}${kpi('Lessons completed', s.lessonsCompleted, s.avgAccuracy ? s.avgAccuracy + '% accuracy' : '')}</div>
    <div class="pc" style="margin-top:16px"><h3>Downloads (CSV)</h3><p class="sub">Every download is recorded in the audit log. Handle files containing personal data with care.</p><div style="display:flex;gap:10px;flex-wrap:wrap">${ME.role === 'admin' ? '<a class="btn nv sm" href="/api/reports/students.csv">Students</a>' : ''}<a class="btn gh sm" href="/api/reports/checkins.csv">Check-ins</a><a class="btn gh sm" href="/api/reports/sos.csv">SOS alerts</a><a class="btn gh sm" href="/api/reports/incidents.csv">Incidents</a></div></div>
    ${ME.role === 'admin' ? `<div class="pc" style="margin-top:16px"><h3>Partner and sponsor interest (from the website)</h3>${it.interest.length ? `<div class="scrollx"><table class="tbl"><thead><tr><th>When</th><th>From</th><th>Interested in</th><th>Message</th><th></th></tr></thead><tbody>${it.interest.map((x) => `<tr><td>${esc(fmt(x.createdAt))}</td><td>${esc(x.name)}<small>${esc(x.email)} · ${esc(x.country || '')}</small></td><td>${esc(x.type)}</td><td>${esc(x.message)}</td><td>${x.status === 'new' ? `<button class="btn gh sm" data-int="${x.id}">Mark done</button>` : pill('Done', 'gr')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No messages yet.</p>'}</div>` : ''}`;
  }
  async function vAudit(vw) { const r = await api('GET', '/api/audit'); $('#sub').textContent = 'Latest 200 actions'; vw.innerHTML = `<div class="pc"><div class="scrollx"><table class="tbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead><tbody>${r.audit.map((a) => `<tr><td>${esc(fmt(a.createdAt))}</td><td>${esc(a.actor)}</td><td>${esc(a.action)}</td><td><small>${esc(JSON.stringify(a.detail || {}))}</small></td></tr>`).join('')}</tbody></table></div></div>`; }
  async function vHostHome(vw) {
    const u = ME, a = u.accommodation || {}; $('#sub').textContent = u.vetted ? 'Your home is approved to host.' : 'Your home visit and checks are still in progress.';
    const cb = (n, t) => `<label class="chk"><input type="checkbox" name="${n}" ${a[n] ? 'checked' : ''}> ${t}</label>`;
    vw.innerHTML = `<div class="grid g2"><div class="pc"><h3>Your home and accommodation</h3><p class="sub">Keep this up to date. Your coordinator and the safeguarding team can see it.</p><form class="frm" id="hf"><div class="r2"><label>Phone<input name="phone" value="${esc(u.phone || '')}"></label><label>Neighbourhood or town<input name="area" value="${esc(u.area || '')}"></label></div><label>Home address (private)<input name="address" value="${esc(u.address || '')}"></label><label>Who lives in the home<textarea name="household" rows="2">${esc(u.household || '')}</textarea></label>
      <div class="r2"><label>Bedrooms<input name="bedrooms" value="${esc(a.bedrooms || '')}"></label><label>Languages at home<input name="languagesSpoken" value="${esc(u.languagesSpoken || '')}"></label></div>${cb('ownBed', 'The student has their own bed')}${cb('privateSpace', 'Private place to change and keep belongings')}${cb('water', 'Clean water')}${cb('electricity', 'Electricity')}${cb('internet', 'Internet or mobile data')}<label>Accommodation notes<textarea name="notes" rows="2">${esc(a.notes || '')}</textarea></label><label>House rules<textarea name="houseRules" rows="3">${esc(u.houseRules || '')}</textarea></label><button class="btn pri sm" type="submit">Save</button></form></div>
      <div class="pc"><h3>Your status</h3><div class="kv"><span>Account</span><b>${accPill(u.status)}</b><span>Home visit and checks</span><b>${u.vetted ? pill('Complete', 'ok') : pill('In progress', 'warn')}</b></div><p class="sub" style="margin-top:12px">Questions? Use <b>Messages</b> to write to your coordinator.</p></div></div>`;
  }
  async function vGuest(vw) {
    const r = await api('GET', '/api/me'); $('#sub').textContent = 'The student staying with you';
    vw.innerHTML = r.guests && r.guests.length ? `<div class="grid g2b">${r.guests.map((g) => `<div class="pc"><h3>${esc(g.name)}</h3><p class="sub">From ${esc(CN()[g.country] || '')} ${g.minor ? pill('Under 18', 'warn') : ''}</p><div class="kv"><span>Emergency contact</span><b>${esc((g.emergency && g.emergency.name) || '-')} ${esc((g.emergency && g.emergency.phone) || '')}</b>${g.minor ? `<span>Parent or guardian phone</span><b>${esc(g.guardianPhone || '-')}</b>` : ''}</div><p class="sub" style="margin-top:12px">If you have any worry about this student’s safety or wellbeing, tell your coordinator straight away through Messages or by phone.</p></div>`).join('')}</div>` : '<div class="pc"><p class="empty">No student has been placed with you yet. Your coordinator will contact you.</p></div>';
  }

  /* ---------------- drawers, SOS bar, live events ---------------- */
  function drawer(html) { $('#drawer').innerHTML = `<button class="x" id="dx" aria-label="Close"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>` + html; $('#drawer').classList.add('on'); $('#scrim').classList.add('on'); }
  const closeDrawer = () => { $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); };
  function drawSosBar() {
    const bar = $('#sosbar'); if (!['coordinator', 'safeguarding', 'admin'].includes(ME.role)) return;
    bar.innerHTML = sosOpen.map((s) => `<div class="sosrow ${s.status === 'acknowledged' ? 'ack' : ''}"><span>SOS: ${esc(s.studentName)} (${esc(CN()[s.hostCountry] || '')}) · ${esc(fmt(s.createdAt))} · ${s.status === 'new' ? 'NOT YET ACKNOWLEDGED' : 'acknowledged by ' + esc(s.ackBy || '')}</span>${s.status === 'new' ? `<button class="btn sm" data-sos="ack" data-id="${s.id}">Acknowledge</button>` : ''}<button class="btn sm" data-gotoal>Open</button></div>`).join('');
    const b = $('[data-v=al]'); if (b) b.innerHTML = ico('shield') + 'Alerts' + (sosOpen.length ? `<span class="bell">${sosOpen.length}</span>` : '');
  }
  let ac = null;
  function beep() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime; [0, .35, .7].forEach((d) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 880; g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.25, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .3); o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + .32); }); } catch (e) { /* no audio */ } }
  function sosPopup(s) {
    beep(); try { if ('Notification' in window && Notification.permission === 'granted') new Notification('SOS: ' + s.studentName, { body: (CN()[s.hostCountry] || '') + '. Open the Youth Bridge portal.', requireInteraction: true }); } catch (e) {}
    $('#overlay').innerHTML = `<div class="overlay" role="alertdialog" aria-label="SOS alert"><div class="modal red"><h2>SOS alert</h2><p><b>${esc(s.studentName)}</b> pressed the SOS button${s.hostCountry ? ' in ' + esc(CN()[s.hostCountry]) : ''} at ${esc(fmt(s.createdAt))}.</p>${s.escalation ? '<p style="color:var(--bad);font-weight:600">This alert was not acknowledged in time and has been escalated.</p>' : ''}<p class="sub">Call the student or their host family now, then acknowledge so the team knows someone is responding.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn bad" data-sos="ack" data-id="${s.id}" data-pop>Acknowledge</button><button class="btn gh" data-pop-close>Later</button></div></div></div>`;
  }
  async function refreshSos() { if (!['coordinator', 'safeguarding', 'admin'].includes(ME.role)) return; try { const r = await api('GET', '/api/sos'); sosOpen = r.sos.filter((x) => x.status !== 'resolved'); drawSosBar(); } catch (e) {} }
  function connect() {
    if (es) es.close(); es = new EventSource('/api/events'); const live = $('#live');
    es.onopen = () => { live.classList.add('on'); live.querySelector('b').textContent = 'Live'; }; es.onerror = () => { live.classList.remove('on'); live.querySelector('b').textContent = 'Reconnecting…'; };
    es.addEventListener('sos', (e) => { const s = JSON.parse(e.data); refreshSos().then(() => { if (!s.escalation || s.status === 'new') sosPopup(s); if (view === 'al') render(); }); });
    es.addEventListener('sos-update', () => { refreshSos(); if (view === 'al') render(); });
    es.addEventListener('checkin', (e) => { const c = JSON.parse(e.data); if (c.status === 'bad') toast(c.studentName + ' sent a RED check-in'); if (view === 'ov') render(); });
    es.addEventListener('concern', (e) => { toast('New concern from ' + JSON.parse(e.data).studentName); if (view === 'al') render(); });
    es.addEventListener('pending', (e) => { toast('New registration waiting: ' + JSON.parse(e.data).name); if (view === 'us' || view === 'st' || view === 'ho') render(); });
    es.addEventListener('message', (e) => { const m = JSON.parse(e.data); toast('Message from ' + m.from); if (view === 'ms') { if (chat.with === m.fromId) loadChat(); else render(); } });
    es.addEventListener('arrival', (e) => toast(JSON.parse(e.data).studentName + ' has arrived safely'));
    es.addEventListener('incident', () => { toast('Level 3 incident recorded'); if (view === 'al') render(); });
  }

  /* ---------------- events ---------------- */
  const formData = (f) => { const d = {}; for (const el of f.elements) if (el.name) d[el.name] = el.type === 'checkbox' ? el.checked : el.value; return d; };
  const act = async (fn, ok) => { try { await fn(); if (ok) toast(ok); return true; } catch (e) { toast(e.message); return false; } };
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-v],#out,#who,#pwb,[data-udel],[data-stu],[data-sos],[data-concern],[data-setst],[data-host],[data-hostview],[data-vet],[data-hst],[data-delact],[data-chat],[data-uset],[data-pw],[data-del],[data-int],[data-gotoal],[data-pop-close],#dx,#scrim,[data-msgfrom]'); if (!t) return;
    if (t.dataset.v && t.closest('.side')) go(t.dataset.v);
    else if (t.id === 'pwb') drawer('<h2 style="font-size:22px;color:var(--head);margin-bottom:12px">Change password</h2><form class="frm" id="pwf"><label>Current password<input type="password" name="current" autocomplete="current-password" required></label><label>New password (10+ characters, letters and numbers)<input type="password" name="next" autocomplete="new-password" required></label><button class="btn pri sm" type="submit">Update password</button></form>');
    else if (t.dataset.udel) { if (confirm('Delete this account and everything the person entered? This cannot be undone.') && await act(() => api('DELETE', '/api/users/' + t.dataset.udel), 'Deleted.')) render(); }
    else if (t.id === 'out' || t.id === 'who') { if (t.id === 'out' || confirm('Log out?')) { try { await api('POST', '/api/auth/logout', {}); } catch (er) {} location.href = '/login/'; } }
    else if (t.dataset.stu) openStudent(t.dataset.stu).catch((er) => toast(er.message));
    else if (t.dataset.sos) { const id = t.dataset.id, a = t.dataset.sos; let note = ''; if (a === 'resolve') { note = prompt('What was done? (kept in the record)') || ''; if (!note) return; } if (await act(() => api('POST', `/api/sos/${id}/${a}`, { note }), a === 'ack' ? 'Acknowledged. The student has been told help is responding.' : 'Resolved.')) { $('#overlay').innerHTML = ''; await refreshSos(); if (view === 'al') render(); } }
    else if (t.dataset.concern) { if (await act(() => api('PATCH', '/api/concerns/' + t.dataset.concern, { status: 'seen' }))) render(); }
    else if (t.dataset.setst) { if (await act(() => api('PATCH', '/api/students/' + t.dataset.id, { status: t.dataset.setst }), 'Updated.')) { closeDrawer(); render(); } }
    else if (t.dataset.hostview) openHost(t.dataset.hostview);
    else if (t.dataset.host && !e.target.closest('button')) openHost(t.dataset.host);
    else if (t.dataset.vet) { if (await act(() => api('PATCH', '/api/hosts/' + t.dataset.vet, { vetted: t.dataset.v === '1' }), 'Updated.')) { closeDrawer(); render(); } }
    else if (t.dataset.hst) { if (await act(() => api('PATCH', '/api/hosts/' + t.dataset.id, { status: t.dataset.hst }), 'Updated.')) { closeDrawer(); render(); } }
    else if (t.dataset.delact) { if (confirm('Delete this activity?') && await act(() => api('DELETE', '/api/activities/' + t.dataset.delact))) render(); }
    else if (t.dataset.chat) { chat.with = t.dataset.chat; render(); }
    else if (t.dataset.msgfrom) { if (!t.dataset.msgfrom) return toast('No host family assigned yet.'); closeDrawer(); view = 'ms'; chat.with = t.dataset.msgfrom; shell(); }
    else if (t.dataset.uset) { if (await act(() => api('PATCH', '/api/users/' + t.dataset.id, { status: t.dataset.uset }), 'Updated.')) render(); }
    else if (t.dataset.pw) { const p = prompt('New temporary password (10+ characters, letters and numbers):'); if (p && await act(() => api('PATCH', '/api/users/' + t.dataset.pw, { password: p }), 'Password reset. Ask the person to change it after signing in.')) render(); }
    else if (t.dataset.del) { if (confirm('Delete this entry?') && await act(() => api('DELETE', `/api/${t.dataset.del}/${t.dataset.id}`))) render(); }
    else if (t.dataset.int) { if (await act(() => api('PATCH', '/api/interest/' + t.dataset.int, { status: 'done' }))) render(); }
    else if (t.dataset.gotoal !== undefined) go('al');
    else if (t.dataset.popClose !== undefined) $('#overlay').innerHTML = '';
    else if (t.id === 'dx' || t.id === 'scrim') closeDrawer();
  });
  document.addEventListener('change', async (e) => { if (e.target.dataset.inc) { if (await act(() => api('PATCH', '/api/incidents/' + e.target.dataset.inc, { status: e.target.value }), 'Updated.')) { /* keep view */ } } });
  document.addEventListener('submit', async (e) => {
    const f = e.target; if (!f.id) return; e.preventDefault(); const d = formData(f);
    if (f.id === 'incf') { if (await act(() => api('POST', '/api/incidents', d), 'Incident recorded.')) render(); }
    else if (f.id === 'stf') { const p = { hostCountry: d.hostCountry || undefined, hostId: d.hostId || null, insurance: d.insurance }; if (await act(() => api('PATCH', '/api/students/' + f.dataset.id, p), 'Placement saved.')) { closeDrawer(); render(); } }
    else if (f.id === 'actf') { if (await act(() => api('POST', '/api/activities', d), 'Activity added.')) render(); }
    else if (f.id === 'usf') { if (await act(() => api('POST', '/api/users', d), 'Account created.')) render(); }
    else if (f.id === 'pwf') { if (await act(() => api('POST', '/api/me/password', d), 'Password updated.')) closeDrawer(); }
    else if (f.id === 'cf') { const col = f.dataset.col; if (await act(() => api('POST', '/api/' + col, d), 'Added.')) render(); }
    else if (f.id === 'mf') { const i = $('#mi'), text = i.value.trim(); if (text && await act(() => api('POST', '/api/messages', { to: chat.with, text }))) { i.value = ''; loadChat(); } }
    else if (f.id === 'hf') { const b = { phone: d.phone, area: d.area, address: d.address, household: d.household, languagesSpoken: d.languagesSpoken, houseRules: d.houseRules, accommodation: { bedrooms: d.bedrooms, ownBed: d.ownBed, privateSpace: d.privateSpace, water: d.water, electricity: d.electricity, internet: d.internet, notes: d.notes } }; try { const r = await api('PATCH', '/api/me', b); ME = r.user; toast('Saved.'); } catch (er) { toast(er.message); } }
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDrawer(); $('#overlay').innerHTML = ''; } });

  /* ---------------- boot ---------------- */
  (async function () {
    try { CFG = await api('GET', '/api/me'); } catch (e) { if (e.status === 401) { location.replace('/login/?next=/portal/'); return; } $('#dash').innerHTML = `<main class="main"><p class="empty">${esc(e.message)}</p></main>`; return; }
    ME = CFG.user; if (ME.role === 'student') { location.replace('/app/'); return; }
    shell(); await refreshSos(); connect();
    if (['coordinator', 'safeguarding', 'admin'].includes(ME.role) && 'Notification' in window && Notification.permission === 'default') {
      $('#ptools').innerHTML = '<button class="btn gh sm" id="notif">Enable desktop alerts</button>'; document.addEventListener('click', (e) => { if (e.target.id === 'notif') Notification.requestPermission().then(() => { $('#ptools').innerHTML = ''; toast('Desktop alerts enabled.'); }); });
    }
  })();
})();
