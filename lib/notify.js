'use strict';
// Notification channels for SOS and urgent alerts.
//  1. Live push to staff dashboards (Server-Sent Events) - always on, handled by server.js
//  2. Webhook (SOS_WEBHOOK_URL)  - e.g. Slack, Microsoft Teams, Zapier, or your own service
//  3. SMS via Twilio              - set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
// Channels 2 and 3 only run when configured. Results are returned so the app can show the truth.
async function webhook(payload) {
  const url = process.env.SOS_WEBHOOK_URL; if (!url) return null;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: payload.text, ...payload }), signal: AbortSignal.timeout(8000) });
    return { channel: 'webhook', ok: r.ok };
  } catch (e) { return { channel: 'webhook', ok: false, error: e.message }; }
}
async function sms(text, phones) {
  const sid = process.env.TWILIO_ACCOUNT_SID, tok = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_FROM;
  if (!sid || !tok || !from) return null;
  const out = [];
  for (const to of [...new Set(phones.filter(Boolean))]) {
    try {
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(sid + ':' + tok).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ To: to, From: from, Body: text }), signal: AbortSignal.timeout(8000),
      });
      out.push(r.ok);
    } catch (e) { out.push(false); }
  }
  return { channel: 'sms', ok: out.length > 0 && out.every(Boolean), sent: out.filter(Boolean).length, tried: out.length };
}
async function alertStaff({ text, data, phones = [] }) {
  const results = (await Promise.all([webhook({ text, ...data }), sms(text, phones)])).filter(Boolean);
  console.log('[ALERT]', text, results.length ? JSON.stringify(results) : '(no external channel configured)');
  return results;
}
module.exports = { alertStaff };
