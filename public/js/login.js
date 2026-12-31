(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), esc = YB.esc;
  let UI = 'en'; try { UI = localStorage.getItem('yb-ui') || 'en'; } catch (e) {}
  const L = (en, fr) => (UI === 'fr' ? fr : en);
  const qs = new URLSearchParams(location.search);
  let tab = ['signin', 'student', 'host'].includes(qs.get('tab')) ? qs.get('tab') : 'signin';
  let cfg = { schools: [], countries: {} }, done = null;
  const next = (() => { const n = qs.get('next'); return n && n.startsWith('/') && !n.startsWith('//') ? n : null; })();
  const C = () => Object.entries(cfg.countries).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');

  function shell() {
    $('#hh').textContent = L('Welcome to the bridge.', 'Bienvenue sur le pont.');
    $('#hp').textContent = L('Sign in to your Youth Bridge account, or register to join the exchange.', 'Connecte-toi à ton compte Youth Bridge, ou inscris-toi pour rejoindre l’échange.');
    $('#back').innerHTML = '&larr; ' + L('Back to website', 'Retour au site');
    document.documentElement.lang = UI;
    document.querySelectorAll('[data-ui]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ui === UI));
    $('#tabs').innerHTML = [['signin', L('Sign in', 'Se connecter')], ['student', L('Student registration', 'Inscription élève')], ['host', L('Host family', 'Famille d’accueil')]].map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('');
  }
  function signin() {
    return `<h2>${L('Welcome back', 'Content de te revoir')}</h2><p class="lead">${L('Students, host families and staff sign in here.', 'Élèves, familles d’accueil et équipe se connectent ici.')}</p>
    <form id="f" novalidate><div id="err" role="alert"></div>
    <label>${L('Email', 'E-mail')}<input type="email" name="email" autocomplete="username" required></label>
    <label>${L('Password', 'Mot de passe')}<input type="password" name="password" autocomplete="current-password" required></label>
    <button class="btn" type="submit">${L('Sign in', 'Se connecter')}</button></form>
    ${cfg.demo ? `<div class="demo"><b>${L('Demo accounts', 'Comptes de démo')}</b> ${L('Use the demo password you were given with one of these emails:', 'Utilise le mot de passe de démo reçu avec l’un de ces e-mails :')} <br>${[['amara', L('student', 'élève')], ['host1', L('host family', 'famille d’accueil')], ['coord.ci', L('coordinator', 'coordinateur')], ['safeguarding', L('safeguarding lead', 'responsable protection')], ['funder', L('funder or partner', 'bailleur ou partenaire')]].map(([a, r]) => `<code>${a}@youthbridge.local</code> ${r}`).join('<br>')}</div>` : `<div class="demo"><b>${L('Forgot your password or need help?', 'Mot de passe oublié ou besoin d’aide ?')}</b><br>${L('Write to <a href="mailto:info@youthbridge.africa">info@youthbridge.africa</a> from the email address on your account. Never send your password.', 'Écris à <a href="mailto:info@youthbridge.africa">info@youthbridge.africa</a> depuis l’adresse e-mail de ton compte. N’envoie jamais ton mot de passe.')}</div>`}`;
  }
  const schoolsFor = (c) => '<option value="">' + L('Choose later', 'Choisir plus tard') + '</option>' + cfg.schools.filter((s) => !c || s.country === c).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  function student() {
    return `<h2>${L('Join as a student', 'Rejoindre comme élève')}</h2><p class="lead">${L('For students aged 15 to 20. A coordinator approves every account before you can sign in.', 'Pour les élèves de 15 à 20 ans. Un coordinateur approuve chaque compte avant ta première connexion.')}</p>
    <form id="f" novalidate><div id="err" role="alert"></div>
    <div class="row2"><label>${L('Full name', 'Nom complet')}<input name="name" autocomplete="name" required></label><label>${L('Date of birth', 'Date de naissance')}<input type="date" name="dob" required></label></div>
    <div class="row2"><label>${L('Email', 'E-mail')}<input type="email" name="email" autocomplete="email" required></label><label>${L('Phone or WhatsApp', 'Téléphone ou WhatsApp')} <small>(${L('optional', 'facultatif')})</small><input name="phone" autocomplete="tel"></label></div>
    <label>${L('Password', 'Mot de passe')} <small>${L('At least 10 characters, with letters and numbers', 'Au moins 10 caractères, avec lettres et chiffres')}</small><input type="password" name="password" autocomplete="new-password" required></label>
    <div class="row2"><label>${L('Your country', 'Ton pays')}<select name="country" id="sc" required><option value="">${L('Choose…', 'Choisir…')}</option>${C()}</select></label><label>${L('Your school', 'Ton école')}<select name="schoolId" id="ss">${schoolsFor('')}</select></label></div>
    <fieldset><legend>${L('Emergency contact', 'Contact d’urgence')}</legend><div class="row2"><label>${L('Name', 'Nom')}<input name="emergencyName"></label><label>${L('Phone', 'Téléphone')}<input name="emergencyPhone"></label></div><label>${L('Relationship', 'Lien')}<input name="emergencyRelation" placeholder="${L('Mother, uncle…', 'Mère, oncle…')}"></label></fieldset>
    <fieldset id="guard" hidden><legend>${L('Parent or guardian (required under 18)', 'Parent ou tuteur (obligatoire avant 18 ans)')}</legend><div class="row2"><label>${L('Name', 'Nom')}<input name="guardianName"></label><label>${L('Phone', 'Téléphone')}<input name="guardianPhone"></label></div><label>${L('Email', 'E-mail')} <small>(${L('optional', 'facultatif')})</small><input type="email" name="guardianEmail"></label>
      <label class="chk"><input type="checkbox" name="guardianConsent"> ${L('I am the parent or guardian and I give permission for this student to take part in the Youth Bridge exchange, including travel and living with a host family.', 'Je suis le parent ou tuteur et j’autorise cet élève à participer à l’échange Youth Bridge, y compris le voyage et l’hébergement en famille d’accueil.')}</label></fieldset>
    <label class="chk"><input type="checkbox" name="codeOfConduct"> ${L('I have read and accept the <a href="/policies/#conduct" target="_blank">Code of Conduct</a> and the <a href="/policies/#privacy" target="_blank">privacy notice</a>.', 'J’ai lu et j’accepte le <a href="/policies/#conduct" target="_blank">Code de conduite</a> et la <a href="/policies/#privacy" target="_blank">notice de confidentialité</a>.')}</label>
    <button class="btn" type="submit">${L('Create my account', 'Créer mon compte')}</button><p class="note">${L('We only collect what we need to run the exchange safely. Your details are visible to your coordinator and the safeguarding team.', 'Nous ne collectons que ce qui est nécessaire pour un échange sûr. Tes informations sont visibles de ton coordinateur et de l’équipe de protection.')}</p></form>`;
  }
  function host() {
    const yn = (n, t) => `<label class="chk"><input type="checkbox" name="${n}"> ${t}</label>`;
    return `<h2>${L('Register as a host family', 'Inscrire une famille d’accueil')}</h2><p class="lead">${L('Thank you for opening your home. Every family is visited and checked before a student is placed.', 'Merci d’ouvrir votre maison. Chaque famille est visitée et vérifiée avant l’arrivée d’un élève.')}</p>
    <form id="f" novalidate><div id="err" role="alert"></div>
    <div class="row2"><label>${L('Contact person', 'Personne de contact')}<input name="name" required></label><label>${L('Phone or WhatsApp', 'Téléphone ou WhatsApp')}<input name="phone" autocomplete="tel" required></label></div>
    <div class="row2"><label>${L('Email', 'E-mail')}<input type="email" name="email" autocomplete="email" required></label><label>${L('Password', 'Mot de passe')}<input type="password" name="password" autocomplete="new-password" required></label></div>
    <div class="row2"><label>${L('Country', 'Pays')}<select name="country" required><option value="">${L('Choose…', 'Choisir…')}</option>${C()}</select></label><label>${L('Neighbourhood or town', 'Quartier ou ville')}<input name="area" required></label></div>
    <label>${L('Home address', 'Adresse du domicile')} <small>${L('(private; shared only with the coordinator and safeguarding team)', '(privé ; partagé seulement avec le coordinateur et l’équipe de protection)')}</small><input name="address"></label>
    <label>${L('Who lives in the home?', 'Qui vit dans le foyer ?')}<textarea name="household" rows="2" placeholder="${L('2 adults, 2 children aged 9 and 12…', '2 adultes, 2 enfants de 9 et 12 ans…')}"></textarea></label>
    <fieldset><legend>${L('Accommodation for the student', 'Hébergement de l’élève')}</legend><div class="row2"><label>${L('Number of bedrooms', 'Nombre de chambres')}<input name="bedrooms" inputmode="numeric"></label><label>${L('Languages spoken at home', 'Langues parlées à la maison')}<input name="languages"></label></div>
      ${yn('ownBed', L('The student will have their own bed', 'L’élève aura son propre lit'))}${yn('privateSpace', L('A private place to change and keep belongings', 'Un endroit privé pour se changer et ranger ses affaires'))}${yn('water', L('Clean water', 'Eau potable'))}${yn('electricity', L('Electricity', 'Électricité'))}${yn('internet', L('Internet or mobile data', 'Internet ou données mobiles'))}
      <label>${L('Other details', 'Autres détails')}<textarea name="accNotes" rows="2"></textarea></label></fieldset>
    <label>${L('House rules (optional)', 'Règles de la maison (facultatif)')}<textarea name="houseRules" rows="2"></textarea></label>
    <label class="chk"><input type="checkbox" name="vettingConsent"> ${L('I agree to a home visit, reference checks and background enquiries, and to attend host family orientation.', 'J’accepte une visite à domicile, des vérifications de références et d’antécédents, et de suivre l’orientation des familles d’accueil.')}</label>
    <label class="chk"><input type="checkbox" name="codeOfConduct"> ${L('I have read and accept the <a href="/policies/#conduct" target="_blank">Code of Conduct</a> and the <a href="/policies/#privacy" target="_blank">privacy notice</a>.', 'J’ai lu et j’accepte le <a href="/policies/#conduct" target="_blank">Code de conduite</a> et la <a href="/policies/#privacy" target="_blank">notice de confidentialité</a>.')}</label>
    <button class="btn" type="submit">${L('Submit my application', 'Envoyer ma candidature')}</button></form>`;
  }
  function success(msg) {
    return `<div class="done"><div class="big"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div><h2>${L('Thank you!', 'Merci !')}</h2><p class="lead">${esc(msg)}</p><button class="btn" id="toSign">${L('Back to sign in', 'Retour à la connexion')}</button></div>`;
  }
  const trialNote = () => cfg.demo ? L('Demo with invented people. Do not enter real personal details. Everything is erased regularly.', 'Démo avec des personnes fictives. N’entre pas de vraies données personnelles. Tout est effacé régulièrement.') : cfg.trial ? L('Trial version. Do not rely on the SOS button in a real emergency: call your local emergency number.', 'Version d’essai. Ne compte pas sur le bouton SOS en cas d’urgence réelle : appelle le numéro d’urgence local.') : '';
  function render() {
    document.querySelector('.hero').dataset.pic = tab;
    shell(); const v = $('#view');
    const tn = trialNote(); $('#trial').hidden = !tn; $('#trial').textContent = tn;
    v.innerHTML = done ? success(done) : tab === 'signin' ? signin() : tab === 'student' ? student() : host();
    const f = $('#f'); if (!f) return;
    const err = (m) => { $('#err').innerHTML = m ? `<div class="msg err">${esc(m)}</div>` : ''; if (m) $('#err').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    if (tab === 'student') {
      const dob = f.elements.dob, upd = () => { const d = new Date(dob.value); let a = null; if (dob.value && !isNaN(d)) { const n = new Date(); a = n.getFullYear() - d.getFullYear(); if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--; } $('#guard').hidden = !(a !== null && a < 18); };
      dob.addEventListener('input', upd); upd();
      $('#sc').addEventListener('change', (e) => { $('#ss').innerHTML = schoolsFor(e.target.value); });
    }
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); err(''); const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
      const data = {}; for (const el of f.elements) if (el.name) data[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      try {
        if (tab === 'signin') { const r = await YB.api('POST', '/api/auth/login', { email: data.email, password: data.password }); location.href = next || YB.home(r.user); return; }
        const r = await YB.api('POST', '/api/auth/register', { ...data, role: tab, uiLang: UI }); done = r.message; render();
      } catch (ex) { err(ex.message); btn.disabled = false; }
    });
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab],[data-ui],#toSign'); if (!t) return;
    if (t.dataset.tab) { tab = t.dataset.tab; done = null; render(); }
    else if (t.dataset.ui) { UI = t.dataset.ui; try { localStorage.setItem('yb-ui', UI); } catch (er) {} render(); }
    else { done = null; tab = 'signin'; render(); }
  });
  // already signed in? go straight to the right place
  (async () => {
    try { cfg = await YB.api('GET', '/api/public/config'); } catch (e) {}
    try { const me = await YB.api('GET', '/api/me'); if (me && me.user && !qs.get('stay')) { location.replace(next || YB.home(me.user)); return; } } catch (e) {}
    render();
  })();
})();
