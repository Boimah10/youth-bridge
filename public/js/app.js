(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=YB.esc;
const day=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const yest=()=>{const d=new Date();d.setDate(d.getDate()-1);return day(d)};
let ME=null,CFG=null,UNITS=[],LOCAL={},ALL=[],PHR={},SCHED=[],HOST=null,CONTACTS=null,KEY='yb-app-v2';
const DEF={ui:'en',tab:'home',course:'fr',xp:0,streak:0,last:null,dayXp:{d:day(),x:0},done:{},ci:null,queue:[],phrase:'help',shareLoc:true};
let S={...DEF};
function loadState(){try{S=Object.assign({},DEF,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){S={...DEF}}}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const L=(en,fr)=>S.ui==='fr'?fr:en;
const vib=n=>{try{navigator.vibrate&&navigator.vibrate(n)}catch(e){}};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const GOAL=50;
const CM={g:'ok',a:'warn',r:'bad'},CR={ok:'g',warn:'a',bad:'r'};
const first=n=>String(n||'').split(' ')[0];
const online=()=>navigator.onLine!==false;

/* ---------- icons ---------- */
const P={
 home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9a1 1 0 0 0 1 1H10v-5h4v5h3.5a1 1 0 0 0 1-1v-9"/>',
 book:'<path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2z"/><path d="M12 6.5v13"/>',
 chat:'<path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"/><path d="M8.5 10.5h7"/>',
 pin:'<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
 ring:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="m6 6 3.6 3.6M18 6l-3.6 3.6M6 18l3.6-3.6M18 18l-3.6-3.6"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
 send:'<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
 vol:'<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
 x:'<path d="M6 6l12 12M18 6 6 18"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
 coffee:'<path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 10h1.5a2 2 0 0 1 0 4H16M8 3v2M12 3v2"/>',
 phone:'<path d="M6 3h4l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v4a2 2 0 0 1-2 2A15 15 0 0 1 4 5a2 2 0 0 1 2-2z"/>',
 star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z"/>'
};
const ico=(n,c='')=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const FLAME='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c1 3.8 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.2 1-3.8 2.2-5 .4 1.6 1.1 2.2 2 2.5C10.5 8 11 5.5 12 2.5z"/></svg>';
const SPARK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM18.5 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/></svg>';
const FACE={g:'<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="3"/><circle class="f" cx="17" cy="20" r="2.6"/><circle class="f" cx="31" cy="20" r="2.6"/><path class="m" d="M15.5 29c2 4 5 5.6 8.5 5.6s6.5-1.6 8.5-5.6" fill="none" stroke="currentColor" stroke-linecap="round"/></svg>',
 a:'<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="3"/><circle class="f" cx="17" cy="20" r="2.6"/><circle class="f" cx="31" cy="20" r="2.6"/><path class="m" d="M16 31.5h16" fill="none" stroke="currentColor" stroke-linecap="round"/></svg>',
 r:'<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="3"/><circle class="f" cx="17" cy="20" r="2.6"/><circle class="f" cx="31" cy="20" r="2.6"/><path class="m" d="M15.5 34c2-4 5-5.6 8.5-5.6s6.5 1.6 8.5 5.6" fill="none" stroke="currentColor" stroke-linecap="round"/></svg>'};


function buildDerived(){ALL=UNITS.flatMap(u=>u.lessons.map(l=>({...l,unit:u})));const g=(ui,li)=>UNITS[ui]&&UNITS[ui].lessons[li]?UNITS[ui].lessons[li].items:[];
 PHR={help:{en:'Help',fr:'Aide',a:g(3,0)},home:{en:'At home',fr:'À la maison',a:g(1,0).slice(0,4).concat(g(1,1).slice(1,4))},school:{en:'At school',fr:'À l’école',a:g(2,0).slice(4)},city:{en:'In town',fr:'En ville',a:g(2,1)}}}
async function loadLessons(){let cached=null;try{cached=JSON.parse(localStorage.getItem('yb-lessons')||'null')}catch(e){}
  try{const r=await YB.api('GET','/api/lessons');UNITS=r.units;LOCAL=r.local||{};try{localStorage.setItem('yb-lessons',JSON.stringify({version:r.version,units:r.units,local:LOCAL,at:Date.now()}))}catch(e){};buildDerived();return 'network'}
  catch(e){if(cached){UNITS=cached.units;LOCAL=cached.local||{};buildDerived();return 'cache'}throw e}}
function lessonPack(){try{return JSON.parse(localStorage.getItem('yb-lessons')||'null')}catch(e){return null}}
async function loadProgress(){try{const p=await YB.api('GET','/api/progress');S.xp=p.xp;S.streak=p.streak;S.last=p.last;S.done=p.done;S.dayXp={d:day(),x:p.dayXp};save()}catch(e){}}
async function flushQueue(quiet){if(!S.queue.length||!online())return;const q=[...S.queue];
  try{const prog=q.filter(x=>x.type==='progress');if(prog.length)await YB.api('POST','/api/progress',{items:prog.map(({lessonId,gain,accuracy,ts})=>({lessonId,gain,accuracy,ts}))});
   for(const c of q.filter(x=>x.type==='checkin'))await YB.api('POST','/api/checkins',{status:c.status,note:'sent after reconnecting'});
   S.queue=S.queue.filter(x=>!q.includes(x));save();if(!quiet){toast(L('Back online. Everything is saved.','De retour en ligne. Tout est enregistré.'));renderAll()}}catch(e){}}

const TL=c=>c==='fr'?'fr-FR':'en-GB';
function say(text,lang){try{if(!('speechSynthesis' in window))return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang;u.rate=.88;speechSynthesis.speak(u)}catch(e){}}
const pairOf=(it,c)=>c==='fr'?{t:it[0],n:it[1]}:{t:it[1],n:it[0]};
/* ---------- toast, sheet, confetti ---------- */
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2400)}
function sheet(html){$('#sheet').innerHTML='<div class="grab"></div>'+html;$('#sheet').classList.add('on');$('#scrim').classList.add('on')}
function closeSheet(){$('#sheet').classList.remove('on');$('#scrim').classList.remove('on')}
$('#scrim').addEventListener('click',closeSheet);
function confetti(){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const box=$('#confetti'),cols=['#E47C23','#F5B97A','#7FB2E5','#133052','#CFE0F2','#fff'];
  for(let i=0;i<46;i++){const e=document.createElement('i');e.style.background=cols[i%cols.length];box.appendChild(e);
   const ang=Math.random()*Math.PI*2,d=120+Math.random()*220;e.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${Math.cos(ang)*d}px,${Math.sin(ang)*d+180}px) rotate(${Math.random()*720}deg)`,opacity:0}],{duration:1300+Math.random()*600,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>e.remove()}}

/* ---------- tabs ---------- */
const TABS=[['home','home',['Home','Accueil']],['learn','book',['Learn','Apprendre']],['bri','chat',['Bri','Bri']],['trip','pin',['Journey','Parcours']],['help','ring',['Help','Aide']]];
function renderTabs(){const bar=$('#tabbar');$$('button',bar).forEach(b=>b.remove());
  TABS.forEach(([id,ic,lab],i)=>{const b=document.createElement('button');b.dataset.tab=id;b.setAttribute('role','tab');b.setAttribute('aria-selected',S.tab===id);b.innerHTML=ico(ic)+`<span>${L(...lab)}</span>`;b.onclick=()=>go(id);bar.appendChild(b)});
  $('#ind').style.transform=`translateX(${TABS.findIndex(t=>t[0]===S.tab)*100}%)`}
function go(id){S.tab=id;save();$$('.view').forEach(v=>v.classList.toggle('on',v.id==='v-'+id));renderTabs();if(id==='bri')setTimeout(()=>{const m=$('#msgs');if(m)m.lastElementChild&&m.lastElementChild.scrollIntoView({block:'end'})},60);vib(8)}


/* ---------- home ---------- */
const CN=()=>CFG.countries||{};
function schedState(){const n=new Date(),cur=n.getHours()*60+n.getMinutes(),mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};let idx=-1;SCHED.forEach((s,i)=>{if(mins(s[0])<=cur)idx=i});return SCHED.map((s,i)=>[...s,i<idx?'past':i===idx?'now':''])}
const avBtn=(c=46)=>`<button class="av-btn av-${ME.avatar||'orange'}" data-profile aria-label="${L('My profile','Mon profil')}" style="width:${c}px;height:${c}px">${esc((ME.name||'?').trim().charAt(0).toUpperCase())}</button>`;
function renderHome(){
  const ci=S.ci,xpToday=S.dayXp.d===day()?S.dayXp.x:0,pct=Math.min(1,xpToday/GOAL),C=2*Math.PI*26;
  const hr=new Date().getHours(),gr=hr<12?L('Good morning','Bonjour'):hr<18?L('Good afternoon','Bon après-midi'):L('Good evening','Bonsoir');
  const c=CN(),sub=ME.hostCountry?L(`Week ${CFG.week} of 8. ${c[ME.country]} to ${c[ME.hostCountry]}.`,`Semaine ${CFG.week} sur 8. ${c[ME.country]} vers ${c[ME.hostCountry]}.`):L('Your coordinator is arranging your host family.','Ton coordinateur organise ta famille d’accueil.');
  $('#v-home').innerHTML=`<div class="stack">
  <div class="hello"><div><img class="logo-l" src="/img/logo-color.png" alt="Youth Bridge"><img class="logo-d" src="/img/logo-white.png" alt="Youth Bridge">
    <h1 class="h-title">${gr}, ${esc(first(ME.name))}</h1><p class="sub">${sub}</p></div>
    <div style="display:grid;gap:8px;justify-items:end">${avBtn()}<div class="langtog" role="group" aria-label="Language"><button aria-pressed="${S.ui==='en'}" data-ui="en">EN</button><button aria-pressed="${S.ui==='fr'}" data-ui="fr">FR</button></div></div></div>
  ${online()?'':`<div class="banner-off">${L('You are offline. Lessons still work, and your progress will sync when you reconnect.','Tu es hors ligne. Les leçons fonctionnent et ta progression sera synchronisée à la reconnexion.')}</div>`}
  <div class="hero"><h2>${L('How are you today?','Comment vas-tu aujourd’hui ?')}</h2><p>${L('Your daily check-in keeps you and your coordinator in touch.','Ton point du jour te relie à ton coordinateur.')}</p>
    <div class="faces">${[['g',L('I’m OK','Ça va')],['a',L('Not sure','Pas sûr')],['r',L('I need help','Besoin d’aide')]].map(([k,t])=>`<button class="face ${k} ${ci&&ci.s===k?'sel':''}" data-ci="${k}" aria-pressed="${!!(ci&&ci.s===k)}">${FACE[k]}<span>${t}</span></button>`).join('')}</div>
    <div class="ci-note">${ci?ico('check')+(ci.queued?L('Waiting to send when you reconnect.','En attente d’envoi à la reconnexion.'):L('Check-in sent at ','Point envoyé à ')+esc(ci.t)+L('. Thank you.','. Merci.')):L('Tap a face to send your check-in.','Touche un visage pour envoyer ton point.')}</div></div>
  <button class="card goal" data-jump="learn" aria-label="${L('Open lessons','Ouvrir les leçons')}">
    <div class="ring"><svg viewBox="0 0 62 62"><circle class="bg" cx="31" cy="31" r="26"/><circle class="fg" cx="31" cy="31" r="26" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-pct)}"/></svg><b>${xpToday}</b></div>
    <div><b style="font-size:14.5px;color:var(--head)">${L('Daily language goal','Objectif langue du jour')}</b><p class="sub">${pct>=1?L('Goal reached. Nice work!','Objectif atteint. Bravo !'):L(`${GOAL-xpToday} points to go. A short lesson will do it.`,`Encore ${GOAL-xpToday} points. Une courte leçon suffit.`)}</p></div>
    <div class="flame">${FLAME}${S.streak}</div></button>
  <div class="sec"><h2>${L('Today','Aujourd’hui')}</h2><span>${L('Your exchange schedule','Ton programme d’échange')}</span></div>
  <div class="card timeline">${schedState().map(([t,e,s,st])=>`<div class="tl ${st}"><time>${t}</time><div class="dot"><i></i></div><div class="ev"><b>${esc(L(...e))}</b><span>${esc(L(...s))}</span></div></div>`).join('')||`<p class="sub">${L('Nothing scheduled yet.','Rien de prévu pour l’instant.')}</p>`}</div>
  <div class="card notice"><div class="ic nv">${ico('chat')}</div><div><b style="font-size:13.5px;color:var(--head)">${L('Ask Bri anything','Demande à Bri')}</b><p class="sub">${L('Need a word in French or English? Bri can translate and help you practise.','Un mot en français ou en anglais ? Bri traduit et t’aide à t’entraîner.')}</p><button class="chip" data-jump="bri" style="margin-top:8px">${L('Open Bri','Ouvrir Bri')}</button></div></div></div>`}
async function setCheckin(k){const st=CM[k],t=new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
  try{if(!online())throw Object.assign(new Error('offline'),{offline:true});await YB.api('POST','/api/checkins',{status:st});S.ci={s:k,t}}
  catch(e){if(e.offline||!online()){S.queue.push({type:'checkin',status:st,ts:Date.now()});S.ci={s:k,t,queued:true};toast(L('You are offline. Your check-in will be sent when you reconnect.','Tu es hors ligne. Ton point sera envoyé à la reconnexion.'))}else{toast(e.message);return}}
  save();vib(k==='r'?[30,40,30]:14);renderHome();
  if(k==='r')sheet(`<h3>${L('We have told your coordinator','Nous avons prévenu ton coordinateur')}</h3><p>${L('Your coordinator and the safeguarding team can now see that you need help. If you are in danger right now, press and hold the red SOS button on the Help tab.','Ton coordinateur et l’équipe de protection voient que tu as besoin d’aide. Si tu es en danger maintenant, maintiens le bouton rouge SOS dans l’onglet Aide.')}</p><button class="cta" style="margin-top:16px" data-jump="help" data-closesheet>${L('Open the Help tab','Ouvrir l’onglet Aide')}</button><button class="cta ghost" style="margin-top:10px" id="shClose">${L('Close','Fermer')}</button>`);
  else if(k==='a')toast(L('Thanks. A coordinator may check in with you.','Merci. Un coordinateur te contactera peut-être.'));else toast(L('Check-in sent. Have a great day!','Point envoyé. Bonne journée !'))}
/* ---------- learn ---------- */
function offlineCard(){const pk=lessonPack(),sw=!!(navigator.serviceWorker&&navigator.serviceWorker.controller),ready=!!pk&&sw;
  return `<div class="card"><div class="row between"><div><b style="font-size:13.5px;color:var(--head)">${L('Offline lessons','Leçons hors ligne')}</b><p class="sub">${ready?L(`Downloaded: ${pk.units.length} units and ${ALL.length} lessons. They work without internet.`,`Téléchargé : ${pk.units.length} unités et ${ALL.length} leçons. Elles fonctionnent sans internet.`):pk?L('Lessons are saved. Reopen the app once while online to finish the offline setup.','Leçons enregistrées. Rouvre l’appli une fois en ligne pour terminer la configuration hors ligne.'):L('Not downloaded yet.','Pas encore téléchargé.')}</p></div><span class="pill ${ready?'ok':'warn'}">${ready?L('Ready','Prêt'):L('Almost','Bientôt')}</span></div>
  <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap"><button class="chip" data-off="dl">${pk?L('Update lessons','Mettre à jour'):L('Download for offline','Télécharger')}</button>${S.queue.length?`<span class="chip nv">${L(S.queue.length+' waiting to sync',S.queue.length+' à synchroniser')}</span>`:''}</div></div>`}

