# HR Finance Lab

Classroom app for **Budgeting and Financial Planning for HR: Understanding Financial Statements and Metrics**
(IIM Visakhapatnam CHRO programme, Sunday 20 December 2026).

It is a static site (GitHub Pages) that saves every response into a Google Sheet through a small Google Apps Script.

| Page | Who uses it | What it does |
| --- | --- | --- |
| `participant.html` | Each participant, on a phone or laptop | Part 1: profile, 8-item quiz with confidence, Exercise A (expense vs investment framing). Part 2: Exercise B (budget request, audit vs no audit). Part 3: the same quiz again, feedback, optional follow-up email. |
| `team.html` | One device per table | Kaveri Foods simulation: three rounds (FY27 to FY29) of hike, headcount, contract staff, training and bonus decisions, with P&L, balance-sheet people items, cash flow and people metrics after each round. |
| `instructor.html` | You, on the projector | Live leaderboard, team decisions and rationales, Exercise A and B results by condition, before/after quiz. |

Conditions are assigned in balanced blocks of four from a participant number the script hands out, so both exercises
stay close to 50/50. No names are collected. Follow-up emails go to a separate tab with no link to answers.

## Setup (about 10 minutes)

1. **Create the Sheet.** In Google Drive, create a blank Google Sheet, for example "HR Finance Lab responses 20 Dec 2026".
2. **Add the script.** In the Sheet: Extensions > Apps Script. Delete what is there, paste all of `apps-script/Code.gs`,
   and change `INSTRUCTOR_KEY` on line 7 to a password of your choice. Save.
3. **Deploy.** Deploy > New deployment > type **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, approve
   the permissions prompt, and copy the Web app URL (it ends in `/exec`).
4. **Connect the site.** Put that URL in `js/config.js` as `API_URL` and commit (or send it to Claude to commit).
5. **Test.** Open the site, do Part 1 once yourself, and check that a `part1` tab appears in the Sheet. Then open the
   instructor page with your key. Before class, delete your test rows and run `resetCounter` once from the Apps Script
   editor so real participants start at P01.

If the script is ever edited, use Deploy > Manage deployments > Edit > New version, so the URL stays the same.

## Running it in class

- Show the site link (or a QR code of it) on the first slide.
- Part 1 at the start, Part 2 after the break, Part 3 at the end. The participant page unlocks each part only after
  the previous one is submitted, and asks people to wait for you before moving on.
- Teams play one round at a time; announce each round, give 8 to 10 minutes, then show the leaderboard.
- If the Wi-Fi drops, answers stay on the device and upload automatically when it returns.

## Simulation model

All logic is in `js/model.js` (plain JavaScript, no libraries). Baseline FY26: revenue ₹800 crore, EBITDA about
₹103 crore, 2,500 permanent staff at ₹6 lakh CTC, 1,000 contract staff at ₹3 lakh. Key mechanics:

- Revenue = the lower of demand and capacity; capacity comes from permanent staff plus contract staff at 65% output.
- Hikes below the 8% market raise attrition; above it they lift engagement but also the gratuity liability (shown in OCI).
- Training is expensed in the year spent and pays back from the next year through productivity and less material waste.
- Bonus hits this year's P&L but leaves cash next year; severance costs 6 months' CTC in cash at once.
- FY28 brings a union settlement (+3% for 60% of staff); FY29 brings a 15% fall in demand.
- To win: highest total profit after tax over FY27 to FY29, with engagement at least 50 and cash never negative.

Run `node test/model.test.js` to check the model.
