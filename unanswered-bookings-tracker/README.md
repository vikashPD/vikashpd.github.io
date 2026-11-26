# Unanswered bookings tracker

A daily tracker of Wiom install bookings that go unanswered after a technician is assigned. For each slot day it shows the share of bookings with a technician that the system removed because the CSP never answered (no install, no new day, no reason), with each release marked so we can see whether the number moves.

Live pages:

- Daily tracker: https://vikashpd.github.io/unanswered-bookings-tracker/
- Solution (diagnosis and next steps): https://vikashpd.github.io/unanswered-bookings-tracker/solution.html

## Files

| File | What it holds |
| --- | --- |
| `index.html` | The daily tracker page. It reads the two data files below. |
| `solution.html` | A copy of the solution doc. Its text is static and is updated by hand when the doc changes; its chart reads the same data files as the tracker. |
| `tracker-chart.js` | The chart and summary numbers, shared by both pages. |
| `img/silent-days.png` | The timeline in the solution page: what a CSP hears about a booking on and after the slot day. |
| `data/tracker.json` | One row per slot day: tasks with a technician, installed, closed with a reason, customer cancelled, removed with no answer, still waiting. |
| `data/releases.json` | The release markers on the chart. |
| `data/target.json` | The target the chart highlights: the share to reach and by when (5% by 30 Dec 2026). |
| `query.sql` | The query that produces `data/tracker.json` (Wiom Metabase, Snowflake database 113). |

## How it updates

Every morning at about 10:45 AM IST a scheduled Claude task runs `query.sql` in Wiom's Metabase, rewrites `data/tracker.json` and pushes it here. GitHub Pages then republishes the page.

## Add a release marker

Add an entry to `data/releases.json`:

```json
{"d": "2026-12-05", "label": "Short name", "detail": "One line on what shipped"}
```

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