function unitProg(u){return u.lessons.filter(l=>S.done[l.id]).length}
function unlocked(l){const i=ALL.findIndex(x=>x.id===l.id);return i===0||S.done[ALL[i-1].id]||S.done[l.id]}
const LANGS_FR={'Ghanaian Pidgin':'Pidgin ghanéen','Ivorian French':'Français ivoirien','Beninese French':'Français béninois'};
const cName=c=>S.ui==='fr'&&c==='BJ'?'Bénin':((CFG&&CFG.countries)||{})[c]||c;
function localSection(){const ks=Object.keys(LOCAL);if(!ks.length)return '';
  const host=(HOST&&HOST.hostCountry)||ME.hostCountry,cur=ks.includes(S.local)?S.local:ks.includes(host)?host:ks[0],list=LOCAL[cur];
  if(ks.includes(host)){ks.splice(ks.indexOf(host),1);ks.unshift(host)}
  return `<div class="sec"><h2>${L('Local phrases','Expressions locales')}</h2><span>${L('What people say every day','Ce qu’on dit au quotidien')}</span></div>
   <div class="cats">${ks.map(k=>`<button data-local="${k}" aria-pressed="${k===cur}">${esc(cName(k))}</button>`).join('')}</div>
   <div class="card" style="padding:6px 16px">${list.map(p=>{const tag=p.audio?'button':'div';return `<${tag} class="phrase"${p.audio?` data-clip="${esc(p.audio)}" aria-label="${L('Listen to','Écouter')} ${esc(p.text)}"`:''}><div><b>${esc(p.text)}</b><span>${esc(L(p.en,p.fr))}</span></div><div class="row"><small class="lng">${esc(L(p.lang,LANGS_FR[p.lang]||p.lang))}</small>${p.audio?`<div class="spk">${ico('vol')}</div>`:''}</div></${tag}>`}).join('')}</div>
   ${list.some(p=>p.audio)?`<p class="demo">${L('Tap a phrase to hear a local speaker.','Touche une expression pour écouter une personne du pays.')}</p>`:''}
   ${list.some(p=>!p.checked)?`<p class="demo">${L('Draft examples. A local speaker still needs to check these phrases.','Exemples provisoires. Une personne qui parle la langue doit encore les vérifier.')}</p>`:''}`}
