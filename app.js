(() => {
'use strict';
// Keep references: the prompter moves to another document when it floats, where getElementById can't see it.
const els = {}; document.querySelectorAll('[id]').forEach(e => { els[e.id] = e; });
const $ = id => els[id];
const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
const fmt = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };

const ICONS = {
  restart: '<path d="M4 4.5V9h4.5"/><path d="M5.2 15a7.5 7.5 0 1 0 1.3-7.6L4 9"/>',
  back: '<path d="M11.5 6.5 6 12l5.5 5.5M18.5 6.5 13 12l5.5 5.5"/>',
  fwd: '<path d="M12.5 6.5 18 12l-5.5 5.5M5.5 6.5 11 12l-5.5 5.5"/>',
  play: '<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M12 6v12M6 12h12"/>',
  mirror: '<path d="M12 3v18" stroke-dasharray="2 2.4"/><path d="M9 7 4 17h5zM15 7l5 10h-5z"/>',
  mic: '<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  notch: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M8.5 4.5v1.8a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V4.5"/>',
  pip: '<rect x="3" y="4.5" width="18" height="15" rx="2.6"/><rect x="11.5" y="10.5" width="7" height="6" rx="1.3" fill="currentColor" stroke="none"/>',
  sliders: '<path d="M4 7.5h9.5M18.5 7.5H20M4 16.5h3.5M12.5 16.5H20"/><circle cx="16" cy="7.5" r="2.3"/><circle cx="10" cy="16.5" r="2.3"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'
};
const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
document.querySelectorAll('[data-ic]').forEach(b => b.innerHTML = svg(b.dataset.ic));

/*ENGINE-START*/
/* ---------- voice engine: lines up what was heard with the script ----------
   Works across scripts, so Hindi speech (Devanagari) can follow a Hinglish script (Roman). */
const Voice = (() => {
  const norm = w => w.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u093c]/g, '').replace(/\u0901/g, '\u0902').replace(/[^\p{L}\p{N}\p{M}]/gu, '');
  const DEV = /[\u0900-\u097f]/;
  const CONS = { 'क':'k','ख':'k','ग':'g','घ':'g','ङ':'n','च':'c','छ':'c','ज':'j','झ':'j','ञ':'n','ट':'t','ठ':'t','ड':'d','ढ':'d','ण':'n','त':'t','थ':'t','द':'d','ध':'d','न':'n','प':'p','फ':'f','ब':'b','भ':'b','म':'m','य':'y','र':'r','ल':'l','व':'v','श':'s','ष':'s','स':'s','ह':'h','ळ':'l' };
  const VOW = { 'अ':'a','आ':'a','इ':'i','ई':'i','उ':'u','ऊ':'u','ए':'e','ऐ':'e','ऑ':'o','ओ':'o','औ':'o','ऍ':'e','ऋ':'ri' };
  const SIGN = { 'ा':'a','ि':'i','ी':'i','ु':'u','ू':'u','े':'e','ै':'e','ॉ':'o','ो':'o','ौ':'o','ॅ':'e','ृ':'ri' };
  const SPECIAL = { 'यह':'ye','वह':'vo','ये':'ye','वो':'vo','yah':'ye','yeh':'ye','woh':'vo','wo':'vo','voh':'vo','vah':'vo' };
  const tidy = k => k.replace(/([aeiou])n$/, '$1').replace(/([aeiou])h$/, '$1').replace(/(.)\1+/g, '$1');
  function devKey(w) {
    let out = ''; const c = [...w];
    for (let i = 0; i < c.length; i++) {
      const ch = c[i], nx = c[i + 1];
      if (CONS[ch]) { out += CONS[ch]; if (nx && (CONS[nx] || nx === '\u0902' || VOW[nx])) out += 'a'; else if (!nx && c.length === 1) out += 'a'; }
      else if (VOW[ch]) out += VOW[ch];
      else if (SIGN[ch]) out += SIGN[ch];
      else if (ch === '\u0902') out += 'n';
    }
    return tidy(out);
  }
  function romKey(w) {
    return tidy(w.replace(/tion/g, 'san').replace(/ph/g, 'f').replace(/chh?|tch/g, 'C').replace(/sh/g, 's').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/C/g, 'c')
      .replace(/x/g, 'ks').replace(/([aeo])w(?![aeiou])/g, '$1').replace(/w/g, 'v').replace(/z/g, 'j').replace(/([bdgjkt])h/g, '$1')
      .replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u').replace(/aa/g, 'a').replace(/ai|ay|ei|ey/g, 'e').replace(/au|ou/g, 'o').replace(/y(?![aeiou])/g, 'i'));
  }
  const skel = k => k.replace(/[aeiou]/g, '').replace(/n(?=[kgcjtdpbm])/g, '').replace(/m(?=[pb])/g, '').replace(/(.)\1+/g, '$1');
  const STOP = new Set(('a an the and or but of to in on at by for from with as is are was were be been am it its this that these those i we you he she they me us him her them my our your his their so if not no do does did have has had will would can could one there what which who when how '
    + 'ka ki ke ko se me mein main hai hain ho hu hoon tha the thi aur ya to toh bhi hi ne na par pe ye yeh vo wo woh ek jo kya '
    + 'का की के को से में मैं है हैं हो हूं था थे थी और या तो भी ही ने ना पर पे यह ये वह वो एक जो क्या '
    + 'el la los las de y en un una que es se no le les et un une du des est que der die das und ist ein eine zu den von').split(' '));
  const NUMW = new Set(('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand lakh lakhs crore crores million billion percent rupees rupee dollars dollar point '
    + 'ek do teen char chaar paanch panch chhe saat aath nau das bees pachas sau hazaar hazar rupaye pratishat '
    + 'एक दो तीन चार पांच छह सात आठ नौ दस बीस पचास सौ हजार लाख करोड़ रुपये प्रतिशत').split(' ').map(norm));
  function token(raw) {
    const n = norm(raw); if (!n) return null;
    const dev = DEV.test(n), key = SPECIAL[n] || (dev ? devKey(n) : romKey(n));
    return { n, dev, key, sk: skel(key), digit: /\p{N}/u.test(n), num: /\p{N}/u.test(n) || NUMW.has(n), w: STOP.has(n) ? .4 : n.length < 4 ? .8 : 1 };
  }
  function near(a, b, max) { // edit distance, capped
    if (Math.abs(a.length - b.length) > max) return false;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
    return p[b.length] <= max;
  }
  function sim(a, b) {
    if (a.n === b.n) return 1;
    if (a.num && b.num && (a.digit || b.digit)) return a.digit && b.digit ? 0 : .6;
    if (a.digit || b.digit) return 0;
    const L = Math.min(a.n.length, b.n.length);
    if (a.dev === b.dev) {
      if (!a.dev && a.sk.length > 1 && a.key === b.key) return .85;
      if (L >= 7 && near(a.n, b.n, 2)) return .75;
      if (L >= 4 && a.n[0] === b.n[0] && near(a.n, b.n, 1)) return .75;
      return 0;
    }
    if (a.key === b.key) return .95;
    if (a.sk.length < 2 || b.sk.length < 2) return 0;
    if (a.sk === b.sk) return a.sk.length > 2 || a.key[0] === b.key[0] ? .85 : .5;
    return Math.min(a.sk.length, b.sk.length) >= 4 && near(a.sk, b.sk, 1) ? .65 : 0;
  }
  const TAIL = 8, BACK = 40, AHEAD = 70;
  // Evidence needed to move d words: small steps are cheap, big jumps need a run of matches.
  // One long word that appears only once nearby ("teleprompter") is enough to catch up a few words.
  const landmark = (words, at, j, a, s) => s >= .95 && a.n.length >= 8 && j - at >= 3 && j - at <= 7
    && words.slice(Math.max(0, at - 12), at + 25).filter(w => sim(a, w) >= .75).length === 1;
  const need = d => d < 0 ? 2.6 : d <= 2 ? .7 : d <= 6 ? 1.5 : d <= 15 ? 2.3 : 3.1;
  // Lines up the last few heard words with words[lo..hi]. Returns, for each end point, the score and how many words matched.
  function align(words, lo, hi, t) {
    const m = hi - lo; let prev = new Float64Array(m + 1), pHits = new Int16Array(m + 1), end;
    for (const a of t) {
      const row = new Float64Array(m + 1), hits = new Int16Array(m + 1); end = new Uint8Array(m + 1);
      for (let j = 1; j <= m; j++) {
        const b = words[lo + j - 1], s = sim(a, b);
        let v = 0, h = 0;
        const up = prev[j] - (a.num ? .05 : .35), left = row[j - 1] - (b.num ? .05 : .35);
        if (up > v) { v = up; h = pHits[j]; }
        if (left > v) { v = left; h = hits[j - 1]; }
        if (s > 0) { const d = prev[j - 1] + s * Math.min(a.w, b.w); if (d >= v) { v = d; h = pHits[j - 1] + 1; end[j] = 1; } }
        row[j] = v; hits[j] = h;
      }
      prev = row; pHits = hits;
    }
    return { row: prev, hits: pHits, end };
  }
  // seek: the reader has just scrolled or tapped, so they may start anywhere near here.
  function locate(words, at, heard, seek) {
    const t = heard.slice(-TAIL), n = t.length; if (!n) return at;
    const lo = Math.max(0, at - BACK), hi = Math.min(words.length, at + AHEAD), m = hi - lo;
    const { row, hits, end } = align(words, lo, hi, t);
    const hold = at > lo ? row[at - lo] : 0; // how well "stay here" explains what was heard
    let best = at, bestV = -Infinity, near = 0; // near: how well the words fit right around here
    for (let j = Math.max(1, at - lo - 6); j <= Math.min(m, at - lo + 6); j++) near = Math.max(near, row[j]);
    for (let j = 1; j <= m; j++) {
      const d = lo + j - at;
      if (!end[j] || d === 0 && !seek) continue;
      if (seek && d >= -15 && d <= 25 && row[j] >= 1.3 && hits[j] >= 2) {
        const v = row[j] - Math.abs(d) * .03; if (v > bestV) { bestV = v; best = lo + j; } continue;
      }
      if (d === 0) continue;
      const mark = landmark(words, at, lo + j, t[n - 1], sim(t[n - 1], words[lo + j - 1]));
      if (!mark && row[j] < (at === 0 && d === 1 ? .4 : need(d))) continue;
      if (!mark && d > 6 && hits[j] < 3 || d > 15 && hits[j] < 4) continue;
      if (d < 0 && (hits[j] < 4 || row[j] < hold + 1)) continue;
      if (!mark && d > 2 && row[j] < hold + .3) continue;
      if (!mark && d > 6 && row[j] < near + .8) continue; // a repeated line further on is no reason to leave
      const v = row[j] - Math.abs(d) * (d < 0 ? .04 : .02);
      if (v > bestV) { bestV = v; best = lo + j; }
    }
    return best;
  }
  // Lost for a while: look through the whole script, but only move for a long match that fits one place clearly best.
  function search(words, at, heard) {
    const t = heard.slice(-TAIL); if (t.length < 5) return at;
    const { row, hits, end } = align(words, 0, words.length, t);
    let b = 0; for (let j = 1; j < row.length; j++) if (end[j] && hits[j] >= 5 && row[j] > row[b]) b = j;
    if (!b || row[b] < 3.4 || row[b] < row[at] + 1) return at;
    for (let j = 1; j < row.length; j++) if (Math.abs(j - b) > TAIL && row[j] > row[b] - .8) return at; // could be either place
    return b;
  }
  return { token, sim, locate, search, norm };
})();
/*ENGINE-END*/

