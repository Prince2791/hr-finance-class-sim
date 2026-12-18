// Plain Node checks of the simulation model: node test/model.test.js
const assert = require('assert');
const M = require('../js/model.js');

const base = M.baseYear().report;
assert(Math.abs(base.pl.revenue - 800) < 1, 'FY26 revenue is about 800');
assert(base.pl.ebitda > 95 && base.pl.ebitda < 110, 'FY26 EBITDA is about 100');

const sq = M.runGame([M.STATUS_QUO, M.STATUS_QUO, M.STATUS_QUO]);
assert.strictEqual(sq.reports.length, 4);
assert(sq.reports[3].pl.ebitda < sq.reports[1].pl.ebitda, 'standing still erodes margins');

const layoffs = M.runGame([M.STATUS_QUO, M.STATUS_QUO, { hike: 0, permChange: -500, contractChange: 0, training: 0, bonus: 0 }]);
const r = layoffs.reports[3];
assert(r.pl.severance > 0, 'layoffs cost severance');
assert(r.metrics.engagement < sq.reports[3].metrics.engagement, 'layoffs lower engagement');

const bonus = M.runGame([{ ...M.STATUS_QUO, bonus: 10 }, M.STATUS_QUO]);
assert(bonus.reports[1].cf.bonusPayableChange === 10, 'bonus accrued, not yet paid');
assert(bonus.reports[2].cf.bonusPayableChange === -10, 'bonus paid in cash next year');

const hike = M.runGame([{ ...M.STATUS_QUO, hike: 14 }]);
assert(hike.reports[1].pl.oci < 0, 'hike above assumed escalation creates an actuarial loss in OCI');

console.log('model tests passed');
