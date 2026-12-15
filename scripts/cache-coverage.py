#!/usr/bin/env python3
"""Build a source-backed, PHI-free SQLite cache using the official CMS Marketplace API.

Usage:
  CMS_MARKETPLACE_API_KEY=... python3 scripts/cache-coverage.py --csv scripts/coverage-pairs.csv
CSV must contain EXACT Marketplace HIOS plan IDs (not patient IDs), year, and RxCUI.
No placeholder / simulated coverage is inserted into the evidence table.
"""
import argparse, csv, datetime, hashlib, json, os, pathlib, re, sqlite3, time
from urllib.parse import urlencode
from urllib.request import urlopen
from urllib.error import HTTPError

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCHEMA = ROOT / 'db/schema.sql'
BASE = 'https://marketplace.api.healthcare.gov/api/v1/drugs/covered'
STATUSES = {'Covered','NotCovered','GenericCovered','DataNotProvided'}
PLAN_PATTERN = re.compile(r'^[0-9]{5}[A-Za-z]{2}[A-Za-z0-9]{7}$')

def extract_records(tree, plan_id, rxcui):
    out=[]
    def scan(obj, depth=0):
        if depth>3: return
        if isinstance(obj,list):
            for x in obj: scan(x,depth+1)
        if isinstance(obj,dict):
            p=str(obj.get('plan_id',obj.get('planId','')))
            r=str(obj.get('rxcui',obj.get('rxCui','')))
            if p and r and 'coverage' in obj:
                if p.upper()==plan_id.upper() and r==rxcui: out.append(obj)
            else:
                for x in obj.values():
                    if isinstance(x,(list,dict)): scan(x,depth+1)
    scan(tree)
    if len(out)==1 and out[0].get('coverage') in STATUSES:
        return out[0]['coverage'], out[0].get('generic_rxcui')
    return 'Unknown', None

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--csv',default=str(ROOT/'scripts/coverage-pairs.csv'))
    p.add_argument('--database',default=str(ROOT/'db/insurance-evidence.sqlite'))
    args=p.parse_args()
    key=os.environ.get('CMS_MARKETPLACE_API_KEY')
    if not key: p.error('Set CMS_MARKETPLACE_API_KEY in your terminal environment; do not put it in a public CSV.')
    conn=sqlite3.connect(args.database)
    conn.executescript(SCHEMA.read_text())
    updated=0
    with open(args.csv,newline='',encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            plan=str(row['plan_id']).strip().upper()
            year=str(row['year']).strip()
            rx=str(row['rxcui']).strip()
            if not PLAN_PATTERN.fullmatch(plan) or not year.isdigit() or not re.fullmatch(r'\d{1,10}',rx):
                raise ValueError('Invalid plan_id/year/rxcui in CSV. Use Marketplace HIOS IDs only.')
            params=urlencode({'apikey':key,'year':year,'drugs':rx,'planids':plan})
            try:
                with urlopen(f'{BASE}?{params}',timeout=20) as response:
                    payload=response.read()
            except HTTPError as e:
                raise RuntimeError(f'CMS API returned {e.code}; no coverage stored for {plan} {rx}') from None
            doc=json.loads(payload)
            status,generic=extract_records(doc,plan,rx)
            conn.execute('''INSERT INTO coverage_evidence VALUES (?,?,?,?,?,?,?,?,?)
            ON CONFLICT(plan_id,benefit_year,rxcui) DO UPDATE SET
              coverage=excluded.coverage,generic_rxcui=excluded.generic_rxcui,
              retrieved_at=excluded.retrieved_at,raw_response_sha256=excluded.raw_response_sha256''',
              (plan,int(year),rx,status,generic,datetime.datetime.now(datetime.timezone.utc).isoformat(),
               'Centers for Medicare & Medicaid Services','https://developer.cms.gov/marketplace-api/api-spec',
               hashlib.sha256(payload).hexdigest()))
            conn.commit()
            updated+=1
            print(plan,year,rx,status)
            time.sleep(0.3)
    conn.close()
    print(f'Saved {updated} official-source lookups to {args.database}. Unknown is not an approval.')

if __name__=='__main__':main()