/* ---------- anonymous usage counts ----------
   Off until a GoatCounter site code is set in index.html. Sends only the names below: never scripts, speech or any ID. */
const GC = (document.querySelector('meta[name=goatcounter]') || {}).content || '';
const COUNT_ON = /^[a-z0-9-]{2,50}$/.test(GC) && !inFrame && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl;
const counted = new Set();
function count(name, page) {
  if (!COUNT_ON || store.get('prompter.nocount', 0) || (!page && counted.has(name))) return;
  counted.add(name);
  const ref = new URLSearchParams(location.search).get('ref'); let from = '';
  try { from = /^[\w-]{1,30}$/.test(ref || '') ? ref : document.referrer ? new URL(document.referrer).origin : ''; } catch (e) {}
  if (from === location.origin) from = '';
  const q = new URLSearchParams({ p: page ? '/prompter' : name, t: page ? 'Prompter' : name, r: page ? from : '', rnd: Math.random().toString(36).slice(2, 8) });
  if (!page) q.set('e', 'true'); if (navigator.webdriver) q.set('b', '151');
  new Image().src = `https://${GC}.goatcounter.com/count?${q}`;
}
function countVisit() {
  if (!COUNT_ON) return;
  count('visit', true);
  const day = Math.floor(Date.now() / 864e5), v = store.get('prompter.days', null);
  const first = v && Number.isFinite(v.first) ? v.first : day, last = v && Number.isFinite(v.last) ? v.last : day;
  if (day > last) { count('came-back-another-day'); if (day - first >= 7) count('still-using-after-a-week'); }
  store.set('prompter.days', { first, last: day });
}

/* ---------- settings ---------- */
const INDIA = /^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
const HOME_LANG = INDIA || /-IN$/i.test(navigator.language) ? 'en-IN' : /^en-GB/i.test(navigator.language) ? 'en-GB' : 'en-US';
const DEF = { fontSize: 56, lineHeight: 1.35, width: 78, wpm: 140, align: 'left', font: 'sans', theme: 'dark', mirrorX: false, mirrorY: false, countdown: 3, guide: true, guidePos: 33, fade: true, lang: HOME_LANG, said: true, notch: false, notchW: 620, notchH: 190 };
// Saved data can be damaged or edited by hand, so every value is checked before use.
const RANGE = { fontSize: [20, 140], lineHeight: [1, 2], width: [40, 100], wpm: [40, 260], guidePos: [15, 60], notchW: [360, 1000], notchH: [110, 420] };
const ONEOF = { align: ['left', 'center'], font: ['sans', 'round', 'serif', 'mono'], theme: ['dark', 'light', 'amber'], countdown: [0, 3, 5], lang: [...$('panel').querySelectorAll('select option')].map(o => o.value) };
function cleanSettings(raw) {
  const out = Object.assign({}, DEF); if (!raw || typeof raw !== 'object') return out;
  for (const k in DEF) {
    const v = raw[k];
    if (RANGE[k]) { if (Number.isFinite(v)) out[k] = clamp(v, ...RANGE[k]); }
    else if (ONEOF[k]) { if (ONEOF[k].includes(v)) out[k] = v; }
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}
const S = cleanSettings(store.get('prompter.settings', {}));
if (!store.get('prompter.lang2', 0)) { if (S.lang === 'en-US') S.lang = HOME_LANG; store.set('prompter.lang2', 1); } // once: the old default was always US English
const saveS = () => store.set('prompter.settings', S);

/* ---------- scripts ---------- */
// Phones and tablets have no keyboard shortcuts and no floating window, so they get their own wording.
const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
const PLAY = TOUCH ? 'tap Play' : 'press Space';
const SAMPLE_KEYS = `Hi. This script is listening to me, and it moves as I speak.

Press Start with voice, allow the microphone, and read this out loud.

Now stop reading and say something of your own. Tell me what you ate today. [go off script]

See? It waited for me. I carry on from here, and it picks up in the same place.

I can also skip a line, or say a line twice, and it finds me again.

On a video call, press Float and drag the small window under your webcam.

Now replace this with your own script. Look at the camera, take a breath, and go.`;
const SAMPLE_TOUCH = `Hi. This script is listening to me, and it moves as I speak.

Tap Start with voice, allow the microphone, and read this out loud.

Now stop reading and say something of your own. Tell me what you ate today. [go off script]

See? It waited for me. I carry on from here, and it picks up in the same place.

I can also skip a line, or say a line twice, and it finds me again.

To scroll without my voice, I tap the text once, and tap again to pause.

Now replace this with your own script. Look at the camera, take a breath, and go.`;
const SAMPLE = TOUCH ? SAMPLE_TOUCH : SAMPLE_KEYS;

const MAX_BODY = 1000000;
const num = (v, d = 0) => Number.isFinite(v) ? v : d;
function cleanScript(s) {
  if (!s || typeof s !== 'object' || typeof s.body !== 'string') return null;
  const out = { id: /^[\w-]{1,40}$/.test(s.id) ? String(s.id) : uid(), title: typeof s.title === 'string' ? s.title.slice(0, 200) : 'Untitled script', body: s.body.slice(0, MAX_BODY), updated: clamp(num(s.updated, Date.now()), 0, Date.now()), goal: clamp(Math.round(num(s.goal)), 0, 21600) };
  if (s.last && Number.isFinite(s.last.time) && Number.isFinite(s.last.wpm) && Number.isFinite(s.last.n)) out.last = { time: s.last.time, wpm: s.last.wpm, n: s.last.n };
  return out;
}
const cleanList = v => { const seen = new Set(); return (Array.isArray(v) ? v : []).map(cleanScript).filter(s => s && !seen.has(s.id) && seen.add(s.id)); };
let open = false, pipWin = null;
const W = () => pipWin || window;
let scripts = cleanList(store.get('prompter.scripts', null));
// An older welcome script that nobody edited is swapped for the current one.
scripts.forEach(s => { if (s.title === 'Welcome to Prompter' && s.body.startsWith('Hi, I\'m reading this from a teleprompter') && [517, 520].includes(s.body.length)) s.body = SAMPLE; });
if (!scripts.length) scripts = [{ id: uid(), title: 'Welcome to Prompter', body: SAMPLE, updated: Date.now() }];
let curId = store.get('prompter.current', scripts[0].id);
if (!scripts.some(s => s.id === curId)) curId = scripts[0].id;
const cur = () => scripts.find(s => s.id === curId);
let dirty = false, warned = 0;
function saveScripts() {
  const ok = store.set('prompter.scripts', scripts); store.set('prompter.current', curId);
  if (ok) dirty = false;
  else if (Date.now() - warned > 20000) { warned = Date.now(); toast('Couldn’t save: this browser’s storage is full or blocked. Use Back up to keep a copy.'); }
  return ok;
}
const flush = () => { if (dirty) { clearTimeout(saveT); saveScripts(); } };
// Another tab may have changed the library: take its version, but keep anything typed here that isn't saved yet.
function pull() {
  const theirs = cleanList(store.get('prompter.scripts', null)); if (!theirs.length) return;
  const mine = cur(), match = theirs.find(s => s.id === curId);
  if (dirty && mine) { if (match) theirs[theirs.indexOf(match)] = mine; else theirs.push(mine); }
  scripts = theirs;
  if (!cur()) { if (open) closePrompter(); curId = scripts[0].id; }
  if (bodyEl.value !== cur().body || titleEl.value !== cur().title) { if (open) closePrompter(); loadEditor(); syncGoal(); } else renderList();
}
window.addEventListener('storage', e => { if (e.key === 'prompter.scripts') pull(); });
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else { pull(); awake(); if (resume && open && !playing && !voiceOn) startVoice(); } });

const app = $('app'), titleEl = $('title'), bodyEl = $('body');