/* voice clips are fetched ahead of time, so they play at once and keep working offline */
const CLIPS={};let player=null;
function loadClips(){Object.values(LOCAL).flat().forEach(p=>{if(p.audio&&!CLIPS[p.audio])fetch(p.audio).then(r=>r.ok?r.blob():null).then(b=>{if(b)CLIPS[p.audio]=URL.createObjectURL(b)}).catch(()=>{})})}
function playClip(src){try{speechSynthesis.cancel()}catch(e){}if(!player)player=new Audio();player.pause();player.src=CLIPS[src]||src;player.play().catch(()=>toast(L('This recording could not be played. Try again when you are online.','Impossible de lire cet enregistrement. Réessaie une fois en ligne.')))}
function renderLearn(){
  const c=S.course,name=c==='fr'?L('French','français'):L('English','anglais');
  const xpToday=S.dayXp.d===day()?S.dayXp.x:0;
  $('#v-learn').innerHTML=`<div class="stack">
   <div class="between row"><div><h1 class="h-title">${c==='fr'?L('Learn French','Apprendre le français'):L('Learn English','Apprendre l’anglais')}</h1><p class="sub">${L('Short lessons from your exchange life.','Des leçons courtes tirées de ta vie d’échange.')}</p></div>
   <div class="flame" aria-label="streak">${FLAME}${S.streak}</div></div>
   <div class="course" role="group"><button data-course="fr" aria-pressed="${c==='fr'}">${L('I speak English','Je parle anglais')}<br><small style="font-weight:400;opacity:.85">${L('Learn French','Apprendre le français')}</small></button>
   <button data-course="en" aria-pressed="${c==='en'}">${L('I speak French','Je parle français')}<br><small style="font-weight:400;opacity:.85">${L('Learn English','Apprendre l’anglais')}</small></button></div>
   <div class="card row between"><div><b style="font-size:13.5px;color:var(--head)">${S.xp} XP</b><p class="sub">${L('Total points earned','Points gagnés')}</p></div><div class="chip">${xpToday}/${GOAL} ${L('today','aujourd’hui')}</div></div>
   ${offlineCard()}
   ${UNITS.map(u=>{const p=unitProg(u),len=330;return `<div class="unit"><header><h3>${L(u.en,u.fr)}</h3><small>${p}/${u.lessons.length}</small></header>
     <div class="arch"><svg class="bridge" viewBox="0 0 330 92" preserveAspectRatio="none" aria-hidden="true"><path class="track" d="M15 88 Q165 -28 315 88"/><path class="prog" d="M15 88 Q165 -28 315 88" stroke-dasharray="360" stroke-dashoffset="${360*(1-p/u.lessons.length)}"/></svg></div>
     <div class="stones">${u.lessons.map((l,i)=>{const d=S.done[l.id],ul=unlocked(l);return `<button class="stone ${d?'done':''} ${ul?'':'lock'}" data-lesson="${l.id}" ${ul?'':'aria-disabled="true"'}><div class="badge">${d?ico('check'):ul?ico('book'):ico('lock')}</div><b>${L(l.en,l.fr)}</b><span>${d?L('Done. Practise again','Terminé. Refaire'):ul?L('8 words','8 mots'):L('Finish the one before','Termine la précédente')}</span></button>`}).join('')}</div></div>`}).join('')}
   <div class="sec"><h2>${L('Phrasebook','Phrases utiles')}</h2><span>${L('Tap to listen','Touche pour écouter')}</span></div>
   <div class="cats">${Object.entries(PHR).map(([k,v])=>`<button data-phr="${k}" aria-pressed="${S.phrase===k}">${L(v.en,v.fr)}</button>`).join('')}</div>
   <div class="card" style="padding:6px 16px">${PHR[S.phrase].a.map((it,i)=>{const p=pairOf(it,c);return `<button class="phrase" data-say="${i}"><div><b>${esc(p.t)}</b><span>${esc(p.n)}</span></div><div class="spk">${ico('vol')}</div></button>`}).join('')}</div>
   <p class="demo">${L('Audio uses your device’s voice. Quality depends on your phone.','L’audio utilise la voix de ton appareil. La qualité dépend de ton téléphone.')}</p>
   ${localSection()}</div>`}

/* ---------- lesson player ---------- */
let LS=null;
function buildSteps(les,c){
  const items=les.items.map(it=>pairOf(it,c)),A=items.slice(0,4),B=items.slice(4),st=[];
  A.forEach(i=>st.push({k:'learn',i}));shuffle(A).slice(0,3).forEach(i=>st.push({k:'choice',i,d:'t2n'}));
  B.forEach(i=>st.push({k:'learn',i}));shuffle(B).slice(0,3).forEach(i=>st.push({k:'choice',i,d:'n2t'}));
  shuffle(items).slice(0,2).forEach(i=>st.push({k:'listen',i}));
  st.push({k:'match',list:shuffle(items).slice(0,4)});
  const sent=items.filter(i=>i.t.trim().split(/\s+/).length>=3);if(sent.length)st.push({k:'order',i:sent[Math.floor(Math.random()*sent.length)]});
  st.push({k:'speak',i:items[Math.floor(Math.random()*items.length)]});
  return {les,c,items,st,n:0,ok:0,tries:0,xp:0}}
function openLesson(id){const les=ALL.find(l=>l.id===id);if(!les||!unlocked(les)){toast(L('Finish the earlier lesson first.','Termine d’abord la leçon précédente.'));return}
  LS=buildSteps(les,S.course);$('#player').classList.add('on');renderStep();vib(10)}
function closePlayer(){$('#player').classList.remove('on');LS=null;try{speechSynthesis.cancel()}catch(e){}renderLearn();renderHome()}
function frame(inner,btn,extra=''){const pct=Math.round(100*LS.n/LS.st.length),prev=LS.shown||0;LS.shown=pct;
  $('#player').innerHTML=`<div class="p-top"><button data-x aria-label="${L('Close lesson','Fermer la leçon')}">${ico('x')}</button><div class="bar"><i style="width:${prev}%"></i></div><span class="chip nv">${LS.n+1}/${LS.st.length}</span></div>
  <div class="p-body">${inner}</div>${btn}<div class="feed" id="feed"></div>`;
  requestAnimationFrame(()=>{const b=$('#player .bar i');if(b){b.style.width=pct+'%'}});extra&&extra()}
