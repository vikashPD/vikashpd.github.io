#!/usr/bin/env python3
"""Refresh data/tracker.json from the B2I journey dashboard, with no key and no computer in the loop.

The dashboard (vikaswiom.github.io/wiom-b2i-journey-dashboard) runs this tracker's query in Wiom's
Metabase with each refresh (about every 3 hours) and publishes the result as data/unanswered_tracker.json.
This script copies that file, checks it, and rewrites data/tracker.json only when the numbers changed.
Aggregate counts only.

Run by .github/workflows/refresh-unanswered-tracker.yml every 3 hours.
"""
import datetime as dt
import json
import pathlib
import sys
import time
import urllib.error
import urllib.request

TRACKER = pathlib.Path(__file__).resolve().parent.parent  # unanswered-bookings-tracker/
OUT = TRACKER / 'data' / 'tracker.json'
URL = 'https://vikaswiom.github.io/wiom-b2i-journey-dashboard/data/unanswered_tracker.json'
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
FIELDS = ['assigned', 'installed', 'csp_reason', 'customer_cancelled', 'no_answer', 'open_now']
FIRST_DAY = '2026-10-01'


def fetch():
    req = urllib.request.Request(f'{URL}?t={int(time.time())}', headers={'Cache-Control': 'no-cache'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print('The dashboard has not published the tracker data yet. Keeping the current data.')
            sys.exit(0)
        sys.exit(f'Could not read {URL}: HTTP {e.code}')
    except (urllib.error.URLError, ValueError) as e:
        sys.exit(f'Could not read {URL}: {e}')


def check(data, today):
    """Refuse to replace good data with a partial or odd file."""
    rows = data.get('rows') or []
    problems = []
    if len(rows) < 50:
        problems.append(f'only {len(rows)} slot days')
    if any(not isinstance(r, dict) or 'd' not in r or any(f not in r for f in FIELDS) for r in rows):
        problems.append('a row is missing columns')
    else:
        if rows and rows[0]['d'] != FIRST_DAY:
            problems.append(f"the first slot day is {rows[0]['d']}, not {FIRST_DAY}")
        if rows and rows[-1]['d'] < (today - dt.timedelta(days=3)).isoformat():
            problems.append(f"the latest slot day is {rows[-1]['d']}, more than 2 days before yesterday")
        if len({r['d'] for r in rows}) != len(rows):
            problems.append('a slot day appears twice')
        if any(r['assigned'] <= 0 or r['no_answer'] > r['assigned'] or min(r[f] for f in FIELDS) < 0 for r in rows):
            problems.append("counts that don't add up")
    if problems:
        sys.exit('Not writing data/tracker.json: ' + '; '.join(problems) + '.')
    return [{'d': r['d'], **{f: int(r[f]) for f in FIELDS}} for r in sorted(rows, key=lambda r: r['d'])]


def main():
    data = fetch()
    rows = check(data, dt.datetime.now(IST).date())
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    if old.get('rows') == rows:
        print(f"No change: {len(rows)} slot days, {rows[0]['d']} to {rows[-1]['d']}.")
        return
    out = {'generated_at': data.get('generated_at'), 'source': data.get('source'), 'rows': rows}
    tmp = OUT.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
    tmp.replace(OUT)
    print(f"Wrote {OUT.name}: {len(rows)} slot days, {rows[0]['d']} to {rows[-1]['d']} "
          f"(dashboard data from {data.get('generated_at')}).")


if __name__ == '__main__':
    main()
