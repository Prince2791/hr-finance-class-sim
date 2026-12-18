/* Renders a multi-year set of statements from model reports. Shared by team and instructor pages. */
(function () {
  'use strict';
  const { el, fmt } = window.App;
  const C = x => fmt.num(Math.abs(x) < 0.05 ? 0 : x, 1);

  function table(title, reports, rows, note) {
    return el('div', { class: 'card stmt' },
      el('h3', null, title),
      el('table', null,
        el('thead', null, el('tr', null, el('th', null, '₹ crore'), reports.map(r => el('th', null, r.year)))),
        el('tbody', null, rows.map(([label, f, cls]) =>
          el('tr', { class: cls || '' }, el('td', null, label), reports.map(r => {
            const v = f(r);
            return el('td', { class: typeof v === 'number' && v <= -0.05 ? 'neg' : '' }, typeof v === 'number' ? C(v) : v);
          }))))),
      note ? el('p', { class: 'small muted' }, note) : null);
  }

  function render(reports) {
    return el('div', { class: 'stmts' },
      table('Profit and loss', reports, [
        ['Revenue from operations', r => r.pl.revenue, 'strong'],
        ['Materials and variable costs', r => -r.pl.materials],
        ['Salaries (permanent staff)', r => -r.pl.salaries],
        ['Gratuity cost', r => -r.pl.gratuityCost],
        ['Bonus', r => -r.pl.bonus],
        ['= Employee benefits expense', r => -r.pl.employeeBenefits, 'sub'],
        ['Contract labour', r => -r.pl.contractLabour],
        ['Training', r => -r.pl.training],
        ['Recruitment', r => -r.pl.recruitment],
        ['Severance', r => -r.pl.severance],
        ['Other fixed overheads', r => -r.pl.fixedOpex],
        ['EBITDA (operating profit)', r => r.pl.ebitda, 'strong'],
        ['Depreciation', r => -r.pl.depreciation],
        ['Interest on emergency borrowing', r => -r.pl.interest],
        ['Tax', r => -r.pl.tax],
        ['Profit after tax', r => r.pl.pat, 'strong'],
        ['OCI: gratuity remeasurement', r => r.pl.oci],
        ['Total comprehensive income', r => r.pl.totalComprehensiveIncome, 'sub']
      ], 'Human capital view: operating profit before training spend = EBITDA + training.'),
      table('Balance sheet (people items)', reports, [
        ['Cash and bank', r => r.bs.cash, 'strong'],
        ['Gratuity provision (liability)', r => r.bs.gratuityLiability],
        ['Bonus payable (paid next year)', r => r.bs.bonusPayable]
      ], 'A hike above the 8% salary escalation assumed by the actuary raises the gratuity liability; the change goes to OCI, not profit.'),
      table('Cash flow', reports, [
        ['Profit after tax', r => r.cf.pat],
        ['+ Depreciation (non-cash)', r => r.cf.depreciation],
        ['+ Gratuity cost not yet paid', r => r.cf.nonCashGratuity],
        ['+ Change in bonus payable', r => r.cf.bonusPayableChange],
        ['Working capital (growth ties up cash)', r => r.cf.wcChange],
        ['= Cash from operations', r => r.cf.cfo, 'sub'],
        ['Capital expenditure', r => r.cf.capex],
        ['Dividend', r => r.cf.dividend],
        ['Net change in cash', r => r.cf.netCash, 'strong']
      ]),
      table('People metrics', reports, [
        ['Permanent headcount (year end)', r => fmt.int(r.headcount.permEnd)],
        ['Contract headcount', r => fmt.int(r.headcount.contractEnd)],
        ['Average CTC, permanent (₹ lakh)', r => fmt.num(r.headcount.ctcLakh, 2)],
        ['Leavers (attrition)', r => fmt.int(r.headcount.leavers)],
        ['Attrition rate', r => fmt.pct(r.metrics.attrition)],
        ['Engagement index (0–100)', r => fmt.num(r.metrics.engagement, 0)],
        ['Employee cost ÷ revenue', r => fmt.pct(r.metrics.employeeCostRatio)],
        ['Incl. contract labour', r => fmt.pct(r.metrics.peopleCostRatio)],
        ['Revenue per employee (₹ lakh)', r => fmt.num(r.metrics.revenuePerEmployeeLakh, 1)],
        ['EBITDA per employee (₹ lakh)', r => fmt.num(r.metrics.ebitdaPerEmployeeLakh, 1)],
        ['Human capital ROI', r => fmt.num(r.metrics.hcRoi, 2)],
        ['EBITDA margin', r => fmt.pct(r.metrics.ebitdaMargin)],
        ['Demand (₹ cr)', r => fmt.num(r.demand.demand, 1)],
        ['Capacity (₹ cr of revenue)', r => fmt.num(r.demand.capacityRevenue, 1)],
        ['Capacity used', r => fmt.pct(r.metrics.utilisation, 0)]
      ]));
  }

  window.Statements = { render };
})();
