/*
 * Kaveri Foods Ltd (fictional) - HR finance simulation model.
 * All money in Rs crore unless a name says lakh. One "round" = one financial year.
 * Works in the browser (window.SimModel) and in Node (module.exports) for testing.
 */
(function (root) {
  'use strict';

  const P = {
    marketWageInflation: 0.08,   // what competitors pay as annual hike
    assumedEscalation: 0.08,     // salary escalation assumed in the gratuity valuation
    revenuePerUnit: 0.2545,       // Rs crore of revenue per productive FTE-unit (25 lakh)
    contractProductivity: 0.65,  // a contract worker = 0.65 of a permanent worker
    materialsRatio: 0.61,        // materials & other variable cost, share of revenue
    fixedOpex0: 18,              // other fixed overheads, grow 5% a year
    depreciation: 20,
    capex: 25,
    dividend: 30,                // fixed dividend promised to shareholders each year
    taxRate: 0.25,
    wcRatio: 0.10,               // working capital tied up per rupee of revenue growth
    recruitCostShare: 0.15,      // cost to hire = 15% of annual CTC
    severanceShare: 0.5,         // severance = 6 months CTC
    baseAttrition: 0.14,
    gratuityServiceRate: 0.02,   // service cost as share of permanent payroll
    gratuityDiscountRate: 0.07,
    gratuityDuration: 5,         // liability sensitivity to escalation assumption
    penalRate: 0.12,             // interest on negative cash (emergency borrowing)
    minEngagement: 50
  };

  const ROUNDS = [
    {
      year: 'FY27', demandGrowth: 0.08, unionExtra: 0,
      title: 'Steady growth',
      card: 'Demand for Kaveri products grows 8%. The labour market is tight: competitors are giving 8% hikes. Last year you spent Rs 2 cr on training.'
    },
    {
      year: 'FY28', demandGrowth: 0.10, unionExtra: 0.03,
      title: 'Boom year and a wage settlement',
      card: 'Demand grows 10%. The plant union (60% of permanent staff) has signed a settlement: an extra 3% on top of whatever hike you give, permanent. Last year\'s bonus is paid out in cash this year.'
    },
    {
      year: 'FY29', demandGrowth: -0.15, unionExtra: 0,
      title: 'Crisis: demand falls 15%',
      card: 'A key retail customer delists Kaveri. Demand falls 15%. The board asks HR: freeze, cut or hold? Severance costs 6 months\' CTC and is paid in cash immediately.'
    }
  ];

  // Decisions the status quo would take (also used to build the FY26 base year).
  const STATUS_QUO = { hike: 8, permChange: 0, contractChange: 0, training: 2, bonus: 0 };

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function r1(x) { return Math.round(x * 10) / 10; }

  // State before FY26, chosen so FY26 comes out close to Rs 800 cr revenue and ~Rs 100 cr EBITDA.
  function preState() {
    return {
      t: 0,
      perm: 2500,
      ctcLakh: 6.0 / 1.08,          // FY26 CTC becomes 6.0 lakh after the 8% hike
      contract: 1000,
      contractRateLakh: 3.0 / 1.08,
      trainingStock: 3,
      lastTraining: 2,
      engagement: 60,
      gratuityLiability: 40,
      bonusPayable: 0,
      cash: 10,
      revenue: 800,
      demand: 800,
      fixedOpex: P.fixedOpex0 / 1.05
    };
  }

  function sanitize(d) {
    const n = (v, def) => (v === '' || v === null || v === undefined || isNaN(Number(v))) ? def : Number(v);
    return {
      hike: clamp(n(d.hike, 8), 0, 25),
      permChange: Math.round(clamp(n(d.permChange, 0), -1000, 1000)),
      contractChange: Math.round(clamp(n(d.contractChange, 0), -1000, 1000)),
      training: clamp(n(d.training, 0), 0, 25),
      bonus: clamp(n(d.bonus, 0), 0, 25)
    };
  }

  /**
   * Run one year. s = state at the start of the year, dec = decisions, round = ROUNDS entry
   * (or the base-year pseudo round). Returns { state, report }.
   */
  function step(s, decIn, round) {
    const dec = sanitize(decIn);
    const h = dec.hike / 100;
    const m = P.marketWageInflation;

    // Headcount
    const permStart = s.perm;
    const permEnd = Math.max(0, permStart + dec.permChange);
    const layoffs = Math.max(0, -dec.permChange);
    const newHires = Math.max(0, dec.permChange);
    const layoffPct = permStart > 0 ? layoffs / permStart : 0;
    const contractStart = s.contract;
    const contractEnd = Math.max(0, contractStart + dec.contractChange);

    // Pay
    const ctcLakh = s.ctcLakh * (1 + h) * (1 + 0.6 * (round.unionExtra || 0));
    const contractRateLakh = s.contractRateLakh * (1 + m);

    // People outcomes
    const attrition = clamp(
      P.baseAttrition + 1.0 * (m - h) - 0.0015 * dec.bonus - 0.001 * dec.training + 0.5 * layoffPct,
      0.05, 0.40);
    const contractShareStart = contractStart / Math.max(1, permStart + contractStart);
    const contractShareEnd = contractEnd / Math.max(1, permEnd + contractEnd);
    let engagement = s.engagement
      + 200 * (h + 0.6 * (round.unionExtra || 0) - m)
      + 0.5 * dec.bonus
      + 0.6 * dec.training
      - 150 * layoffPct
      - 40 * (contractShareEnd - contractShareStart);
    engagement = clamp(engagement + 0.2 * (60 - engagement), 0, 100); // partial reversion to 60

    // Productivity: last year's training pays off this year and decays over ~3 years
    const trainingStock = 0.5 * s.trainingStock + s.lastTraining;
    const productivity = (1 + 0.0025 * (trainingStock - 3))
      * (1 - 0.3 * (attrition - P.baseAttrition))
      * (1 + 0.002 * (engagement - 60));

    // Revenue: limited by demand and by capacity
    const demand = round.demandOverride !== undefined ? round.demandOverride : s.demand * (1 + round.demandGrowth);
    const units = permEnd + P.contractProductivity * contractEnd;
    const capacityRevenue = units * P.revenuePerUnit * productivity;
    const revenue = Math.min(demand, capacityRevenue);
    const utilisation = capacityRevenue > 0 ? revenue / capacityRevenue : 0;

    // P&L (Rs crore). 1 crore = 100 lakh.
    const leavers = attrition * permStart;
    const salaries = permEnd * ctcLakh / 100;
    const gratuityCost = P.gratuityServiceRate * salaries + P.gratuityDiscountRate * s.gratuityLiability;
    const bonus = dec.bonus;
    const employeeBenefits = salaries + gratuityCost + bonus;
    const contractLabour = contractEnd * contractRateLakh / 100;
    const training = dec.training;
    const recruitment = (leavers + newHires) * P.recruitCostShare * ctcLakh / 100;
    const severance = layoffs * P.severanceShare * s.ctcLakh / 100;
    // Trained people waste less: each Rs 1 cr of training stock above base trims material cost
    const materialsRatio = P.materialsRatio * (1 - 0.0015 * (trainingStock - 3));
    const materials = materialsRatio * revenue;
    const fixedOpex = s.fixedOpex * 1.05;
    const otherExpenses = contractLabour + training + recruitment + severance + fixedOpex;
    const ebitda = revenue - materials - employeeBenefits - otherExpenses;
    const interest = s.cash < 0 ? P.penalRate * -s.cash : 0;
    const pbt = ebitda - P.depreciation - interest;
    const tax = Math.max(0, pbt) * P.taxRate;
    const pat = pbt - tax;

    // Gratuity liability (Ind AS 19 in miniature)
    const liabPerHead = permStart > 0 ? s.gratuityLiability / permStart : 0;
    const gratuityPaid = (0.6 * leavers + layoffs) * liabPerHead;
    const actuarialLoss = s.gratuityLiability * P.gratuityDuration * (h + 0.6 * (round.unionExtra || 0) - P.assumedEscalation);
    const gratuityLiability = Math.max(0, s.gratuityLiability + gratuityCost - gratuityPaid + actuarialLoss);
    const oci = -actuarialLoss;

    // Cash flow (indirect method)
    const nonCashGratuity = gratuityCost - gratuityPaid;
    const bonusPayableChange = bonus - s.bonusPayable; // this year's bonus is paid next year
    const wcChange = -P.wcRatio * (revenue - s.revenue);
    const cfo = pat + P.depreciation + nonCashGratuity + bonusPayableChange + wcChange;
    const cfi = -P.capex;
    const cff = -P.dividend - interest * 0; // interest already inside PAT
    const cash = s.cash + cfo + cfi + cff;

    // Metrics
    const totalHeads = permEnd + contractEnd;
    const metrics = {
      employeeCostRatio: revenue > 0 ? employeeBenefits / revenue : 0,
      peopleCostRatio: revenue > 0 ? (employeeBenefits + contractLabour) / revenue : 0,
      revenuePerEmployeeLakh: totalHeads > 0 ? revenue * 100 / totalHeads : 0,
      ebitdaPerEmployeeLakh: totalHeads > 0 ? ebitda * 100 / totalHeads : 0,
      hcRoi: (employeeBenefits + contractLabour) > 0
        ? (revenue - (materials + otherExpenses - contractLabour)) / (employeeBenefits + contractLabour) : 0,
      ebitdaMargin: revenue > 0 ? ebitda / revenue : 0,
      profitBeforeHumanCapitalInvestment: ebitda + training,
      attrition, engagement, utilisation, productivity, layoffPct
    };

    const state = {
      t: s.t + 1, perm: permEnd, ctcLakh, contract: contractEnd, contractRateLakh,
      trainingStock, lastTraining: training, engagement, gratuityLiability,
      bonusPayable: bonus, cash, revenue, demand, fixedOpex
    };

    const report = {
      year: round.year, decisions: dec,
      headcount: { permStart, permEnd, newHires, layoffs, leavers, contractEnd, ctcLakh, contractRateLakh },
      pl: { revenue, materials, salaries, gratuityCost, bonus, employeeBenefits, contractLabour, training,
            recruitment, severance, fixedOpex, otherExpenses, ebitda, depreciation: P.depreciation,
            interest, pbt, tax, pat, oci, totalComprehensiveIncome: pat + oci },
      bs: { cash, gratuityLiability, bonusPayable: bonus, actuarialLoss },
      cf: { pat, depreciation: P.depreciation, nonCashGratuity, bonusPayableChange, wcChange, cfo, capex: cfi, dividend: cff,
            netCash: cfo + cfi + cff, gratuityPaid },
      demand: { demand, capacityRevenue, units },
      metrics
    };
    return { state, report };
  }

  function baseYear() {
    return step(preState(), STATUS_QUO, { year: 'FY26', demandGrowth: 0, unionExtra: 0, demandOverride: 800 });
  }

  /** Replay a team's decisions from FY26. decisionsList = [dec1, dec2, ...]. */
  function runGame(decisionsList) {
    const base = baseYear();
    let s = base.state;
    const reports = [base.report];
    decisionsList.forEach((d, i) => {
      if (!ROUNDS[i]) return;
      const out = step(s, d, ROUNDS[i]);
      s = out.state;
      reports.push(out.report);
    });
    return { reports, state: s, score: scoreOf(reports) };
  }

  function scoreOf(reports) {
    const played = reports.slice(1);
    const cumPat = played.reduce((a, r) => a + r.pl.pat, 0);
    const minCash = played.length ? Math.min(...played.map(r => r.bs.cash)) : reports[0].bs.cash;
    const last = reports[reports.length - 1];
    const eligible = last.metrics.engagement >= P.minEngagement && minCash >= 0;
    return {
      roundsPlayed: played.length, cumPat, minCash, engagement: last.metrics.engagement,
      attrition: last.metrics.attrition, cash: last.bs.cash, eligible,
      flags: [
        last.metrics.engagement < P.minEngagement ? 'Engagement below 50' : null,
        minCash < 0 ? 'Ran out of cash' : null
      ].filter(Boolean)
    };
  }

  const api = { P, ROUNDS, STATUS_QUO, step, baseYear, runGame, scoreOf, r1 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SimModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