function when(t) {
  const d = new Date(t), n = new Date();
  if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
function renderList() {
  const q = $('search').value.trim().toLowerCase();
  const items = [...scripts].sort((a, b) => b.updated - a.updated)
    .filter(s => !q || (s.title + ' ' + s.body).toLowerCase().includes(q));
  $('list').innerHTML = items.map(s => {
    const prev = s.body.replace(/\s+/g, ' ').trim().slice(0, 80) || 'No text';
    return `<li class="${s.id === curId ? 'sel' : ''}"><button data-id="${esc(s.id)}"><b>${esc(s.title || 'Untitled script')}</b><small><time>${esc(when(s.updated))}</time>${esc(prev)}</small></button></li>`;
  }).join('') || '<li class="empty">No matching scripts</li>';
}
function stats() {
  const b = bodyEl.value;
  const w = (b.replace(/\[[^\]]*\]/g, ' ').match(/\S+/g) || []).length;
  const sec = w / S.wpm * 60 + pauseTotal(b);
  $('stats').textContent = `${w.toLocaleString()} words · about ${sec < 60 ? Math.max(w ? 5 : 0, Math.round(sec / 5) * 5) + ' sec' : fmt(sec)} at ${S.wpm} words/min`;
}
function loadEditor() { const s = cur(); titleEl.value = s.title; bodyEl.value = s.body; stats(); renderList(); }
function select(id) { flush(); if (open) closePrompter(); curId = id; saveScripts(); loadEditor(); syncGoal(); app.classList.remove('sbopen'); }
let saveT;
function touch() {
  const s = cur(); s.title = titleEl.value; s.body = bodyEl.value; s.updated = Date.now();
  stats(); dirty = true; clearTimeout(saveT); saveT = setTimeout(() => { saveScripts(); renderList(); }, 250);
  if (open) { keepAnchor(() => renderText()); }
}
function newScript(title = 'Untitled script', body = '') {
  if (body.length > MAX_BODY) { toast('That’s too long for one script. Split it into parts.'); return; }
  const s = { id: uid(), title: title.slice(0, 200), body, updated: Date.now(), goal: 0 };
  flush(); scripts.push(s); select(s.id);
  if (body && navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => {});
  if (!body) { titleEl.focus(); titleEl.select(); } else bodyEl.focus();
}

$('list').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) select(b.dataset.id); });
$('search').addEventListener('input', renderList);
titleEl.addEventListener('input', touch);
titleEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !(e.metaKey || e.ctrlKey)) { e.preventDefault(); bodyEl.focus(); } });
bodyEl.addEventListener('input', touch);
$('newBtn').addEventListener('click', () => newScript());
$('startBtn').addEventListener('click', openPrompter);
$('voiceStart').addEventListener('click', startWithVoice);
if (!('documentPictureInPicture' in window) || inFrame) { $('floatStart').hidden = true; $('floatBtn').hidden = true; $('pFloat').hidden = true; }
$('floatStart').addEventListener('click', () => { if (!open) openPrompter(); if (open && !pipWin) toggleFloat(); });
const intro = on => { $('intro').hidden = !on; if (!on) store.set('prompter.intro', 1); };
$('introX').addEventListener('click', () => intro(false));
$('introTry').addEventListener('click', () => { intro(false); startWithVoice(); });
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg); return true; } catch (e) { toast('Your browser blocked copying'); return false; } }

/* ---------- share by link: the script travels inside the link, after the #, which browsers don't send to the server ---------- */
const b64 = { to: u => { let s = ''; u.forEach(x => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, from: t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) };
const LIMIT = 300000;
async function squeeze(stream, max) {
  const r = stream.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel(); throw new Error('too big'); } parts.push(value); }
  const out = new Uint8Array(n); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); return out;
}
$('shareBtn').addEventListener('click', async () => {
  const s = cur(); if (!s.body.trim()) { toast('Write something first'); return; }
  if (!('CompressionStream' in window)) { toast('Update your browser to share by link'); return; }
  const raw = new Blob([JSON.stringify({ t: s.title, b: s.body, g: s.goal || 0 })]);
  const url = location.origin + location.pathname + '#s=' + b64.to(await squeeze(raw.stream().pipeThrough(new CompressionStream('deflate-raw')), LIMIT));
  if (url.length > 16000) { toast('This script is too long for a link. Use Export instead.'); return; }
  count('share-link'); copy(url, 'Link copied. Anyone who has it can read this script.');
});
async function openShared() {
  const m = location.hash.match(/^#s=([\w-]+)$/); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const d = JSON.parse(new TextDecoder().decode(await squeeze(new Blob([b64.from(m[1])]).stream().pipeThrough(new DecompressionStream('deflate-raw')), LIMIT)));
    if (typeof d.b !== 'string' || !d.b.trim()) throw new Error('empty');
    const t = String(d.t || 'Shared script').slice(0, 200), same = scripts.find(s => s.body === d.b && s.title === t);
    if (same) { select(same.id); toast('You already have this script'); return; }
    const n = (d.b.match(/\S+/g) || []).length;
    ask('Add this shared script?', `“${t}”, ${n.toLocaleString()} words. Only add scripts from people you know.`, () => {
      newScript(t, d.b); cur().goal = clamp(Math.round(num(d.g)), 0, 21600); saveScripts(); syncGoal(); $('intro').hidden = true; count('open-shared'); toast('Added to your scripts');
    }, 'Add script', false);
  } catch (e) { toast('That link is damaged or incomplete'); }
}
window.addEventListener('hashchange', openShared);
$('copyBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(bodyEl.value); toast('Script copied'); } catch (e) { bodyEl.select(); toast(TOUCH ? 'Tap the selected text, then Copy' : 'Press Ctrl/⌘ + C to copy'); }
});
$('delBtn').addEventListener('click', () => ask(`Delete “${cur().title || 'Untitled script'}”?`, 'You can undo this for a few seconds.', () => {
  if (open) closePrompter();
  const gone = cur();
  scripts = scripts.filter(s => s.id !== curId);
  if (!scripts.length) scripts.push({ id: uid(), title: 'Untitled script', body: '', updated: Date.now() });
  curId = [...scripts].sort((a, b) => b.updated - a.updated)[0].id; saveScripts(); loadEditor(); syncGoal();
  toast('Script deleted', 'Undo', () => { scripts.push(gone); saveScripts(); select(gone.id); toast('Script restored'); });
}));
if (inFrame) $('exportBtn').hidden = true;
$('exportBtn').addEventListener('click', () => {
  const s = cur(); const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([s.body], { type: 'text/plain' }));
  a.download = (s.title || 'script').replace(/[^\w\- ]+/g, '').trim() + '.txt'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
if (inFrame) $('backupBtn').hidden = true;
$('backupBtn').addEventListener('click', () => {
  flush(); const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'prompter', version: 1, scripts })], { type: 'application/json' }));
  a.download = 'prompter-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`Backed up ${scripts.length} script${scripts.length === 1 ? '' : 's'}. Use Import to restore them.`);
});
async function restore(f) {
  try {
    if (f.size > 20e6) throw new Error('big');
    const d = JSON.parse(await f.text()), list = d && d.app === 'prompter' ? cleanList(d.scripts) : [];
    if (!list.length) throw new Error('empty');
    flush(); let n = 0;
    for (const s of list) { const i = scripts.findIndex(x => x.id === s.id); if (i < 0) { scripts.push(s); n++; } else if (s.updated > scripts[i].updated) { scripts[i] = s; n++; } }
    saveScripts(); loadEditor(); syncGoal(); toast(n ? `Restored ${n} script${n === 1 ? '' : 's'}` : 'Your scripts are already up to date');
  } catch (e) { toast('That isn’t a Prompter backup'); }
}
function importFile(f) {
  if (!f) return;
  if (/\.json$/i.test(f.name)) { restore(f); return; }
  if (f.size > 4e6) { toast('That file is too big'); return; }
  if (!/^text\//.test(f.type) && !/\.(txt|md)$/i.test(f.name)) return toast('Import a .txt or .md file, or a Prompter backup');
  const r = new FileReader();
  r.onload = () => { newScript(f.name.replace(/\.[^.]+$/, ''), String(r.result)); toast('Imported ' + f.name); };
  r.readAsText(f);
}
$('importFile').addEventListener('change', e => { importFile(e.target.files[0]); e.target.value = ''; });
const ed = $('editor');
ed.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); ed.classList.add('drop'); } });
ed.addEventListener('dragleave', e => { if (e.target === ed || !ed.contains(e.relatedTarget)) ed.classList.remove('drop'); });
ed.addEventListener('drop', e => { ed.classList.remove('drop'); if (e.dataTransfer.files.length) { e.preventDefault(); importFile(e.dataTransfer.files[0]); } });

/* ---------- window chrome ---------- */
const mobile = () => matchMedia('(max-width:760px)').matches;
function toggleSidebar() { if (mobile()) app.classList.toggle('sbopen'); else app.classList.toggle('nosb'); }
$('sbBtn').addEventListener('click', toggleSidebar);
document.addEventListener('click', e => {
  if (mobile() && app.classList.contains('sbopen') && !e.target.closest('#sidebar,#sbBtn')) app.classList.remove('sbopen');
});
async function fullscreen(el) {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await (el || document.documentElement).requestFullscreen();
  } catch (e) { toast('Full screen isn’t allowed here'); }
}
$('copyS').addEventListener('click', () => $('copyBtn').click());
$('delS').addEventListener('click', () => { app.classList.remove('sbopen'); $('delBtn').click(); });

