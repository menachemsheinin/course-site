// סקר אנונימי: לוגיקה ללא תלות ב-Netlify. מקבלת store עם get / setJSON / list.
// מפתח לכל תשובה: r/<hash(token + pollId)>. ה-hash לא מקושר לשם ולא לאותו טוקן בגלריה.
// כל דפדפן (טוקן) שולח תשובה אחת, ואפשר לעדכן אותה עד סגירת הסקר.

const TOKEN_RE = /^[A-Za-z0-9_-]{16,80}$/;
const json = (status, body) => ({ status, body });

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const keyOf = async (poll, token) => 'r/' + (await sha256(token + ':' + poll.id)).slice(0, 32);
const isOpen = (poll, now) => !poll.deadline || now < Date.parse(poll.deadline);
const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, ' ').trim().slice(0, max);

// מחזיר תשובות מנוקות לפי שאלות הסקר, או null אם משהו חסר/לא תקין
export function validate(poll, answers) {
  if (!answers || typeof answers !== 'object') return null;
  const out = {};
  for (const q of poll.questions || []) {
    const v = answers[q.id];
    if (q.type === 'choice') {
      if (!(q.options || []).some((o) => o.id === v)) return null;
      out[q.id] = v;
    } else if (q.type === 'scale') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 5) return null;
      out[q.id] = n;
    } else if (q.type === 'text') {
      const t = clean(v, 1000);
      if (!t && !q.optional) return null;
      out[q.id] = t;
    }
  }
  return out;
}

// כיוון הסקאלה: poll.scaleVersion (ברירת מחדל 1). תשובה שנשמרה בגרסה אחרת (שדה v, ברירת מחדל 1) מתהפכת (1<->5) בעת הקריאה,
// כדי שתשובות שנשלחו לפני החלפת כיוון הסקאלה יתיישרו עם החדשות בלי פעולה ידנית.
const curVersion = (poll) => Number(poll.scaleVersion) || 1;
function normalized(poll, rec) {
  if (!rec || !rec.answers) return null;
  if ((Number(rec.v) || 1) === curVersion(poll)) return rec.answers;
  const out = { ...rec.answers };
  for (const q of poll.questions || []) if (q.type === 'scale' && Number.isInteger(out[q.id])) out[q.id] = 6 - out[q.id];
  return out;
}

export async function status(store, poll, token, now = Date.now()) {
  const open = isOpen(poll, now);
  const hasToken = token && TOKEN_RE.test(token);
  const mine = hasToken ? await store.get(await keyOf(poll, token), { type: 'json' }) : null;
  return json(200, { open, deadline: poll.deadline || null, answered: !!mine, answers: normalized(poll, mine) });
}

export async function submit(store, poll, token, answers, ver, now = Date.now()) {
  if (!isOpen(poll, now)) return json(403, { error: 'closed' });
  if (!token || !TOKEN_RE.test(token)) return json(400, { error: 'token' });
  const clean_ = validate(poll, answers);
  if (!clean_) return json(400, { error: 'answers' });
  await store.setJSON(await keyOf(poll, token), { answers: clean_, v: Number(ver) || 1 });
  return json(200, { ok: true });
}

// תוצאות למרצה: רק התשובות, בלי מזהים ובלי זמנים
export async function results(store, poll, adminKey, env = {}) {
  if (!env.ADMIN_KEY || !sameSecret(String(adminKey || ''), env.ADMIN_KEY)) return json(403, { error: 'admin' });
  const l = await store.list({ prefix: 'r/' });
  const rows = [];
  for (const b of l.blobs || []) {
    const r = await store.get(b.key, { type: 'json' });
    const a = normalized(poll, r);
    if (a) rows.push(a);
  }
  return json(200, { count: rows.length, responses: rows });
}
