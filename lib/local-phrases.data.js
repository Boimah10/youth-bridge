'use strict';
// Everyday local phrases for each pilot country: [phrase, language, English meaning, French meaning, checked, voice clip (optional)].
// "checked" stays false until someone who speaks the language has confirmed the phrase.
// Voice clips live in public/audio. Only add one when the speaker has agreed to it.
// Students on the real site only ever see checked phrases; the demo also shows drafts, with a label.
const LOCAL = {
  LR: [
    ['How lay balay?', 'Koloqua', 'How are you?', 'Comment ça va ?', true, '/audio/lr/how-are-you.mp3'],
    ['My balay fine', 'Koloqua', 'I am doing all right', 'Je vais bien', true, '/audio/lr/i-am-fine.mp3'],
    ['Thank you, ya', 'Koloqua', 'Thank you', 'Merci', true, '/audio/lr/thank-you.mp3'],
    ['Please meh', 'Koloqua', 'Please', 'S’il te plaît', true, '/audio/lr/please.mp3'],
    ['I hungry o', 'Koloqua', 'I am hungry', 'J’ai faim', true, '/audio/lr/i-am-hungry.mp3'],
    ['Lay food sweet', 'Koloqua', 'The food is sweet (it tastes good)', 'Le repas est délicieux', true, '/audio/lr/food-is-good.mp3'],
    ['I na understand', 'Koloqua', 'I don’t understand', 'Je ne comprends pas', true, '/audio/lr/i-dont-understand.mp3'],
    ['Please help me meh', 'Koloqua', 'Please help me', 'Aide-moi, s’il te plaît', true, '/audio/lr/please-help-me.mp3'],
  ],
  GH: [
    ['Ɛte sɛn?', 'Twi', 'How are you?', 'Comment ça va ?', true, '/audio/gh/how-are-you.mp3'],
    ['Me ho yɛ', 'Twi', 'I am fine', 'Je vais bien', true, '/audio/gh/i-am-fine.mp3'],
    ['Medaase', 'Twi', 'Thank you', 'Merci', true, '/audio/gh/thank-you.mp3'],
    ['Mepa wo kyɛw', 'Twi', 'Please', 'S’il te plaît', true, '/audio/gh/please.mp3'],
    ['Ɛkɔm de me', 'Twi', 'I am hungry', 'J’ai faim', true, '/audio/gh/i-am-hungry.mp3'],
    ['Aduane no yɛ dɛ', 'Twi', 'The food is good', 'Le repas est bon', true, '/audio/gh/food-is-good.mp3'],
    ['Mente aseɛ', 'Twi', 'I don’t understand', 'Je ne comprends pas', true, '/audio/gh/i-dont-understand.mp3'],
    ['Mepa wo kyɛw, boa me', 'Twi', 'Please help me', 'Aide-moi, s’il te plaît', true, '/audio/gh/please-help-me.mp3'],
  ],
  SL: [
    ['Kushɛ / Adu', 'Krio', 'Hello', 'Bonjour', true, '/audio/sl/hello.mp3'],
    ['Aw yu de du?', 'Krio', 'How are you?', 'Comment ça va ?', true, '/audio/sl/how-are-you.mp3'],
    ['A de du fayn', 'Krio', 'I am fine', 'Je vais bien', true, '/audio/sl/i-am-fine.mp3'],
    ['Tɛnki', 'Krio', 'Thank you', 'Merci', true, '/audio/sl/thank-you.mp3'],
    ['Du ya', 'Krio', 'Please', 'S’il te plaît', true, '/audio/sl/please.mp3'],
    ['A wan fɔ it, a angri', 'Krio', 'I want to eat, I am hungry', 'Je veux manger, j’ai faim', true, '/audio/sl/i-am-hungry.mp3'],
    ['Di fud de swit o', 'Krio', 'The food is good', 'Le repas est bon', true, '/audio/sl/food-is-good.mp3'],
    ['A nɔ sabi', 'Krio', 'I don’t understand', 'Je ne comprends pas', true, '/audio/sl/i-dont-understand.mp3'],
    ['Du ya, na fɔ ɛp mi', 'Krio', 'Please help me', 'Aide-moi, s’il te plaît', true, '/audio/sl/please-help-me.mp3'],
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
    const list = rows.filter((r) => drafts || r[4] === true).map(([text, lang, en, fr, checked, audio]) => ({ text, lang, en, fr, checked: checked === true, ...(audio ? { audio } : {}) }));
    if (list.length) out[c] = list;
  }
  return out;
}
module.exports = { LOCAL, localPhrases };
