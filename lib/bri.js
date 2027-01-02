'use strict';
// Bri: the multilingual (English/French) assistant.
// Uses the Anthropic API when ANTHROPIC_API_KEY is set; otherwise falls back to a small offline helper.
const UNITS = require('./lessons.data');
const PHRASES = UNITS.flatMap((u) => u.lessons.flatMap((l) => l.items));

const RISK = /(unsafe|not safe|hurt(s|ing)? me\b|(hurt|harm|cut|kill)(t?ing)? my ?self|end(ing)? my life|end it all|(don.?t|do not) want to (live|be alive)|no reason to live|wish i (was|were) dead|(punch|kick|slap|forc)(p?ed|p?ing|e|es|s)? me\b|hits? me|beat(s|ing)? me|abus|touch(es|ed)? me|rape|assault|threat|scared of|afraid of|want to die|kill myself|suicid|self.?harm|emergency|danger|help me|au secours|pas en s[ée]curit[ée]|me frappe|me touche|viol|menace|j['’]ai peur|(me|m['’]a|m['’]ont) (faire|fait|font) (du )?mal|envie de mourir|en finir avec la vie|mettre fin à mes jours|me tuer|me couper|(ne )?veux plus vivre|me force|m['’]a (frapp|touch|forc)|je veux mourir|me suicider|danger)/i;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';
const hasKey = () => !!process.env.ANTHROPIC_API_KEY;

function systemPrompt(ctx, pub) {
  if (pub) return `You are Bri, the friendly assistant on the Youth Bridge website. Youth Bridge is a secondary school exchange and integration program for West Africa.
FACTS: The program is starting with a pilot in five countries and plans to expand to other West African countries. In the pilot, students aged 15 to 20 from Liberia, Ghana, Sierra Leone, Côte d'Ivoire and Benin join reciprocal exchanges between English-speaking and French-speaking countries: about 12 weeks online preparation, then 8 weeks living with a vetted host family and studying in a partner school. Goal: erase cultural misconceptions, foster regional integration, promote academic exchange and support bilingualism. Safeguarding: Code of Conduct, vetted host families, parent consent for under-18s, under-18s never share rooms with adult students, escorted travel, local NGO partners, incident response. The Youth Bridge app has daily check-ins, an SOS button, language lessons (English and French, downloadable for offline use) and this assistant. Offices: Monrovia (main), Accra and Abidjan.
RULES: Use only these facts; if you do not know, say so and suggest contacting the team. Reply in the visitor's language (English or French). Keep answers under 80 words. Never invent contact details, dates, prices or promises.`;
  return `You are Bri, the friendly helper inside the Youth Bridge student app. Youth Bridge runs school exchanges between English-speaking and French-speaking West African countries (the pilot covers Liberia, Ghana, Sierra Leone, Côte d'Ivoire and Benin, with plans to expand to other West African countries).
The student: first name ${ctx.name || 'the student'}, from ${ctx.country || 'West Africa'}, currently in ${ctx.hostCountry || 'the host country'}, ${ctx.week ? 'week ' + ctx.week + ' of 8' : 'on the program'}, learning ${ctx.course === 'en' ? 'English' : 'French'}. App language: ${ctx.ui === 'fr' ? 'French' : 'English'}.
You help with: (1) translating and explaining words between English and French, gently correcting short sentences, and running short practice conversations; (2) questions about the exchange and settling in; (3) culture and everyday life.
Rules: Reply in the language the student writes in, unless they ask for practice in the language they are learning. Keep replies under 70 words, in simple, warm words. In practice mode, ask one short question at a time and give one gentle correction. Never ask for full names, addresses, phone numbers, passwords or other personal data. Do not give medical or legal advice. Never roleplay romantic or adult situations. If the student says they feel unsafe, are hurt, are being mistreated, or it is an emergency, reply calmly in 2 short sentences: press and hold the red Help (SOS) button, and tell a trusted adult or the coordinator now; if in danger use the local emergency number. Do not ask for details. You are a computer program, not a person, and you do not replace the coordinator or the safeguarding team.`;
}

