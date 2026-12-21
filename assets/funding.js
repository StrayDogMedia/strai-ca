/* ============================================================
   strAI.ca — audience switch + funding directory
   - Audience (OBNL / PME) is remembered in localStorage ('strai-aud')
     and can be set by link: ?pour=obnl or ?pour=pme
   - Elements with data-fr-obnl / data-fr-pme (and -en) swap their text
   - .example-card[data-aud] are ordered for the chosen audience
   - #funding-db renders window.STRAI_FUNDING with filters
   - ?programme=<id> pre-fills the contact form
   Everything here is progressive: without JS the page shows its
   default text and the directory shows a short fallback message.
============================================================ */
(() => {
  const H = document.documentElement;
  const L = () => localStorage.getItem('strai-lang') || 'fr';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bi = (fr, en, tag = 'span', cls = '') =>
    `<${tag}${cls ? ` class="${cls}"` : ''} data-fr="${esc(fr)}" data-en="${esc(en)}">${L() === 'en' ? en : fr}</${tag}>`;

  // ---------- Audience ----------
  const params = new URLSearchParams(location.search);
  let aud = '';
  try { aud = localStorage.getItem('strai-aud') || ''; } catch (_) {}
  const qp = params.get('pour');
  if (qp === 'obnl' || qp === 'pme') aud = qp;

  function applyAudience(a) {
    aud = a;
    try { a ? localStorage.setItem('strai-aud', a) : localStorage.removeItem('strai-aud'); } catch (_) {}
    H.setAttribute('data-aud', a || 'all');
    document.querySelectorAll('[data-fr-obnl], [data-fr-pme]').forEach(el => {
      if (!el.hasAttribute('data-fr-all')) {
        el.setAttribute('data-fr-all', el.getAttribute('data-fr') || '');
        el.setAttribute('data-en-all', el.getAttribute('data-en') || '');
      }
      const fr = (a && el.getAttribute('data-fr-' + a)) || el.getAttribute('data-fr-all');
      const en = (a && el.getAttribute('data-en-' + a)) || el.getAttribute('data-en-all');
      el.setAttribute('data-fr', fr);
      el.setAttribute('data-en', en);
      el.innerHTML = L() === 'en' ? en : fr;
    });
    document.querySelectorAll('.aud-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.audSet === a)));
    // Examples: matching cards first, tagged "for you"
    document.querySelectorAll('.example-card[data-aud]').forEach(c => {
      const fits = !a || c.dataset.aud.split(' ').includes(a);
      c.classList.toggle('for-you', !!a && fits);
      c.style.order = c.classList.contains('featured') ? -2 : (fits ? -1 : 0);
    });
    if (fdb) { state.aud = a || 'all'; renderDb(); }
  }

  document.querySelectorAll('.aud-btn').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.audSet;
    applyAudience(aud === v ? '' : v);
  }));

  // ---------- Funding directory ----------
  const fdb = document.getElementById('funding-db');
  const DATA = window.STRAI_FUNDING;
  const state = { aud: aud || 'all', level: '', type: '', open: true, q: '' };

  const LV = { mrc: ['MRC du Haut-Saint-Laurent', 'MRC du Haut-Saint-Laurent'], region: ['Région (Montérégie)', 'Region (Montérégie)'], qc: ['Québec', 'Québec'] };
  const TY = { grant: ['Subvention', 'Grant'], loan: ['Prêt', 'Loan'], advice: ['Accompagnement', 'Advisory'], training: ['Formation subventionnée', 'Subsidized training'] };
  const ST = { open: ['Ouvert / en continu', 'Open / rolling'], deadline: ['Dates fixes', 'Set deadlines'], closed: ['Fermé pour l\'instant', 'Closed for now'], unclear: ['À confirmer', 'To confirm'] };

  function controls() {
    const pill = (k, v, fr, en) => `<button type="button" class="fdb-pill" data-k="${k}" data-v="${v}" aria-pressed="${state[k] === v}">${bi(fr, en)}</button>`;
    const sel = (k, opts, fr, en) => `<select class="fdb-sel" data-k="${k}" aria-label="${esc(L() === 'en' ? en : fr)}">
        <option value="" data-fr="${esc(fr)}" data-en="${esc(en)}">${L() === 'en' ? en : fr}</option>
        ${Object.entries(opts).map(([v, [f, e]]) => `<option value="${v}" ${state[k] === v ? 'selected' : ''} data-fr="${esc(f)}" data-en="${esc(e)}">${L() === 'en' ? e : f}</option>`).join('')}
      </select>`;
    return `<div class="fdb-controls">
      <div class="fdb-pills" role="group">${pill('aud', 'obnl', 'OBNL', 'Non-profits')}${pill('aud', 'pme', 'PME', 'Small businesses')}${pill('aud', 'all', 'Tous', 'All')}</div>
      ${sel('level', LV, 'Tous les niveaux', 'All levels')}
      ${sel('type', TY, 'Tous les types', 'All types')}
      <label class="fdb-check"><input type="checkbox" data-k="open" ${state.open ? 'checked' : ''}> ${bi('Ouverts ou à venir seulement', 'Open or upcoming only')}</label>
      <input type="search" class="fdb-q" data-k="q" value="${esc(state.q)}" placeholder="${L() === 'en' ? 'Search' : 'Rechercher'}" data-ph-fr="Rechercher" data-ph-en="Search">
    </div>
    <p class="fdb-count" aria-live="polite"></p>
    <div class="fdb-list"></div>`;
  }

  function card(p) {
    const lang = L();
    const types = p.type.map(t => bi(TY[t][0], TY[t][1], 'span', 'fdb-tag t-' + t)).join('');
    const auds = p.aud.map(a => bi(a === 'obnl' ? 'OBNL' : 'PME', a === 'obnl' ? 'Non-profits' : 'Small businesses', 'span', 'fdb-tag aud')).join('');
    const apply = p.supplier
      ? `<a class="fdb-apply" href="/?programme=${encodeURIComponent(p.id)}#contact" data-fr="Préparer ma demande avec strAI →" data-en="Start my application with strAI →">${lang === 'en' ? 'Start my application with strAI →' : 'Préparer ma demande avec strAI →'}</a>` : '';
    return `<article class="fdb-card st-${p.status}">
      <header>
        <div class="fdb-meta">${bi(LV[p.level][0], LV[p.level][1], 'span', 'fdb-level')} ${bi(ST[p.status][0], ST[p.status][1], 'span', 'fdb-status')}</div>
        <h3>${esc(p.name)}</h3>
        <p class="fdb-funder">${esc(p.funder)}</p>
      </header>
      ${bi(p.amount_fr, p.amount_en, 'p', 'fdb-amount')}
      ${bi(p.sum_fr, p.sum_en, 'p', 'fdb-sum')}
      ${p.note_fr ? bi(p.note_fr, p.note_en, 'p', 'fdb-note') : ''}
      <div class="fdb-tags">${types}${auds}</div>
      <footer>
        <a class="fdb-link" href="${esc(p.url)}" target="_blank" rel="noopener" data-fr="Page officielle ↗" data-en="Official page ↗">${lang === 'en' ? 'Official page ↗' : 'Page officielle ↗'}</a>
        ${apply}
      </footer>
    </article>`;
  }

  function renderDb() {
    if (!fdb || !DATA) return;
    if (!fdb.querySelector('.fdb-controls')) { fdb.innerHTML = controls(); bindControls(); }
    fdb.querySelectorAll('.fdb-pill').forEach(b => b.setAttribute('aria-pressed', String(state.aud === b.dataset.v)));
    const q = state.q.trim().toLowerCase();
    const rows = DATA.programs.filter(p =>
      (state.aud === 'all' || p.aud.includes(state.aud)) &&
      (!state.level || p.level === state.level) &&
      (!state.type || p.type.includes(state.type)) &&
      (!state.open || p.status === 'open' || p.status === 'deadline') &&
      (!q || [p.name, p.funder, p.sum_fr, p.sum_en, p.amount_fr, p.amount_en].join(' ').toLowerCase().includes(q))
    ).sort((a, b) => (b.supplier ? 1 : 0) - (a.supplier ? 1 : 0) || ['mrc', 'region', 'qc'].indexOf(a.level) - ['mrc', 'region', 'qc'].indexOf(b.level));
    const list = fdb.querySelector('.fdb-list');
    list.innerHTML = rows.length ? rows.map(card).join('')
      : bi('Aucun programme ne correspond à ces filtres.', 'No program matches these filters.', 'p', 'fdb-empty');
    const n = rows.length, tot = DATA.programs.length;
    const c = fdb.querySelector('.fdb-count');
    const fr = `${n} programme${n > 1 ? 's' : ''} sur ${tot}`, en = `${n} of ${tot} programs`;
    c.setAttribute('data-fr', fr); c.setAttribute('data-en', en); c.textContent = L() === 'en' ? en : fr;
    if (H.classList.contains('fx')) list.querySelectorAll('.fdb-card').forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8)));
  }

  function bindControls() {
    fdb.querySelectorAll('.fdb-pill').forEach(b => b.addEventListener('click', () => {
      state.aud = b.dataset.v;
      if (state.aud !== 'all' && state.aud !== aud) applyAudience(state.aud); else renderDb();
    }));
    fdb.querySelectorAll('.fdb-sel').forEach(s => s.addEventListener('change', () => { state[s.dataset.k] = s.value; renderDb(); }));
    fdb.querySelector('[data-k="open"]').addEventListener('change', e => { state.open = e.target.checked; renderDb(); });
    let t; fdb.querySelector('.fdb-q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; renderDb(); }, 150); });
  }

  // Re-render on language change so new nodes follow the toggle.
  const langBtn = document.getElementById('lang-btn');
  if (langBtn) langBtn.addEventListener('click', () => setTimeout(() => { if (fdb) { fdb.innerHTML = ''; renderDb(); } }, 0));

  const stamp = document.getElementById('funding-checked');
  if (stamp && DATA) {
    const d = new Date(DATA.checked + 'T12:00:00');
    const fr = d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
    const en = d.toLocaleDateString('en-CA', { day: 'numeric', month: 'long', year: 'numeric' });
    stamp.setAttribute('data-fr', fr); stamp.setAttribute('data-en', en); stamp.textContent = L() === 'en' ? en : fr;
  }

  // ---------- Contact prefill from ?programme= ----------
  const pid = params.get('programme');
  const prog = pid && DATA && DATA.programs.find(p => p.id === pid);
  const form = document.getElementById('contact-form');
  if (prog && form) {
    const sel = form.querySelector('#interest');
    if (sel && sel.querySelector('option[value="financement"]')) sel.value = 'financement';
    const msg = form.querySelector('#message');
    if (msg && !msg.value) {
      msg.value = L() === 'en'
        ? `Program: ${prog.name} (${prog.funder}).\nI'd like strAI to prepare this application, with strAI named as the supplier or trainer where the program allows it. I'll review, sign and submit it myself.\nOur project: `
        : `Programme : ${prog.name} (${prog.funder}).\nJ'aimerais que strAI prépare cette demande, avec strAI comme fournisseur ou formateur là où le programme le permet. Je la relirai, la signerai et la déposerai moi-même.\nNotre projet : `;
    }
    let hidden = form.querySelector('input[name="programme"]');
    if (!hidden) { hidden = document.createElement('input'); hidden.type = 'hidden'; hidden.name = 'programme'; form.appendChild(hidden); }
    hidden.value = prog.id + ' — ' + prog.name;
  }

  applyAudience(aud);
})();