/* ---------- toast & sheets ---------- */
let toastT;
function toast(msg, action, fn) {
  const t = $('toast'), home = W().document.body; if (t.parentElement !== home) home.append(t);
  t.textContent = msg;
  if (action) { const b = t.ownerDocument.createElement('button'); b.className = 'tact'; b.textContent = action; b.addEventListener('click', () => { t.classList.remove('show'); fn(); }); t.append(b); }
  t.classList.toggle('act', !!action); t.classList.add('show'); clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), action ? 8000 : Math.max(3200, msg.length * 55));
}
let backTo = null;
const DIALOGS = ['sheet', 'report', 'help', 'mic'];
const modalOpen = () => DIALOGS.some(d => !$(d).hidden);
// Keep Tab away from whatever is covered.
function syncInert() { $('app').inert = modalOpen() || (open && !S.notch && !pipWin); }
function modal(id, on) {
  if (on && !modalOpen()) backTo = document.activeElement;
  $(id).hidden = !on;
  const any = modalOpen(); syncInert(); if (!pipWin) $('prompter').inert = any;
  if (!any && backTo && backTo.isConnected) { backTo.focus(); if (document.activeElement === document.body || !backTo.offsetParent) document.body.focus(); backTo = null; }
}
let sheetFn = null;
function ask(title, msg, fn, ok = 'Delete', danger = true) { $('sheetOk').textContent = ok; $('sheetOk').className = 'btn ' + (danger ? 'danger' : 'primary'); $('sheetT').textContent = title; $('sheetMsg').textContent = msg; sheetFn = fn; modal('sheet', true); $('sheetOk').focus(); }
$('sheetNo').addEventListener('click', () => { modal('sheet', false); });
$('sheetOk').addEventListener('click', () => { modal('sheet', false); const f = sheetFn; sheetFn = null; if (f) f(); });
$('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') modal('sheet', false); });
const showHelp = () => { modal('help', true); $('helpOk').focus(); };
$('helpOk').addEventListener('click', () => { modal('help', false); });
$('help').addEventListener('click', e => { if (e.target.id === 'help') modal('help', false); });

/* ---------- prompter ---------- */
const P = $('prompter'), scroller = $('scroller'), textEl = $('text');
let playing = false, pos = 0, lastSet = -1, target = null, lastT = 0, elapsed = 0, loopId = 0;
let words = [], wordEls = [], vIdx = 0, saidUpTo = 0;
let cd = null;

// [pause] holds auto-scroll for 2 seconds, [pause 5] for 5. Voice follow already waits by itself.
const pauseSec = c => { const m = c.match(/^\[\s*pause(?:\s+(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)?)?\s*\]$/i); return m ? clamp(m[1] ? +m[1] : 2, .5, 60) : 0; };
const pauseTotal = b => (b.match(/\[[^\]]*\]/g) || []).reduce((a, c) => a + pauseSec(c), 0);
let pauseEls = [], hold = 0;
const pauseAt = e => Math.min(maxScroll() - 1, e.offsetTop + e.offsetHeight / 2 - guideY() + lhPx() * .4);
function endHold() { hold = 0; pauseEls.forEach(e => e.classList.remove('now')); }
function renderText() {
  words = [];
  const html = cur().body.split('\n').map(line => {
    if (!line.trim()) return '<p class="gap"></p>';
    return '<p>' + line.split(/(\[[^\]]*\])/).map(seg => {
      if (/^\[[^\]]*\]$/.test(seg)) { const s = pauseSec(seg); return `<span class="cue"${s ? ` data-s="${s}"` : ''}>${esc(seg.slice(1, -1))}</span>`; }
      return seg.split(/(\s+)/).map(tok => {
        if (!tok) return '';
        if (/^\s+$/.test(tok)) return ' ';
        const n = Voice.norm(tok);
        if (!n) return esc(tok);
        const i = words.push(Voice.token(tok)) - 1;
        return `<span class="w" data-i="${i}">${esc(tok)}</span>`;
      }).join('');
    }).join('') + '</p>';
  }).join('');
  textEl.innerHTML = html;
  wordEls = [...textEl.querySelectorAll('.w')]; pauseEls = [...textEl.querySelectorAll('.cue[data-s]')]; hold = 0;
  vIdx = clamp(vIdx, 0, words.length); saidUpTo = 0; markSaid(vIdx);
}
const lhPx = () => parseFloat(textEl.ownerDocument.defaultView.getComputedStyle(textEl).fontSize) * S.lineHeight;
const guideY = () => scroller.clientHeight * S.guidePos / 100;
const maxScroll = () => Math.max(0, scroller.scrollHeight - scroller.clientHeight);
// The whole script takes words / wpm minutes, whatever the text size or width.
const pxPerSec = () => maxScroll() / Math.max(1, words.length) * S.wpm / 60;

function layout() {
  if (!open) return;
  P.classList.toggle('compact', (S.notch && !pipWin) || P.clientWidth < 720 || P.clientHeight < 340);
  const lh = lhPx(), H = scroller.clientHeight, gy = guideY();
  textEl.style.paddingTop = Math.max(0, gy - lh / 2) + 'px';
  textEl.style.paddingBottom = Math.max(0, H - gy - lh / 2) + 'px';
  const vis = S.mirrorY ? H - gy : gy;
  P.style.setProperty('--gy', vis + 'px');
  P.style.setProperty('--lhpx', lh + 'px');
}
// word index sitting on the reading line
function anchorWord() {
  const y = pos + guideY();
  let best = 0;
  for (let i = 0; i < wordEls.length; i++) { const e = wordEls[i]; if (e.offsetTop + e.offsetHeight / 2 <= y + 2) best = i; else break; }
  return best;
}
const wordTop = i => { const e = wordEls[clamp(i, 0, wordEls.length - 1)]; return e ? e.offsetTop + e.offsetHeight / 2 - guideY() : 0; };
/* ---------- voice glide ----------
   Browsers report words a moment after they're spoken, so following the last word heard always trails.
   Instead, keep moving at the reader's own pace between results, a few words past the last match at most. */
const DELAY = .7, MAX_LEAD = 4;
let glide = false, moves = [], far = 0;
let dragFrom = null, dragT = 0, seek = false, movedAt = 0;
function stopGlide() { glide = false; moves = []; far = 0; }
function noteMove(from, to) {
  const t = performance.now() / 1000;
  if (to < from || to - from > 8) { moves = []; far = 0; }
  moves.push([t, to]); while (moves.length > 2 && t - moves[0][0] > 4) moves.shift();
  glide = true;
}
function pace() { // words per second over the last few seconds
  const a = moves[0], b = moves[moves.length - 1];
  return a && b[0] - a[0] > 1 ? clamp((b[1] - a[1]) / (b[0] - a[0]), 1, 4.5) : S.wpm / 60;
}
function flowTop(f) { // scroll position for a fractional word index; moves steadily along the line, not line by line
  const e = wordEls[clamp(Math.floor(f), 0, wordEls.length - 1)]; if (!e) return 0;
  const along = clamp((e.offsetLeft - textEl.offsetLeft + e.offsetWidth * (f % 1)) / Math.max(1, textEl.clientWidth), 0, 1);
  return e.offsetTop + e.offsetHeight / 2 - guideY() + (along - .35) * lhPx();
}
function glideTarget() {
  const since = performance.now() / 1000 - moves[moves.length - 1][0];
  // Don't slide into the next paragraph while two or more words of this one are still unheard.
  const here = wordEls[Math.min(vIdx + 1, words.length - 1)].parentElement.lastElementChild;
  let end = here; while (end && !end.classList.contains('w')) end = end.previousElementSibling;
  far = Math.max(far, Math.min(end ? +end.dataset.i + .99 : words.length - 1, vIdx - 1 + Math.min(MAX_LEAD, pace() * (since + DELAY))));
  return clamp(flowTop(far), 0, maxScroll());
}
// The reader chose a new place by scrolling, tapping or using the arrows. Carry on from word i.
function continueFrom(i, go) {
  forgetHeard(); dragFrom = null;
  vIdx = clamp(i, 0, words.length); markSaid(vIdx); seek = true; movedAt = heardLen(); showLive();
  if (go) target = clamp(wordTop(vIdx), 0, maxScroll());
}
function keepAnchor(fn) {
  if (!open || !wordEls.length) { fn(); layout(); return; }
  const a = anchorWord(), off = (pos + guideY()) - (wordEls[a].offsetTop + wordEls[a].offsetHeight / 2);
  fn(); layout();
  if (wordEls.length) { pos = clamp(wordTop(a) + off, 0, maxScroll()); scroller.scrollTop = pos; lastSet = scroller.scrollTop; if (target != null) target = voiceOn ? wordTop(Math.max(0, vIdx - 1)) : null; }
}

function applyS(opts = {}) {
  const run = () => {
    P.style.setProperty('--fs', S.fontSize + 'px');
    P.style.setProperty('--lh', S.lineHeight);
    P.style.setProperty('--w', S.width + '%');
    P.style.setProperty('--al', S.align);
    P.style.setProperty('--nw', S.notchW + 'px');
    P.style.setProperty('--nh', S.notchH + 'px');
    ['dark', 'light', 'amber'].forEach(t => P.classList.toggle('t-' + t, S.theme === t));
    ['sans', 'round', 'serif', 'mono'].forEach(f => P.classList.toggle('f-' + f, S.font === f));
    P.classList.toggle('notch', S.notch && !pipWin);
    P.classList.toggle('noguide', !S.guide);
    P.classList.toggle('nofade', !S.fade);
    P.classList.toggle('nosaid', !S.said);
    scroller.style.transform = (S.mirrorX || S.mirrorY) ? `scale(${S.mirrorX ? -1 : 1},${S.mirrorY ? -1 : 1})` : '';
    $('spd').textContent = S.wpm;
    $('mirBtn').hidden = !S.mirrorX && !S.mirrorY; $('notchBtn').hidden = !S.notch || !!pipWin; // only there as a way back
    syncPanel(); syncInert();
  };
  if (opts.anchor === false) { run(); layout(); } else keepAnchor(run);
  saveS();
}