function clean(messages) {
  const out = [];
  for (const m of (messages || []).slice(-10)) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') continue;
    const content = m.content.slice(0, 1500).trim(); if (!content) continue;
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += '\n' + content; else out.push({ role: m.role, content });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

// Answers for website visitors when no AI key is set.
const FAQ = [
  [/\bgoals?\b|objecti|\baims?\b|\bbuts?\b/i, 'Youth Bridge has four goals: cultural diplomacy, regional youth identity, academic collaboration and linguistic exchange. The Goals section explains how we work on each one.', 'Youth Bridge a quatre objectifs : la diplomatie culturelle, l’identité régionale des jeunes, la collaboration académique et l’échange linguistique. La section Objectifs explique comment nous y travaillons.'],
  [/safe|protect|s[ée]curit|prot[ée]g/i, 'Host families are vetted and trained, parents give consent for under-18s, and under-18s never share rooms with adult students. Travel is escorted, and the app has daily check-ins and an SOS button that alerts staff.', 'Les familles d’accueil sont vérifiées et formées, les parents donnent leur accord pour les moins de 18 ans, et ceux-ci ne partagent jamais une chambre avec des élèves adultes. Les voyages sont accompagnés, et l’application propose un point quotidien et un bouton SOS qui alerte l’équipe.'],
  [/partner|help|support|sponsor|donat|fund|aider|soutenir|parten|don\b/i, 'Schools, NGOs, ministries, funders and sponsors are all welcome. Open the Partners section, choose a way to help and send the form. The team will reply by email.', 'Écoles, ONG, ministères, bailleurs et sponsors sont les bienvenus. Ouvrez la section Partenaires, choisissez comment aider et envoyez le formulaire. L’équipe répondra par e-mail.'],
  [/regist|sign ?up|apply|join|inscri|rejoindre|postuler/i, 'Students aged 15 to 20 and host families can sign up with the Register button at the top. A coordinator checks every account before it opens.', 'Les élèves de 15 à 20 ans et les familles d’accueil peuvent s’inscrire avec le bouton S’inscrire en haut. Un coordinateur vérifie chaque compte avant son ouverture.'],
  [/countr|where|pays|\bo[ùu]\b/i, 'Our pilot connects Liberia, Ghana, Sierra Leone, Côte d’Ivoire and Benin. We plan to expand to other West African countries.', 'Notre projet pilote relie le Liberia, le Ghana, la Sierra Leone, la Côte d’Ivoire et le Bénin. Nous prévoyons de nous étendre à d’autres pays d’Afrique de l’Ouest.'],
  [/how|work|what|program|comment|marche|quoi|c.est/i, 'Students aged 15 to 20 prepare online for about 12 weeks, then spend 8 weeks living with a host family and studying in a partner school in a neighbouring country. Afterwards they share what they learned at home.', 'Les élèves de 15 à 20 ans se préparent en ligne pendant environ 12 semaines, puis passent 8 semaines en famille d’accueil et dans une école partenaire d’un pays voisin. Ensuite, ils partagent leur expérience chez eux.'],
];
function offline(text, ui, pub) {
  const fr = ui === 'fr', s = String(text || '').toLowerCase();
  // the public website has no SOS button, so visitors are pointed to people instead
  if (RISK.test(s) && pub) return fr ? 'Je suis content que tu me le dises. Tu n’es pas seul. Parle tout de suite à un adulte de confiance. Si toi ou quelqu’un d’autre êtes en danger, appelle maintenant le numéro d’urgence local.'
    : 'I’m glad you told me. You are not alone. Please talk to a trusted adult right now. If you or someone else is in danger, call your local emergency number now.';
  if (RISK.test(s)) return fr ? 'Je suis content que tu me le dises. Appuie longuement sur le bouton rouge Aide (SOS) maintenant et préviens un adulte de confiance ou ton coordinateur. Si tu es en danger, appelle le numéro d’urgence local.'
    : 'I’m glad you told me. Please press and hold the red Help (SOS) button now and tell a trusted adult or your coordinator. If you are in danger, use the local emergency number.';
  // whole words only, so "hi" is not found inside "which"; the longest phrase wins
  const norm = (x) => ` ${x.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim()} `;
  const q = norm(s); let hit = null, best = '';
  for (const it of PHRASES) for (const side of [norm(it[0]), norm(it[1])]) if (side.trim() && q.includes(side) && side.length > best.length) { hit = it; best = side; }
  const phrase = hit && `${hit[0]} = ${hit[1]}`;
  if (phrase && (!pub || q === best || /\b(say|mean|means|translate|translation|dire|dit|traduire|traduction|signifie)\b/.test(q))) return phrase;
  if (pub) { const f = FAQ.find((x) => x[0].test(s)); if (f) return fr ? f[2] : f[1]; if (phrase) return phrase; return fr ? 'Je ne connais pas la réponse. Écrivez à l’équipe avec le formulaire de la section Partenaires.' : 'I don’t know the answer to that. Please ask the team with the form in the Partners section.'; }
  return fr ? 'Je suis en mode hors ligne : je ne peux pas répondre aux questions libres pour le moment. Tu peux écrire un mot ou une phrase de tes leçons pour voir sa traduction, ou ouvrir l’onglet Apprendre.'
    : 'I am in offline mode, so I can’t answer open questions right now. Type a word or phrase from your lessons to see its translation, or open the Learn tab.';
}

async function chat({ messages, ctx = {}, pub = false, ui = 'en' }) {
  const msgs = clean(messages);
  if (!msgs.length) return { text: '', mode: 'none', risk: false };
  const last = msgs[msgs.length - 1].content;
  const risk = RISK.test(last);
  if (!hasKey()) return { text: offline(last, ui, pub), mode: 'offline', risk };
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 25000);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 400, system: systemPrompt(ctx, pub), messages: msgs }),
    });
    clearTimeout(to);
    if (!r.ok) { const e = await r.text(); console.error('[bri] API error', r.status, e.slice(0, 200)); throw new Error('api ' + r.status); }
    const j = await r.json();
    const text = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    if (!text) throw new Error('empty');
    return { text, mode: 'ai', risk };
  } catch (e) {
    console.error('[bri] falling back to offline:', e.message);
    return { text: offline(last, ui, pub), mode: 'offline', risk };
  }
}
module.exports = { chat, hasKey, RISK };
