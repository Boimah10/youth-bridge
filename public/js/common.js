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
  const home = (u) => (u.role === 'student' ? '/app/' : '/portal/');
  window.YB = { api, esc, toast, home };
})();