function openPrompter() {
  if (!cur().body.trim()) { toast('Write something first'); bodyEl.focus(); return; }
  open = true; P.hidden = false; vIdx = 0; elapsed = 0; target = null; pos = 0;
  resetTake(); renderText(); applyS({ anchor: false }); useGoal();
  scroller.scrollTop = 0; lastSet = -1; $('hint').hidden = false;
  updPlay(); updMeta(true); kick(); poke();
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
}
function closePrompter() {
  const rep = makeReport();
  pause(); stopVoice(); $('panel').hidden = true; open = false;
  if (pipWin) pipWin.close();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  P.hidden = true; P.classList.remove('idle'); awake(); syncInert();
  if (rep) showReport(rep);
}
/* ---------- take report ---------- */
const FILLERS = ['um', 'uh', 'umm', 'hmm', 'like', 'basically', 'actually', 'literally', 'you know', 'i mean', 'kind of', 'sort of', 'matlab', 'yaani', 'मतलब', 'यानी', 'बेसिकली', 'एक्चुअली'];
function makeReport() {
  if (!take || take.hits < 20 || take.end < 10) return null;
  const count = (t, f) => t.split(' ' + f + ' ').length - 1;
  const pad = a => ' ' + a.join('  ') + ' ', said = pad(take.said), script = pad(words.slice(0, take.hits).map(w => w.n));
  const fills = FILLERS.map(f => { const k = Voice.norm(f.replace(/ /g, '')) && f.split(' ').map(Voice.norm).join('  '); return [f, count(said, k) - count(script, k)]; }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  return { time: Math.round(take.end), wpm: Math.round(take.hits / take.end * 60), fills, n: fills.reduce((a, x) => a + x[1], 0), done: take.hits / words.length, goal: cur().goal || 0 };
}
let lastRep = null;
function showReport(r) {
  const s = cur(), old = s.last; lastRep = r;
  $('repTime').textContent = fmt(r.time); $('repWpm').textContent = r.wpm; $('repFill').textContent = r.n;
  const notes = [];
  if (r.done < .97) notes.push(`You read ${Math.round(r.done * 100)}% of the script.`);
  if (r.goal && r.done >= .97) { const d = r.time - r.goal; notes.push(Math.abs(d) <= 3 ? `Right on your ${fmt(r.goal)} target.` : `${Math.abs(d)} seconds ${d > 0 ? 'over' : 'under'} your ${fmt(r.goal)} target.`); }
  notes.push(r.wpm > 170 ? 'That’s quick. Most listeners find 130–160 easier to follow.' : r.wpm < 110 ? 'That’s slow and deliberate. 130–160 is a typical talking pace.' : 'That’s a comfortable talking pace.');
  if (r.n) notes.push('Fillers heard: ' + r.fills.slice(0, 4).map(x => `“${x[0]}” ×${x[1]}`).join(', ') + '. Browsers often leave out “um” and “uh”, so the real number may be higher.');
  if (old) notes.push(`Last time: ${fmt(old.time)} at ${old.wpm} words/min, ${old.n} filler${old.n === 1 ? '' : 's'}.`);
  $('repNotes').innerHTML = notes.map(x => `<li>${esc(x)}</li>`).join('');
  s.last = { time: r.time, wpm: r.wpm, n: r.n }; saveScripts();
  modal('report', true); $('repOk').focus();
}
$('repOk').addEventListener('click', () => { modal('report', false); });
$('report').addEventListener('click', e => { if (e.target.id === 'report') modal('report', false); });
$('repAgain').addEventListener('click', () => { modal('report', false); openPrompter(); startVoice(); });
$('repCopy').addEventListener('click', () => copy(`My take on Prompter: ${fmt(lastRep.time)}, ${lastRep.wpm} words/min, ${lastRep.n} extra filler${lastRep.n === 1 ? '' : 's'}. Try yours: https://marotiyariddhi.github.io/prompter/`, 'Result copied'));

/* ---------- motion loop ---------- */
function kick() {
  const id = ++loopId, w = W(); lastT = performance.now();
  const f = () => { if (id !== loopId || !open) return; step(); w.requestAnimationFrame(f); };
  w.requestAnimationFrame(f);
}
function step() {
  const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (lastSet >= 0 && Math.abs(scroller.scrollTop - lastSet) > 2) {
    if (voiceOn) { if (dragFrom == null) dragFrom = lastSet; dragT = now; }
    pos = scroller.scrollTop; target = null; stopGlide();
  }
  if (dragFrom != null && now - dragT > 250) { // finished scrolling
    const far = Math.abs(pos - dragFrom) > lhPx() * .75; dragFrom = null;
    if (voiceOn && far) continueFrom(wordIndexAt(pos + guideY() - lhPx() / 2));
  }
  const max = maxScroll();
  if (voiceOn && !voicePaused && glide) target = glideTarget();
  if (target != null) {
    if (hold) endHold();
    pos += (target - pos) * Math.min(1, dt * (voiceOn ? 6 : 7));
    if (Math.abs(target - pos) < .5) { pos = target; if (!voiceOn) target = null; }
  } else if (playing && hold > 0) {
    hold -= dt; if (hold <= 0) endHold();
  } else if (playing) {
    const from = pos; pos += pxPerSec() * dt;
    const c = pauseEls.find(e => { const y = pauseAt(e); return from < y && y <= pos; });
    if (c) { pos = pauseAt(c); hold = +c.dataset.s; c.classList.add('now'); }
    if (pos >= max) { pos = max; pause(); }
  }
  pos = clamp(pos, 0, max);
  if (Math.abs(scroller.scrollTop - pos) > .4) scroller.scrollTop = pos;
  lastSet = scroller.scrollTop;
  if (playing || (voiceOn && !voicePaused && vIdx > 0 && vIdx < words.length)) elapsed += dt;
  $('prog').style.width = (max ? pos / max * 100 : 0) + '%';
  updMeta();
}
let metaKey = '';
function updMeta(force) {
  const max = maxScroll();
  const left = voiceOn ? (words.length - vIdx) / S.wpm * 60 : (max - pos) / Math.max(1, pxPerSec()) + hold + pauseEls.reduce((a, e) => a + (pauseAt(e) > pos + .5 ? +e.dataset.s : 0), 0);
  const k = Math.round(elapsed) + '|' + Math.round(left);
  if (k === metaKey && !force) return; metaKey = k;
  $('elapsed').textContent = fmt(elapsed);
  const g = cur().goal;
  if (voiceOn && g && vIdx > 8) { const off = Math.round(elapsed - vIdx / words.length * g); $('remain').textContent = Math.abs(off) < 4 ? 'on time' : Math.abs(off) + 's ' + (off > 0 ? 'behind' : 'ahead'); }
  else $('remain').textContent = '−' + fmt(left) + ' left';
}

/* ---------- playback ---------- */
let lock = null, locking = false;
async function awake() {
  const want = open && (playing || !!cd || (voiceOn && !voicePaused));
  if (!want) { if (lock) { lock.release().catch(() => {}); lock = null; } return; }
  const n = W().navigator; if (lock || locking || !n.wakeLock) return;
  locking = true;
  try { const l = await n.wakeLock.request('screen'); l.addEventListener('release', () => { if (lock === l) lock = null; }); lock = l; } catch (e) {}
  locking = false;
}
function updPlay() {
  const on = playing || !!cd || (voiceOn && !voicePaused);
  $('voiceBtn').classList.toggle('paused', voiceOn && voicePaused);
  $('voiceState').textContent = !voiceOn ? 'off' : voicePaused ? 'paused' : 'on';
  $('voiceBtn').setAttribute('aria-label', 'Voice ' + $('voiceState').textContent);
  const b = $('playBtn'); b.innerHTML = svg(on ? 'pause' : 'play'); b.setAttribute('aria-label', on ? 'Pause' : 'Play');
  if (on) $('hint').hidden = true;
  showLive();
  $('live').classList.toggle('paused', voicePaused);
  awake();
}
function play() {
  if (voiceOn) { voicePaused = false; mic.last = performance.now(); mic.sound = 0; forgetHeard(); movedAt = heardLen(); updPlay(); poke(); return; }
  if (mic.stopped) { mic.stopped = ''; $('live').hidden = true; }
  if (playing || cd) return;
  target = null; count('start-scroll');
  if (pos >= maxScroll() - 1) { pos = 0; scroller.scrollTop = 0; }
  if (S.countdown > 0 && pos < 4) countdown(S.countdown);
  else { playing = true; updPlay(); }
  poke();
}
function countdown(n) {
  const c = $('count'), w = W();
  let k = n;
  const tick = () => {
    if (k === 0) { c.innerHTML = ''; cd = null; playing = true; updPlay(); poke(); return; }
    c.innerHTML = `<span>${k}</span>`; k--;
    cd = { w, t: w.setTimeout(tick, 1000) };
  };
  tick(); updPlay();
}
function pause() {
  if (cd) { cd.w.clearTimeout(cd.t); cd = null; $('count').innerHTML = ''; }
  if (voiceOn) { voicePaused = true; target = null; stopGlide(); }
  playing = false; updPlay(); P.classList.remove('idle');
}
function toggle() { (playing || cd || (voiceOn && !voicePaused)) ? pause() : play(); }
function restart() {
  endHold(); $('panel').hidden = true; $('panelBtn').classList.remove('on');
  const listening = voiceOn && !voicePaused; // starting over shouldn't switch the voice off
  const was = pos > lhPx() * 2 ? { pos, v: vIdx, elapsed, take, n: words.length } : null;
  pause(); target = null; pos = 0; scroller.scrollTop = 0; lastSet = 0; dragFrom = null; elapsed = 0; vIdx = 0; forgetHeard(); movedAt = heardLen(); seek = false; resetTake(); markSaid(0); updMeta(true); $('hint').hidden = listening;
  if (listening) { voicePaused = false; updPlay(); }
  if (was) toast('Back to the start', 'Undo', () => { // one wrong press shouldn't cost the place in a speech
    if (!open || was.n !== words.length) return;
    pos = clamp(was.pos, 0, maxScroll()); scroller.scrollTop = pos; lastSet = scroller.scrollTop; target = null; elapsed = was.elapsed; take = was.take;
    if (voiceOn) { continueFrom(was.v); target = null; }
    updMeta(true); poke();
  });
}
function nudge(dir) {
  const base = target != null ? target : pos;
  target = clamp(base + dir * lhPx() * 2, 0, maxScroll());
  if (voiceOn) { const t = target; continueFrom(wordIndexAt(t + guideY() - lhPx() / 2)); target = t; }
}
function wordIndexAt(y) { let i = 0; while (i < wordEls.length && wordEls[i].offsetTop + wordEls[i].offsetHeight / 2 < y) i++; return i; }
function setSpeed(v) { S.wpm = clamp(Math.round(v / 5) * 5, 40, 260); clearGoal(); applyS({ anchor: false }); updMeta(true); stats(); }
/* ---------- finish on time ---------- */
function parseTime(t) {
  t = t.trim().toLowerCase(); let m;
  if ((m = t.match(/^(\d+):(\d{1,2})$/))) return +m[1] * 60 + +m[2];
  if ((m = t.match(/^(\d+)\s*s(ec)?$/))) return +m[1];
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*(m|min)?$/))) return Math.round(m[1] * 60);
  return 0;
}
function clearGoal() { if (!cur().goal || voiceOn) return; cur().goal = 0; saveScripts(); syncGoal(); }
function syncGoal() { const g = cur().goal; $('goal').value = g ? fmt(g) : ''; $('goalOut').textContent = g ? 'pace set to ' + S.wpm : 'sets the pace for you'; }
function useGoal(say) {
  const g = cur().goal, n = words.length; if (!g || !n) { syncGoal(); return; }
  const need = Math.round(n / Math.max(1, g - pauseTotal(cur().body)) * 60); S.wpm = clamp(need, 40, 260);
  applyS({ anchor: false }); syncGoal(); updMeta(true); stats();
  if (!say) return;
  if (need > 170) toast(`That needs ${need} words a minute, which is fast. Cut about ${n - Math.round(g / 60 * 150)} words to speak comfortably.`);
  else if (need < 40) toast(`That’s more time than this script fills, even at 40 words a minute.`);
  else toast(`Pace set to ${S.wpm} words a minute`);
}
$('goal').addEventListener('change', e => {
  const v = e.target.value.trim(), g = v ? parseTime(v) : 0;
  if (v && !g) { toast('Type a time like 2:00 or 90s'); syncGoal(); return; }
  cur().goal = g; saveScripts(); useGoal(true);
});
$('goal').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
function setFont(v) { S.fontSize = clamp(v, 20, 140); applyS(); }

