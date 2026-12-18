/* Individual participant flow: Part 1 (profile, pre-test, Exercise A), Part 2 (Exercise B), Part 3 (post-test). */
(function () {
  'use strict';
  const { el, send, assignNumber, conditionsFor, flush, outbox } = window.App;
  const app = document.getElementById('app');
  const KEY = 'participant_' + window.App.SESSION;

  const TEST = [
    { q: 'Where does the gratuity your company owes employees show up in the financial statements?',
      o: ['Only in the P&L, when it is paid', 'As a provision on the balance sheet, with the year\'s cost charged to the P&L',
          'Only in the cash flow statement', 'It is not reported until an employee leaves'], a: 1 },
    { q: 'ESOP (share-based payment) expense reduces…',
      o: ['Cash and reported profit', 'Cash, but not reported profit', 'Reported profit, but not cash', 'Neither cash nor profit'], a: 2 },
    { q: 'You hire 100 people at ₹10 lakh CTC each on 1 October. The financial year ends on 31 March. By how much does this year\'s employee cost rise?',
      o: ['₹10 crore', '₹5 crore', '₹2.5 crore', '₹1 crore'], a: 1 },
    { q: 'Revenue ₹500 crore, employee cost ₹150 crore, other operating costs ₹250 crore. Human capital ROI = (Revenue − (Operating costs − Employee cost)) ÷ Employee cost. What is it?',
      o: ['0.67', '1.67', '2.33', '3.33'], a: 1 },
    { q: 'A company that reports a profit can still run out of cash to pay salaries.',
      o: ['True', 'False', 'Only if it is listed', 'Only if it has debt'], a: 0 },
    { q: 'Employee cost is 30% of revenue and the EBITDA margin is 15%. Revenue stays flat and everyone gets a 10% salary hike. The EBITDA margin becomes about…',
      o: ['13.5%', '12%', '5%', '15%, because hikes are budgeted'], a: 1 },
    { q: 'After layoffs, revenue per employee rose from ₹20 lakh to ₹25 lakh while total revenue fell. This shows productivity clearly improved.',
      o: ['True', 'False: it may reflect fewer staff, not more output', 'True, if profit also rose', 'Cannot be calculated'], a: 1 },
    { q: 'Which of these is NOT a balance sheet item?',
      o: ['Provision for leave encashment', 'Salary advance given to employees', 'This year\'s training cost', 'Bonus payable'], a: 2 }
  ];
  const CONF = [25, 50, 75, 100];

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  let st = load();

  function badge() {
    const b = document.getElementById('codeBadge');
    if (st.code) { b.hidden = false; b.textContent = 'Your code: ' + st.code; }
  }

  function radioGroup(name, options, required = true) {
    return el('div', { class: 'opts' }, options.map((o, i) =>
      el('label', { class: 'opt' }, el('input', { type: 'radio', name, value: String(i), required }), el('span', null, o))));
  }
  function scale(name, lo, hi, loLabel, hiLabel) {
    const opts = [];
    for (let i = lo; i <= hi; i++) opts.push(el('label', { class: 'pill' }, el('input', { type: 'radio', name, value: String(i), required: true }), el('span', null, String(i))));
    return el('div', null, el('div', { class: 'scale' }, opts), el('div', { class: 'scale-ends' }, el('span', null, loLabel), el('span', null, hiLabel)));
  }
  function val(form, name) { const f = new FormData(form).get(name); return f === null ? '' : String(f); }

  function testBlock(prefix, reverse) {
    return TEST.map((t, i) => {
      const order = t.o.map((_, k) => k);
      if (reverse) order.reverse();
      return el('fieldset', { class: 'card q' },
        el('legend', null, (i + 1) + '. ' + t.q),
        el('div', { class: 'opts' }, order.map(k =>
          el('label', { class: 'opt' }, el('input', { type: 'radio', name: prefix + 'q' + (i + 1), value: String(k), required: true }), el('span', null, t.o[k])))),
        el('div', { class: 'conf' }, el('span', { class: 'muted' }, 'How sure are you?'),
          CONF.map(c => el('label', { class: 'pill' }, el('input', { type: 'radio', name: prefix + 'c' + (i + 1), value: String(c), required: true }), el('span', null, c + '%')))));
    });
  }
  function scoreTest(form, prefix) {
    const out = {}; let score = 0, conf = 0;
    TEST.forEach((t, i) => {
      const ans = Number(val(form, prefix + 'q' + (i + 1)));
      const ok = ans === t.a ? 1 : 0; score += ok;
      const c = Number(val(form, prefix + 'c' + (i + 1))); conf += c;
      out[prefix + 'q' + (i + 1)] = ok; out[prefix + 'ans' + (i + 1)] = ans; out[prefix + 'conf' + (i + 1)] = c;
    });
    out[prefix + 'score'] = score; out[prefix + 'meanConf'] = conf / TEST.length;
    return out;
  }

  function vignette(cond) {
    const common = el('div', { class: 'card case' },
      el('h3', null, 'Kaveri Foods Ltd (a fictional company)'),
      el('p', null, 'Kaveri Foods had FY26 revenue of ₹800 crore. Its HR head ran a leadership and skilling programme costing ₹12 crore in FY26. Operating profit was ₹96 crore in FY25 and ₹88 crore in FY26.'),
      el('p', null, 'The company\'s own records show that similar past programmes raised operating profit by about ₹5 crore a year for each of the three following years.'),
      cond === 'E'
        ? el('div', { class: 'statement' }, el('strong', null, 'From the FY26 annual report: '),
            'Employee benefits and training expense rose by ₹12 crore because of the programme. Operating profit: ₹88 crore.')
        : el('div', { class: 'statement' }, el('strong', null, 'From the FY26 annual report: '),
            'The company invested ₹12 crore in workforce capability (see the Human Capital Investment note). Operating profit before human capital investment: ₹100 crore; after it: ₹88 crore.'));
    return [common,
      el('fieldset', { class: 'card q' }, el('legend', null, 'A1. How much should the board approve for a similar programme in FY27? (₹ crore, 0 to 20)'),
        el('input', { type: 'number', name: 'a1', min: 0, max: 20, step: 0.5, required: true, inputmode: 'decimal' })),
      el('fieldset', { class: 'card q' }, el('legend', null, 'A2. Rate the HR head\'s FY26 performance.'), scale('a2', 1, 7, '1 = very poor', '7 = excellent')),
      el('fieldset', { class: 'card q' }, el('legend', null, 'A3. Assume no programme runs in FY27 and the underlying business is flat. What will FY27 operating profit be? (₹ crore)'),
        el('input', { type: 'number', name: 'a3', min: 0, max: 300, step: 0.5, required: true, inputmode: 'decimal' })),
      el('fieldset', { class: 'card q' }, el('legend', null, 'A4. Without looking back: in the report, the ₹12 crore was described as…'),
        radioGroup('a4', ['An expense', 'An investment', 'I don\'t recall']))];
  }

  function home() {
    badge();
    const done = st.done || {};
    app.replaceChildren(
      el('h1', null, 'Budgeting and Financial Planning for HR'),
      el('p', { class: 'muted' }, 'Sunday 20 December 2026 · Individual exercises. Answers are anonymous: no names are collected. Your code links your three parts.'),
      st.code ? el('div', { class: 'card hl' }, el('p', null, 'Your code is ', el('strong', { class: 'big' }, st.code), '. Note it down in case you switch devices.')) : null,
      partButton(1, 'Part 1 · Warm-up quiz and Exercise A', '≈ 15 min, at the start of class', !done[1]),
      partButton(2, 'Part 2 · Exercise B', '≈ 8 min, after the break', done[1] && !done[2]),
      partButton(3, 'Part 3 · Closing quiz', '≈ 10 min, at the end', done[2] && !done[3]),
      done[3] ? el('div', { class: 'card ok' }, 'All three parts are submitted. Thank you!') : null,
      el('details', { class: 'muted small' }, el('summary', null, 'Switched device or lost your place?'),
        el('form', { onsubmit: e => { e.preventDefault(); const c = val(e.target, 'code').trim().toUpperCase(); const n = parseInt(c.replace(/\D/g, ''), 10);
          if (!n) return; st = { code: c, n, cond: conditionsFor(n), done: st.done || {} }; save(st); home(); } },
          el('p', null, 'Type the code you were given, then continue with the next part the instructor announces.'),
          el('input', { name: 'code', placeholder: 'e.g. P07' }), el('button', { class: 'btn ghost' }, 'Use this code'),
          el('p', null, 'Parts done on this device: ', Object.keys(done).join(', ') || 'none'),
          el('button', { type: 'button', class: 'btn ghost', onclick: () => { [1,2,3].forEach(k => { if (st.done) delete st.done[k]; }); save(st); home(); } }, 'Re-open parts on this device'))),
      pendingNote());
  }
  function pendingNote() {
    const n = outbox().length;
    return n ? el('p', { class: 'warn small' }, n + ' answer set(s) waiting to upload. Keep this page open; they retry automatically. ',
      el('button', { class: 'btn ghost', onclick: async () => { await flush(); home(); } }, 'Retry now')) : null;
  }
  function partButton(n, title, sub, active) {
    return el('button', { class: 'card part' + (active ? '' : ' disabled'), disabled: !active, onclick: () => [null, part1, part2, part3][n]() },
      el('strong', null, title), el('span', { class: 'muted' }, sub));
  }

  async function ensureCode() {
    if (st.code) return;
    app.replaceChildren(el('p', { class: 'muted' }, 'Getting your participant code…'));
    const { n, source } = await assignNumber();
    st = { code: 'P' + String(n).padStart(2, '0'), n, assignSource: source, cond: conditionsFor(n), done: {} };
    save(st); badge();
  }

  async function part1() {
    await ensureCode();
    const form = el('form', { class: 'stack' },
      el('h2', null, 'Part 1 · About you'),
      el('fieldset', { class: 'card q' }, el('legend', null, 'Your sector'),
        el('select', { name: 'sector', required: true }, el('option', { value: '' }, 'Choose…'),
          ['IT/ITES', 'Staffing', 'Education', 'FMCG / Quick commerce', 'Healthcare', 'Manufacturing / Industrial / Engineering', 'Iron and steel', 'Automobile', 'Energy', 'Textile', 'Agriculture', 'Real estate', 'Hospitality', 'Transport / Logistics', 'Telecom', 'BFSI', 'Other'].map(s => el('option', null, s)))),
      el('fieldset', { class: 'card q' }, el('legend', null, 'Years of work experience'), el('input', { type: 'number', name: 'years', min: 0, max: 50, required: true, inputmode: 'numeric' })),
      el('fieldset', { class: 'card q' }, el('legend', null, 'Do you own or approve an HR budget?'), radioGroup('ownsBudget', ['Yes', 'No'])),
      el('fieldset', { class: 'card q' }, el('legend', null, 'How often do you see your company\'s P&L?'), radioGroup('plFreq', ['Never', 'Once a year', 'Quarterly', 'Monthly or more'])),
      el('fieldset', { class: 'card q' }, el('legend', null, 'Any formal finance or accounting training before this programme?'), radioGroup('financeTraining', ['Yes', 'No'])),
      el('fieldset', { class: 'card q' }, el('legend', null, 'How confident are you reading financial statements?'), scale('selfConf', 1, 7, '1 = not at all', '7 = very')),
      el('h2', null, 'Warm-up quiz'),
      el('p', { class: 'muted' }, 'Eight quick questions. It is fine not to know: this is a starting point, not a test of you.'),
      testBlock('pre_', false),
      el('h2', null, 'Exercise A'),
      el('p', { class: 'muted' }, 'Read the short case and answer as you would in your role.'),
      vignette(st.cond.exp1),
      el('button', { class: 'btn', type: 'submit' }, 'Submit Part 1'));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const rec = { code: st.code, n: st.n, assignSource: st.assignSource, exp1: st.cond.exp1,
        sector: val(form, 'sector'), years: Number(val(form, 'years')),
        ownsBudget: val(form, 'ownsBudget') === '0' ? 'Yes' : 'No',
        plFreq: ['Never', 'Once a year', 'Quarterly', 'Monthly or more'][Number(val(form, 'plFreq'))],
        financeTraining: val(form, 'financeTraining') === '0' ? 'Yes' : 'No', selfConf: Number(val(form, 'selfConf')),
        a1_approve: Number(val(form, 'a1')), a2_rating: Number(val(form, 'a2')), a3_forecast: Number(val(form, 'a3')),
        a4_check: ['expense', 'investment', 'dont_recall'][Number(val(form, 'a4'))] };
      rec.a4_correct = (rec.a4_check === (st.cond.exp1 === 'E' ? 'expense' : 'investment')) ? 1 : 0;
      Object.assign(rec, scoreTest(form, 'pre_'));
      await submit('part1', rec, 1);
    });
    app.replaceChildren(form); window.scrollTo(0, 0);
  }

  function part2() {
    const tc = st.cond.trueCost; const audit = st.cond.exp2 === 'A';
    const form = el('form', { class: 'stack' },
      el('h2', null, 'Part 2 · Exercise B: staffing budget request'),
      el('div', { class: 'card case' },
        el('p', null, 'You head a business unit. Next year you need contract staff. ', el('strong', null, 'You alone know the true cost: ₹' + tc + ' lakh.')),
        el('p', null, 'Request any amount from your true cost up to ₹80 lakh. Head office approves whatever you request. Any approved amount above the true cost becomes a discretionary pool you control for your team (offsite, spot awards). Anything you do not request stays in company profit.'),
        audit ? el('p', { class: 'statement' }, 'Finance will audit 1 in 5 requests at random. An audited request is cut back to the true cost.') : null),
      el('fieldset', { class: 'card q' }, el('legend', null, 'B1. Your request (₹ lakh, between ' + tc + ' and 80)'),
        el('input', { type: 'number', name: 'b1', min: tc, max: 80, step: 0.5, required: true, inputmode: 'decimal' })),
      el('fieldset', { class: 'card q' }, el('legend', null, 'B2. How much above their true cost do you think the average person in this room requested? (₹ lakh)'),
        el('input', { type: 'number', name: 'b2', min: 0, max: 40, step: 0.5, required: true, inputmode: 'decimal' })),
      el('fieldset', { class: 'card q' }, el('legend', null, 'B3. How common is padding budget requests in your organisation?'), scale('b3', 1, 7, '1 = never', '7 = always')),
      el('button', { class: 'btn', type: 'submit' }, 'Submit Part 2'));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const req = Number(val(form, 'b1'));
      const rec = { code: st.code, n: st.n, exp2: st.cond.exp2, trueCost: tc, b1_request: req,
        slack: (req - tc) / (80 - tc), b2_beliefOthers: Number(val(form, 'b2')), b3_norm: Number(val(form, 'b3')) };
      await submit('part2', rec, 2);
    });
    app.replaceChildren(form); window.scrollTo(0, 0);
  }

  function part3() {
    const form = el('form', { class: 'stack' },
      el('h2', null, 'Part 3 · Closing quiz'),
      el('p', { class: 'muted' }, 'The same eight questions as this morning, in a different order. Answer with what you know now.'),
      testBlock('post_', true),
      el('fieldset', { class: 'card q' }, el('legend', null, 'How useful was today\'s session for your work?'), scale('useful', 1, 7, '1 = not useful', '7 = very useful')),
      el('fieldset', { class: 'card q' }, el('legend', null, 'One thing you will do differently in your next budget cycle'),
        el('textarea', { name: 'oneThing', rows: 3, maxlength: 600 })),
      el('fieldset', { class: 'card q' }, el('legend', null, 'May we email you a 3-minute follow-up in three months? (optional)'),
        el('input', { type: 'email', name: 'email', placeholder: 'Leave blank to skip' }),
        el('p', { class: 'small muted' }, 'Your email is stored in a separate sheet, not with your answers.')),
      el('button', { class: 'btn', type: 'submit' }, 'Submit Part 3'));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const rec = { code: st.code, n: st.n, useful: Number(val(form, 'useful')), oneThing: val(form, 'oneThing') };
      Object.assign(rec, scoreTest(form, 'post_'));
      const email = val(form, 'email').trim();
      if (email) send('followup', { email });
      await submit('part3', rec, 3);
    });
    app.replaceChildren(form); window.scrollTo(0, 0);
  }

  async function submit(sheet, rec, partNo) {
    const btn = app.querySelector('button[type=submit]'); if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
    const r = await send(sheet, rec);
    st.done = st.done || {}; st.done[partNo] = new Date().toISOString(); save(st);
    app.replaceChildren(el('div', { class: 'card ok' },
      el('h2', null, 'Part ' + partNo + ' submitted'),
      r.demo ? el('p', { class: 'warn' }, 'Demo mode: no server is configured, so nothing was saved.') :
        r.ok ? el('p', null, 'Saved.') : el('p', { class: 'warn' }, 'Saved on this device; it will upload when the connection returns.'),
      el('p', null, partNo < 3 ? 'Please wait for the instructor before starting the next part.' : 'Thank you. That is everything.'),
      el('button', { class: 'btn ghost', onclick: home }, 'Back')));
    window.scrollTo(0, 0);
  }

  home();
})();
