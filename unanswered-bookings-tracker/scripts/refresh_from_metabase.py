#!/usr/bin/env python3
"""Refresh data/tracker.json from Wiom's Metabase, with no computer in the loop.

Runs query.sql on the Snowflake database in Metabase (database 113) using a
Metabase API key, checks the result, and rewrites data/tracker.json in the
format the pages read. Aggregate counts only.

Run by .github/workflows/refresh-unanswered-tracker.yml every morning.

Environment:
  METABASE_API_KEY  the key; while it is not set the script skips and changes nothing
  METABASE_URL      default https://metabase.wiom.in
  METABASE_DB_ID    default 113
"""
import datetime as dt
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request

TRACKER = pathlib.Path(__file__).resolve().parent.parent  # unanswered-bookings-tracker/
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
FIELDS = ['assigned', 'installed', 'csp_reason', 'customer_cancelled', 'no_answer', 'open_now']
SOURCE = 'Wiom Metabase (Snowflake): install tasks that reached Technician Assigned, grouped by slot day'
FIRST_DAY = '2026-10-01'


def run_query(base, key, db, sql):
    body = json.dumps({'database': db, 'type': 'native', 'native': {'query': sql}}).encode()
    req = urllib.request.Request(base + '/api/dataset', data=body, method='POST',
                                 headers={'Content-Type': 'application/json', 'x-api-key': key})
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            res = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f'Metabase refused the request: HTTP {e.code} {e.read()[:300]!r}')
    except urllib.error.URLError as e:
        sys.exit(f'Could not reach Metabase at {base}: {e.reason}')
    if res.get('status') == 'failed' or res.get('error'):
        sys.exit(f"The query failed in Metabase: {res.get('error')}")
    return res


def to_rows(res):
    cols = [c['name'].lower() for c in res['data']['cols']]
    missing = [c for c in ['d'] + FIELDS if c not in cols]
    if missing:
        sys.exit(f'The result is missing columns: {missing}')
    rows = []
    for raw in res['data']['rows']:
        rec = dict(zip(cols, raw))
        rows.append({'d': str(rec['d'])[:10], **{f: int(rec[f] or 0) for f in FIELDS}})
    return sorted(rows, key=lambda r: r['d'])


def check(rows, today):
    """Refuse to replace good data with a partial or odd result."""
    problems = []
    if len(rows) < 50:
        problems.append(f'only {len(rows)} slot days came back')
    if rows and rows[0]['d'] != FIRST_DAY:
        problems.append(f"the first slot day is {rows[0]['d']}, not {FIRST_DAY}")
    if rows and rows[-1]['d'] < (today - dt.timedelta(days=3)).isoformat():
        problems.append(f"the latest slot day is {rows[-1]['d']}, more than 2 days before yesterday")
    if len({r['d'] for r in rows}) != len(rows):
        problems.append('a slot day appears twice')
    for r in rows:
        if r['assigned'] <= 0 or min(r[f] for f in FIELDS) < 0 or r['no_answer'] > r['assigned']:
            problems.append(f"the counts for {r['d']} don't add up")
            break
    if problems:
        sys.exit('Not writing data/tracker.json: ' + '; '.join(problems) + '.')


def main():
    key = os.environ.get('METABASE_API_KEY', '').strip()
    if not key:
        print('METABASE_API_KEY is not set yet, so there is nothing to refresh. Skipping without changes.')
        return 0
    base = os.environ.get('METABASE_URL', 'https://metabase.wiom.in').rstrip('/')
    db = int(os.environ.get('METABASE_DB_ID', '113'))
    sql = (TRACKER / 'query.sql').read_text()
    now = dt.datetime.now(IST).replace(microsecond=0)
    rows = to_rows(run_query(base, key, db, sql))
    check(rows, now.date())
    out = {'generated_at': now.isoformat(), 'source': SOURCE, 'rows': rows}
    (TRACKER / 'data' / 'tracker.json').write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
    print(f"Wrote {len(rows)} slot days, {rows[0]['d']} to {rows[-1]['d']}, at {out['generated_at']}.")
    return 0


if __name__ == '__main__':
    sys.exit(main())
