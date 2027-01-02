'use strict';
// Everyday local phrases for each pilot country: [phrase, language, English meaning, French meaning, checked].
// "checked" stays false until someone who speaks the language has confirmed the phrase.
// Students on the real site only ever see checked phrases; the demo also shows drafts, with a label.
const LOCAL = {
  LR: [
    ['How lay balay?', 'Koloqua', 'How are you?', 'Comment ça va ?', true],
    ['My balay fine', 'Koloqua', 'I am doing all right', 'Je vais bien', true],
    ['Thank you, ya', 'Koloqua', 'Thank you', 'Merci', true],
    ['Please meh', 'Koloqua', 'Please', 'S’il te plaît', true],
  ],
  GH: [
    ['Ɛte sɛn?', 'Twi', 'How are you?', 'Comment ça va ?', true],
    ['Me ho yɛ', 'Twi', 'I am fine', 'Je vais bien', true],
    ['Medaase', 'Twi', 'Thank you', 'Merci', true],
    ['Mepa wo kyɛw', 'Twi', 'Please', 'S’il te plaît', true],
    ['Ɛkɔm de me', 'Twi', 'I am hungry', 'J’ai faim', true],
    ['Aduane no yɛ dɛ', 'Twi', 'The food is good', 'Le repas est bon', true],
    ['Mente aseɛ', 'Twi', 'I don’t understand', 'Je ne comprends pas', true],
    ['Mepa wo kyɛw, boa me', 'Twi', 'Please help me', 'Aide-moi, s’il te plaît', true],
  ],
  SL: [
    ['Kushɛ', 'Krio', 'Hello', 'Bonjour', false],
    ['Aw di bɔdi?', 'Krio', 'How are you?', 'Comment ça va ?', false],
    ['Di bɔdi fayn', 'Krio', 'I am fine', 'Je vais bien', false],
    ['Tɛnki', 'Krio', 'Thank you', 'Merci', false],
  ],
  CI: [
    ['On dit quoi ?', 'Ivorian French', 'How are things?', 'Comment ça va ?', false],
    ['Y a pas drap', 'Nouchi', 'No problem', 'Pas de problème', false],
    ['On est ensemble', 'Ivorian French', 'We are together (a friendly goodbye)', 'Nous sommes unis (un au revoir amical)', false],
  ],
  BJ: [
    ['Kwabɔ', 'Fon', 'Welcome', 'Bienvenue', false],
    ['A fɔn ganji a?', 'Fon', 'Good morning (did you wake up well?)', 'Bonjour (as-tu bien dormi ?)', false],
    ['Bonne arrivée', 'Beninese French', 'Welcome', 'Bienvenue', false],
  ],
};
// Countries with nothing to show are left out, so the section stays hidden until phrases are ready.
function localPhrases({ drafts = false, data = LOCAL } = {}) {
  const out = {};
  for (const [c, rows] of Object.entries(data)) {
    const list = rows.filter((r) => drafts || r[4] === true).map(([text, lang, en, fr, checked]) => ({ text, lang, en, fr, checked: checked === true }));
    if (list.length) out[c] = list;
  }
  return out;
}
module.exports = { LOCAL, localPhrases };
