// גלריית תוצרי התרגילים 1-5. כתובות: /api/gallery?ex=N (רשימה, העלאה, מחיקה) ו-/api/gallery/img/<id>/<full|thumb>?ex=N
import { getStore } from '@netlify/blobs';
import { listItems, getImage, upload, putChunk, deleteOwn, deleteAdmin, reviewAdmin, listAdmin } from '../lib/gallery-core.mjs';

const EXERCISES = 6; // 1-5: תרגילים · 6: גלריית כיתה זמנית (liveClass ב-exercises.json)
const MAX_REQUEST = 5500000; // מגבלת פונקציה סינכרונית של Netlify: 6MB לבקשה
const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: jsonHeaders });

// כל תרגיל שומר בנפרד: אותו אחסון, מפתחות עם קידומת ex1/, ex2/ ...
function scoped(store, prefix) {
  return {
    get: (k, o) => store.get(prefix + k, o),
    getWithMetadata: (k, o) => store.getWithMetadata(prefix + k, o),
    set: (k, d, o) => store.set(prefix + k, d, o),
    setJSON: (k, d, o) => store.setJSON(prefix + k, d, o),
    delete: (k) => store.delete(prefix + k),
  };
}
// מועד ההגשה של כל תרגיל נקרא מ-data/exercises.json של האתר עצמו (מקור אחד לאמת), עם מטמון קצר
let dlCache = { at: 0, map: null, locked: {}, slots: {}, hide: {} };
async function deadlineOf(origin, ex) {
  if (!dlCache.map || Date.now() - dlCache.at > 60000) {
    try {
      const r = await fetch(origin + '/data/exercises.json', { cache: 'no-store' });
      const j = await r.json();
      const map = {}, locked = {}, slots = {}, hide = {};
      for (const it of j.items || []) { const t = it.deadline ? Date.parse(it.deadline) : NaN; if (!Number.isNaN(t)) map[it.n] = t; if (it.upload === false) locked[it.n] = true; if (Array.isArray(it.slots) && it.slots.length) slots[it.n] = it.slots.map((x) => x.id); if (Array.isArray(it.hideNames) && it.hideNames.length) hide[it.n] = it.hideNames; }
      dlCache = { at: Date.now(), map, locked, slots, hide };
    } catch (e) { /* נכשלה הקריאה: משתמשים במטמון האחרון, ואם אין, ההעלאה נשארת פתוחה */ }
  }
  return (dlCache.map && dlCache.map[ex]) || null;
}
const exOf = (v) => { const n = Number(v == null || v === '' ? 1 : v); return Number.isInteger(n) && n >= 1 && n <= EXERCISES ? n : null; };

export default async (req) => {
  const env = { CLASS_CODE: process.env.CLASS_CODE || '', ADMIN_KEY: process.env.ADMIN_KEY || '' };
  const base = getStore({ name: 'exercise-gallery', consistency: 'strong' });
  const token = req.headers.get('x-token') || '';
  const url = new URL(req.url);
  const parts = url.pathname.split('/').filter(Boolean); // ['api','gallery', ...]

  try {
    if (req.method === 'GET') {
      const ex = exOf(url.searchParams.get('ex'));
      if (!ex) return reply(400, { error: 'exercise' });
      const store = scoped(base, 'ex' + ex + '/');
      if (parts[2] === 'img') {
        const r = await getImage(store, parts[3], parts[4]);
        if (r.status !== 200) return reply(r.status, r.body);
        const isPdf = r.contentType === 'application/pdf';
        return new Response(r.body, {
          status: 200,
          headers: {
            'Content-Type': r.contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff',
            'Content-Disposition': isPdf ? 'inline; filename="exercise.pdf"' : 'inline',
          },
        });
      }
      await deadlineOf(url.origin, ex); // מרענן את ההגדרות (למשל hideNames)
      const r = await listItems(store, token, (dlCache.hide || {})[ex] || null);
      return reply(r.status, r.body);
    }

    if (req.method === 'POST') {
      if (Number(req.headers.get('content-length') || 0) > MAX_REQUEST) return reply(413, { error: 'size' });
      const type = req.headers.get('content-type') || '';

      if (type.includes('multipart/form-data')) {
        const fd = await req.formData();
        const ex = exOf(fd.get('ex'));
        if (!ex) return reply(400, { error: 'exercise' });
        const deadline = await deadlineOf(url.origin, ex);
        const scope = scoped(base, 'ex' + ex + '/');
        if (fd.get('action') === 'chunk') { // קטע של קובץ PDF גדול
          const part = fd.get('data');
          if (!part || typeof part === 'string') return reply(400, { error: 'chunk' });
          const r = await putChunk(scope, {
            token, deadline, locked: !!dlCache.locked[ex], code: fd.get('code'),
            uid: fd.get('uid'), idx: fd.get('idx'), data: new Uint8Array(await part.arrayBuffer()),
          }, env);
          return reply(r.status, r.body);
        }
        const full = fd.get('full'), thumb = fd.get('thumb'), pdf = fd.get('pdf');
        if (!full || !thumb || typeof full === 'string' || typeof thumb === 'string') return reply(400, { error: 'type' });
        const r = await upload(scoped(base, 'ex' + ex + '/'), {
          token,
          deadline,
          slots: dlCache.slots[ex] || null, slot: fd.get('slot'), pdfUid: fd.get('pdfUid'), pdfParts: fd.get('pdfParts'),
          locked: !!dlCache.locked[ex], // תרגיל שעוד לא נפתח להעלאה ("upload": false ב-exercises.json)
          name: fd.get('name'), caption: fd.get('caption'), w: fd.get('w'), h: fd.get('h'), code: fd.get('code'),
          full: new Uint8Array(await full.arrayBuffer()), thumb: new Uint8Array(await thumb.arrayBuffer()),
          pdf: pdf && typeof pdf !== 'string' ? new Uint8Array(await pdf.arrayBuffer()) : null,
        }, env);
        return reply(r.status, r.body);
      }

      if (type.includes('application/json')) {
        const text = await req.text();
        if (text.length > 2000) return reply(413, { error: 'size' });
        const b = JSON.parse(text);
        const ex = exOf(b.ex);
        if (!ex) return reply(400, { error: 'exercise' });
        const store = scoped(base, 'ex' + ex + '/');
        if (b.action === 'delete') { const r = await deleteOwn(store, b.id, token); return reply(r.status, r.body); }
        if (b.action === 'admin-delete') { const r = await deleteAdmin(store, b.id, b.adminKey, env); return reply(r.status, r.body); }
        if (b.action === 'admin-list') { const r = await listAdmin(store, b.adminKey, env); return reply(r.status, r.body); }
        if (b.action === 'admin-review') { const r = await reviewAdmin(store, b.id, b.status == null ? '' : String(b.status), b.adminKey, env); return reply(r.status, r.body); }
        return reply(400, { error: 'action' });
      }
      return reply(415, { error: 'content-type' });
    }
    return reply(405, { error: 'method' });
  } catch (e) {
    return reply(500, { error: 'server' });
  }
};

export const config = { path: ['/api/gallery', '/api/gallery/*'] };