/* ---------- voice follow ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, voiceOn = false, voicePaused = false;
function markSaid(n) {
  n = clamp(n, 0, wordEls.length);
  const a = Math.min(saidUpTo, n), b = Math.max(saidUpTo, n);
  for (let i = a; i < b; i++) wordEls[i].classList.toggle('said', i < n);
  saidUpTo = n;
}
// Everything heard this session. `cut` marks where matching starts again after a manual jump or a pause.
let finals = [], interim = [], cut = 0, netFails = 0;
const heardLen = () => finals.length + interim.length;
const forgetHeard = () => { cut = heardLen(); stopGlide(); };
let take = null;
function resetTake() { take = { said: [], start: 0, end: 0, hits: 0 }; }
// "Waiting" covers both going off script and being lost, and always says how to carry on.
const LOST_AFTER = 8;
const lost = () => voiceOn && !voicePaused && vIdx < words.length && heardLen() - movedAt >= LOST_AFTER;
// What the browser's recogniser is really doing, so "Voice on" never hides a mic that isn't working.
const mic = { ready: false, words: false, last: 0, sound: 0, event: 0, stopped: '' };
let lastWords = '';
function micTrouble() {
  if (!voiceOn || voicePaused || vIdx >= words.length) return null;
  const now = performance.now();
  if (navigator.onLine === false && netFails) return ['No internet', 'voice will resume when it’s back'];
  if (netFails) return ['Reconnecting', 'the speech service isn’t answering'];
  if (!mic.ready) return ['Starting', 'wait for “Listening”'];
  if (mic.sound && now - Math.max(mic.sound, mic.last) > 6000) return ['Can’t catch words', 'speak a little louder'];
  if (!mic.words && now - mic.last > 10000) return ['Listening', 'no words heard yet. Check your mic'];
  return null;
}
function showLive(heard) {
  if (heard != null) lastWords = heard;
  const l = lost(), bad = mic.stopped ? ['Voice stopped', mic.stopped] : micTrouble(); $('live').classList.toggle('lost', l || !!bad);
  const say = bad ? bad[0] : voicePaused ? 'Paused' : vIdx >= words.length ? 'Done' : l ? 'Waiting' : 'Listening', more = bad ? bad[1] : l ? (TOUCH ? 'Tap' : 'Click') + ' a line to continue there' : lastWords;
  if ($('liveState').textContent !== say) $('liveState').textContent = say;
  if ($('heard').textContent !== more) $('heard').textContent = more;
}
setInterval(() => {
  if (!voiceOn) return;
  showLive();
  // Browsers sometimes stop listening without saying so. After a minute of nothing at all, start afresh.
  if (rec && performance.now() - mic.event > 60000) { mic.event = performance.now(); try { rec.abort(); } catch (e) {} }
}, 1000);
function onSpeech() {
  if (voicePaused || dragFrom != null) return;
  const all = finals.slice(-24).concat(interim), fresh = heardLen() - cut;
  const sp = fresh > 0 ? all.slice(-Math.min(fresh, all.length)) : [];
  if (!sp.length) return;
  let at = Voice.locate(words, vIdx, sp, seek); const from = vIdx;
  if (at === vIdx && heardLen() - movedAt >= 5) at = Voice.search(words, vIdx, sp);
  if (at !== vIdx || seek && sp.length >= 2 && Voice.sim(sp[sp.length - 1], words[Math.max(0, at - 1)]) > .8) movedAt = heardLen();
  if (at !== vIdx) {
    noteMove(vIdx, at); vIdx = at; seek = false; markSaid(vIdx); take.end = elapsed; take.hits = Math.max(take.hits, vIdx);
    if (vIdx >= words.length) count('finished-with-voice');
    if (Math.abs(at - from) > 18 && from > 5 && from < words.length) { const n = words.length; toast('Jumped to match your words', 'Go back', () => { if (voiceOn && n === words.length) continueFrom(from, true); }); }
  }
  showLive(sp.slice(-5).map(t => t.n).join(' '));
}
const VOICE_ERR = {
  network: 'Voice follow can’t reach your browser’s speech service. Check your internet, or ' + PLAY + ' to auto-scroll.',
  'language-not-supported': 'This browser can’t listen in that language. Pick another one in Settings.',
  'audio-capture': TOUCH ? 'No microphone found. Tap Play to auto-scroll.' : 'No microphone found. Plug one in, or press Space to auto-scroll.'
};
function startVoice() {
  if (!SR) { toast(TOUCH ? 'Voice follow doesn’t work in this browser. Open the page in Chrome or Safari, or tap Play to auto-scroll.' : 'Voice follow needs Chrome, Edge or Safari. Press Space to auto-scroll instead.'); return; }
  if (!words.length) { toast('There are no words to follow in this script'); return; }
  try {
    rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = S.lang === 'hinglish' ? 'hi-IN' : S.lang;
    finals = []; interim = []; cut = 0; netFails = 0; movedAt = 0; seek = false; dragFrom = null; stopGlide();
    Object.assign(mic, { ready: false, words: false, last: performance.now(), sound: 0, event: performance.now(), stopped: '' }); lastWords = 'start reading…';
    const note = f => () => { if (rec !== mine) return; mic.event = performance.now(); f(); showLive(); };
    rec.onstart = rec.onaudiostart = note(() => { mic.ready = true; });
    rec.onspeechstart = note(() => { mic.ready = true; mic.sound = performance.now(); });
    rec.onspeechend = note(() => { mic.sound = 0; });
    const mine = rec; let heard = false, began = performance.now(), deaths = 0;
    rec.onresult = e => {
      if (rec !== mine) return;
      heard = true; netFails = 0; interim = []; mic.ready = mic.words = true; mic.last = mic.event = performance.now(); if (mic.sound) mic.sound = mic.last;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.split(/\s+/).map(Voice.token).filter(Boolean);
        if (e.results[i].isFinal) { finals.push(...t); if (!voicePaused) take.said.push(...t.map(x => x.n)); } else interim.push(...t);
      }
      if (heardLen() > 2 && !store.get('prompter.micok', 0)) store.set('prompter.micok', 1);
      onSpeech();
    };
    rec.onerror = e => {
      if (rec !== mine) return;
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      if (e.error === 'network' && (++netFails, mic.words || (navigator.onLine !== false && netFails < 3))) { showLive(); return; } // once it has worked, keep trying
      store.set('prompter.micok', 0); // show the voice check again next time
      toast(VOICE_ERR[e.error] || (inFrame ? 'Voice follow can’t use the mic in this preview. Open Prompter in its own tab.' : 'Microphone access was blocked. Allow it in your browser’s site settings.'));
      voiceFailed();
    };
    rec.onend = () => {
      if (rec !== mine) return;
      mic.sound = 0; mic.event = performance.now();
      finals.push(...interim); interim = [];
      deaths = !heard && !netFails && performance.now() - began < 1500 ? deaths + 1 : 0;
      if (deaths >= 6) { toast('Voice follow keeps stopping. Close other tabs that use the microphone, or ' + PLAY + ' to auto-scroll.'); voiceFailed(); return; }
      setTimeout(() => { if (voiceOn && rec === mine) { heard = false; began = performance.now(); try { mine.start(); } catch (e) {} } }, netFails ? Math.min(600 * netFails, 4000) : 50 + deaths * 250);
    };
    rec.start();
  } catch (e) { toast('Couldn’t start the microphone'); rec = null; return; }
  if (playing || cd) { if (cd) { cd.w.clearTimeout(cd.t); cd = null; $('count').innerHTML = ''; } playing = false; }
  voiceOn = true; voicePaused = false; P.classList.add('voice'); count('start-voice');
  vIdx = anchorWord(); if (pos < 4) { vIdx = 0; elapsed = 0; resetTake(); } markSaid(vIdx);
  $('live').hidden = false; showLive();
  $('voiceBtn').classList.add('on'); updPlay(); poke();
}
// A failure stays on screen until voice is started again, playback starts, or the prompter closes.
let resume = false; // the mic was taken while this tab was in the background, for example by a phone call
function voiceFailed() { const away = document.hidden && mic.words; stopVoice(); resume = away; mic.stopped = TOUCH ? 'tap the mic to try again' : 'press V to try again'; $('live').hidden = false; showLive(); }
function stopVoice() {
  resume = false;
  mic.stopped = ''; if (!voiceOn) $('live').hidden = true;
  if (!voiceOn && !rec) return;
  voiceOn = false; voicePaused = false; target = null; dragFrom = null; P.classList.remove('voice');
  if (rec) { rec.onend = null; try { rec.abort(); } catch (e) {} rec = null; }
  $('live').hidden = true; $('voiceBtn').classList.remove('on'); updPlay();
}
function toggleVoice() { voiceOn ? stopVoice() : startVoice(); }

/* ---------- voice check: only recognised words count as working, not sound ---------- */
const CHECK_ERR = {
  'not-allowed': inFrame ? 'The mic can’t be used in this preview. Open Prompter in its own tab.' : 'The microphone is blocked. Allow it in your browser’s settings for this site, then try again.',
  'service-not-allowed': 'Speech recognition is turned off in this browser or device. Turn it on, or open Prompter in Chrome, Edge or Safari.',
  'audio-capture': 'No microphone found. Connect one, then try again.',
  network: 'Your browser can’t reach its speech service. Check your internet, or try Chrome or Edge.',
  'language-not-supported': 'This browser can’t listen in that language. Pick another one below.'
};
let chk = null;
function startWithVoice() {
  if (!SR) { openPrompter(); return; }
  openPrompter(); if (!open) return;
  if (!words.length || store.get('prompter.micok', 0)) { startVoice(); return; }
  const n = Math.min(words.length, 10);
  $('micLine').innerHTML = wordEls.slice(0, n).map(e => `<span>${esc(e.textContent)}</span>`).join(' ') + (words.length > n ? ' …' : '');
  if (!$('micLang').options.length) $('micLang').append(...[...$('panel').querySelector('select').options].map(o => o.cloneNode(true)));
  $('micLang').value = S.lang;
  modal('mic', true); listen(); $('micGo').focus();
}
function listen() {
  quiet();
  const me = chk = { rec: null, n: Math.min(words.length, 10), hit: new Set(), finals: [], interim: [], state: 'start', at: performance.now(), on: 0, net: 0, fails: 0, got: false, t: 0 };
  [...$('micLine').children].forEach(s => s.classList.remove('ok'));
  const r = me.rec = new SR(); r.continuous = true; r.interimResults = true; r.lang = S.lang === 'hinglish' ? 'hi-IN' : S.lang;
  const live = f => e => { if (chk === me) { f(e); paintCheck(); } };
  r.onaudiostart = live(() => { me.on = me.on || performance.now(); if (me.state === 'start') me.state = 'on'; });
  r.onsoundstart = r.onspeechstart = live(() => { me.on = me.on || performance.now(); if (me.state === 'start' || me.state === 'on') me.state = 'sound'; });
  r.onresult = live(e => {
    me.got = true; me.net = 0; me.interim = [];
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript.split(/\s+/).filter(x => Voice.norm(x));
      (e.results[i].isFinal ? me.finals : me.interim).push(...t);
    }
    const all = me.finals.concat(me.interim); if (!all.length) return;
    all.slice(-20).map(Voice.token).forEach(h => {
      for (let i = 0; i < me.n; i++) if (!me.hit.has(i) && Voice.sim(h, words[i]) > .8) { me.hit.add(i); break; }
    });
    me.on = me.on || performance.now();
    if (me.state !== 'ready') me.state = me.hit.size >= Math.min(3, me.n) ? 'ready' : 'words';
  });
  r.onerror = live(e => {
    if (e.error === 'no-speech' || e.error === 'aborted' || me.state === 'ready') return;
    if (e.error === 'network' && navigator.onLine !== false && ++me.net < 3) return;
    me.state = 'error'; me.msg = CHECK_ERR[e.error] || 'Your browser couldn’t start listening. Try again.';
  });
  r.onend = live(() => {
    me.finals.push(...me.interim); me.interim = [];
    if (me.state === 'error') return;
    if (!me.got && !me.on && ++me.fails >= 6) { me.state = 'error'; me.msg = 'Listening keeps stopping. Close other tabs or apps that use the microphone, then try again.'; return; }
    setTimeout(() => { if (chk === me && me.state !== 'error') try { r.start(); } catch (x) {} }, 250);
  });
  try { r.start(); } catch (e) { me.state = 'error'; me.msg = 'Your browser couldn’t start listening. Try again.'; }
  me.t = setInterval(paintCheck, 500); paintCheck();
}
function paintCheck() {
  const c = chk; if (!c) return;
  const now = performance.now(), slow = c.on && now - c.on > 9000, s = c.state, heard = c.finals.concat(c.interim);
  const say = s === 'error' ? c.msg
    : s === 'ready' ? 'It works. Your words are being recognised.'
    : s === 'words' ? (heard.length >= 8 ? 'I get words, but they don’t match the line. Read it aloud, or check the language below.' : 'Words are coming through. Keep reading.')
    : s === 'sound' ? (slow ? 'There’s sound, but no words yet. Move closer, or check the language below.' : 'I hear sound. Waiting for words.')
    : s === 'on' ? (slow ? 'Nothing heard yet. Check that your mic isn’t muted and that it’s the right one.' : 'The microphone is on. Start reading.')
    : now - c.at > 1500 ? 'Waiting for the microphone. If your browser asks, choose Allow.' : 'Starting the microphone…';
  $('mic').dataset.s = s;
  if ($('micState').textContent !== say) $('micState').textContent = say;
  $('micHeard').textContent = heard.length ? 'Heard: ' + heard.slice(-7).join(' ') : '';
  [...$('micLine').children].forEach((el, i) => el.classList.toggle('ok', c.hit.has(i)));
  const go = s === 'ready' ? 'Start reading' : s === 'error' ? 'Try again' : 'Skip check';
  if ($('micGo').textContent !== go) { $('micGo').textContent = go; $('micGo').classList.toggle('primary', s === 'ready' || s === 'error'); }
}
// Stops the check's recogniser, then calls back once the browser has let go of the mic.
function quiet(then) {
  const c = chk; chk = null;
  if (!c) { if (then) then(); return; }
  clearInterval(c.t);
  let done = false; const go = () => { if (!done) { done = true; if (then) then(); } };
  c.rec.onend = go; try { c.rec.abort(); } catch (e) {}
  setTimeout(go, 400);
}
function endCheck(then) { modal('mic', false); if ($('mic').contains(document.activeElement)) document.activeElement.blur(); quiet(then); }
$('micGo').addEventListener('click', () => {
  if (!chk) return;
  if (chk.state === 'error') { listen(); return; }
  if (chk.state === 'ready') store.set('prompter.micok', 1); // a skipped check comes back until voice has really worked
  endCheck(() => { if (open && !voiceOn) startVoice(); });
});
$('micNo').addEventListener('click', () => endCheck());
$('micX').addEventListener('click', () => { endCheck(); closePrompter(); });
$('micLang').addEventListener('change', e => { S.lang = e.target.value; saveS(); syncPanel(); listen(); });
if (!SR) { // no speech recognition here, so don't offer it
  $('voiceBtn').hidden = true; $('hint').querySelectorAll('span').forEach((s, i) => { s.innerHTML = i ? 'Tap the text to scroll' : '<kbd>Space</kbd> to scroll'; });
  $('voiceStart').hidden = true; $('startBtn').classList.add('primary'); $('startBtn').lastChild.textContent = 'Start';
  $('introTry').hidden = true; $('intro').querySelector('p').textContent = 'This browser can’t follow your voice, so the text will scroll at a steady pace. To follow your voice, open Prompter in Chrome, Edge or Safari.';
  $('intro').querySelector('b').textContent = 'Your script, at a steady pace.';
}

