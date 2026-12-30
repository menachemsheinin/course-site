(function () {
  'use strict';

  const FILES = ['course', 'sessions', 'presentations', 'tools', 'exercises', 'materials', 'autocad', 'checklist', 'polls'];
  const D = {};
  const app = document.getElementById('app');
  const top = document.getElementById('top');

  // שני הקורסים שמאחורי הכותרת ״כלים דיגיטליים א׳״. לכל אחד אתר-משנה משלו.
  const KEYS = ['bg', 'app'];
  const LABEL = { bg: 'רקע', app: 'יישום' };
  const LETTER = { bg: 'א׳', app: 'ב׳' };
  const TABS = {
    bg: [['', 'סילבוס'], ['schedule', 'מפגשים'], ['presentations', 'פרזנטציות']],
    app: [['', 'סילבוס'], ['schedule', 'מפגשים'], ['exercises', 'תרגילים'], ['tools', 'כלים'], ['materials', 'חומרי למידה']],
  };
  // כתובות ישנות
  const LEGACY = {
    background: '#/bg', practice: '#/app', presentations: '#/bg/presentations',
    exercises: '#/app/exercises', schedule: '#/', tools: '#/app/tools',
  };

  // טקסט עברי עם קטעים לטיניים (פקודות, קיצורים, מספרים):
  // כל פריט לטיני (גם רב-מילים, כמו Object Snap Settings) נעטף כיחידה משמאל לימין.
  // רשימה של פריטים מופרדים בפסיק או ב-"/" (למשל "Z, Enter, E") נשארת בשורה אחת ונקראת בסדר עברי:
  // הפריט הראשון הכי קרוב לטקסט שלפניו. ראו .ltr ו-.ltr-list ב-CSS.
  const ITEM = "[A-Za-z0-9]+°?(?:(?: ?[+:'-] ?| )[A-Za-z0-9]+°?)*";
  const LATIN_LIST = new RegExp(ITEM + '(?:(?: ?, ?| ?/ ?)' + ITEM + ')*', 'g');
  function bidiNodes(str) {
    if (!/[֐-׿]/.test(str) || !/[A-Za-z]/.test(str)) return [document.createTextNode(str)];
    const out = [];
    let last = 0;
    const item = (t) => { const sp = document.createElement('span'); sp.className = 'ltr'; sp.textContent = t; return sp; };
    for (const m of str.matchAll(LATIN_LIST)) {
      if (m.index > last) out.push(document.createTextNode(str.slice(last, m.index)));
      const parts = m[0].split(/( ?, ?| ?\/ ?)/);
      if (parts.length === 1) out.push(item(parts[0]));
      else {
        const wrap = document.createElement('span');
        wrap.className = 'ltr-list';
        parts.forEach((t, n) => wrap.append(n % 2 ? document.createTextNode(t) : item(t)));
        out.push(wrap);
      }
      last = m.index + m[0].length;
    }
    if (last < str.length) out.push(document.createTextNode(str.slice(last)));
    return out;
  }

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      if (kid.nodeType) el.append(kid); else el.append(...bidiNodes(String(kid)));
    }
    return el;
  }
  const link = (text, url) =>
    h('a', { href: url, target: url.startsWith('#') ? null : '_blank', rel: url.startsWith('#') ? null : 'noopener' }, text);

  const toDay = (iso) => new Date(iso + 'T00:00:00');
  const fmt = (iso) =>
    toDay(iso).toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  // תחילת "היום הפעיל": אחרי 13:00 (סיום השיעור) נחשב כאילו כבר מחר
  function cutoff() { const t = today(); if (new Date().getHours() >= 13) t.setDate(t.getDate() + 1); return t; }

  // המפגש הבא של קורס מסוים
  function nextFor(k) {
    // המפגש של היום נחשב "הבא" עד סיום השיעור (13:00), ואז עוברים למפגש שאחריו
    const t = cutoff();
    return D.sessions.sessions.find((s) => s.kind !== 'noclass' && s[k] && toDay(s.date) >= t) || null;
  }

  const exLabel = (a) => 'תרגיל ' + a.exercise + (a.exNote ? ' (' + a.exNote + ')' : '');

  /* ---------- כותרת ---------- */

  // הלוגו: צבע הטקסט של הכותרת (לבן על כהה/צבעוני), מצויר כווקטור
  const LOGO_SVG = '<svg viewBox="73 73 301 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="currentColor" d="M73 73 H152 L374 373 H296 Z M286 73 H374 V190 Z"/></svg>';
  function logo() {
    const el = h('span', { class: 'logo', 'aria-hidden': 'true' });
    el.innerHTML = LOGO_SVG;
    return el;
  }

  function header(k, page) {
    const bar = h('div', { class: 'bar' },
      h('a', { class: 'brand', href: '#/' }, logo(), D.course.title),
      k ? h('a', { class: 'all', href: '#/' }, 'כל הקורסים') : null
    );
    const kids = [bar];
    if (k) {
      kids.push(
        h('div', { class: 'ctitle' },
          h('span', { class: 'letter' }, 'קורס ' + LETTER[k]),
          h('span', { class: 'name' }, LABEL[k])
        ),
        h('nav', { class: 'tabs', 'aria-label': 'ניווט בקורס' },
          TABS[k].map(([p, label]) => h('a', { href: '#/' + k + (p ? '/' + p : ''), class: p === page ? 'on' : '' }, label))
        )
      );
    }
    top.replaceChildren(h('div', { class: 'wrap' }, kids));
  }

  /* ---------- מועדי הגשה וטיימר ---------- */

  const TIMER_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';
  const deadlineOf = (item) => (item && item.deadline ? new Date(item.deadline) : null);
  const pad2 = (x) => String(x).padStart(2, '0');
  function leftText(ms) {
    if (ms <= 0) return 'ההגשה נסגרה';
    const t = Math.floor(ms / 1000), d = Math.floor(t / 86400);
    const clock = pad2(Math.floor((t % 86400) / 3600)) + ':' + pad2(Math.floor((t % 3600) / 60)) + ':' + pad2(t % 60);
    return (d ? (d === 1 ? 'יום ' : d + ' ימים ') : '') + clock;
  }
  // אלמנט טיימר: מתעדכן כל שנייה על ידי tick()
  function countdown(date) {
    const el = h('span', { class: 'cd', dir: 'rtl' });
    el.dataset.dl = date.toISOString();
    return el;
  }
  function tick() {
    const now = Date.now();
    document.querySelectorAll('.cd[data-dl]').forEach((el) => {
      const ms = new Date(el.dataset.dl).getTime() - now;
      el.textContent = leftText(ms);
      el.classList.toggle('urgent', ms > 0 && ms < 86400000);
      el.classList.toggle('closed', ms <= 0);
    });
  }
  let tickTimer = null;
  function startTick() {
    clearInterval(tickTimer); tickTimer = null;
    if (!document.querySelector('.cd[data-dl]')) return;
    tick();
    tickTimer = setInterval(tick, 1000);
  }
  const fmtDeadline = (d) => d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Jerusalem' })
    + ' בשעה ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jerusalem' });
  // שעת העלאה: "2.11, 14:32" בשעון ישראל
  const fmtUpload = (ts) => new Date(ts).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jerusalem' });
  // מועד ההגשה הקרוב ביותר שעוד לא עבר: { n, date } או null
  function nextDeadline() {
    const now = Date.now();
    return ((D.exercises || {}).items || [])
      .filter((i) => !i.liveClass && !i.final)
      .map((i) => ({ n: i.n, date: deadlineOf(i) }))
      .filter((x) => x.date && x.date.getTime() > now)
      .sort((a, b) => a.date - b.date)[0] || null;
  }

  // הודעת הגשה בולטת (קורס רקע): הכותרת, מועד ההגשה ושעון. מוגדרת ב-course.json תחת courses.bg.submit
  function submitBox() {
    const s = (((D.course || {}).courses || {}).bg || {}).submit;
    if (!s || !s.deadline) return null;
    const dl = new Date(s.deadline);
    const ico = h('span', { class: 'cd-ico' });
    ico.innerHTML = TIMER_ICON;
    return h('div', { class: 'dl-box submit-box' }, ico,
      h('span', { class: 'dl-txt' }, h('b', {}, s.title + ': '), s.text + ' ', s.via ? h('b', { class: 'submit-via' }, s.via) : null, s.via ? ' ' : null, 'עד ', h('b', {}, fmtDeadline(dl))),
      h('span', { class: 'dl-left' }, 'נותר: ', countdown(dl)));
  }

  /* ---------- דף הבית ---------- */

  // שרטוטי הרקע של דף הפתיחה: כל מחרוזת היא קו אחד שמצטייר בהדרגה
  const DRAW = {
    // רקע: חזית קלאסית, סימטרית סביב x=200
    bg: [
      'M10 240 H390',
      'M50 230 H350',
      'M62 220 H338',
      'M72 210 H328',
      'M68 205 H92 M72 205 V108 M88 205 V108',
      'M128 205 H152 M132 205 V108 M148 205 V108',
      'M188 205 H212 M192 205 V108 M208 205 V108',
      'M248 205 H272 M252 205 V108 M268 205 V108',
      'M308 205 H332 M312 205 V108 M328 205 V108',
      'M67 108 H93 M127 108 H153 M187 108 H213 M247 108 H273 M307 108 H333',
      'M60 100 H340 V82 H60 Z',
      'M60 91 H340',
      'M50 82 H350 L200 22 Z',
      'M70 78 H330 L200 26 Z',
      'M200 46 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0',
    ],
    // יישום: נפחים מודרניים, חלונות ומידה
    app: [
      'M10 240 H390',
      'M60 240 V120 H220 V240',
      'M220 240 V165 H345 V240',
      'M30 112 H250 V120 H30 Z',
      'M95 150 H185 V205 H95 Z',
      'M140 150 V205 M95 178 H185',
      'M255 190 H320 V240 M255 190 V240',
      'M330 95 m-30 0 a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0',
      'M60 258 H220 M60 252 V264 M220 252 V264',
      'M345 258 H220 M345 252 V264',
    ],
  };
  function drawing(k) {
    const el = h('span', { class: 'sketch', 'aria-hidden': 'true' });
    el.innerHTML = '<svg viewBox="0 0 400 270" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
      + DRAW[k].map((d, n) => '<path pathLength="1" style="--i:' + n + '" d="' + d + '"/>').join('') + '</svg>';
    return el;
  }

  function deadlineChip(nd) {
    const ico = h('span', { class: 'cd-ico' });
    ico.innerHTML = TIMER_ICON;
    return h('span', { class: 'cdchip', title: 'מועד הגשה: ' + fmtDeadline(nd.date) }, ico,
      h('span', { class: 'cd-lbl' }, 'תרגיל ' + nd.n + ' · נותר'), countdown(nd.date));
  }

  const zoomLink = (cls) => (D.course.zoom && D.course.zoom.url
    ? h('a', { class: cls, href: D.course.zoom.url, target: '_blank', rel: 'noopener' }, '▶ ' + (D.course.zoom.label || 'הצטרפות לשיעור ב-Zoom'))
    : null);

  function home() {
    const c = D.course;
    const out = [];
    const stage = h('div', { class: 'stage' },
      h('div', { class: 'stage-head' },
        logo(),
        h('h1', {}, c.title),
        h('p', { class: 'dim' }, h('span', {}, c.subtitle || '')),
        zoomLink('zoom-btn')
      ),
      h('div', { class: 'halves' },
        KEYS.map((k) => {
          const nx = nextFor(k);
          return h('a', { class: 'half k-' + k, href: '#/' + k },
            k === 'app' && nextDeadline() ? deadlineChip(nextDeadline()) : null,
            h('span', { class: 'kicker' }, 'קורס ' + LETTER[k]),
            h('span', { class: 'dname' }, LABEL[k]),
            h('span', { class: 'dsub' }, c.courses[k].short),
            drawing(k),
            nx ? h('span', { class: 'dnext' }, h('b', {}, 'הבא · ' + fmt(nx.date)), h('span', {}, nx[k].topic)) : null,
            h('span', { class: 'go' }, 'כניסה ←')
          );
        })
      )
    );
    out.push(stage);
    const pc = pollCard();
    if (pc) out.push(pc);

    (c.announcements || []).forEach((a) =>
      out.push(h('div', { class: 'note' }, h('div', { class: 'when' }, a.date || ''), h('div', {}, a.text)))
    );
    return out;
  }

  /* ---------- דף קורס (סילבוס) ---------- */

  function courseHome(k) {
    const C = D.course.courses[k];
    const nx = nextFor(k);
    const more = (title, body) => h('details', { class: 'more' }, h('summary', {}, title), h('div', {}, body));

    const tiles = (C.grading || []).map((g) => {
      const m = g.match(/^(\d+%)\s*(.*)$/);
      return h('div', { class: 'tile' }, h('div', { class: 'pct' }, m ? m[1] : ''), h('div', { class: 'lbl' }, m ? m[2] : g));
    });

    const out = [];
    if (k === 'bg') { const sb = submitBox(); if (sb) out.push(sb); }
    if (nx) {
      out.push(
        h('div', { class: 'nextbox' },
          h('b', {}, 'המפגש הבא · ' + fmt(nx.date)), ' · ', nx[k].topic, ' ',
          link('לכל המפגשים', '#/' + k + '/schedule'),
          zoomLink('zoom-inline')
        )
      );
    }
    out.push(
      h('h2', {}, 'ציון'), h('div', { class: 'tiles' }, tiles),
      h('h2', {}, 'דרישות'),
      h('ul', { class: 'clean' }, [C.prerequisites ? 'דרישת סף: ' + C.prerequisites : null, ...(C.requirements || [])].filter(Boolean).map((x) => h('li', {}, x)))
    );
    if ((C.equipment || []).length) {
      out.push(h('h2', {}, 'ציוד'), h('ul', { class: 'clean' }, C.equipment.map((x) => h('li', {}, x))));
    }
    out.push(
      h('h2', {}, 'על הקורס'),
      more('תקציר ומבנה', [...C.summary.map((p) => h('p', {}, p)), C.structure ? h('p', {}, h('strong', {}, 'מבנה: '), C.structure) : null])
    );
    if ((C.bibliography || []).length) {
      out.push(more('ביבליוגרפיה', h('ul', { class: 'biblio' }, C.bibliography.map((b) => h('li', {}, b)))));
    }
    if ((C.links || []).length) {
      out.push(h('h2', {}, 'קישורים'), h('div', { class: 'linkrow' }, C.links.map((l) => h('a', { class: 'tag', href: l.url, target: '_blank', rel: 'noopener' }, l.title))));
    }
    out.push(h('p', { class: 'muted small', style: 'margin-top:2em' }, 'יתכנו שינויים בתוכנית הלימודים, על פי התקדמות הכיתה ו/או אילוצי המערכת.'));
    return out;
  }

  /* ---------- מפגשים (של קורס אחד) ---------- */

  function schedule(k) {
    const t = cutoff();
    const nx = nextFor(k);
    const rows = D.sessions.sessions.map((s) => {
      const past = toDay(s.date) < t;
      const isNext = nx && nx.n === s.n;
      const cls = ['row', past ? 'past' : '', isNext ? 'next-s' : '', s.kind === 'noclass' ? 'noclass' : ''].join(' ');
      if (s.kind === 'noclass') {
        return h('div', { class: cls }, h('span', { class: 'rn' }, '–'), h('span', { class: 'rd' }, fmt(s.date)), h('span', { class: 'rt' }, s.note || 'אין שיעור'));
      }
      const x = s[k];
      if (!x) return null;
      return h('div', { class: cls, id: 'm' + s.n },
        h('span', { class: 'rn' }, s.n),
        h('span', { class: 'rd' }, fmt(s.date)),
        h('span', { class: 'rt' },
          x.topic,
          isNext ? h('span', { class: 'tag hot' }, 'הבא') : null,
          s.kind === 'makeup' ? h('span', { class: 'tag' }, 'השלמה') : null,
          s.guest ? h('span', { class: 'tag' }, 'הרצאת אורח') : null,
          x.presentations ? h('span', { class: 'tag' }, x.presentations + ' פרזנטציות') : null,
          x.exercise ? h('span', { class: 'tag' }, exLabel(x)) : null,
          x.summary ? h('span', { class: 'sub' }, x.summary) : null,
          x.note ? h('span', { class: 'sub' }, x.note) : null,
          x.recording ? h('a', { class: 'rec', href: x.recording, target: '_blank', rel: 'noopener' }, '▶ הקלטת השיעור') : null
        )
      );
    });
    return [h('h1', {}, 'מפגשים'), h('div', { class: 'rows' }, rows)];
  }

  /* ---------- פרזנטציות (קורס רקע) ---------- */

  const CATS = { figure: 'דמויות', topic: 'נושאים', tool: 'כלים' };

  /* ---- שיבוץ חי: הנתונים נשמרים בשרת (Netlify Function + Blobs). הדף מתעדכן אוטומטית ---- */
  const CLAIMS_API = '/api/claims';
  let pollTimer = null;
  let memToken = null;
  let closeTimer = null;
  const stopPolling = () => { clearInterval(pollTimer); pollTimer = null; clearTimeout(closeTimer); closeTimer = null; };

  // מזהה אנונימי של הדפדפן: מאפשר לשלשה לשחרר או להחליף את הבחירה שלה, ורק לה
  function myToken() {
    try {
      let t = localStorage.getItem('presToken');
      if (!t) { t = makeToken(); localStorage.setItem('presToken', t); }
      return t;
    } catch (e) { return memToken || (memToken = makeToken()); }
  }
  function makeToken() {
    const raw = (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
    return (raw.replace(/[^A-Za-z0-9_-]/g, '') + 'abcdef0123456789').slice(0, 40);
  }
  const mem = {
    get: (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ללא אחסון */ } },
  };
  async function claimsApi(method, body) {
    const r = await fetch(CLAIMS_API, {
      method, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Token': myToken() },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await r.json(); } catch (e) { /* תשובה ריקה */ }
    return { ok: r.ok, status: r.status, data };
  }
  const CLAIM_ERRORS = {
    taken: 'הנושא כבר נתפס. בחרו נושא אחר.',
    code: 'קוד הכיתה שגוי.',
    team: 'נא לרשום את שמות חברי השלשה (2 עד 80 תווים).',
    slot: 'נא לבחור תאריך.',
    'slot-full': 'התאריך כבר מלא. בחרו תאריך אחר.',
    'slot-past': 'התאריך כבר עבר. בחרו תאריך אחר.',
    full: 'הרשימה מלאה, פנו למרצה.',
    config: 'הלוח לא זמין כרגע. נסו שוב עוד מעט.',
    'unknown-topic': 'הנושא הזה לא קיים ברשימה. רעננו את הדף.',
  };

  // תאריכי הפרזנטציות של הקורס: מפגשים שבהם יש פרזנטציות (bg.presentations), ומספר המקומות בכל אחד
  const presentationSlots = () =>
    D.sessions.sessions
      .filter((s) => s.kind !== 'noclass' && s.bg && s.bg.presentations > 0)
      .map((s) => ({ n: s.n, date: s.date, cap: s.bg.presentations }));

  function presentations() {
    const P = D.presentations;
    const SLOTS = presentationSlots();
    const slotInfo = (n) => SLOTS.find((s) => s.n === n);
    const slotName = (n) => { const s = slotInfo(n); return s ? fmt(s.date) : ''; };
    let cat = 'all';
    let status = 'all';
    let q = '';
    let claims = {};
    let live = null; // null: טוען · true: זמין · false: השיבוץ החי לא זמין
    let codeRequired = false;
    let openForm = null;
    let formError = '';
    let busy = false;
    const list = h('div', {});
    const count = h('p', { class: 'muted small' });
    const note = h('p', { class: 'muted small', style: 'margin:.2em 0 0' });
    const mine = h('div', {});
    const board = h('div', {});
    const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'סינון לפי קטגוריה' });
    const statusChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'סינון לפי מצב' });

    const takenBy = (i) => (i.id && claims[i.id] ? claims[i.id].team : i.takenBy || '');
    const isTaken = (i) => !!takenBy(i);
    const usage = (n) => Object.values(claims).filter((c) => c.slot === n).length;
    const past = (s) => toDay(s.date) < cutoff();

    // לוח התאריכים: מי מציג מתי, וכמה מקומות פנויים
    function drawBoard() {
      if (!live) { board.replaceChildren(); return; }
      board.replaceChildren(
        h('div', { class: 'slots' },
          SLOTS.map((s) => {
            const taken = P.items.filter((i) => i.id && claims[i.id] && claims[i.id].slot === s.n).sort((a, b) => claims[a.id].ts - claims[b.id].ts);
            const free = Math.max(0, s.cap - taken.length);
            return h('div', { class: 'slotcard' + (free === 0 ? ' full' : '') + (past(s) ? ' past' : '') },
              h('div', { class: 'sh' }, h('strong', {}, fmt(s.date)), h('span', { class: 'tag ' + (free ? 'ok' : '') }, free ? 'פנוי: ' + free + ' מתוך ' + s.cap : 'מלא')),
              taken.map((i) => h('div', { class: 'ss' }, h('b', {}, i.name), ' · ', claims[i.id].team)));
          })));
    }

    function draw() {
      list.replaceChildren();
      const shown = P.items.filter(
        (i) => (cat === 'all' || i.cat === cat)
          && (status === 'all' || (status === 'free') === !isTaken(i))
          && (!q || (i.name + ' ' + (i.desc || '')).toLowerCase().includes(q))
      );
      shown.forEach((i) => list.append(row(i)));
      if (!shown.length) list.append(h('p', { class: 'muted' }, 'אין פריטים שמתאימים לסינון.'));
      const taken = P.items.filter(isTaken).length;
      count.textContent = shown.length + ' פריטים · ' + taken + ' נתפסו · ' + (P.items.length - taken) + ' פנויים';
      note.textContent = live ? 'בבחירת נושא בוחרים גם תאריך להצגה (עד ' + (SLOTS[0] ? SLOTS[0].cap : 3) + ' פרזנטציות בכל תאריך). העמוד מתעדכן אוטומטית.' : '';
      [...chips.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === cat)));
      [...statusChips.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === status)));
      const m = P.items.find((i) => i.id && claims[i.id] && claims[i.id].mine);
      mine.replaceChildren(...(m
        ? [h('div', { class: 'note' }, 'השלשה שלכם בחרה: ', h('strong', {}, m.name), ' (' + claims[m.id].team + ')' + (claims[m.id].slot ? ', הצגה ב' + slotName(claims[m.id].slot) : '') + '. אפשר לשנות תאריך או שמות, לשחרר, או לבחור נושא אחר והוא יחליף את הקודם.')]
        : []));
      drawBoard();
    }

    function row(i) {
      const c = i.id && claims[i.id];
      const taken = isTaken(i);
      const side = [h('span', { class: 'tag' }, CATS[i.cat]), taken ? h('span', { class: 'tag ok' }, 'נבחר') : null];
      if (live && i.id) {
        if (c && c.mine) {
          side.push(
            h('button', { class: 'mini', type: 'button', onclick: () => { openForm = openForm === i.id ? null : i.id; formError = ''; draw(); } }, 'שינוי'),
            h('button', { class: 'mini', type: 'button', onclick: () => release(i) }, 'שחרור'));
        } else if (!taken) {
          side.push(h('button', { class: 'mini pick', type: 'button', onclick: () => { openForm = openForm === i.id ? null : i.id; formError = ''; draw(); } }, 'בחירה'));
        }
      }
      const el = h('div', { class: 'item ' + (taken ? 'taken' : '') },
        h('div', { class: 'ibody' },
          h('div', { class: 'n' }, i.name),
          h('div', { class: 'muted small' }, i.desc || ''),
          taken ? h('div', { class: 'by' }, 'נבחר על ידי: ', takenBy(i), c && c.slot ? ' · ' + slotName(c.slot) : '') : null),
        h('div', { class: 'iside' }, side));
      if (openForm === i.id && (!taken || (c && c.mine))) el.append(form(i, c));
      return el;
    }

    function form(i, current) {
      const team = h('input', { type: 'text', maxlength: 80, placeholder: 'שמות חברי השלשה', 'aria-label': 'שמות חברי השלשה', value: current ? current.team : mem.get('presTeam') });
      const code = codeRequired ? h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, placeholder: 'קוד הכיתה', 'aria-label': 'קוד הכיתה', value: mem.get('presCode'), style: 'max-width:9em' }) : null;
      const dateSel = h('select', { 'aria-label': 'תאריך הפרזנטציה' },
        h('option', { value: '' }, 'בחרו תאריך'),
        SLOTS.map((s) => {
          const mineHere = current && current.slot === s.n;
          const left = s.cap - usage(s.n) + (mineHere ? 1 : 0);
          const off = !mineHere && (left <= 0 || past(s));
          return h('option', { value: String(s.n), disabled: off }, fmt(s.date) + ' · ' + (past(s) && !mineHere ? 'עבר' : left > 0 ? 'נותרו ' + left : 'מלא'));
        }));
      if (current && current.slot) dateSel.value = String(current.slot);
      const err = h('div', { class: 'ferr' }, formError);
      const go = h('button', { class: 'mini pick', type: 'button' }, current ? 'עדכון' : 'אישור');
      const submit = async () => {
        if (busy) return;
        const t = team.value.trim();
        if (t.length < 2) { err.textContent = CLAIM_ERRORS.team; return; }
        if (!dateSel.value) { err.textContent = CLAIM_ERRORS.slot; return; }
        busy = true; go.disabled = true; err.textContent = '';
        mem.set('presTeam', t); if (code) mem.set('presCode', code.value.trim());
        try {
          const r = await claimsApi('POST', { action: 'claim', topicId: i.id, team: t, slot: Number(dateSel.value), code: code ? code.value.trim() : '' });
          if (r.ok) { openForm = null; formError = ''; }
          else { formError = CLAIM_ERRORS[(r.data || {}).error] || 'משהו השתבש. נסו שוב.'; if ((r.data || {}).error === 'taken') openForm = null; }
        } catch (e) { formError = 'אין חיבור לשרת. נסו שוב.'; }
        busy = false;
        await refresh(true);
        if (openForm) draw();
      };
      go.addEventListener('click', submit);
      [team, code].filter(Boolean).forEach((inp) => inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); }));
      setTimeout(() => team.focus(), 0);
      return h('div', { class: 'claimform' },
        h('div', { class: 'frow' }, team, dateSel, code, go, h('button', { class: 'mini', type: 'button', onclick: () => { openForm = null; formError = ''; draw(); } }, 'ביטול')),
        err);
    }

    async function release(i) {
      if (!confirm('לשחרר את ״' + i.name + '״?')) return;
      try { await claimsApi('POST', { action: 'release', topicId: i.id }); } catch (e) { /* ייטען מחדש */ }
      await refresh(true);
    }

    async function refresh(force) {
      try {
        const r = await claimsApi('GET');
        if (r.ok && r.data && r.data.claims) { claims = r.data.claims; codeRequired = !!r.data.codeRequired; live = true; }
        else live = false;
      } catch (e) { if (live === null) live = false; }
      // לא מציירים מחדש בזמן שהסטודנט מקליד בטופס, כדי לא לאבד את מה שהקליד
      if (force || openForm == null) draw(); else drawBoard();
    }

    [['all', 'הכול'], ...Object.entries(CATS)].forEach(([key, label]) =>
      chips.append(h('button', { class: 'chip', type: 'button', 'data-c': key, onclick: () => { cat = key; draw(); } }, label))
    );
    [['all', 'כל המצבים'], ['free', 'פנויים'], ['taken', 'נתפסו']].forEach(([key, label]) =>
      statusChips.append(h('button', { class: 'chip', type: 'button', 'data-c': key, onclick: () => { status = key; draw(); } }, label))
    );
    const search = h('input', {
      class: 'search', type: 'search', placeholder: 'חיפוש…', 'aria-label': 'חיפוש',
      oninput: (e) => { q = e.target.value.trim().toLowerCase(); draw(); },
    });

    const out = [
      h('h1', {}, 'פרזנטציות'),
      submitBox(),
      P.guide ? h('p', {}, h('a', { class: 'btn btn-lg', href: '#/bg/guide' }, 'הנחיות מפורטות לתרגיל הפרזנטציה ←')) : null,
    ];
    if (P.signupUrl) out.push(h('p', {}, h('a', { class: 'btn', href: P.signupUrl, target: '_blank', rel: 'noopener' }, 'רישום לנושא')));
    const gear = h('a', { class: 'adm-link', href: 'admin.html', title: 'ניהול השיבוץ (למרצה)', 'aria-label': 'ניהול השיבוץ (למרצה)' });
    gear.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
    out.push(h('h2', { class: 'withicon' }, 'הנושאים', gear), mine, board, chips, statusChips, search, count, note, list);
    draw();

    // טעינה ראשונה ועדכון אוטומטי כל כמה שניות כל עוד הדף פתוח ונראה
    stopPolling();
    refresh().then(() => {
      if (live) pollTimer = setInterval(() => { if (!document.hidden) refresh(); }, 6000);
    });
    return out;
  }

  /* ---------- כלים (קורס יישום) ---------- */

  function tools() {
    const T = D.tools;
    const out = [h('h1', {}, 'כלים וקישורים'), h('p', { class: 'muted' }, T.intro || '')];
    (T.groups || []).forEach((g) => {
      out.push(
        h('h2', {}, g.title),
        h('div', { class: 'grid' },
          g.items.map((i) =>
            h('a', { class: 'card', href: i.url, target: '_blank', rel: 'noopener' },
              h('span', { class: 't' }, i.name), h('span', { class: 'd' }, i.desc || '')
            )
          )
        )
      );
    });
    return out;
  }

  /* ---------- צ'ק ליסט פקודות אוטוקאד (אישי, נשמר בדפדפן בלבד) ---------- */

  const CL_KEY = 'acChecklist.v1';
  const clLoad = () => { try { return new Set(JSON.parse(localStorage.getItem(CL_KEY) || '[]')); } catch (e) { return new Set(); } };
  const clSave = (set) => { try { localStorage.setItem(CL_KEY, JSON.stringify([...set])); } catch (e) { /* אחסון חסום: ההתקדמות לא תישמר */ } };
  const clItems = () => ((D.checklist || {}).groups || []).flatMap((g) => g.items);
  function checklistProgress() {
    const all = clItems(), done = clLoad();
    return all.length ? all.filter((i) => done.has(i.name)).length + ' מתוך ' + all.length + ' סומנו' : '';
  }

  function openChecklist() {
    const C = D.checklist || { groups: [] };
    const done = clLoad();
    const total = clItems().length;
    const bar = h('div', { class: 'cl-bar' }, h('span', {}));
    const count = h('span', { class: 'cl-count' });
    const upd = () => {
      const n = clItems().filter((i) => done.has(i.name)).length;
      count.textContent = n + ' מתוך ' + total;
      bar.firstChild.style.width = (total ? (100 * n) / total : 0) + '%';
      const lbl = document.querySelector('.card-prog');
      if (lbl) lbl.textContent = n + ' מתוך ' + total + ' סומנו';
    };
    const boxes = [];
    const groups = C.groups.map((g) =>
      h('section', { class: 'cl-group' },
        h('h3', {}, g.title),
        g.items.map((it) => {
          const cb = h('input', { type: 'checkbox', checked: done.has(it.name) });
          cb.addEventListener('change', () => { cb.checked ? done.add(it.name) : done.delete(it.name); clSave(done); upd(); });
          boxes.push([cb, it]);
          const how = h('div', { class: 'cl-how', hidden: true }, it.how || 'ההסבר יתווסף בהמשך.',
            it.video ? h('a', { href: it.video, target: '_blank', rel: 'noopener' }, 'לסרטון ההדרכה') : null);
          const q = h('button', { class: 'cl-q', type: 'button', 'aria-expanded': 'false', 'aria-label': 'הסבר: ' + it.name, title: 'הסבר קצר' }, '?');
          q.addEventListener('click', () => { how.hidden = !how.hidden; q.setAttribute('aria-expanded', String(!how.hidden)); });
          return h('div', { class: 'cl-item' },
            h('label', { class: 'cl-row' }, cb, h('span', { class: 'cl-name' }, it.name), h('span', { class: 'cl-he' }, it.he || ''),
              it.key ? h('code', { class: 'cl-key', dir: 'ltr' }, it.key) : null),
            q, how);
        })));
    const reset = h('button', { class: 'mini', type: 'button', onclick: () => {
      if (!confirm('לאפס את כל הסימונים?')) return;
      done.clear(); clSave(done); boxes.forEach(([cb]) => { cb.checked = false; }); upd();
    } }, 'איפוס');
    const root = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': C.title || 'צ׳ק ליסט' });
    const prev = document.body.style.overflow;
    const shut = () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; root.remove(); };
    const onKey = (e) => { if (e.key === 'Escape') shut(); };
    root.append(h('div', { class: 'modal-card cl-card' },
      h('button', { class: 'modal-x', type: 'button', 'aria-label': 'סגירה', onclick: shut }, '✕'),
      h('h2', {}, C.title || 'צ׳ק ליסט'),
      h('p', { class: 'muted small', style: 'margin-top:0' }, C.intro || ''),
      h('div', { class: 'cl-top' }, count, bar, reset),
      ...groups));
    root.addEventListener('click', (e) => { if (e.target === root) shut(); });
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.append(root);
    upd();
  }

  // חומרי למידה: לשונית לכל תוכנה. #/app/materials/<תוכנה>; הקורס המצולם: #/app/materials/autocad-course
  function materials(k, sub) {
    if (sub === 'autocad-course') return autocad();
    const tabs = (D.materials && D.materials.tabs) || [];
    const cur = tabs.find((t) => t.id === sub) || tabs[0];
    if (!cur) return [h('h1', {}, 'חומרי למידה')];
    const ICONS = {
      course: '<path d="M4 6h16v10H4z"/><path d="M8 20h8M12 16v4"/><path d="M10.5 9.5v3l3-1.5z"/>',
      video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9v6l5-3z"/>',
      checklist: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.3 1.3L7 5M3.5 12l1.3 1.3L7 11M3.5 18l1.3 1.3L7 17"/>',
      file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M9 14h7M9 17h5"/>',
      folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
    };
    const KIND = { course: 'קורס', video: 'סרטון', checklist: 'צ׳ק ליסט', file: 'הורדה', folder: 'תיקיית דרייב' };
    const badge = (i) => {
      const ic = h('span', { class: 'mi mi-' + (i.icon || 'file') });
      ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[i.icon] || ICONS.file) + '</svg>';
      return ic;
    };
    const kind = (i) => i.icon && KIND[i.icon] ? h('span', { class: 'mk' }, KIND[i.icon]) : null;
    const card = (i) => {
      if (i.popup === 'checklist') {
        return h('button', { class: 'card card-btn mcard', type: 'button', onclick: openChecklist },
          badge(i), h('span', { class: 'mb' }, kind(i), h('span', { class: 't' }, i.title), h('span', { class: 'd' }, i.desc || ''), h('span', { class: 'card-prog' }, checklistProgress())));
      }
      const isFile = !!i.file;
      return h('a', Object.assign({ class: 'card mcard' + (isFile ? ' card-file' : '') },
        isFile ? { href: i.file, download: '' } : { href: i.url, target: i.url.startsWith('#') ? null : '_blank', rel: 'noopener' }),
        i.yt ? h('span', { class: 'mthumb' }, h('img', { src: 'https://img.youtube.com/vi/' + i.yt + '/hqdefault.jpg', alt: '', loading: 'lazy' }), badge(i)) : badge(i),
        h('span', { class: 'mb' }, kind(i),
        h('span', { class: 't' }, i.title),
        h('span', { class: 'd' }, i.desc || ''),
        isFile ? h('span', { class: 'card-prog' }, '⬇ הורדה' + (i.size ? ' · ' + i.size : '')) : null));
    };
    return [
      h('h1', {}, 'חומרי למידה'),
      h('nav', { class: 'subtabs', 'aria-label': 'תוכנות' },
        tabs.map((t) => h('a', { href: '#/app/materials/' + t.id, class: t.id === cur.id ? 'on' : '' }, t.title))),
      (cur.items || []).length
        ? h('div', { class: 'grid' }, cur.items.map(card))
        : h('p', { class: 'muted' }, cur.empty || 'חומרי הלמידה יתווספו בהמשך.'),
    ];
  }

  function autocad() {
    const A = D.autocad;
    const cards = [];
    const secs = A.sections.map((s, n) => {
      const grid = h('div', { class: 'vgrid' }, s.videos.map((v) => {
        const c = h('a', { class: 'vcard', href: 'https://www.youtube.com/watch?v=' + v.id, target: '_blank', rel: 'noopener' },
          h('img', { src: 'https://img.youtube.com/vi/' + v.id + '/hqdefault.jpg', alt: '', loading: 'lazy' }),
          h('span', { class: 'vt' }, v.title),
          h('span', { class: 'vm' }, v.dur + ' · ' + v.level + (v.desc ? ' · ' + v.desc : ''))
        );
        c._q = (v.title + ' ' + v.desc).toLowerCase();
        cards.push(c);
        return c;
      }));
      const sec = h('section', { id: 'ac-' + n }, h('h2', {}, s.emoji + ' ' + s.title), grid);
      return sec;
    });
    const search = h('input', { type: 'search', class: 'vsearch', placeholder: 'חיפוש סרטון…', 'aria-label': 'חיפוש סרטון' });
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      cards.forEach((c) => { c.hidden = !!q && !c._q.includes(q); });
      secs.forEach((sec) => { sec.hidden = !sec.querySelector('.vcard:not([hidden])'); });
    });
    const nav = h('div', { class: 'vnav' }, A.sections.map((s, n) =>
      h('a', { href: '#/app/materials/autocad-course', onclick: (e) => { e.preventDefault(); secs[n].scrollIntoView({ behavior: 'smooth' }); } }, s.emoji + ' ' + s.title)));
    return [
      h('p', {}, h('a', { href: '#/app/materials/autocad' }, '← חומרי למידה: אוטוקאד')),
      h('h1', {}, A.title),
      h('p', { class: 'muted' }, A.intro + ' · ' + cards.length + ' סרטונים'),
      search, nav, ...secs,
    ];
  }

  /* ---------- ניתוב ---------- */

  /* ---------- גלריית תוצרי תרגיל 1 (קורס יישום): העלאה, רשת תמונות והגדלה ---------- */

  const GALLERY_API = '/api/gallery';
  const GALLERY_ERRORS = {
    name: 'נא לרשום שם או שמות (2 עד 80 תווים).',
    caption: 'הכיתוב ארוך מדי (עד 120 תווים).',
    type: 'הקובץ אינו תמונה תקינה.',
    size: 'התמונה גדולה מדי.',
    dimensions: 'מידות התמונה אינן תקינות.',
    full: 'הגלריה מלאה. פנו למרצה.',
    limit: 'אפשר להעלות עד 3 תמונות. מחקו אחת כדי להחליף.',
    code: 'הקוד שגוי.',
    busy: 'השרת עמוס. נסו שוב בעוד רגע.',
    closed: 'ההגשה נסגרה. לא ניתן להעלות עבודות נוספות.',
    notopen: 'ההעלאה לתרגיל זה עדיין לא נפתחה.',
    'not-image': 'נא לבחור קובץ תמונה.',
    decode: 'לא הצלחנו לקרוא את התמונה. נסו לשמור אותה כ-JPG או PNG.',
    'too-big': 'התמונה כבדה מדי גם אחרי כיווץ. נסו תמונה קטנה יותר.',
    'pdf-size': 'קובץ ה-PDF גדול מ-4MB. כווצו אותו ונסו שוב.',
    pdf: 'לא הצלחנו לקרוא את קובץ ה-PDF. בדקו שהוא תקין.',
    'pdf-lib': 'טעינת קורא ה-PDF נכשלה. נסו שוב.',
    slot: 'סעיף לא מוכר.',
    chunk: 'העלאת הקובץ נכשלה. נסו שוב.',
    'file-size': 'הקובץ גדול מ-10MB.',
  };
  const EXERCISE_COUNT = 5; // לשוניות התרגילים
  const EXERCISE_MAX = 6; // כולל גלריית הכיתה הזמנית (n: 6, liveClass)
  async function galleryApi(method, body, ex) {
    const opts = { method, cache: 'no-store', headers: { 'X-Token': myToken() } };
    if (body instanceof FormData) { body.append('ex', ex); opts.body = body; }
    else if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify({ ...body, ex }); }
    const r = await fetch(GALLERY_API + (method === 'GET' ? '?ex=' + ex : ''), opts);
    let data = null;
    try { data = await r.json(); } catch (e) { /* תשובה ריקה */ }
    return { ok: r.ok, status: r.status, data };
  }

  // חלון "דרישות התרגיל": התוכן מגיע מ-data/exercises.json
  function openRequirements(n) {
    const item = ((D.exercises || {}).items || []).find((x) => x.n === n) || {};
    const reqs = item.requirements || [];
    // קבוצות דוגמאות: exampleGroups [{title, note, items}], או examples/examplesTitle/examplesNote כקבוצה אחת
    const exampleGroups = (item.exampleGroups || ((item.examples || []).length ? [{ title: item.examplesTitle, note: item.examplesNote, items: item.examples }] : [])).filter((g) => (g.items || []).length);
    const hasDetails = !!((item.parts || []).length || (item.lists || []).length || item.goal || item.deliverable || (item.steps || []).length || reqs.length || item.example || exampleGroups.length);
    const root = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': item.final ? 'דרישות העבודה המסכמת' : 'דרישות תרגיל ' + n });
    const shut = () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; root.remove(); };
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.lb')) shut(); }; // Esc סוגר קודם את ההגדלה
    const prev = document.body.style.overflow;
    // תוכן של תרגיל או של חלק בתרגיל (מטרה, תוצר, שלבים, רשימות, דרישות)
    const content = (src) => [
      src.goal ? h('div', { class: 'req-block' }, h('h3', {}, 'מטרת התרגיל'), h('p', {}, src.goal)) : null,
      (src.text || []).length ? h('div', { class: 'req-block' }, ...[].concat(src.text).map((t) => h('p', {}, t))) : null,
      src.callout ? h('div', { class: 'req-callout' }, h('strong', {}, src.callout.title), h('span', {}, src.callout.text)) : null,
      src.deliverable ? h('div', { class: 'req-block req-deliv' }, h('h3', {}, 'תוצר סופי'), h('p', {}, src.deliverable)) : null,
      (src.steps || []).length
        ? h('div', { class: 'req-block' }, h('h3', {}, 'מהלך התרגיל'),
          h('ol', { class: 'req-steps' + (src.stepsStyle === 'hebrew' ? ' heb' : '') }, src.steps.map((s) => h('li', {}, h('strong', {}, s.title), h('span', {}, s.text)))))
        : null,
      ...(src.lists || []).map((l) => h('div', { class: 'req-block' + (l.numbered ? ' req-sheet' : '') }, h('h3', {}, l.title),
        l.numbered
          ? h('ol', { class: 'req-num' }, l.items.map((x) => { const o = typeof x === 'string' ? { text: x } : x; return h('li', {}, h('div', { class: 'req-num-body' }, o.title ? h('strong', { class: 'req-it' }, o.title) : null, o.text ? h('span', { class: o.title ? 'req-it-sub' : 'req-it' }, o.text) : null, (o.tags || []).length ? h('div', { class: 'req-tags' }, o.tags.map((t) => h('span', { class: 'req-tag' }, t))) : null)); }))
          : l.bullets
          ? h('ul', { class: 'clean req-bul' }, l.items.map((x) => h('li', {}, x)))
          : h('ol', { class: 'req-list' }, l.items.map((x) => h('li', {}, h('span', { dir: 'ltr' }, x)))))),
      src.total ? h('p', { class: 'req-total' }, src.total) : null
    ];
    // חלקים נפתחים בלחיצה: item.parts [{ heading, ...תוכן }]
    const partBoxes = (item.parts || []).map((pt) => {
      const inner = content(pt).filter(Boolean);
      return h('details', { class: 'req-partbox' }, h('summary', {}, pt.heading),
        h('div', { class: 'req-partbody' }, ...(inner.length ? inner : [h('p', { class: 'muted' }, 'דרישות החלק יימסרו בהמשך.')])));
    });
    root.append(h('div', { class: 'modal-card' },
      h('button', { class: 'modal-x', type: 'button', 'aria-label': 'סגירה', onclick: shut }, '✕'),
      h('h2', {}, item.final ? 'דרישות העבודה המסכמת' : 'דרישות תרגיל ' + n),
      item.title ? h('p', { class: 'req-title' }, item.title) : null,
      ...(item.parts && item.parts.length ? partBoxes : content(item)),
      item.example
        ? h('div', { class: 'req-block' }, h('h3', {}, 'דוגמה'),
          h('button', { class: 'req-example', type: 'button', 'aria-label': 'הגדלת הדוגמה', onclick: () => GalleryTools.openLightbox([{ src: item.example.src, title: 'דוגמה לתרגיל ' + n, caption: item.example.caption }], 0) },
            h('img', { src: item.example.src, alt: item.example.caption || 'דוגמה' })),
          item.example.caption ? h('p', { class: 'small muted', style: 'margin-top:.4em' }, item.example.caption + ' · לחצו להגדלה') : null)
        : null,
      ...exampleGroups.map((g) =>
        h('div', { class: 'req-block' }, h('h3', {}, g.title || 'דוגמאות'),
          h('div', { class: 'req-exs' }, g.items.map((e, i) =>
            h('button', { class: 'req-ex', type: 'button', 'aria-label': 'הגדלת דוגמה ' + (i + 1), onclick: () => GalleryTools.openLightbox(g.items.map((x, j) => ({ src: x.src, title: (g.title || 'דוגמה') + ' ' + (j + 1), caption: x.caption })), i) },
              h('img', { src: e.src, alt: 'דוגמה ' + (i + 1), loading: 'lazy' })))),
          h('p', { class: 'small muted', style: 'margin-top:.4em' }, 'לחצו על תמונה להגדלה'),
          g.note ? h('p', { class: 'small muted' }, g.note) : null)),
      reqs.length ? h('ul', { class: 'clean' }, reqs.map((r) => h('li', {}, r))) : null,
      !hasDetails ? h('p', { class: 'muted' }, 'דרישות התרגיל יימסרו בהמשך.') : null,
      ...(item.links || []).map((l) => h('p', {}, link(l.title, l.url)))));
    root.addEventListener('click', (e) => { if (e.target === root) shut(); });
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.append(root);
  }

  const REQ_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"/><path d="M8 6H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2"/><path d="M9 12h6M9 16h4"/></svg>';

  // לשוניות התרגילים + לשונית נפרדת (צבע אחר ומרווח) לעבודה המסכמת
  function exTabs(cur) {
    const hasFinal = ((D.exercises || {}).items || []).some((x) => x.final);
    return h('nav', { class: 'subtabs', 'aria-label': 'תרגילים' },
      ...Array.from({ length: EXERCISE_COUNT }, (_, i) => h('a', { href: '#/app/exercises/' + (i + 1), class: i + 1 === cur ? 'on' : '' }, 'תרגיל ' + (i + 1))),
      hasFinal ? h('a', { href: '#/app/exercises/final', class: 'final' + (cur === 'final' ? ' on' : '') }, 'עבודה מסכמת') : null);
  }

  // עמוד "העבודה המסכמת": כל הדרישות מוצגות ישירות בעמוד (בלי חלון), עם מועד הגשה
  function finalWork() {
    const item = ((D.exercises || {}).items || []).find((x) => x.final) || {};
    const dl = deadlineOf(item);
    const sec = (title, ...kids) => h('section', { class: 'fin-sec' }, h('h2', {}, title), ...kids);
    let dlBox = null;
    if (dl) {
      const ico = h('span', { class: 'cd-ico' });
      ico.innerHTML = TIMER_ICON;
      dlBox = h('div', { class: 'dl-box fin-dl' }, ico,
        h('span', { class: 'dl-txt' }, h('b', {}, 'מועד הגשה: '), fmtDeadline(dl)),
        h('span', { class: 'dl-left' }, 'נותר: ', countdown(dl)),
        item.submitVia ? h('span', { class: 'fin-via' }, h('b', {}, 'אופן ההגשה: '), item.submitVia) : null);
    }
    return [exTabs('final'),
      h('div', { class: 'ex-head final-head' }, h('h1', {}, 'עבודה מסכמת'),
        item.weight ? h('span', { class: 'fin-weight' }, 'משקל בציון הסופי: ', h('b', {}, item.weight)) : null),
      item.title ? h('p', { class: 'ex-title' }, item.title) : null,
      dlBox,
      item.deliverable ? sec('מה מגישים', h('p', { class: 'fin-lead' }, item.deliverable)) : null,
      (item.include || []).length
        ? sec('הגיליונות חייבים לכלול', h('ul', { class: 'fin-checks' }, item.include.map((x) => h('li', {}, x)))) : null,
      (item.criteria || []).length
        ? sec('דגשים וקריטריונים למתן ציון', h('div', { class: 'fin-crit' }, item.criteria.map((c) =>
          h('div', { class: 'fin-c' },
            h('div', { class: 'fin-pct' }, h('b', {}, c.pct + '%')),
            h('div', { class: 'fin-ct' }, h('strong', {}, c.title), h('p', {}, c.text), c.note ? h('p', { class: 'fin-note' }, c.note) : null))))) : null];
  }

  // עמוד "תרגילים": לשונית לכל תרגיל (1-5) עם דרישות, העלאה וגלריה
  function exercises(k, sub) {
    if (sub === 'final') return finalWork();
    const ex = Math.min(EXERCISE_MAX, Math.max(1, parseInt(sub, 10) || 1));
    const dl = deadlineOf(((D.exercises || {}).items || []).find((x) => x.n === ex));
    const isLocked = ((D.exercises || {}).items || []).some((x) => x.n === ex && x.upload === false);
    const exItem = ((D.exercises || {}).items || []).find((x) => x.n === ex) || {};
    const isClass = !!exItem.liveClass; // גלריית כיתה זמנית: בלי דרישות, רענון מהיר
    const slots = Array.isArray(exItem.slots) && exItem.slots.length ? exItem.slots : null; // סעיפים מובנים (למשל תכנית וסכמה)
    const slotLabel = (id) => ((slots || []).find((x) => x.id === id) || {}).label || '';
    const isClosed = () => !!dl && Date.now() >= dl.getTime();
    let items = [];
    let live = null; // null: טוען · true: זמין · false: לא זמין
    let busy = false;
    const grid = h('div', { class: 'gal' });
    const info = h('p', { class: 'muted small' });
    const folderSum = h('summary', {});
    const folderGrid = h('div', { class: 'gal' });
    const folderBox = h('details', { class: 'plan-folder', hidden: true }, folderSum, folderGrid);
    const imgUrl = (id, size) => GALLERY_API + '/img/' + id + '/' + size + '?ex=' + ex;

    const subtabs = exTabs(ex);
    const reqIco = h('span', { class: 'req-ico' });
    reqIco.innerHTML = REQ_ICON;
    const reqBtn = h('button', { class: 'req-btn', type: 'button', onclick: () => openRequirements(ex) }, reqIco, 'דרישות התרגיל');

    // ---- טופס העלאה ----
    const file = h('input', { type: 'file', accept: 'image/*,application/pdf,.pdf', 'aria-label': 'בחירת קובץ' });
    const names = h('input', { type: 'text', maxlength: 80, placeholder: slots ? 'שם הסטודנט/ית' : 'שם או שמות', 'aria-label': slots ? 'שם הסטודנט/ית' : 'שם או שמות', value: slots ? '' : mem.get('galName') });
    const caption = h('input', { type: 'text', maxlength: 120, placeholder: 'כיתוב קצר (לא חובה)', 'aria-label': 'כיתוב' });
    const code = h('input', { type: 'text', maxlength: 20, placeholder: 'קוד כיתה', 'aria-label': 'קוד כיתה', style: 'max-width:9em', hidden: true });
    const preview = h('img', { class: 'upl-prev', alt: '', hidden: true });
    const msg = h('div', { class: 'upl-msg', role: 'status' });
    const send = h('button', { class: 'btn', type: 'button' }, 'העלאה');
    // ---- העלאה לפי סעיפים: קובץ אחד לכל סעיף (עד 10MB), עם החלפה והסרה ----
    const SLOT_MAX = 10000000, CHUNK = 3500000;
    const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
    function slotBox(sl) {
      const inp = h('input', { type: 'file', accept: 'image/*,application/pdf,.pdf', 'aria-label': 'קובץ: ' + sl.label });
      inp.hidden = true;
      const cur = h('div', { class: 'slot-cur' });
      const m = h('div', { class: 'upl-msg', role: 'status' });
      const pick = h('button', { class: 'btn', type: 'button' }, 'בחירת קובץ');
      const del = h('button', { class: 'mini', type: 'button' }, 'הסרה');
      del.hidden = true;
      let sbusy = false;
      const mine = () => items.find((it) => it.mine && it.slot === sl.id);
      const box = h('div', { class: 'slot' },
        h('h3', {}, sl.label), sl.hint ? h('p', { class: 'muted small', style: 'margin:.2em 0 .6em' }, sl.hint) : null,
        cur, h('div', { class: 'upl-row' }, pick, del, inp), m);
      box.update = () => {
        const it = mine();
        cur.replaceChildren(...(it ? [h('img', { class: 'slot-prev', src: imgUrl(it.id, 'thumb'), alt: sl.label }),
          h('span', { class: 'small' }, 'הועלה ' + fmtUpload(it.ts) + (it.pdf ? ' · PDF' : ''))] : [h('span', { class: 'muted small' }, 'עדיין לא הועלה')]));
        pick.textContent = it ? 'החלפת קובץ' : 'בחירת קובץ';
        del.hidden = !it;
      };
      pick.addEventListener('click', () => inp.click());
      del.addEventListener('click', async () => {
        const it = mine();
        if (!it || sbusy || !confirm('להסיר את ״' + sl.label + '״?')) return;
        sbusy = true; m.className = 'upl-msg'; m.textContent = 'מסיר…';
        try { await galleryApi('POST', { action: 'delete', id: it.id }, ex); m.textContent = ''; } catch (e) { m.textContent = 'ההסרה נכשלה. נסו שוב.'; }
        sbusy = false; await refresh();
      });
      inp.addEventListener('change', async () => {
        const f = inp.files[0]; inp.value = '';
        if (!f || sbusy) return;
        const nm = names.value.trim();
        m.className = 'upl-msg';
        if (nm.length < 2) { m.textContent = 'נא לרשום שם (לפחות 2 תווים).'; names.focus(); return; }
        sbusy = true; pick.disabled = del.disabled = true; m.textContent = 'מכווץ ומעלה…';
        try {
          const p = await GalleryTools.prepare(f, { pdfMax: SLOT_MAX });
          const fd = new FormData();
          fd.append('name', nm); fd.append('caption', ''); fd.append('slot', sl.id);
          fd.append('w', p.w); fd.append('h', p.h);
          if (code.value.trim()) fd.append('code', code.value.trim());
          fd.append('full', p.full, 'full.jpg'); fd.append('thumb', p.thumb, 'thumb.jpg');
          if (p.pdf) { // PDF גדול נשלח בקטעים, כי בקשה אחת מוגבלת ל-6MB
            const uid = hex(8), parts = Math.ceil(p.pdf.size / CHUNK);
            for (let i = 0; i < parts; i++) {
              m.textContent = 'מעלה קובץ… ' + (i + 1) + '/' + parts;
              const cf = new FormData();
              cf.append('action', 'chunk'); cf.append('uid', uid); cf.append('idx', i);
              if (code.value.trim()) cf.append('code', code.value.trim());
              cf.append('data', p.pdf.slice(i * CHUNK, (i + 1) * CHUNK), 'part');
              const cr = await galleryApi('POST', cf, ex);
              if (!cr.ok) { const e = (cr.data || {}).error; if (e === 'code') code.hidden = false; throw new Error(GALLERY_ERRORS[e] ? e : 'chunk'); }
            }
            fd.append('pdfUid', uid); fd.append('pdfParts', parts);
          }
          const r = await galleryApi('POST', fd, ex);
          if (r.ok) { mem.set('galName', nm); m.className = 'upl-msg ok'; m.textContent = 'הקובץ הועלה.'; await refresh(); }
          else {
            const e = (r.data || {}).error;
            if (e === 'code') code.hidden = false;
            m.textContent = GALLERY_ERRORS[e] || (r.status === 413 ? GALLERY_ERRORS.size : 'ההעלאה נכשלה. נסו שוב.');
          }
        } catch (e) {
          m.textContent = e.message === 'pdf-size' ? 'קובץ ה-PDF גדול מ-10MB.' : (GALLERY_ERRORS[e.message] || 'ההעלאה נכשלה. נסו שוב.');
        }
        sbusy = false; pick.disabled = del.disabled = false;
      });
      return box;
    }
    const slotBoxes = slots ? slots.map(slotBox) : [];

    // סרגל נפתח: סגור כברירת מחדל כדי שהגלריה תהיה במרכז, ונפתח בלחיצה
    const form = h('details', { class: 'upl' },
      h('summary', {}, h('span', { class: 'upl-plus', 'aria-hidden': 'true' }, '+'), 'העלאת התרגיל'),
      h('p', { class: 'muted small', style: 'margin-top:0' }, slots
        ? 'כתבו שם, ובכל סעיף בחרו קובץ PDF או תמונה JPG/PNG (עד 10MB). אפשר להחליף או להסיר בכל עת.'
        : 'הגיליון להגשה: PDF (עד 4MB) או תמונה JPG/PNG, ושם. בגלריה יוצג העמוד הראשון.'),
      slots ? h('div', { class: 'upl-row' }, names, code) : h('div', { class: 'upl-row' }, file, preview),
      slots ? h('div', { class: 'slots' }, slotBoxes) : h('div', { class: 'upl-row' }, names, caption, code, send),
      slots ? null : msg);
    form.hidden = true;
    const closedNote = h('div', { class: 'closed-note', role: 'status', hidden: true }, 'ההגשה נסגרה. לא ניתן להעלות עבודות נוספות.');

    let previewUrl = '';
    file.addEventListener('change', () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const f = file.files[0];
      const pdf = GalleryTools.isPdfFile(f);
      previewUrl = f && !pdf ? URL.createObjectURL(f) : '';
      preview.src = previewUrl;
      preview.hidden = !f || pdf;
      msg.className = 'upl-msg';
      msg.textContent = pdf ? 'קובץ PDF: העמוד הראשון יוצג בגלריה, והקובץ המלא יהיה זמין להורדה.' : '';
      if (pdf) msg.className = 'upl-msg info';
    });

    async function submit() {
      if (busy) return;
      const f = file.files[0];
      const nm = names.value.trim();
      msg.className = 'upl-msg';
      if (!f) { msg.textContent = GALLERY_ERRORS['not-image']; return; }
      if (nm.length < 2) { msg.textContent = GALLERY_ERRORS.name; return; }
      busy = true; send.disabled = true; msg.textContent = 'מכווץ ומעלה…';
      try {
        const p = await GalleryTools.prepare(f);
        const fd = new FormData();
        fd.append('name', nm); fd.append('caption', caption.value.trim());
        fd.append('w', p.w); fd.append('h', p.h);
        if (code.value.trim()) fd.append('code', code.value.trim());
        fd.append('full', p.full, 'full.jpg'); fd.append('thumb', p.thumb, 'thumb.jpg');
        if (p.pdf) fd.append('pdf', p.pdf, 'exercise.pdf');
        const r = await galleryApi('POST', fd, ex);
        if (r.ok) {
          mem.set('galName', nm);
          file.value = ''; caption.value = ''; preview.hidden = true;
          msg.className = 'upl-msg ok'; msg.textContent = 'התמונה הועלתה ומוצגת בגלריה.';
          form.open = false; // הסרגל נסגר והגלריה נראית; ההודעה מוצגת מעליו
          await refresh();
          info.textContent = 'התמונה הועלתה ומוצגת בגלריה.'; info.className = 'small upl-ok';
          setTimeout(() => { info.className = 'muted small'; draw(); }, 5000);
        } else {
          const e = (r.data || {}).error;
          if (e === 'code') code.hidden = false;
          msg.textContent = GALLERY_ERRORS[e] || (r.status === 413 ? GALLERY_ERRORS.size : 'ההעלאה נכשלה. נסו שוב.');
        }
      } catch (e) {
        msg.textContent = GALLERY_ERRORS[e.message] || 'ההעלאה נכשלה. נסו שוב.';
      }
      busy = false; send.disabled = false;
    }
    send.addEventListener('click', submit);

    // ---- גלריה ----
    function draw() {
      form.hidden = !live || isLocked || isClosed();
      closedNote.textContent = isLocked ? 'ההעלאה לתרגיל זה תיפתח בהמשך.' : 'ההגשה נסגרה. לא ניתן להעלות עבודות נוספות.';
      closedNote.hidden = !(live && (isLocked || isClosed()));
      slotBoxes.forEach((b) => b.update());
      // סכמות קודם: ✓ ואחר כך ללא סימון ואחר כך ✗ (בתוך כל דרגה: סדר השרת, החדש ראשון). התכניות נאספות בתיקייה בתחתית העמוד
      const rank = (it) => (it.review === 'ok' ? 0 : it.review === 'no' ? 2 : 1);
      if (slots) items.sort((a, b) => (a.slot === 'scheme' ? 0 : 1) - (b.slot === 'scheme' ? 0 : 1) || (a.slot === 'scheme' && b.slot === 'scheme' ? rank(a) - rank(b) : 0));
      const folder = !!slots && slots.some((x) => x.id === 'plan') && slots.some((x) => x.id === 'scheme');
      const mainItems = folder ? items.filter((it) => it.slot !== 'plan') : items;
      const folderItems = folder ? items.filter((it) => it.slot === 'plan') : [];
      info.textContent = live === false ? 'הגלריה לא זמינה כרגע.' : live && items.length ? items.length + ' תוצרים · לחצו על תמונה להגדלה' : '';
      const reviewTxt = (it) => (it.review === 'ok' ? 'מאושר' : it.review === 'no' ? 'נדחה' : '');
      const label = (it) => it.name || (it.mine ? 'העבודה שלי' : slotLabel(it.slot) || 'עבודה');
      const cap = (it) => [slotLabel(it.slot), reviewTxt(it), it.caption, it.anon ? '' : 'הועלה ' + fmtUpload(it.ts)].filter(Boolean).join(' · ');
      const lbOf = (list) => list.map((it) => (it.pdf
        ? { src: imgUrl(it.id, 'full'), title: label(it), caption: cap(it), openUrl: imgUrl(it.id, 'pdf'), openLabel: 'פתיחת ה-PDF המלא' }
        : { src: imgUrl(it.id, 'full'), title: label(it), caption: cap(it), openUrl: imgUrl(it.id, 'full') }));
      const cards = (list) => { const lb = lbOf(list); return list.map((it, i) =>
        h('figure', { class: 'gal-item' },
          h('button', { class: 'gal-btn', type: 'button', 'aria-label': 'הגדלה: ' + label(it), onclick: () => GalleryTools.openLightbox(lb, i) },
            h('img', { src: imgUrl(it.id, 'thumb'), alt: label(it) + (it.caption ? ': ' + it.caption : ''), loading: 'lazy', width: it.w, height: it.h }),
            it.pdf ? h('span', { class: 'pdf-badge' }, 'PDF') : null,
            it.review ? h('span', { class: 'rev-badge ' + it.review, role: 'img', 'aria-label': reviewTxt(it), title: reviewTxt(it) }, it.review === 'ok' ? '✓' : '✗') : null),
          h('figcaption', {}, it.anon && !it.mine ? null : h('strong', {}, label(it)), it.slot ? h('span', { class: 'gal-slot' }, slotLabel(it.slot)) : null, it.caption ? h('span', {}, it.caption) : null,
            it.anon ? null : h('span', { class: 'gal-time' }, 'הועלה ' + fmtUpload(it.ts)),
            it.mine ? h('button', { class: 'mini', type: 'button', onclick: () => remove(it) }, 'מחיקה') : null))); };
      grid.replaceChildren(...(live && !items.length
        ? [h('p', { class: 'muted' }, 'עדיין לא הועלו תוצרים. לחצו על ״העלאת התרגיל״ כדי להיות הראשונים.')]
        : cards(mainItems)));
      folderSum.textContent = 'תכניות קומת קרקע (' + folderItems.length + ')';
      folderGrid.replaceChildren(...cards(folderItems));
      folderBox.hidden = !folderItems.length;
    }
    async function remove(it) {
      if (!confirm('למחוק את התוצר' + (it.name ? ' של ״' + it.name + '״' : ' שלכם') + '?')) return;
      try { await galleryApi('POST', { action: 'delete', id: it.id }, ex); } catch (e) { /* ייטען מחדש */ }
      await refresh();
    }
    async function refresh() {
      try {
        const r = await galleryApi('GET', null, ex);
        if (r.ok && r.data && Array.isArray(r.data.items)) { items = r.data.items; live = true; } else live = false;
      } catch (e) { if (live === null) live = false; }
      draw();
    }

    stopPolling();
    // ברגע שהזמן נגמר הטופס נסגר בלי רענון (setTimeout מוגבל לכ-24 ימים)
    if (dl && !isClosed() && dl.getTime() - Date.now() < 2000000000) closeTimer = setTimeout(draw, dl.getTime() - Date.now() + 500);
    refresh().then(() => { if (live) pollTimer = setInterval(() => { if (!document.hidden) refresh(); }, isClass ? 5000 : 30000); });
    const exTitle = (((D.exercises || {}).items || []).find((x) => x.n === ex) || {}).title;
    const exPart = (((D.exercises || {}).items || []).find((x) => x.n === ex) || {}).part;
    let dlBox = null;
    if (dl) {
      const ico = h('span', { class: 'cd-ico' });
      ico.innerHTML = TIMER_ICON;
      dlBox = h('div', { class: 'dl-box' }, ico,
        h('span', { class: 'dl-txt' }, h('b', {}, 'מועד הגשה: '), fmtDeadline(dl)),
        h('span', { class: 'dl-left' }, 'נותר: ', countdown(dl)));
    }
    // באנר בדף תרגיל 4: כניסה לגלריית הכיתה הזמנית, כל עוד היא פתוחה
    const classItem = ((D.exercises || {}).items || []).find((x) => x.liveClass);
    const classDl = classItem ? deadlineOf(classItem) : null;
    const banner = ex === 4 && classItem && (!classDl || Date.now() < classDl.getTime())
      ? h('a', { class: 'live-mini', href: '#/app/exercises/' + classItem.n, title: 'גלריית כיתה זמנית' },
        h('b', {}, 'גלריית כיתה'), h('span', {}, 'שיעור 8.12.2026'))
      : null;
    if (isClass) {
      return [h('p', {}, link('← חזרה לתרגיל 4', '#/app/exercises/4')), h('div', { class: 'ex-head' }, h('h1', {}, exItem.heading || 'גלריית כיתה')),
        exTitle ? h('p', { class: 'ex-title' }, exTitle) : null, exItem.intro ? h('p', {}, exItem.intro) : null,
        closedNote, info, form, grid];
    }
    return [subtabs, h('div', { class: 'ex-head' }, h('h1', {}, 'תרגיל ' + ex), h('div', { class: 'ex-btns' }, banner, reqBtn)), exTitle ? h('p', { class: 'ex-title' }, exTitle) : null, exItem.weight ? h('p', { class: 'ex-weight' }, 'משקל בציון הסופי: ', h('b', {}, exItem.weight)) : null, exPart ? h('p', { class: 'ex-part' }, exPart) : null, dlBox, closedNote, info, form, grid, folderBox];
  }

  /* ---------- הנחיות לתרגיל הפרזנטציה (קורס רקע) ---------- */

  function guide() {
    const G = D.presentations.guide || {};
    const out = [
      h('p', { class: 'crumb' }, link('→ חזרה לרשימת הנושאים והשיבוץ', '#/bg/presentations')),
      h('h1', {}, G.title || 'הנחיות'),
    ];
    if (G.intro) out.push(h('p', { class: 'lead-line' }, G.intro));
    if ((G.facts || []).length) {
      out.push(h('div', { class: 'tiles' }, G.facts.map((f) => h('div', { class: 'tile' }, h('div', { class: 'pct' }, f.big), h('div', { class: 'lbl' }, f.label)))));
    }
    (G.sections || []).forEach((s) =>
      out.push(
        h('section', { class: 'gsec' + (s.kind === 'warn' ? ' warn' : '') },
          h('h2', {}, s.title),
          h('ul', { class: 'clean' }, (s.points || []).map((p) => h('li', {}, p)))))
    );
    out.push(h('p', { style: 'margin-top:1.6em' }, h('a', { class: 'btn', href: '#/bg/presentations' }, 'לבחירת נושא ושיבוץ')));
    return out;
  }

  const PAGES = {
    bg: { '': courseHome, schedule, presentations, guide },
    app: { '': courseHome, schedule, exercises, tools, materials },
  };


  /* ---------- סקר אנונימי: חלון קופץ בדף הראשי, כרטיס קבוע ודף מילוי (#/poll) ---------- */

  const POLL_API = '/api/polls';
  const livePoll = () => (((D.polls || {}).items || [])[0]) || null;
  const pollOpen = (p) => !!p && (!p.deadline || Date.now() < Date.parse(p.deadline));
  async function pollApi(method, body, id) {
    const opts = { method, cache: 'no-store', headers: { 'X-Token': myToken() } };
    if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify({ ...body, id }); }
    const r = await fetch(POLL_API + (method === 'GET' ? '?id=' + encodeURIComponent(id) : ''), opts);
    let data = null;
    try { data = await r.json(); } catch (e) { /* תשובה ריקה */ }
    return { ok: r.ok, status: r.status, data };
  }
  const POLL_ERRORS = { closed: 'הסקר נסגר.', answers: 'חסרה תשובה, או שהתשובה אינה תקינה.', token: 'לא ניתן לזהות את הדפדפן. נסו לרענן את הדף.', size: 'התשובות ארוכות מדי.' };
  const sessionGet = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const sessionSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* ללא אחסון: החלון יופיע שוב */ } };

  // כרטיס בדף הראשי: מציג אם כבר ענו, ומאפשר לעדכן
  function pollCard() {
    const p = livePoll();
    if (!pollOpen(p)) return null;
    const sub = h('div', { class: 'small muted' }, 'נסגר ב-' + fmtDeadline(new Date(p.deadline)));
    const btn = h('a', { class: 'btn', href: '#/poll' }, 'למילוי הסקר');
    const card = h('div', { class: 'note poll-card' }, h('strong', {}, p.title), h('div', {}, 'אנונימי · כ-5 דקות'), sub, btn);
    pollApi('GET', null, p.id).then((r) => { if (r.ok && r.data && r.data.answered) { btn.textContent = 'עדכון התשובות'; card.insertBefore(h('div', { class: 'upl-ok small' }, 'כבר ענית. תודה!'), sub); } }).catch(() => {});
    return card;
  }

  // חלון קופץ: פעם אחת בכל כניסה לאתר, ורק למי שעוד לא ענה
  async function maybePollPopup() {
    const p = livePoll();
    if (!pollOpen(p) || sessionGet('pollDismiss:' + p.id)) return;
    let r;
    try { r = await pollApi('GET', null, p.id); } catch (e) { return; }
    if (!r.ok || !r.data || !r.data.open || r.data.answered) return;
    if (document.querySelector('.modal') || (location.hash.replace(/^#\/?/, '') !== '')) return; // רק בדף הראשי
    const root = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': p.title });
    const shut = () => { sessionSet('pollDismiss:' + p.id, '1'); document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; root.remove(); };
    const onKey = (e) => { if (e.key === 'Escape') shut(); };
    const prev = document.body.style.overflow;
    root.append(h('div', { class: 'modal-card' },
      h('button', { class: 'modal-x', type: 'button', 'aria-label': 'סגירה', onclick: shut }, '✕'),
      h('h2', {}, p.title),
      h('p', {}, p.intro),
      h('p', { class: 'small muted' }, 'נסגר ב-' + fmtDeadline(new Date(p.deadline))),
      h('div', { class: 'upl-row', style: 'margin-top:14px' },
        h('button', { class: 'btn', type: 'button', onclick: () => { sessionSet('pollDismiss:' + p.id, '1'); document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; root.remove(); location.hash = '#/poll'; } }, 'למילוי הסקר'),
        h('button', { class: 'mini', type: 'button', onclick: shut }, 'לא עכשיו'))));
    root.addEventListener('click', (e) => { if (e.target === root) shut(); });
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.append(root);
  }

  // דף הסקר
  function pollPage() {
    const p = livePoll();
    if (!p) return [h('div', { class: 'note' }, 'אין סקר פעיל כרגע.'), h('p', {}, link('חזרה לדף הראשי', '#/'))];
    const qs = p.questions || [];
    const answers = {};
    const msg = h('div', { class: 'upl-msg', role: 'status' });
    const progress = h('p', { class: 'muted small' });
    const send = h('button', { class: 'btn', type: 'button' }, 'שליחה');
    const boxes = {};
    const refreshProgress = () => {
      const need = qs.filter((q) => !q.optional);
      progress.textContent = 'נענו ' + need.filter((q) => answers[q.id] != null && answers[q.id] !== '').length + ' מתוך ' + need.length + ' שאלות חובה';
    };
    const setAns = (q, v) => { answers[q.id] = v; boxes[q.id].classList.remove('missing'); refreshProgress(); };
    const qBox = (q, i) => {
      let body;
      if (q.type === 'choice') {
        body = h('div', { class: 'pq-opts' }, q.options.map((o) => h('label', { class: 'pq-opt' },
          h('input', { type: 'radio', name: q.id, value: o.id, onchange: () => setAns(q, o.id) }), h('span', {}, o.label))));
      } else if (q.type === 'scale') {
        body = h('div', { class: 'pq-scale' },
          h('div', { class: 'pq-dots' }, [1, 2, 3, 4, 5].map((n) => h('label', { class: 'pq-dot' },
            h('input', { type: 'radio', name: q.id, value: n, onchange: () => setAns(q, n) }), h('span', {}, String(n))))),
          h('div', { class: 'pq-ends' }, h('span', {}, '1 – ' + q.min), q.mid ? h('span', { class: 'pq-mid' }, '3 – ' + q.mid) : null, h('span', {}, '5 – ' + q.max)));
      } else {
        body = h('textarea', { rows: 4, maxlength: 1000, 'aria-label': q.text, oninput: (e) => { answers[q.id] = e.target.value; refreshProgress(); } });
      }
      const box = h('div', { class: 'pq', role: 'group', 'aria-label': q.text }, h('h3', { class: 'pq-title' }, (i + 1) + '. ' + q.text + (q.optional ? ' (לא חובה)' : '')), body);
      boxes[q.id] = box;
      return box;
    };
    const form = h('div', { class: 'pq-list' }, qs.map(qBox));
    const closed = h('div', { class: 'closed-note', role: 'status', hidden: true }, 'הסקר נסגר. תודה לכל מי שענה!');
    const prefill = (saved) => {
      Object.keys(saved || {}).forEach((id) => {
        const q = qs.find((x) => x.id === id); if (!q) return;
        answers[id] = saved[id];
        if (q.type === 'text') boxes[id].querySelector('textarea').value = saved[id] || '';
        else { const r = boxes[id].querySelector('input[value="' + saved[id] + '"]'); if (r) r.checked = true; }
      });
      refreshProgress();
    };
    send.addEventListener('click', async () => {
      const missing = qs.filter((q) => !q.optional && (answers[q.id] == null || answers[q.id] === ''));
      qs.forEach((q) => boxes[q.id].classList.toggle('missing', missing.includes(q)));
      msg.className = 'upl-msg';
      if (missing.length) { msg.textContent = 'נא לענות על כל שאלות החובה (' + missing.length + ' חסרות, מסומנות באדום).'; boxes[missing[0].id].scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      send.disabled = true; msg.textContent = 'שולח…';
      try {
        const r = await pollApi('POST', { action: 'submit', answers, v: p.scaleVersion || 1 }, p.id);
        if (r.ok) { msg.className = 'upl-msg ok'; msg.textContent = 'התשובות נשמרו. תודה! אפשר לחזור ולעדכן עד סגירת הסקר.'; send.textContent = 'עדכון התשובות'; }
        else msg.textContent = POLL_ERRORS[(r.data || {}).error] || 'השליחה נכשלה. נסו שוב.';
      } catch (e) { msg.textContent = 'השליחה נכשלה. נסו שוב.'; }
      send.disabled = false;
    });
    refreshProgress();
    if (!pollOpen(p)) { form.hidden = true; send.hidden = true; progress.hidden = true; closed.hidden = false; }
    else pollApi('GET', null, p.id).then((r) => {
      if (!r.ok || !r.data) return;
      if (!r.data.open) { form.hidden = true; send.hidden = true; progress.hidden = true; closed.hidden = false; return; }
      if (r.data.answered) { prefill(r.data.answers); send.textContent = 'עדכון התשובות'; msg.className = 'upl-msg ok'; msg.textContent = 'כבר ענית על הסקר. אפשר לעדכן את התשובות ולשלוח שוב.'; }
    }).catch(() => {});
    return [
      h('p', {}, link('← חזרה לדף הראשי', '#/')),
      h('div', { class: 'ex-head' }, h('h1', {}, p.title)),
      h('p', {}, p.intro),
      h('p', { class: 'small muted' }, 'נסגר ב-' + fmtDeadline(new Date(p.deadline))),
      closed, progress, form, h('div', { class: 'upl-row', style: 'margin:14px 0' }, send), msg,
    ];
  }

  function render() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (parts[0] in LEGACY) { location.replace(LEGACY[parts[0]]); return; }

    stopPolling();
    const k = KEYS.includes(parts[0]) ? parts[0] : null;
    if (k === 'app' && parts[1] === 'gallery') { location.replace('#/app/exercises/1'); return; }
    let page = k ? parts[1] || '' : '';
    if (k && !(page in PAGES[k])) page = '';

    document.body.dataset.course = k || '';
    // דף ההנחיות שייך ללשונית "פרזנטציות"
    const tabPage = page === 'guide' ? 'presentations' : page;
    header(k, tabPage);
    const isPoll = parts[0] === 'poll';
    const view = isPoll ? pollPage : (k ? PAGES[k][page] : home);
    app.replaceChildren(...view(k, parts[2]).filter(Boolean));
    startTick();
    if (view === home) maybePollPopup();

    const tab = k && TABS[k].find(([p]) => p === tabPage);
    if (isPoll) { document.title = (livePoll() ? livePoll().title : 'סקר') + ' · ' + D.course.title; window.scrollTo(0, 0); return; }
    document.title = (k ? LABEL[k] + (page ? ' · ' + (page === 'guide' ? 'הנחיות' : tab[1]) : '') + ' · ' : '') + D.course.title;
    window.scrollTo(0, 0);
  }

  Promise.all(FILES.map((f) => fetch('data/' + f + '.json', { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(f);
    return r.json();
  })))
    .then((res) => {
      FILES.forEach((f, i) => (D[f] = res[i]));
      document.getElementById('foot-text').textContent = D.course.footer || '';
      const mail = (D.course.lecturer || {}).email;
      if (mail) document.getElementById('foot-contact').append('ליצירת קשר: ', h('a', { href: 'mailto:' + mail }, mail));
      window.addEventListener('hashchange', render);
      render();
    })
    .catch((err) => {
      app.replaceChildren(
        h('div', { class: 'note' },
          h('p', {}, 'לא הצלחנו לטעון את תוכן האתר (' + err.message + ').'),
          h('p', { class: 'small' }, 'אם פתחתם את הקובץ ישירות מהמחשב, יש לפתוח אותו דרך כתובת האתר או דרך שרת מקומי.')
        )
      );
    });
})();
