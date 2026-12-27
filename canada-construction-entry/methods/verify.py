"""Validate the research package with Python 3.10+, using only the standard library."""
from pathlib import Path
from collections import Counter
import re
import csv
import math
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'


def read(name):
    with (DATA / name).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def check_numbers():
    actual = read('baseline.csv')
    transactions = read('cashflows.csv')
    assert len(actual) == 9
    for row in read('scenarios.csv'):
        key = row.pop('case')
        p = {k: float(v) for k, v in row.items()}
        n = int(p['periods_4w'])
        paid = 160 * n * p['people']
        wages = p['base_wage'] * (1 + p['holiday_rate']) + p['benefits_per_hour'] + p['burden_per_hour']
        fixed = sum(v for k,v in p.items() if k.endswith('_CAD') and 'per4w' not in k and k != 'cash_collateral_CAD')
        upfront = fixed + p['onboarding_per_hire'] * p['international']
        variable = sum(v for k,v in p.items() if k.endswith('_per4w_CAD')) + p['support_per_hire_per4w'] * p['international']
        variable += wages * 160 * p['people']
        cost = upfront + variable * n
        reserve = cost * p['contingency']
        price = (cost + reserve) / (1-p['target_margin'])
        collection = price * (1-p['holdback']) / n
        for d in [35, 65, 95]:
            def matches(a):
                return a['case'] == key and int(a['delay_days']) == d
            expected = next(filter(matches, actual))
            events = list(filter(matches, transactions))
            assert len(events) == 6 * n + 2
            debt = peak = 0
            for event in events:
                debt += float(event['outflow']) - float(event['inflow'])
                peak = max(peak, debt)
                assert abs(float(event['net_cash_excl_collateral_reserve_sales_tax']) + debt) < .09
            assert abs(debt + price - cost) < .09
            assert abs(float(events[-1]['holdback_receivable'])) < .01
            # The pre-receipt maximum is the first one for the three supplied scenarios.
            weeks = min(4*n, math.ceil((28+d)/7))
            assert abs(peak - (upfront + weeks*variable/4)) < .01
            limit = peak + reserve + p['cash_collateral_CAD']
            hst = max(0,min(n,math.ceil((d-28)/28))) * .13 * collection
            answers = [upfront,variable,cost,reserve,price,peak,weeks,p['cash_collateral_CAD'],limit,limit+hst,
                       (cost+reserve)/(p['utilisation']*paid),price/(p['utilisation']*paid)]
            assert len(answers) == len(expected)-2
            for field,value in zip(list(expected)[2:],answers):
                assert abs(float(expected[field])-value)<.011, (key,d,field,value)
    return len(transactions)


def check_lmia():
    rows = read('lmia-72106.csv')
    assert sum(int(r['approved_lmias']) for r in rows)==351
    for field,expected in [('quarter', {'2026Q1':232,'2026Q2':229}),('stream',{'High Wage':270,'Low Wage':191})]:
        agg=Counter()
        for r in rows:
            agg[r[field]] += int(r['approved_positions'])
        assert agg == expected
    for region,total in {'Quebec':335,'Ontario':89,'British Columbia':27,'Alberta':3}.items():
        assert sum(int(r['approved_positions']) for r in rows if r['business_location']==region)==total


def check_citations():
    refs = read('sources.csv')
    byid = {r['编号']:r['链接'] for r in refs}
    assert len(byid)==len(refs)
    for ref,url in byid.items():
        assert re.fullmatch(r'[A-Z]\d\d',ref),ref
        assert urlsplit(url).scheme=='https' and urlsplit(url).netloc and not re.search(r'[\s<>]',url),url
    used = set()
    chapters=sorted((ROOT/'chapters').glob('*.md'))
    assert len(chapters)==17
    for path in chapters:
        s=path.read_text('utf-8-sig')
        definitions=dict(re.findall(r'^\[([A-Z]\d\d)\]: (https://\S+)',s,re.M))
        citations=set(re.findall(r'\[([A-Z]\d\d)\](?!:)',s))
        assert set(definitions)==citations,(path,citations ^ set(definitions))
        for code in citations:
            assert byid[code]==definitions[code],(path,code,byid[code],definitions[code])
        used.update(citations)
        width=0
        for line in s.splitlines():
            if line.startswith('|'):
                if not width:width=line.count('|')
                assert width==line.count('|'),(path,line)
            else:width=0
    tasks=read('checklist.csv')
    assert len({r['编号'] for r in tasks})==len(tasks) and len(tasks)>=200
    for r in tasks:
        assert all(v and v.strip() for v in r.values()) and None not in r
        assert re.fullmatch(r'\d\d-\d\d',r['编号'])
        used.update(r['依据'].split())
    assert used<=set(byid),used-set(byid)
    print('Chapters:',len(chapters),'Checks:',len(tasks),'References:',len(refs),'Additional references:',sorted(set(byid)-used))


if __name__=='__main__':
    check_lmia()
    check_citations()
    print('Verified cases, all collection lags and', check_numbers(),'ledger entries.')
