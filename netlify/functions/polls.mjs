// סקר אנונימי. כתובות: GET /api/polls?id=<pollId> (מצב + התשובה שלי), POST /api/polls (submit | admin-results)
import { getStore } from '@netlify/blobs';
import { status, submit, results } from '../lib/polls-core.mjs';

const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const reply = (code, body) => new Response(JSON.stringify(body), { status: code, headers: jsonHeaders });

// הגדרת הסקר נקראת מ-data/polls.json של האתר עצמו (מקור אחד לאמת), עם מטמון קצר
let cache = { at: 0, polls: null };
async function pollOf(origin, id) {
  if (!cache.polls || Date.now() - cache.at > 30000) {
    try {
      const r = await fetch(origin + '/data/polls.json', { cache: 'no-store' });
      cache = { at: Date.now(), polls: (await r.json()).items || [] };
    } catch (e) { /* משתמשים במטמון האחרון */ }
  }
  return (cache.polls || []).find((p) => p.id === id) || null;
}

export default async (req) => {
  const env = { ADMIN_KEY: process.env.ADMIN_KEY || '' };
  const store = getStore({ name: 'course-polls', consistency: 'strong' });
  const token = req.headers.get('x-token') || '';
  const url = new URL(req.url);
  try {
    if (req.method === 'GET') {
      const poll = await pollOf(url.origin, url.searchParams.get('id') || '');
      if (!poll) return reply(404, { error: 'poll' });
      const r = await status(store, poll, token);
      return reply(r.status, r.body);
    }
    if (req.method === 'POST') {
      const text = await req.text();
      if (text.length > 20000) return reply(413, { error: 'size' });
      const b = JSON.parse(text);
      const poll = await pollOf(url.origin, String(b.id || ''));
      if (!poll) return reply(404, { error: 'poll' });
      if (b.action === 'submit') { const r = await submit(store, poll, token, b.answers, b.v); return reply(r.status, r.body); }
      if (b.action === 'admin-results') { const r = await results(store, poll, b.adminKey, env); return reply(r.status, r.body); }
      return reply(400, { error: 'action' });
    }
    return reply(405, { error: 'method' });
  } catch (e) {
    return reply(500, { error: 'server' });
  }
};

export const config = { path: '/api/polls' };