function renderStep(){
  if(!LS)return;if(LS.n>=LS.st.length)return finish();
  const s=LS.st[LS.n],c=LS.c,tl=TL(c),tgtName=c==='fr'?L('French','français'):L('English','anglais');
  if(s.k==='learn'){frame(`<p class="hint">${L('New word. Tap the card to flip it.','Nouveau mot. Touche la carte pour la retourner.')}</p>
    <div class="flash" id="flash"><div class="in"><div class="f"><b>${esc(s.i.t)}</b><small>${tgtName}</small></div><div class="b"><b>${esc(s.i.n)}</b><small>${L('Meaning','Sens')}</small></div></div></div>
    <button class="big-spk" id="spk" aria-label="${L('Listen','Écouter')}" style="width:68px;height:68px">${ico('vol')}</button>`,`<button class="cta" id="next">${L('Got it','Compris')}</button>`,
    ()=>{$('#flash').onclick=()=>$('#flash').classList.toggle('flip');$('#spk').onclick=()=>say(s.i.t,tl);setTimeout(()=>say(s.i.t,tl),350);$('#next').onclick=()=>{LS.n++;renderStep()}});return}
  if(s.k==='choice'){const t2n=s.d==='t2n',pool=LS.items.filter(x=>x!==s.i);const key=t2n?'n':'t',ans=s.i[key];
    const opts=shuffle([ans,...shuffle(pool).slice(0,3).map(x=>x[key])]);
    frame(`<h2 class="q">${t2n?L(`What does “${esc(s.i.t)}” mean?`,`Que veut dire « ${esc(s.i.t)} » ?`):L(`How do you say “${esc(s.i.n)}” in ${tgtName}?`,`Comment dit-on « ${esc(s.i.n)} » en ${tgtName} ?`)}</h2>
     ${t2n?`<button class="big-spk" id="spk" style="width:64px;height:64px">${ico('vol')}</button>`:''}<div class="opts" id="opts">${opts.map(o=>`<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`,
     `<button class="cta" id="chk" disabled>${L('Check','Vérifier')}</button>`,()=>{let sel=null;if(t2n)$('#spk').onclick=()=>say(s.i.t,tl);
      $$('#opts .opt').forEach(b=>b.onclick=()=>{$$('#opts .opt').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');sel=b.dataset.o;$('#chk').disabled=false;vib(6);if(!t2n)say(sel,tl)});
      $('#chk').onclick=()=>{const good=sel===ans;$$('#opts .opt').forEach(b=>{if(b.dataset.o===ans)b.classList.add('ok');else if(b.dataset.o===sel)b.classList.add('no')});feedback(good,s.i.t+' = '+s.i.n,ans,s.i.t,tl)}});return}
  if(s.k==='listen'){const pool=LS.items.filter(x=>x!==s.i),opts=shuffle([s.i.t,...shuffle(pool).slice(0,3).map(x=>x.t)]);
    frame(`<h2 class="q">${L('Tap and listen. What did you hear?','Touche et écoute. Qu’as-tu entendu ?')}</h2><button class="big-spk" id="spk" aria-label="${L('Listen','Écouter')}">${ico('vol')}</button><div class="opts" id="opts">${opts.map(o=>`<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`,
    `<button class="cta" id="chk" disabled>${L('Check','Vérifier')}</button>`,()=>{let sel=null;$('#spk').onclick=()=>say(s.i.t,tl);setTimeout(()=>say(s.i.t,tl),300);
     $$('#opts .opt').forEach(b=>b.onclick=()=>{$$('#opts .opt').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');sel=b.dataset.o;$('#chk').disabled=false;vib(6)});
     $('#chk').onclick=()=>{const good=sel===s.i.t;$$('#opts .opt').forEach(b=>{if(b.dataset.o===s.i.t)b.classList.add('ok');else if(b.dataset.o===sel)b.classList.add('no')});feedback(good,s.i.t+' = '+s.i.n,s.i.t,s.i.t,tl)}});return}
  if(s.k==='match'){const L1=shuffle(s.list.map(x=>x.t)),R1=shuffle(s.list.map(x=>x.n));let a=null,left=s.list.length,bad=0;
    frame(`<h2 class="q">${L('Match each word with its meaning','Associe chaque mot à son sens')}</h2><div class="match"><div class="col" id="cl">${L1.map(x=>`<button class="opt" data-s="t" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="col" id="cr">${R1.map(x=>`<button class="opt" data-s="n" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`,
    `<button class="cta" id="nx" disabled>${L('Continue','Continuer')}</button>`,()=>{
     $$('.match .opt').forEach(b=>b.onclick=()=>{vib(6);if(b.dataset.s==='t'){$$('#cl .opt').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');a=b;say(b.dataset.v,tl);return}
      if(!a){toast(L('Pick a word on the left first.','Choisis d’abord un mot à gauche.'));return}
      const pair=s.list.find(x=>x.t===a.dataset.v);if(pair.n===b.dataset.v){a.classList.remove('sel');a.classList.add('ok','done');b.classList.add('ok','done');a=null;left--;if(left===0){LS.ok++;LS.tries++;LS.xp+=bad?6:10;$('#nx').disabled=false;confetti()}}
      else{bad++;b.classList.add('no');setTimeout(()=>b.classList.remove('no'),420)}});
     $('#nx').onclick=()=>{LS.n++;renderStep()}});return}
  if(s.k==='order'){const words=s.i.t.trim().split(/\s+/),bank=shuffle(words.map((w,i)=>({w,i}))),ans=[];
    frame(`<h2 class="q">${L('Build this sentence in ','Écris cette phrase en ')}${tgtName}</h2><p class="hint" style="font-size:15px;color:var(--head);font-weight:600">${esc(s.i.n)}</p><div class="line" id="ln"></div><div class="bank" id="bk"></div>`,
    `<button class="cta" id="chk" disabled>${L('Check','Vérifier')}</button>`,()=>{const draw=()=>{$('#ln').innerHTML=ans.map((t,k)=>`<button class="tok" data-r="${k}">${esc(t.w)}</button>`).join('');$('#bk').innerHTML=bank.map(t=>`<button class="tok ${ans.includes(t)?'used':''}" data-a="${t.i}">${esc(t.w)}</button>`).join('');
       $$('#bk .tok').forEach(b=>b.onclick=()=>{ans.push(bank.find(t=>t.i==b.dataset.a));vib(6);draw()});$$('#ln .tok').forEach(b=>b.onclick=()=>{ans.splice(+b.dataset.r,1);draw()});$('#chk').disabled=ans.length!==words.length};draw();
      $('#chk').onclick=()=>{const good=ans.map(t=>t.w).join(' ')===words.join(' ');feedback(good,s.i.t,s.i.t,s.i.t,tl)}});return}
  if(s.k==='speak'){frame(`<h2 class="q">${L('Say it out loud','Dis-le à voix haute')}</h2><div class="card" style="text-align:center"><b style="font-size:22px;color:var(--head)">${esc(s.i.t)}</b><p class="sub" style="margin-top:4px">${esc(s.i.n)}</p></div>
     <button class="big-spk" id="spk" style="width:64px;height:64px" aria-label="${L('Listen first','Écoute d’abord')}">${ico('vol')}</button><button class="mic" id="mic" aria-label="${L('Hold to speak','Maintiens pour parler')}">${ico('mic')}</button>
     <p class="hint">${L('Listen first, then hold the mic and say it. This practice step is not scored.','Écoute d’abord, puis maintiens le micro et dis-le. Cette étape n’est pas notée.')}</p>`,
     `<button class="cta" id="nx">${L('I said it','Je l’ai dit')}</button>`,()=>{$('#spk').onclick=()=>say(s.i.t,tl);const m=$('#mic');const on=()=>{m.classList.add('rec');vib(10)},off=()=>m.classList.remove('rec');
      m.addEventListener('pointerdown',on);['pointerup','pointerleave','pointercancel'].forEach(e=>m.addEventListener(e,off));
      $('#nx').onclick=()=>{LS.xp+=4;LS.n++;renderStep()}});return}}
function feedback(good,line,correct,say_,tl){const f=$('#feed');LS.tries++;if(good){LS.ok++;LS.xp+=10;vib(12)}else vib([20,30,20]);
  f.className='feed on '+(good?'ok':'no');f.innerHTML=`<b>${good?L('Nice!','Bravo !'):L('Not quite','Pas tout à fait')}</b><p>${good?esc(line):L('Correct answer: ','Bonne réponse : ')+'<b>'+esc(correct)+'</b>'}</p><button class="cta ${good?'':'nv'}" id="go">${L('Continue','Continuer')}</button>`;
  const chk=$('#chk');if(chk)chk.style.visibility='hidden';say(say_,tl);$('#go').onclick=()=>{LS.n++;renderStep()}}
function finish(){const acc=LS.tries?LS.ok/LS.tries:1,stars=acc>=.9?3:acc>=.65?2:1,first=!S.done[LS.les.id],gain=LS.xp+(first?20:5);
  S.xp+=gain;S.done[LS.les.id]=true;const t=day();if(S.dayXp.d!==t)S.dayXp={d:t,x:0};S.dayXp.x+=gain;
  if(S.last!==t){S.streak=(S.last===yest())?S.streak+1:1;S.last=t}save();queueProgress(LS.les.id,gain,acc);confetti();vib([30,50,30]);
  $('#player').innerHTML=`<div class="p-top"><button data-x aria-label="${L('Close','Fermer')}">${ico('x')}</button><div class="bar"><i style="width:100%"></i></div></div>
  <div class="p-body"><div class="done-screen"><div class="stars">${[0,1,2].map(i=>`<svg viewBox="0 0 24 24" data-s="${i}">${P.star.replace(/<path /,'<path ')}</svg>`).join('')}</div>
   <h2 class="h-title">${L('Lesson complete','Leçon terminée')}</h2><p class="sub">${L(LS.les.en,LS.les.fr)}</p>
   <div class="stat3"><div><b>+${gain}</b><span>XP</span></div><div><b>${Math.round(acc*100)}%</b><span>${L('Accuracy','Réussite')}</span></div><div><b>${S.streak}</b><span>${L('Day streak','Jours de suite')}</span></div></div>
   <button class="cta" id="bk">${L('Back to my path','Retour au parcours')}</button><button class="cta ghost" id="bri">${L('Practise this with Bri','S’entraîner avec Bri')}</button></div></div>`;
  $$('.stars svg').forEach((s,i)=>{s.style.fill='';setTimeout(()=>s.classList.toggle('on',i<stars),250+i*260)});
  const les=LS.les;$('#bk').onclick=closePlayer;$('#bri').onclick=()=>{closePlayer();go('bri');setTimeout(()=>ask(L(`Let’s practise the lesson “${les.en}” in ${S.course==='fr'?'French':'English'}. Ask me one short question at a time.`,`Pratiquons la leçon « ${les.fr} » en ${S.course==='fr'?'français':'anglais'}. Pose-moi une courte question à la fois.`)),350)}}
$('#player').addEventListener('click',e=>{if(e.target.closest('[data-x]'))closePlayer()});


async function queueProgress(lessonId,gain,acc){S.queue.push({type:'progress',lessonId,gain,accuracy:Math.round(acc*100),ts:Date.now()});save();await flushQueue(true)}


/* ---------- Bri (AI, connected through the server) ---------- */
let turns=[],busy=false,noted=false,rec=null,listening=false;
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const GREET=()=>L(`Hi ${first(ME.name)}, I’m Bri. I can translate, explain words, check your sentences and practise French or English with you. What would you like to do?`,`Salut ${first(ME.name)}, je suis Bri. Je peux traduire, expliquer des mots, vérifier tes phrases et m’entraîner avec toi. Que veux-tu faire ?`);
function renderBri(){const v=$('#v-bri');
  v.innerHTML=`<div class="bri-head"><div class="avatar">${SPARK}</div><div style="flex:1"><h1 class="h-title" style="font-size:20px">Bri</h1><p class="sub"><span class="live"></span>${CFG.aiEnabled?L('Your language and exchange helper','Ton assistant langues et échange'):L('Offline helper (AI not connected)','Assistant hors ligne (IA non connectée)')}</p></div></div>
   <p class="safe">${L('Bri is a computer program. In an emergency, use the Help tab.','Bri est un programme informatique. En cas d’urgence, utilise l’onglet Aide.')}</p><div class="msgs" id="msgs" aria-live="polite"></div>
   <div class="sugg" id="sugg">${[[L('Translate for me','Traduis pour moi'),L('Translate into French: Where is the market?','Traduis en anglais : Où est le marché ?')],[L('Practise a conversation','Pratiquer une conversation'),L('Let’s practise a short conversation with my host family.','Faisons une courte conversation avec ma famille d’accueil.')],[L('Check my sentence','Vérifie ma phrase'),L('Please check my sentence: I am hungry and I want rice.','Vérifie ma phrase : Je suis faim et je veux riz.')],[L('I feel homesick','Le mal du pays'),L('I feel homesick today.','J’ai le mal du pays aujourd’hui.')]].map(([a,b])=>`<button data-ask="${esc(b)}">${a}</button>`).join('')}</div>
   <form class="compose" id="cf"><textarea id="ci" rows="1" placeholder="${L('Ask Bri…','Demande à Bri…')}" aria-label="Message"></textarea>${SR?`<button type="button" class="rb mic2" id="mb" aria-label="${L('Speak','Parler')}">${ico('mic')}</button>`:''}<button class="rb snd" aria-label="${L('Send','Envoyer')}">${ico('send')}</button></form>`;
  const m=$('#msgs');turns.length?turns.forEach(t=>addMsg(t.role==='user'?'u':'b',t.content)):addMsg('b',GREET());
  const ta=$('#ci');ta.addEventListener('input',()=>{ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,90)+'px'});
  ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('#cf').requestSubmit()}});
  $('#cf').onsubmit=e=>{e.preventDefault();const t=ta.value.trim();if(!t)return;ta.value='';ta.style.height='auto';ask(t)};
  const mb=$('#mb');if(mb)mb.onclick=toggleMic}
function toggleMic(){if(!SR)return;if(listening){rec&&rec.stop();return}
  try{rec=new SR();rec.lang=S.ui==='fr'?'fr-FR':'en-GB';rec.interimResults=true;rec.onresult=e=>{$('#ci').value=[...e.results].map(r=>r[0].transcript).join(' ')};rec.onend=()=>{listening=false;const b=$('#mb');b&&b.classList.remove('rec')};rec.start();listening=true;$('#mb').classList.add('rec')}catch(e){toast(L('Microphone not available. Type instead.','Micro indisponible. Écris plutôt.'))}}
function addMsg(who,text){const m=$('#msgs');if(!m)return null;const d=document.createElement('div');d.className='m '+who;d.textContent=text;m.appendChild(d);d.scrollIntoView({block:'end',behavior:'smooth'});return d}
async function ask(text){if(busy)return;if(S.tab!=='bri')go('bri');$('#sugg')&&($('#sugg').style.display='none');addMsg('u',text);turns.push({role:'user',content:text});busy=true;
  const b=addMsg('b','');b.innerHTML='<span class="dots"><i></i><i></i><i></i></span>';let out='',risk=false;
  try{const r=await YB.api('POST','/api/bri',{messages:turns.slice(-8),ui:S.ui,course:S.course});out=r.text;risk=r.risk;if(r.mode==='offline'&&!noted){noted=true;toast(L('Bri is in offline mode: simple translations only.','Bri est en mode hors ligne : traductions simples seulement.'))}}
  catch(e){out=e.offline?L('I can’t reach the internet right now. You can still use your downloaded lessons.','Je n’ai pas internet pour l’instant. Tu peux utiliser tes leçons téléchargées.'):e.message}
  b.textContent=out;turns.push({role:'assistant',content:out});busy=false;b.scrollIntoView({block:'end',behavior:'smooth'});
  if(risk){const d=addMsg('b','');d.innerHTML=`<button class="cta" data-jump="help" style="margin-top:2px">${L('Open the Help tab','Ouvrir l’onglet Aide')}</button>`}}
/* ---------- journey ---------- */
const DOCN={consent:['Consent form','Formulaire de consentement'],medical:['Emergency contact','Contact d’urgence'],insurance:['Travel and medical insurance','Assurance voyage et santé'],agreement:['Host family agreement','Accord de la famille d’accueil'],conduct:['Code of Conduct accepted','Code de conduite accepté']};
function renderTrip(){const h=HOST&&HOST.host,co=HOST&&HOST.coordinator,arrived=ME.arrived||(HOST&&HOST.arrived),c=CN();
  $('#v-trip').innerHTML=`<div class="stack"><div><h1 class="h-title">${L('My journey','Mon parcours')}</h1><p class="sub">${L('Host family, travel and documents.','Famille d’accueil, voyage et documents.')}</p></div>
  <div class="flight"><div class="row between"><span class="pill nv">${L('Exchange route','Trajet de l’échange')}</span><span class="pill ${arrived?'ok':'warn'}">${arrived?L('Arrived safely','Bien arrivé'):L('Waiting for your confirmation','En attente de confirmation')}</span></div>
   <div class="route"><div><b>${esc((c[ME.country]||'').slice(0,3).toUpperCase())}</b><small>${esc(c[ME.country]||'')}</small></div><div class="path"><svg viewBox="0 0 24 24"><path d="M21 4 3 11l7 2 2 7z"/></svg></div><div style="text-align:right"><b>${esc((c[ME.hostCountry]||'---').slice(0,3).toUpperCase())}</b><small>${esc(c[ME.hostCountry]||L('To be confirmed','À confirmer'))}</small></div></div>
   ${arrived||!ME.hostCountry?'':`<button class="cta" style="margin-top:12px" data-arrive>${L('I have arrived','Je suis arrivé')}</button>`}</div>
  <div class="sec"><h2>${L('My host family','Ma famille d’accueil')}</h2></div>
  ${h?`<div class="card"><div class="host"><div class="ph"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9.5" r="2.4"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6zM14.5 20c0-2.4 1.2-4.2 3-4.8 2 .2 3.5 1.9 3.5 4.8z"/></svg></div>
   <div style="flex:1"><b style="font-size:14.5px;color:var(--head)">${esc(h.name)}</b><p class="sub">${esc(h.area||'')}</p></div>${h.phone?`<a class="spk" href="tel:${esc(h.phone.replace(/\s/g,''))}" aria-label="${L('Call','Appeler')}">${ico('phone')}</a>`:''}</div>
   <div class="docs" style="margin-top:10px">${h.accommodation?`<div><span>${L('Bedrooms','Chambres')}</span><b>${esc(h.accommodation.bedrooms||'-')}</b></div><div><span>${L('Your own bed','Ton propre lit')}</span><b>${h.accommodation.ownBed?L('Yes','Oui'):L('No','Non')}</b></div><div><span>${L('Internet','Internet')}</span><b>${h.accommodation.internet?L('Yes','Oui'):L('No','Non')}</b></div>`:''}${h.languagesSpoken?`<div><span>${L('Languages at home','Langues à la maison')}</span><b>${esc(h.languagesSpoken)}</b></div>`:''}</div>
   ${h.houseRules?`<p class="sub" style="margin-top:10px"><b>${L('House rules:','Règles de la maison :')}</b> ${esc(h.houseRules)}</p>`:''}${h.accommodation&&h.accommodation.notes?`<p class="sub" style="margin-top:6px">${esc(h.accommodation.notes)}</p>`:''}</div>`
  :`<div class="card"><p class="sub">${L('Your coordinator has not assigned your host family yet. You will see their details here.','Ton coordinateur n’a pas encore attribué ta famille d’accueil. Tu verras ses coordonnées ici.')}</p></div>`}
  ${co?`<div class="card host"><div class="ph" style="background:linear-gradient(140deg,var(--peach),var(--orbg))"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.8 3.1-6.5 7-6.5s7 2.7 7 6.5z"/></svg></div><div style="flex:1"><b style="font-size:14px;color:var(--head)">${esc(co.name)}</b><p class="sub">${L('Your coordinator','Ton coordinateur')}</p></div>${co.phone?`<a class="spk" href="tel:${esc(co.phone.replace(/\s/g,''))}" aria-label="${L('Call','Appeler')}">${ico('phone')}</a>`:''}</div>`:''}
  <div class="sec"><h2>${L('My documents','Mes documents')}</h2></div>
  <div class="card docs">${((HOST&&HOST.docs)||[]).map(([k,ok])=>`<div><span>${L(...DOCN[k])}</span><span class="pill ${ok?'ok':'warn'}">${ok?ico('check').replace('class="i "','class="i" style="width:14px;height:14px"')+L('Done','Fait'):L('Missing','Manquant')}</span></div>`).join('')}</div>
  <div class="sec"><h2>${L('My journal','Mon journal')}</h2><span>${L('Week ','Semaine ')}${CFG.week}</span></div>
  <div class="card"><p class="sub" style="margin-bottom:10px">${L('What does “being West African” mean to you now?','Que signifie « être Ouest-Africain » pour toi maintenant ?')}</p>
   <textarea class="journal" id="jr" placeholder="${L('Write a few lines. Only you can read this.','Écris quelques lignes. Toi seul peux le lire.')}">${esc(ME.journal||'')}</textarea><p class="demo" id="jm"></p></div></div>`}
let jt;function saveJournal(v){clearTimeout(jt);jt=setTimeout(async()=>{try{await YB.api('PATCH','/api/me',{journal:v});ME.journal=v;const m=$('#jm');if(m)m.textContent=L('Saved.','Enregistré.')}catch(e){const m=$('#jm');if(m)m.textContent=e.message}},700)}
/* ---------- help and SOS ---------- */
function contactRows(){const cs=(CONTACTS&&CONTACTS.contacts)||[];const lab={coordinator:L('Your coordinator','Ton coordinateur'),safeguarding:L('Safeguarding lead','Responsable de la protection'),host:L('Your host family','Ta famille d’accueil')};
  return cs.map(c=>`<div class="contact"><div class="ic">${ico('phone')}</div><div style="flex:1"><b>${esc(c.name)}</b><span>${lab[c.key]||''}</span></div>${c.phone?`<a class="chip" href="tel:${esc(c.phone.replace(/\s/g,''))}">${L('Call','Appeler')}</a> <a class="chip nv" href="sms:${esc(c.phone.replace(/\s/g,''))}">SMS</a>`:''}</div>`).join('')||`<p class="sub" style="padding:12px 0">${L('Contacts will appear once your host country is set.','Les contacts apparaîtront quand ton pays d’accueil sera défini.')}</p>`}
function renderHelp(){
  $('#v-help').innerHTML=`<div class="stack"><div><h1 class="h-title">${L('Need help?','Besoin d’aide ?')}</h1><p class="sub">${L('You are never alone on this exchange.','Tu n’es jamais seul pendant cet échange.')}</p></div>
  ${CFG.trial?`<p class="trial">${L('Trial version. In a real emergency do not rely on this button: call your local emergency number.','Version d’essai. En cas d’urgence réelle, ne compte pas sur ce bouton : appelle le numéro d’urgence local.')}</p>`:''}<div class="card sos-wrap"><button class="sos" id="sos" aria-label="${L('Press and hold for two seconds to alert your coordinator and the safeguarding team','Maintiens deux secondes pour alerter ton coordinateur et l’équipe de protection')}"><svg class="ringp" viewBox="0 0 200 200"><circle class="tr" cx="100" cy="100" r="95"/><circle class="fg" id="sfg" cx="100" cy="100" r="95"/></svg><div><b>SOS</b><small>${L('Hold 2 seconds','Maintiens 2 secondes')}</small></div></button>
   <p class="sub">${L('This sends a real alert to your coordinator and the safeguarding team. If you are in immediate danger, also call the local emergency number.','Cela envoie une vraie alerte à ton coordinateur et à l’équipe de protection. En danger immédiat, appelle aussi le numéro d’urgence local.')}</p>
   ${CONTACTS&&CONTACTS.emergencyNumber?`<a class="cta nv" href="tel:${esc(CONTACTS.emergencyNumber)}">${L('Call emergency number','Appeler le numéro d’urgence')} ${esc(CONTACTS.emergencyNumber)}</a>`:''}</div>
  <div class="sec"><h2>${L('People who can help','Personnes à contacter')}</h2></div><div class="card" style="padding:4px 16px">${contactRows()}</div>
  <div class="sec"><h2>${L('Tell someone a concern','Signaler une inquiétude')}</h2></div>
  <button class="card row between" id="tell" style="width:100%"><span style="font-weight:600;color:var(--head);font-size:14px">${L('Write to your coordinator','Écrire à ta coordinatrice')}</span>${ico('send')}</button>
  <p class="demo">${L('Concerns go to your coordinator and the safeguarding team only.','Les inquiétudes vont seulement à ton coordinateur et à l’équipe de protection.')}</p></div>`;
  const sos=$('#sos'),fg=$('#sfg');let raf=0,t0=0,fired=false;
  const step=()=>{const p=Math.min(1,(performance.now()-t0)/2000);fg.style.strokeDashoffset=597*(1-p);if(p>=1&&!fired){fired=true;sendSOS();return}raf=requestAnimationFrame(step)};
  const start=e=>{e.preventDefault();fired=false;t0=performance.now();sos.classList.add('hold');fg.style.transition='none';raf=requestAnimationFrame(step);vib(10)};
  const stop=()=>{cancelAnimationFrame(raf);sos.classList.remove('hold');fg.style.transition='stroke-dashoffset .35s';fg.style.strokeDashoffset=597};
  sos.addEventListener('pointerdown',start);['pointerup','pointerleave','pointercancel'].forEach(ev=>sos.addEventListener(ev,stop));
  sos.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();sendSOS()}})}
function callButtons(cs,em){return `${cs.filter(c=>c.phone).map(c=>`<a class="cta" style="margin-top:10px" href="tel:${esc(c.phone.replace(/\s/g,''))}">${L('Call','Appeler')} ${esc(c.name)}</a><a class="cta ghost" style="margin-top:8px" href="sms:${esc(c.phone.replace(/\s/g,''))}?body=${encodeURIComponent('SOS: I need help. '+ME.name)}">${L('Send an SMS to','Envoyer un SMS à')} ${esc(first(c.name))}</a>`).join('')}${em?`<a class="cta nv" style="margin-top:10px" href="tel:${esc(em)}">${L('Call emergency number','Appeler le numéro d’urgence')} ${esc(em)}</a>`:''}`}
async function sendSOS(){vib([60,50,60]);sheet(`<h3>${L('Sending your alert…','Envoi de ton alerte…')}</h3><p>${L('Please wait a moment.','Un instant.')}</p>`);
  try{if(!online())throw Object.assign(new Error('offline'),{offline:true});const r=await YB.api('POST','/api/sos',{});const d=r.delivered,ext=d.channels.filter(c=>c.ok).map(c=>c.channel);
    const live=d.online>0,msg=live?L(`Your alert reached ${d.online} staff member${d.online>1?'s':''} who ${d.online>1?'are':'is'} online right now. Stay where you are if it is safe.`,`Ton alerte a atteint ${d.online} membre${d.online>1?'s':''} de l’équipe en ligne. Reste où tu es si c’est sûr.`):ext.length?L('No staff are online at this moment, but we also sent the alert by '+ext.join(' and ')+'.','Personne n’est en ligne en ce moment, mais l’alerte a aussi été envoyée par '+ext.join(' et ')+'.'):L('We could not reach anyone live. Please call your coordinator now.','Nous n’avons joint personne en direct. Appelle ton coordinateur maintenant.');
    sheet(`<h3>${live||ext.length?L('Alert sent','Alerte envoyée'):L('Please call now','Appelle maintenant')}</h3><p>${msg}</p><p class="sub" style="margin-top:8px">${L(`If nobody responds in ${r.escalateMinutes} minutes, the alert is escalated automatically.`,`Sans réponse sous ${r.escalateMinutes} minutes, l’alerte est transmise automatiquement.`)}</p>${callButtons(r.contacts,r.emergencyNumber)}<button class="cta ghost" style="margin-top:12px" id="shClose">${L('Close','Fermer')}</button>`);
    if(S.shareLoc&&navigator.geolocation)navigator.geolocation.getCurrentPosition(p=>YB.api('POST','/api/sos/'+r.id+'/location',{location:{lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy}}).catch(()=>{}),()=>{},{enableHighAccuracy:true,timeout:15000,maximumAge:30000})}
  catch(e){const cs=(CONTACTS&&CONTACTS.contacts)||[];sheet(`<h3>${L('Your alert could not be sent','Ton alerte n’a pas pu être envoyée')}</h3><p>${e.offline?L('You have no internet connection. Call or text now.','Tu n’as pas de connexion internet. Appelle ou envoie un SMS maintenant.'):esc(e.message)}</p>${callButtons(cs,CONTACTS&&CONTACTS.emergencyNumber)}<button class="cta ghost" style="margin-top:12px" id="shClose">${L('Close','Fermer')}</button>`)}}
function tellSheet(){const o=[L('I do not feel safe','Je ne me sens pas en sécurité'),L('Someone is treating me unfairly','On me traite injustement'),L('I am sick or hurt','Je suis malade ou blessé'),L('Something else','Autre chose')];
  sheet(`<h3>${L('What is it about?','De quoi s’agit-il ?')}</h3><div class="tellopts" id="to">${o.map(x=>`<button class="opt" data-o="${esc(x)}">${esc(x)}</button>`).join('')}</div><textarea class="journal" id="tx" style="margin-top:12px;min-height:80px" placeholder="${L('Add details if you want to','Ajoute des détails si tu veux')}"></textarea><button class="cta" id="snd" style="margin-top:12px">${L('Send to my coordinator','Envoyer à ma coordinatrice')}</button>`)}


/* ---------- profile ---------- */
const SW=['orange','navy','sky','green','pink','purple'];
function profileSheet(){const e=ME.emergency||{};
  sheet(`<h3>${L('My profile','Mon profil')}</h3>
  <div class="swatches" id="sw">${SW.map(c=>`<button class="av-btn av-${c}" data-av="${c}" aria-pressed="${(ME.avatar||'orange')===c}" aria-label="${c}">${(ME.avatar||'orange')===c?ico('check'):''}</button>`).join('')}</div>
  <label class="fld">${L('Name','Nom')}<input id="p-name" value="${esc(ME.name)}"></label>
  <label class="fld">${L('Phone or WhatsApp','Téléphone ou WhatsApp')}<input id="p-phone" value="${esc(ME.phone||'')}"></label>
  <label class="fld">${L('About me','À propos de moi')}<textarea id="p-bio" rows="2">${esc(ME.bio||'')}</textarea></label>
  <label class="fld">${L('Interests','Centres d’intérêt')}<input id="p-int" value="${esc(ME.interests||'')}"></label>
  <label class="fld">${L('Emergency contact name','Nom du contact d’urgence')}<input id="p-en" value="${esc(e.name||'')}"></label>
  <label class="fld">${L('Emergency contact phone','Téléphone du contact d’urgence')}<input id="p-ep" value="${esc(e.phone||'')}"></label>
  <label class="chk"><input type="checkbox" id="p-loc" ${S.shareLoc?'checked':''}> ${L('Share my location with staff when I press SOS','Partager ma position avec l’équipe quand j’appuie sur SOS')}</label>
  <p class="sub" style="margin:6px 0 14px">${L('Account','Compte')}: ${esc(ME.email)}</p>
  <button class="cta" id="pf-save">${L('Save','Enregistrer')}</button><button class="cta ghost" style="margin-top:10px" id="pf-pw">${L('Change password','Changer le mot de passe')}</button><button class="cta ghost" style="margin-top:10px" id="pf-out">${L('Log out','Se déconnecter')}</button>`)}
function pwSheet(){sheet(`<h3>${L('Change password','Changer le mot de passe')}</h3><label class="fld">${L('Current password','Mot de passe actuel')}<input type="password" id="pw-c" autocomplete="current-password"></label><label class="fld">${L('New password (10+ characters, letters and numbers)','Nouveau mot de passe (10+ caractères, lettres et chiffres)')}<input type="password" id="pw-n" autocomplete="new-password"></label><p class="sub" id="pw-m"></p><button class="cta" id="pw-go">${L('Update password','Mettre à jour')}</button>`)}


/* ---------- events ---------- */
document.addEventListener('click',async e=>{const t=e.target.closest('[data-ui],[data-ci],[data-jump],[data-course],[data-lesson],[data-phr],[data-local],[data-clip],[data-say],[data-ask],[data-profile],[data-av],[data-arrive],[data-off],#shClose,#tell,#snd,#pf-save,#pf-out,#pf-pw,#pw-go,#to .opt');if(!t)return;
  if(t.dataset.ui){S.ui=t.dataset.ui;save();try{localStorage.setItem('yb-ui',S.ui)}catch(er){};document.documentElement.lang=S.ui;renderAll();YB.api('PATCH','/api/me',{uiLang:S.ui}).catch(()=>{})}
  else if(t.dataset.ci)setCheckin(t.dataset.ci);
  else if(t.dataset.jump){if('closesheet' in t.dataset)closeSheet();go(t.dataset.jump)}
  else if(t.dataset.course){S.course=t.dataset.course;save();renderLearn();YB.api('PATCH','/api/me',{course:S.course}).catch(()=>{})}
  else if(t.dataset.lesson)openLesson(t.dataset.lesson);
  else if(t.dataset.phr){S.phrase=t.dataset.phr;save();renderLearn()}
  else if(t.dataset.local){const x=$('#v-learn .cats [data-local]').parentNode.scrollLeft;S.local=t.dataset.local;save();renderLearn();$('#v-learn .cats [data-local]').parentNode.scrollLeft=x}
  else if(t.dataset.clip)playClip(t.dataset.clip);
  else if(t.dataset.say!==undefined){const p=pairOf(PHR[S.phrase].a[+t.dataset.say],S.course);say(p.t,TL(S.course))}
  else if(t.dataset.ask)ask(t.dataset.ask);
  else if(t.dataset.profile!==undefined)profileSheet();
  else if(t.dataset.av){ME.avatar=t.dataset.av;$$('#sw .av-btn').forEach(b=>{const on=b.dataset.av===ME.avatar;b.setAttribute('aria-pressed',on);b.innerHTML=on?ico('check'):''})}
  else if(t.dataset.arrive!==undefined){try{await YB.api('POST','/api/arrival',{});ME.arrived=true;confetti();toast(L('Thanks. Your coordinator has been told.','Merci. Ton coordinateur a été prévenu.'));renderTrip()}catch(er){toast(er.message)}}
  else if(t.dataset.off){try{await loadLessons();try{const c=navigator.serviceWorker&&navigator.serviceWorker.controller;c&&c.postMessage('refresh')}catch(er){};renderLearn();toast(L('Lessons downloaded for offline use.','Leçons téléchargées pour une utilisation hors ligne.'))}catch(er){toast(L('Could not download. Check your connection.','Téléchargement impossible. Vérifie ta connexion.'))}}
  else if(t.id==='shClose')closeSheet();
  else if(t.id==='tell')tellSheet();
  else if(t.id==='snd'){const sel=$('#to .opt.sel');if(!sel){toast(L('Choose what it is about first.','Choisis d’abord le sujet.'));return}try{await YB.api('POST','/api/concerns',{topic:sel.dataset.o,message:$('#tx').value});closeSheet();toast(L('Sent to your coordinator and the safeguarding team.','Envoyé à ton coordinateur et à l’équipe de protection.'))}catch(er){toast(er.message)}}
  else if(t.id==='pf-save'){const b={name:$('#p-name').value,phone:$('#p-phone').value,bio:$('#p-bio').value,interests:$('#p-int').value,avatar:ME.avatar||'orange',emergency:{name:$('#p-en').value,phone:$('#p-ep').value,relation:(ME.emergency||{}).relation||''}};S.shareLoc=$('#p-loc').checked;save();try{const r=await YB.api('PATCH','/api/me',b);ME=r.user;closeSheet();renderAll();toast(L('Profile saved.','Profil enregistré.'))}catch(er){toast(er.message)}}
  else if(t.id==='pf-out'){try{await YB.api('POST','/api/auth/logout',{})}catch(er){if(er.offline){toast(L('Connect to the internet to log out.','Connecte-toi à internet pour te déconnecter.'));return}}Object.keys(localStorage).filter(k=>k.startsWith('yb-c-')).forEach(k=>localStorage.removeItem(k));location.href='/login/'}
  else if(t.id==='pf-pw')pwSheet();
  else if(t.id==='pw-go'){try{await YB.api('POST','/api/me/password',{current:$('#pw-c').value,next:$('#pw-n').value});closeSheet();toast(L('Password updated.','Mot de passe mis à jour.'))}catch(er){$('#pw-m').textContent=er.message}}
  else if(t.closest('#to')){$$('#to .opt').forEach(x=>x.classList.remove('sel'));t.classList.add('sel')}});
document.addEventListener('input',e=>{if(e.target.id==='jr')saveJournal(e.target.value)});
function renderAll(){renderTabs();renderHome();renderLearn();renderBri();renderTrip();renderHelp()}
function clock(){const d=new Date(),c=$('#clock');if(c)c.textContent=d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}
window.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSheet();if(LS)closePlayer()}});
window.addEventListener('online',()=>{flushQueue();renderHome();renderLearn()});window.addEventListener('offline',()=>{renderHome()});

/* ---------- boot ---------- */
const cacheGet=k=>{try{return JSON.parse(localStorage.getItem('yb-c-'+k)||'null')}catch(e){return null}};
const cacheSet=(k,v)=>{try{localStorage.setItem('yb-c-'+k,JSON.stringify(v))}catch(e){}};
async function tryLoad(key,url){try{const r=await YB.api('GET',url);cacheSet(key,r);return r}catch(e){return cacheGet(key)}}
function bootMsg(h,p){$('#boot').innerHTML=`<img src="/img/icon-white.png" alt="" width="72"><h2>${h}</h2><p>${p}</p>`}
async function boot(){
  try{CFG=await YB.api('GET','/api/me');ME=CFG.user;cacheSet('me',CFG)}
  catch(e){if(e.status===401){location.replace('/login/?next=/app/');return}CFG=cacheGet('me');if(CFG)ME=CFG.user;else{bootMsg('You are offline','Open the app once with internet to sign in. After that, your lessons work offline.');return}}
  if(ME.role!=='student'){location.replace('/portal/');return}
  KEY='yb-app-v2:'+ME.id;const had=!!localStorage.getItem(KEY);loadState();if(!had){S.ui=localStorage.getItem('yb-ui')||ME.uiLang||'en';S.course=ME.course||'fr'}document.documentElement.lang=S.ui;
  try{await loadLessons()}catch(e){bootMsg('Lessons unavailable','Connect to the internet once to download your lessons.');return}
  await loadProgress();
  const [ck,sc,ho,co]=await Promise.all([tryLoad('ci','/api/checkins/today'),tryLoad('sched','/api/schedule'),tryLoad('host','/api/host'),tryLoad('contacts','/api/contacts')]);
  if(ck&&ck.checkin){const k=CR[ck.checkin.status];S.ci={s:k,t:new Date(ck.checkin.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}}else if(online()&&S.ci&&!S.ci.queued){S.ci=null}
  SCHED=(sc&&sc.items)||[];HOST=ho;CONTACTS=co;save();
  renderAll();go(S.tab);clock();setInterval(clock,30000);flushQueue();
  $('#boot').classList.add('gone');setTimeout(()=>$('#boot').remove(),600);
  if(window.EventSource&&online()){try{const es=new EventSource('/api/events');es.addEventListener('sos-ack',ev=>{const d=JSON.parse(ev.data);vib([20,40,20]);sheet(`<h3>${L('Help is responding','L’aide répond')}</h3><p>${esc(d.by)} ${L('has seen your alert and is responding.','a vu ton alerte et répond.')}</p><button class="cta nv" style="margin-top:16px" id="shClose">OK</button>`)})}catch(e){}}
  if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{renderLearn();loadClips()}).catch(loadClips)}else loadClips();
}
boot();
})();
