/* Instructor dashboard: live results for the exercises and the simulation leaderboard. */
(function () {
  'use strict';
  const { el, get, fmt } = window.App;
  const app = document.getElementById('app');
  const KKEY = 'instructorKey';
  let data = null, timer = null, tab = 'sim';

  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  const sd = a => { if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const nums = (rows, k) => rows.filter(r => r[k] !== '' && r[k] !== null && r[k] !== undefined).map(r => Number(r[k])).filter(x => !isNaN(x));
  const show = (x, d = 1) => isNaN(x) ? '–' : fmt.num(x, d);
  // Welch t statistic, reported only as a rough signal for the debrief.
  const welch = (a, b) => { if (a.length < 2 || b.length < 2) return NaN; return (mean(a) - mean(b)) / Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length); };
  const latestBy = (rows, key) => { const m = new Map(); rows.forEach(r => m.set(r[key], r)); return [...m.values()]; };

  function keyForm(msg) {
    const f = el('form', { class: 'card stack narrow' },
      el('h1', null, 'Instructor dashboard'),
      msg ? el('p', { class: 'warn' }, msg) : null,
      !window.App.API ? el('p', { class: 'warn' }, 'No server URL is set in js/config.js, so there is no live data yet. You can still preview the simulation.') : null,
      el('label', null, 'Instructor key (set in the Apps Script)', el('input', { name: 'k', type: 'password', value: localStorage.getItem(KKEY) || '' })),
      el('button', { class: 'btn' }, 'Open dashboard'));
    f.addEventListener('submit', e => { e.preventDefault(); localStorage.setItem(KKEY, new FormData(f).get('k')); refresh(); });
    app.replaceChildren(f);
  }

  async function refresh() {
    const k = localStorage.getItem(KKEY);
    if (!k) return keyForm();
    try {
      const r = await get({ action: 'data', key: k, session: window.App.SESSION });
      if (r.error) return keyForm(r.error);
      data = r; render();
    } catch (e) { keyForm('Could not load data: ' + e.message); }
  }

  function render() {
    const p1 = data.part1 || [], p2 = data.part2 || [], p3 = data.part3 || [], sim = data.sim || [];
    const tabs = [['sim', 'Simulation leaderboard'], ['a', 'Exercise A'], ['b', 'Exercise B'], ['quiz', 'Quiz: before vs after']];
    app.replaceChildren(
      el('div', { class: 'counts' },
        cnt('Part 1', latestBy(p1, 'code').length), cnt('Part 2', latestBy(p2, 'code').length), cnt('Part 3', latestBy(p3, 'code').length),
        cnt('Teams', latestBy(sim, 'teamId').length), el('span', { class: 'small muted' }, 'Updated ' + new Date().toLocaleTimeString())),
      el('nav', { class: 'tabs' }, tabs.map(([id, label]) => el('button', { class: 'tab' + (tab === id ? ' on' : ''), onclick: () => { tab = id; render(); } }, label))),
      tab === 'sim' ? simView(sim) : tab === 'a' ? expA(latestBy(p1, 'code')) : tab === 'b' ? expB(latestBy(p2, 'code')) : quiz(latestBy(p1, 'code'), latestBy(p3, 'code')));
  }
  function cnt(k, v) { return el('div', { class: 'fact' }, el('span', { class: 'small muted' }, k), el('strong', { class: 'big' }, String(v))); }

  function bars(items, max, unit) {
    return el('div', { class: 'bars' }, items.map(([label, v, n]) =>
      el('div', { class: 'barrow' }, el('span', { class: 'blabel' }, label),
        el('span', { class: 'btrack' }, el('span', { class: 'bfill', style: 'width:' + (isNaN(v) ? 0 : Math.max(2, 100 * v / max)) + '%' })),
        el('span', { class: 'bval' }, show(v, unit === '%' ? 0 : 1) + (unit || '') + (n !== undefined ? '  (n=' + n + ')' : '')))));
  }

  function simView(sim) {
    const teams = latestBy(sim, 'teamId').map(r => ({ ...r, cumPat: Number(r.cumPat), eligible: Number(r.eligible) === 1 }));
    teams.sort((a, b) => (b.eligible - a.eligible) || (Number(b.round) - Number(a.round)) || (b.cumPat - a.cumPat));
    const byRound = [1, 2, 3].map(rd => sim.filter(r => Number(r.round) === rd));
    return el('div', { class: 'stack' },
      el('div', { class: 'card' }, el('h2', null, 'Leaderboard'),
        el('table', { class: 'lb' }, el('thead', null, el('tr', null, ['#', 'Team', 'Table', 'Rounds', 'Total PAT ₹ cr', 'Cash ₹ cr', 'Engagement', 'Attrition', 'Status'].map(h => el('th', null, h)))),
          el('tbody', null, teams.map((t, i) => el('tr', { class: t.eligible ? '' : 'out' },
            el('td', null, String(i + 1)), el('td', null, t.team), el('td', null, String(t.table)), el('td', null, String(t.round)),
            el('td', null, show(t.cumPat)), el('td', null, show(Number(t.cash))), el('td', null, show(Number(t.engagement), 0)),
            el('td', null, fmt.pct(Number(t.attrition))), el('td', null, t.eligible ? 'In' : 'Out')))))),
      el('div', { class: 'card' }, el('h2', null, 'What teams decided, by round (averages)'),
        el('table', null, el('thead', null, el('tr', null, ['Round', 'Teams', 'Hike %', 'Perm. change', 'Contract change', 'Training ₹ cr', 'Bonus ₹ cr', 'Teams with layoffs'].map(h => el('th', null, h)))),
          el('tbody', null, byRound.map((rows, i) => el('tr', null, el('td', null, M.ROUNDS[i].year), el('td', null, String(rows.length)),
            el('td', null, show(mean(nums(rows, 'hike')))), el('td', null, show(mean(nums(rows, 'permChange')), 0)), el('td', null, show(mean(nums(rows, 'contractChange')), 0)),
            el('td', null, show(mean(nums(rows, 'training')))), el('td', null, show(mean(nums(rows, 'bonus')))),
            el('td', null, String(rows.filter(r => Number(r.permChange) < 0).length))))))),
      el('div', { class: 'card' }, el('h2', null, 'Team rationales'),
        el('ul', { class: 'small' }, sim.filter(r => r.rationale).map(r => el('li', null, el('strong', null, r.team + ' · ' + r.year + ': '), r.rationale)))));
  }
  const M = window.SimModel;

  function expA(rows) {
    const E = rows.filter(r => r.exp1 === 'E'), I = rows.filter(r => r.exp1 === 'I');
    const fix = rs => rs.length ? nums(rs, 'a3_forecast').filter(x => x <= 92).length / rs.length * 100 : NaN;
    const acc = rs => rs.length ? nums(rs, 'a3_forecast').filter(x => x >= 100 && x <= 110).length / rs.length * 100 : NaN;
    return el('div', { class: 'stack' },
      el('div', { class: 'card' }, el('h2', null, 'Same ₹12 crore, two labels'),
        el('p', { class: 'muted' }, 'Half the room read the programme as an "expense", half as an "investment". The numbers were identical.'),
        el('h3', null, 'FY27 budget the board should approve (₹ crore)'),
        bars([['Expense label', mean(nums(E, 'a1_approve')), E.length], ['Investment label', mean(nums(I, 'a1_approve')), I.length]], 20),
        el('h3', null, 'HR head\'s performance rating (1–7)'),
        bars([['Expense label', mean(nums(E, 'a2_rating'))], ['Investment label', mean(nums(I, 'a2_rating'))]], 7),
        el('h3', null, 'FY27 profit forecast (correct answer ₹105 crore)'),
        bars([['Expense label', mean(nums(E, 'a3_forecast'))], ['Investment label', mean(nums(I, 'a3_forecast'))]], 130),
        bars([['Stuck at reported ₹88 cr (≤92), expense', fix(E)], ['Stuck at reported ₹88 cr (≤92), investment', fix(I)],
              ['Within ₹100–110 cr, expense', acc(E)], ['Within ₹100–110 cr, investment', acc(I)]], 100, '%'),
        el('p', { class: 'small muted' }, 'Approval gap t ≈ ' + show(welch(nums(I, 'a1_approve'), nums(E, 'a1_approve')), 2) +
          ' · Manipulation check passed: ' + rows.filter(r => Number(r.a4_correct) === 1).length + ' of ' + rows.length + '. With about 23 per group, treat differences as a pilot signal.')));
  }

  function expB(rows) {
    const A = rows.filter(r => r.exp2 === 'A'), N = rows.filter(r => r.exp2 === 'N');
    const share = (rs, f) => rs.length ? rs.filter(f).length / rs.length * 100 : NaN;
    const hist = rs => { const b = [0, 0, 0, 0, 0]; nums(rs, 'slack').forEach(x => { b[Math.min(4, Math.floor(x * 5))]++; }); return b; };
    const hA = hist(A), hN = hist(N); const mx = Math.max(1, ...hA, ...hN);
    const labels = ['0–20%', '20–40%', '40–60%', '60–80%', '80–100%'];
    return el('div', { class: 'stack' },
      el('div', { class: 'card' }, el('h2', null, 'How much padding did people take?'),
        el('p', { class: 'muted' }, 'Share of the available padding claimed: 0% = asked for the true cost, 100% = asked for the full ₹80 lakh. The money-maximising answer was 100% in both groups.'),
        bars([['No audit', mean(nums(N, 'slack')) * 100, N.length], ['1-in-5 audit', mean(nums(A, 'slack')) * 100, A.length]], 100, '%'),
        bars([['Fully honest, no audit', share(N, r => Number(r.slack) === 0)], ['Fully honest, audit', share(A, r => Number(r.slack) === 0)],
              ['Took everything, no audit', share(N, r => Number(r.slack) >= 0.999)], ['Took everything, audit', share(A, r => Number(r.slack) >= 0.999)]], 100, '%'),
        el('h3', null, 'Distribution (count of people)'),
        el('div', { class: 'histo' }, labels.map((l, i) => el('div', { class: 'hcol' },
          el('div', { class: 'hpair' }, el('span', { class: 'hbar n', style: 'height:' + (100 * hN[i] / mx) + '%', title: 'No audit: ' + hN[i] }), el('span', { class: 'hbar a', style: 'height:' + (100 * hA[i] / mx) + '%', title: 'Audit: ' + hA[i] })),
          el('span', { class: 'small' }, l)))),
        el('p', { class: 'small' }, el('span', { class: 'key n' }), ' No audit   ', el('span', { class: 'key a' }), ' Audit'),
        el('p', null, 'What people thought others padded: ', el('strong', null, '₹' + show(mean(nums(rows, 'b2_beliefOthers'))) + ' lakh'),
          ' · What they actually padded on average: ', el('strong', null, '₹' + show(mean(rows.map(r => Number(r.b1_request) - Number(r.trueCost)).filter(x => !isNaN(x)))) + ' lakh'))));
  }

  function quiz(p1, p3) {
    const post = new Map(p3.map(r => [r.code, r]));
    const matched = p1.filter(r => post.has(r.code));
    const preS = nums(matched, 'pre_score'), postS = matched.map(r => Number(post.get(r.code).post_score));
    const preC = nums(matched, 'pre_meanConf'), postC = matched.map(r => Number(post.get(r.code).post_meanConf));
    const items = [1, 2, 3, 4, 5, 6, 7, 8].map(i => [
      'Q' + i, mean(nums(p1, 'pre_q' + i)) * 100, p3.length ? mean(nums(p3, 'post_q' + i)) * 100 : NaN]);
    return el('div', { class: 'stack' },
      el('div', { class: 'card' }, el('h2', null, 'Before vs after (people who did both, n=' + matched.length + ')'),
        bars([['Score before (of 8)', mean(preS)], ['Score after (of 8)', mean(postS)]], 8),
        el('h3', null, 'Confidence vs accuracy'),
        bars([['Confidence before', mean(preC), undefined], ['Accuracy before', mean(preS) / 8 * 100], ['Confidence after', mean(postC)], ['Accuracy after', mean(postS) / 8 * 100]], 100, '%'),
        el('p', { class: 'small muted' }, 'Confidence above accuracy = overconfidence.')),
      el('div', { class: 'card' }, el('h2', null, '% correct by question'),
        el('table', null, el('thead', null, el('tr', null, el('th', null, 'Question'), el('th', null, 'Before'), el('th', null, 'After'))),
          el('tbody', null, items.map(([q, a, b]) => el('tr', null, el('td', null, q), el('td', null, show(a, 0) + '%'), el('td', null, show(b, 0) + '%')))))));
  }

  document.getElementById('refresh').onclick = refresh;
  document.getElementById('auto').onchange = e => { clearInterval(timer); if (e.target.checked) timer = setInterval(refresh, 15000); };
  refresh();
})();