/* ---------- floating window (Document Picture-in-Picture) ---------- */
async function toggleFloat() {
  if (pipWin) { pipWin.close(); return; }
  if (!('documentPictureInPicture' in window)) { toast('Floating needs Chrome or Edge on a computer.'); return; }
  if (inFrame) { toast('Open Prompter in its own tab to float it over other apps.'); return; }
  let w;
  try { w = await documentPictureInPicture.requestWindow({ width: S.notchW, height: Math.max(150, S.notchH) }); }
  catch (e) { toast('Couldn’t open the floating window'); return; }
  pipWin = w; count('float');
  const d = w.document;
  document.querySelectorAll('style').forEach(s => d.head.append(s.cloneNode(true)));
  d.title = 'Prompter'; d.body.className = 'pip';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  d.body.append(P); P.classList.add('in-pip');
  d.addEventListener('keydown', onKey);
  w.addEventListener('resize', () => keepAnchor(() => {}));
  w.addEventListener('pagehide', () => {
    document.body.append(P, $('toast')); P.classList.remove('in-pip'); pipWin = null;
    $('floatNote').hidden = true; $('floatBtn').classList.remove('on');
    if (open) { applyS(); kick(); }
  }, { once: true });
  toast('Drag the small window under your webcam');
  $('floatNote').hidden = false; $('floatBtn').classList.add('on');
  if (cd) { const n = parseInt($('count').textContent, 10) || 1; cd.w.clearTimeout(cd.t); cd = null; countdown(n); }
  applyS(); kick(); poke();
}
$('bringBack').addEventListener('click', () => { if (pipWin) pipWin.close(); });

