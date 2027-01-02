/* Shared helpers for every Youth Bridge page */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function api(method, url, body) {
    let r;
    try { r = await fetch(url, { method, credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-requested-with': 'yb' }, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { const err = new Error('You seem to be offline. Please check your connection.'); err.offline = true; throw err; }
    let j = null; try { j = await r.json(); } catch (e) { /* not json */ }
    if (!r.ok) { const err = new Error((j && j.error) || 'Something went wrong (' + r.status + ').'); err.status = r.status; err.code = j && j.code; err.data = j; throw err; }
    return j;
  }
  function toast(msg, ms = 2800) {
    let t = document.getElementById('yb-toast');
    if (!t) { t = document.createElement('div'); t.id = 'yb-toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms);
  }
  /* Sound: real audio files first, so it works on every phone; the device's own voice is only a fallback. */
  const clips = {}; let player = null, turn = 0;
  const slug = (t) => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const wordSrc = (text, lang) => '/audio/words/' + lang.slice(0, 2) + '/' + slug(text) + '.mp3';
  async function preload(urls) { // a few at a time, to be gentle on slow connections
    const q = [...new Set(urls)].filter((u) => !clips[u]);
    await Promise.all([0, 1, 2].map(async () => { while (q.length) { const u = q.shift(); try { const r = await fetch(u); if (r.ok) clips[u] = URL.createObjectURL(await r.blob()); } catch (e) { /* offline: played from the network later */ } } }));
  }
  function play(src, onFail) {
    const me = ++turn; try { speechSynthesis.cancel(); } catch (e) { /* not supported */ }
    if (!player) player = new Audio();
    player.pause(); player.src = clips[src] || src;
    player.play().catch((e) => { if (me === turn && e.name !== 'AbortError' && onFail) onFail(); });
  }
  function deviceVoice(text, lang) { try { const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.88; speechSynthesis.speak(u); } catch (e) { /* not supported */ } }
  const say = (text, lang) => play(wordSrc(text, lang), () => deviceVoice(text, lang));
  const hush = () => { turn++; if (player) player.pause(); try { speechSynthesis.cancel(); } catch (e) { /* not supported */ } };
  const home = (u) => (u.role === 'student' ? '/app/' : '/portal/');
  window.YB = { api, esc, toast, home, say, play, hush, preload, wordSrc };
})();
