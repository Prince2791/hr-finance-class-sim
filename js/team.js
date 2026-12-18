/* Team simulation: three rounds of HR decisions for Kaveri Foods. */
(function () {
  'use strict';
  const { el, send, fmt } = window.App;
  const M = window.SimModel;
  const app = document.getElementById('app');
  const KEY = 'team_' + window.App.SESSION;

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  let st = load();

  function badge() {
    const b = document.getElementById('teamBadge');
    if (st) { b.hidden = false; b.textContent = st.team; }
  }

  function start() {
    const form = el('form', { class: 'card stack narrow' },
      el('h1', null, 'Kaveri Foods: you run HR'),
      el('p', null, 'Your team is the HR leadership of Kaveri Foods Ltd, a fictional ₹800 crore food company with 2,500 permanent and 1,000 contract staff. Over three rounds (FY27 to FY29) you set pay, headcount, training and bonus. After each round you see the P&L, the people items on the balance sheet, the cash flow and your people metrics.'),
      el('p', null, el('strong', null, 'To win: '), 'the highest total profit after tax over the three years, while keeping engagement at 50 or above and never running out of cash.'),
      el('label', null, 'Team name', el('input', { name: 'team', required: true, maxlength: 30, placeholder: 'e.g. Table 4 Tigers' })),
      el('label', null, 'Table number', el('input', { name: 'table', type: 'number', min: 1, max: 20, required: true })),
      el('button', { class: 'btn' }, 'Start'));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(form);
      st = { team: String(fd.get('team')).trim(), table: Number(fd.get('table')), decisions: [],
        teamId: 'T' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) };
      save(st); badge(); view();
    });
    app.replaceChildren(form);
  }

  function view() {
    badge();
    const game = M.runGame(st.decisions);
    const round = st.decisions.length; // next round index
    const kids = [];
    if (round < M.ROUNDS.length) kids.push(decisionForm(game, round));
    else kids.push(finalCard(game));
    kids.push(el('h2', null, round === 0 ? 'Where you start: FY26 actuals' : 'Your results so far'));
    kids.push(window.Statements.render(game.reports));
    kids.push(el('p', { class: 'small muted' },
      el('button', { class: 'btn ghost', onclick: () => { if (confirm('Start over as a new team? This cannot be undone on this device.')) { localStorage.removeItem(KEY); st = null; start(); } } }, 'Reset team on this device')));
    app.replaceChildren(...kids);
    window.scrollTo(0, 0);
  }

  function decisionForm(game, idx) {
    const R = M.ROUNDS[idx];
    const last = game.reports[game.reports.length - 1];
    const s = game.state;
    const nextDemand = last.demand.demand * (1 + R.demandGrowth);
    const capNow = (s.perm + M.P.contractProductivity * s.contract) * M.P.revenuePerUnit * last.metrics.productivity;
    const prev = st.decisions[idx - 1] || M.STATUS_QUO;

    const inputs = [
      ['hike', 'Salary hike for permanent staff (%)', 0, 25, 0.5, prev.hike, 'Market: 8%. Below market raises attrition; above it lifts engagement and the gratuity liability.'],
      ['permChange', 'Change in permanent headcount (+ hire / − lay off)', -1000, 1000, 10, 0, 'Each permanent FTE adds ≈ ₹' + fmt.num(M.P.revenuePerUnit * 100, 1) + ' lakh of capacity. Hiring costs 15% of CTC; layoffs cost 6 months\' CTC in cash and hurt engagement.'],
      ['contractChange', 'Change in contract headcount (+ / −)', -1000, 1000, 10, 0, 'Contract staff cost ≈ ₹' + fmt.num(s.contractRateLakh * 1.08, 2) + ' lakh each, give 65% of permanent output, can be released without severance, but a rising contract share lowers engagement.'],
      ['training', 'Training spend (₹ crore)', 0, 25, 0.5, prev.training, 'Expensed this year. Pays off from next year through productivity and less waste, fading over about three years.'],
      ['bonus', 'Bonus pool (₹ crore)', 0, 25, 0.5, prev.bonus, 'Charged to this year\'s P&L but paid in cash next year. Lowers attrition, lifts engagement.']
    ];
    const form = el('form', { class: 'card stack decide' },
      el('div', { class: 'round-head' }, el('span', { class: 'tag' }, 'Round ' + (idx + 1) + ' of 3 · ' + R.year), el('h2', null, R.title)),
      el('p', { class: 'event' }, R.card),
      el('div', { class: 'facts' },
        fact('Expected demand ' + R.year, fmt.cr(nextDemand)),
        fact('Your capacity today', fmt.cr(capNow)),
        fact('Permanent staff', fmt.int(s.perm)),
        fact('Contract staff', fmt.int(s.contract)),
        fact('Average CTC', '₹' + fmt.num(s.ctcLakh, 2) + ' lakh'),
        fact('Cash', fmt.cr(s.cash))),
      el('div', { class: 'grid2' }, inputs.map(([name, label, min, max, step, def, hint]) =>
        el('label', { class: 'field' }, el('span', { class: 'lbl' }, label),
          el('input', { type: 'number', name, min, max, step, value: def, required: true, inputmode: 'decimal' }),
          el('span', { class: 'small muted' }, hint)))),
      el('div', { class: 'preview', id: 'preview' }),
      el('label', { class: 'field' }, el('span', { class: 'lbl' }, 'In one line, why did your team choose this? (goes to the instructor)'),
        el('input', { name: 'rationale', maxlength: 200 })),
      el('button', { class: 'btn', type: 'submit' }, 'Lock in ' + R.year + ' decisions'));

    const readDec = () => { const fd = new FormData(form); return { hike: fd.get('hike'), permChange: fd.get('permChange'), contractChange: fd.get('contractChange'), training: fd.get('training'), bonus: fd.get('bonus') }; };
    const preview = () => {
      // A light preview of capacity versus demand only; profit stays hidden until teams lock in.
      const d = readDec();
      const out = M.step(game.state, d, R).report;
      const p = form.querySelector('#preview');
      const gap = out.demand.capacityRevenue - out.demand.demand;
      p.replaceChildren(el('span', null, 'Capacity check: ', el('strong', null, fmt.cr(out.demand.capacityRevenue)), ' of capacity against ', fmt.cr(out.demand.demand), ' demand · ',
        gap >= 0 ? el('span', { class: 'okc' }, 'spare ' + fmt.num(gap, 1) + ' cr (idle people still cost money)') : el('span', { class: 'negc' }, 'short by ' + fmt.num(-gap, 1) + ' cr of lost sales')));
    };
    form.addEventListener('input', preview);
    setTimeout(preview, 0);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const d = readDec();
      const rationale = String(new FormData(form).get('rationale') || '');
      if (!confirm('Lock in ' + R.year + ' decisions? You cannot change them afterwards.')) return;
      st.decisions.push(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Number(v)])));
      save(st);
      const g = M.runGame(st.decisions); const r = g.reports[g.reports.length - 1];
      send('sim', {
        teamId: st.teamId, team: st.team, table: st.table, round: idx + 1, year: R.year,
        hike: r.decisions.hike, permChange: r.decisions.permChange, contractChange: r.decisions.contractChange,
        training: r.decisions.training, bonus: r.decisions.bonus, rationale,
        revenue: r.pl.revenue, ebitda: r.pl.ebitda, pat: r.pl.pat, oci: r.pl.oci, cash: r.bs.cash,
        gratuityLiability: r.bs.gratuityLiability, attrition: r.metrics.attrition, engagement: r.metrics.engagement,
        permEnd: r.headcount.permEnd, contractEnd: r.headcount.contractEnd, layoffs: r.headcount.layoffs,
        employeeCostRatio: r.metrics.employeeCostRatio, hcRoi: r.metrics.hcRoi, utilisation: r.metrics.utilisation,
        cumPat: g.score.cumPat, minCash: g.score.minCash, eligible: g.score.eligible ? 1 : 0,
        decisionsJson: JSON.stringify(st.decisions)
      });
      view();
    });
    return form;
  }
  function fact(k, v) { return el('div', { class: 'fact' }, el('span', { class: 'small muted' }, k), el('strong', null, v)); }

  function finalCard(game) {
    const sc = game.score;
    return el('div', { class: 'card hl stack' },
      el('h2', null, 'Simulation complete'),
      el('div', { class: 'facts' },
        fact('Total profit after tax, FY27–FY29', fmt.cr(sc.cumPat)),
        fact('Lowest cash balance', fmt.cr(sc.minCash)),
        fact('Final engagement', fmt.num(sc.engagement, 0)),
        fact('Final attrition', fmt.pct(sc.attrition))),
      sc.eligible ? el('p', { class: 'okc' }, 'Your team qualifies for the leaderboard.') : el('p', { class: 'negc' }, 'Not eligible: ' + sc.flags.join(', ') + '.'),
      el('p', null, 'Debrief questions: Which decision hurt profit this year but helped later? Where did profit and cash move differently? What would you tell your CFO about the training line?'));
  }

  if (st) view(); else start();
})();