/* ---------- HUD, idle, panel ---------- */
let idleT;
function poke() {
  P.classList.remove('idle'); clearTimeout(idleT);
  idleT = setTimeout(() => { if ((playing || (voiceOn && !voicePaused)) && $('panel').hidden) P.classList.add('idle'); }, 2600);
}
P.addEventListener('mousemove', poke);
P.addEventListener('touchstart', poke, { passive: true });
P.addEventListener('wheel', poke, { passive: true });
// The word at a point on screen, or the nearest one on that line. -1 for empty space between lines.
function wordAt(x, y) {
  let best = -1, d = Infinity;
  for (let i = 0; i < wordEls.length; i++) {
    const r = wordEls[i].getBoundingClientRect(); if (y < r.top || y > r.bottom) continue;
    const k = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (k < d) { d = k; best = i; }
  }
  return best;
}
scroller.addEventListener('click', e => {
  const sel = textEl.ownerDocument.getSelection(); if (sel && String(sel)) return;
  if (!$('panel').hidden) { $('panel').hidden = true; $('panelBtn').classList.remove('on'); return; }
  const i = voiceOn ? wordAt(e.clientX, e.clientY) : -1;
  if (i < 0) { toggle(); return; }
  if (voicePaused) { voicePaused = false; updPlay(); }
  continueFrom(i, true);
  const el = wordEls[i]; el.classList.add('here'); setTimeout(() => el.classList.remove('here'), 900);
});
const ACTS = {
  restart, toggle, back: () => nudge(-1), fwd: () => nudge(1),
  slower: () => setSpeed(S.wpm - 5), faster: () => setSpeed(S.wpm + 5),
  smaller: () => setFont(S.fontSize - 4), bigger: () => setFont(S.fontSize + 4),
  mirror: () => { S.mirrorX = !S.mirrorX; applyS(); },
  voice: toggleVoice,
  notch: () => { if (pipWin) { toast('Bring the floating window back first'); return; } S.notch = !S.notch; if (S.notch && document.fullscreenElement) document.exitFullscreen().catch(() => {}); applyS(); },
  float: toggleFloat,
  panel: () => { const p = $('panel'); p.hidden = !p.hidden; $('panelBtn').classList.toggle('on', !p.hidden); poke(); },
  close: closePrompter,
  full: () => { if (pipWin) return; if (S.notch) { S.notch = false; applyS(); } fullscreen(P); }
};
$('hud').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  ACTS[b.dataset.act](); if (e.detail) b.blur(); poke();
});
$('pClose').addEventListener('click', closePrompter);
$('pFull').addEventListener('click', ACTS.full);
$('pFloat').addEventListener('click', toggleFloat);
$('panelTop').addEventListener('click', restart);
document.addEventListener('fullscreenchange', () => { $('pFull').lastElementChild.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });

function syncPanel() {
  const pn = $('panel');
  pn.querySelectorAll('input[type=range]').forEach(i => { i.value = S[i.dataset.k]; });
  pn.querySelectorAll('input.sw[data-k]').forEach(i => { i.checked = !!S[i.dataset.k]; });
  pn.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => { const on = String(S[g.dataset.k]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }));
  pn.querySelector('select').value = S.lang;
  const out = { fontSize: S.fontSize + ' px', lineHeight: S.lineHeight.toFixed(2), width: S.width + '%', wpm: S.wpm + ' words/min', guidePos: S.guidePos + '% from top', notchW: S.notchW + ' px', notchH: S.notchH + ' px' };
  pn.querySelectorAll('[data-out]').forEach(o => { o.textContent = out[o.dataset.out]; });
}
const NUM = ['fontSize', 'lineHeight', 'width', 'wpm', 'guidePos', 'notchW', 'notchH', 'countdown'];
$('panel').addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  if (k === 'notch') { ACTS.notch(); e.target.checked = S.notch; return; }
  S[k] = e.target.type === 'checkbox' ? e.target.checked : NUM.includes(k) ? +e.target.value : e.target.value;
  if (k === 'lang' && voiceOn) { stopVoice(); startVoice(); }
  applyS({ anchor: k !== 'wpm' });
  if (k === 'wpm') { clearGoal(); stats(); }
});
$('panel').addEventListener('click', e => {
  const b = e.target.closest('.seg button'); if (!b) return;
  const k = b.parentElement.dataset.k; S[k] = NUM.includes(k) ? +b.dataset.v : b.dataset.v; applyS();
});
$('panelDone').addEventListener('click', () => ACTS.panel());
$('resetBtn').addEventListener('click', () => { const n = S.notch; Object.assign(S, DEF); S.notch = n; applyS(); toast('Settings reset'); });

/* ---------- keyboard ---------- */
function onKey(e) {
  const t = e.target, tag = t && t.tagName, mod = e.metaKey || e.ctrlKey;
  if (modalOpen() && e.key !== 'Escape') return;
  const typing = tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && !/range|checkbox/.test(t.type));
  if (e.key === 'Escape' && !$('help').hidden) { modal('help', false); return; }
  if (e.key === 'Escape' && !$('report').hidden) { modal('report', false); return; }
  if (e.key === 'Escape' && !$('mic').hidden) { endCheck(); closePrompter(); return; }
  if (e.key === 'Escape' && !$('sheet').hidden) { modal('sheet', false); return; }
  if (mod && e.key === 'Enter') { e.preventDefault(); open ? toggle() : startWithVoice(); return; }
  if (!open) { if (e.key === '?' && !typing) showHelp(); return; }
  if (typing && e.key !== 'Escape') return;
  if ((e.key === ' ' || e.key === 'Enter') && t && t.closest && t.closest('button,a,input,label')) return; // let the focused control work
  if (mod || e.altKey) return;
  if (tag === 'INPUT' && t.type === 'range' && /Arrow/.test(e.key)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const map = {
    ' ': toggle, ArrowUp: ACTS.faster, ArrowDown: ACTS.slower, ArrowLeft: ACTS.back, ArrowRight: ACTS.fwd,
    PageUp: ACTS.back, PageDown: ACTS.fwd, Home: restart, r: restart, '=': ACTS.bigger, '+': ACTS.bigger, '-': ACTS.smaller, '_': ACTS.smaller,
    m: ACTS.mirror, v: toggleVoice, n: ACTS.notch, p: toggleFloat, f: ACTS.full, s: ACTS.panel, '?': showHelp,
    Escape: () => { if (!$('panel').hidden) ACTS.panel(); else if (!document.fullscreenElement) closePrompter(); }
  };
  const fn = map[k];
  if (fn) { e.preventDefault(); fn(); poke(); }
}
document.addEventListener('keydown', onKey);
// After a mouse click, hand Space back to play/pause.
P.addEventListener('click', e => { const c = e.target.closest('button,input.sw'); if (c && e.detail) c.blur(); });
$('app').addEventListener('click', e => { const c = e.target.closest('button'); if (c && e.detail && open) c.blur(); });
let rT;
window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => keepAnchor(() => {}), 60); });
document.addEventListener('fullscreenchange', () => setTimeout(() => keepAnchor(() => {}), 60));

/* ---------- boot ---------- */
// Rarely used choices show only to people who already use them.
if (!['round', 'mono'].includes(S.font)) $('panel').querySelectorAll('[data-v=round],[data-v=mono]').forEach(b => b.remove());
if (!S.mirrorY) $('panel').querySelector('[data-k=mirrorY]').closest('.row').remove();
if (S.lang !== 'hinglish') $('panel').querySelector('option[value=hinglish]').remove();
loadEditor(); syncPanel(); syncGoal();
if (!store.get('prompter.intro', 0) && !location.hash.startsWith('#s=')) $('intro').hidden = false;
$('app').classList.add('ready');
openShared(); countVisit();
window.addEventListener('appinstalled', () => count('install'));
if (COUNT_ON) { $('countRow').hidden = false; $('countSw').checked = !store.get('prompter.nocount', 0); $('countSw').addEventListener('change', e => store.set('prompter.nocount', e.target.checked ? 0 : 1)); }
if (!mobile() && store.get('prompter.nosb', false)) app.classList.add('nosb');
new MutationObserver(() => store.set('prompter.nosb', app.classList.contains('nosb'))).observe(app, { attributes: true, attributeFilter: ['class'] });
if (!inFrame && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
