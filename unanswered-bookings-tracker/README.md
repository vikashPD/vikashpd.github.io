# Unanswered bookings tracker

A daily tracker of Wiom install bookings that go unanswered after a technician is assigned. For each slot day it shows the share of bookings with a technician that the system removed because the CSP never answered (no install, no new day, no reason), with each release marked so we can see whether the number moves.

Live pages:

- Problem statement: https://vikashpd.github.io/unanswered-bookings-tracker/problem.html
- Diagnosis (diagnosis and next steps): https://vikashpd.github.io/unanswered-bookings-tracker/solution.html
- V0 line items (push logic, timing and copy): https://vikashpd.github.io/unanswered-bookings-tracker/nudges.html
- Daily tracker: https://vikashpd.github.io/unanswered-bookings-tracker/

## Files

| File | What it holds |
| --- | --- |
| `index.html` | The daily tracker page. It reads the two data files below. |
| `problem.html` | A copy of the problem statement doc. Its text is static and is updated by hand when the doc changes. |
| `nudges.html` | A copy of the doc "Missed-slot nudges: push logic, timing and copy", both tabs (the spec and Copy v1). Static, updated by hand when the doc changes. |
| `solution.html` | A copy of the solution doc. Its text is static and is updated by hand when the doc changes; its chart reads the same data files as the tracker. |
| `tracker-chart.js` | The chart and summary numbers, shared by both pages. |
| `img/silent-days.png` | The timeline in the solution page: what a CSP hears about a booking on and after the slot day. |
| `data/tracker.json` | One row per slot day: tasks with a technician, installed, closed with a reason, customer cancelled, removed with no answer, still waiting. |
| `data/releases.json` | The release markers on the chart. |
| `data/target.json` | The target the chart highlights: the share to reach and by when (5% by 30 Dec 2026). |
| `query.sql` | The query that produces `data/tracker.json` (Wiom Metabase, Snowflake database 113). |
| `scripts/refresh_from_dashboard.py` | Copies the numbers from the B2I journey dashboard's `data/unanswered_tracker.json`, checks them and rewrites `data/tracker.json`. Run by the GitHub Action. |
| `scripts/refresh_from_metabase.py` | Runs `query.sql` directly with a Metabase API key (`METABASE_API_KEY`). Kept for a manual run; the Action no longer uses it. |

## How it updates

Nobody's computer needs to be on, and this repo needs no key.

1. The B2I journey dashboard (vikaswiom.github.io/wiom-b2i-journey-dashboard) runs this tracker's query (`unanswered_tracker.sql` in that repo, the same as `query.sql` here) in Wiom's Metabase with each of its refreshes, about every 3 hours, and publishes the result as `data/unanswered_tracker.json`.
2. Every 3 hours the GitHub Action `.github/workflows/refresh-unanswered-tracker.yml` runs `scripts/refresh_from_dashboard.py`. It copies that file, checks it (enough days, starting 1 Oct, latest day no more than 2 days before yesterday, counts that add up), and rewrites `data/tracker.json` and republishes the page only when the numbers changed. If the file looks wrong it stops and leaves the last good data in place, and the run shows as failed in the Actions tab.
3. At about 11:15 AM IST a scheduled Claude task copies the same numbers into the chart in the solution doc.

To run it straight away: Actions → Refresh unanswered bookings tracker → Run workflow.

## Change the target

Edit `data/target.json`. `value` is the share removed with no answer, in percent; `d` is the date to reach it by:

```json
{"d": "2026-12-30", "value": 5}
```

## Reading the numbers

- A slot day is final 4 days later, when the system removes bookings that got no answer. Until then its bar shows how many are still waiting.
- October is counted by slot day here (10.5%). Counted by booking date it is 10.6%.
- Target: 5% removed with no answer by 30 Dec 2026, then on toward near zero, while installs hold at 63% or more of tasks with a technician.
- The chart scrolls sideways and opens on the latest days; October is to the left.
