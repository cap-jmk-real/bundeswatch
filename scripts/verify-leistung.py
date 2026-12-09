#!/usr/bin/env python3
"""
Unabhängige Nachrechnung des Leistungsgehalts einzelner Mitglieder (ohne den JavaScript-Rechenkern).
Liest nur Rohdaten, Konfiguration und die erzeugten Ergebnisse und vergleicht Zahl für Zahl.
Aufruf: python3 scripts/verify-leistung.py [Name:abgeordnetenwatch-ID ...]
"""
import json, math, os, sys
from datetime import datetime, timezone, date

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
J = lambda *p: json.load(open(os.path.join(ROOT, *p)))

cfg = J('config', 'leistungsgehalt.json')
manifest = J('data', 'raw', 'manifest.json')
hist = J('data', 'raw', 'historical-mandates.json')
contrib_all = J('data', 'raw', 'dip', 'contributions.json')
polls = J('public', 'data', 'leistung-polls.json')
kk = J('data', 'raw', 'kaufkraft', 'kaufkraft-raw.json')
cn = J('data', 'manual', 'cn-nbs.json')
site = J('public', 'data', 'period-161', 'site-data.json')
periods = {p['id']: p for p in manifest['legislaturePeriods']}
asof = datetime.fromisoformat(manifest['fetchDate']).replace(tzinfo=timezone.utc)
ASOF_MS = asof.timestamp() * 1000
DAY = 86400 * 1000

hourly = [s for s in cfg['mindestlohn']['hourlyEur'] if s['validFrom'] <= manifest['fetchDate']][-1]['eur']
B = hourly * cfg['mindestlohn']['fullTimeHoursPerWeek'] * cfg['mindestlohn']['weeksPerYear'] / 12
W_L, W_T, W_C = (cfg['weights'][k] for k in ('outcomeLaws', 'outcomeTaxes', 'contribution'))
DELTA = cfg['longTerm']['deferredShare']
MAT = cfg['longTerm']['maturityYears']
REFY = cfg['outcome']['referenceYears']
TW = cfg['contribution']['typeWeights']
ADOPT_M = cfg['contribution']['adoptedMultiplier']
OPP_M = cfg['contribution']['oppositionAdoptedMultiplier']
RATE, MAXR = cfg['pension']['ratePerYear'], cfg['pension']['maxRate']

def ms(iso):
    return datetime.fromisoformat(iso).replace(tzinfo=timezone.utc).timestamp() * 1000

def series_get(s, y):
    y = min(max(y, s['firstYear']), s['lastYear'])
    r = s['series'][str(y)]
    return r['value']

# Ereignisse: beschlossene Gesetze, je DIP-Vorgang einmal
events, seen = [], set()
for p in sorted([p for p in polls if p['counted']], key=lambda p: p['date']):
    k = p['dipUrl'] or f"poll-{p['id']}"
    if k in seen:
        continue
    seen.add(k)
    d = None
    if p['tax']:
        d = 1 if p['tax']['direction'] == 'relief' else -1
    events.append((p['date'], d))

# Median-Referenz der Beitragspunkte aller Personen
def pts_of(items):
    t = 0.0
    for it in items:
        p = TW[it['type']]
        if it['adopted']:
            p *= ADOPT_M
        if it['adopted'] and it['opposition']:
            p *= OPP_M / ADOPT_M
        t += p
    return t
allp = sorted(x for x in (pts_of(a) for a in contrib_all.values()) if x > 0)
median = allp[len(allp) // 2]
ev_years = [int(e[0][:4]) for e in events]
window_years = max(ev_years) - min(ev_years) + 1

def share(points):
    return 0.0 if points <= 0 else math.log1p(points) / math.log1p(median)

span = max(ev_years) - min(ev_years) + 1
laws_per_year = len(events) / span
by_year = {}
for d, t in events:
    b = by_year.setdefault(int(d[:4]), [0, 0, 0])
    b[0] += 1
    if t:
        b[1] += t
        b[2] += 1

def fractions(pid):
    out = {}
    for m in hist[str(pid)]:
        per = periods.get(m['parliament_period']['id'])
        if not per:
            continue
        s = m.get('start_date') or per['start']
        e = m.get('end_date') or per['end']
        s_ms, e_ms = ms(s[:10]), min(ms(e[:10]), ASOF_MS)
        if e_ms <= s_ms:
            continue
        for y in range(datetime.fromtimestamp(s_ms / 1000, timezone.utc).year, datetime.fromtimestamp(e_ms / 1000, timezone.utc).year + 1):
            ys, ye = ms(f'{y}-01-01'), ms(f'{y + 1}-01-01')
            a, b = max(ys, s_ms), min(ye, e_ms)
            if b > a:
                out[y] = out.get(y, 0) + (b - a) / (ye - ys)
    return {y: min(v, 1) for y, v in out.items()}

def compute(pid, income_main, income_cmp):
    fr = fractions(pid)
    years = sorted(fr)
    entry = years[0]
    law_pts = sum(fr.get(y, 0) * b[0] for y, b in by_year.items())
    tax_pts = sum(fr.get(y, 0) * b[1] for y, b in by_year.items())
    tax_exp = sum(fr.get(y, 0) * b[2] for y, b in by_year.items())
    ref = laws_per_year * REFY
    law_f = law_pts / ref
    tax_s = tax_pts / tax_exp if tax_exp > 0 else 0
    items = contrib_all.get(str(pid), [])
    cpts = pts_of(items)
    cshare = share(cpts)
    L, T, C = B * W_L * law_f, B * W_T * tax_s, B * W_C * cshare

    def run(inc):
        w = series_get(inc, inc['lastYear']) / series_get(inc, entry) - 1
        immediate = B + (1 - DELTA) * (L + T + C) + B * cfg['wealth']['participation'] * w
        matured = locked = 0.0
        def add(dt, amount):
            nonlocal matured, locked
            if amount == 0:
                return
            m = min(1, (ASOF_MS - ms(dt)) / (365.25 * DAY) / MAT)
            reval = series_get(inc, inc['lastYear']) / series_get(inc, int(dt[:4]))
            matured += DELTA * amount * m * reval
            locked += DELTA * amount * (1 - m)
        for d, t in events:
            f = fr.get(int(d[:4]), 0)
            if f == 0:
                continue
            add(d, B * W_L * f / ref)
            if t and tax_exp > 0:
                add(d, B * W_T * t * f / tax_exp)
        if cpts > 0:
            for it in items:
                p = TW[it['type']] * (ADOPT_M if it['adopted'] else 1)
                if it['adopted'] and it['opposition']:
                    p *= OPP_M / ADOPT_M
                add(it['date'], B * W_C * cshare * p / cpts)
        # Rente
        tot_f = sum(fr.values())
        scale = MAXR / (tot_f * RATE) if tot_f * RATE > MAXR else 1
        c_by = {}
        for it in items:
            p = TW[it['type']] * (ADOPT_M if it['adopted'] else 1)
            if it['adopted'] and it['opposition']:
                p *= OPP_M / ADOPT_M
            c_by[int(it['date'][:4])] = c_by.get(int(it['date'][:4]), 0) + p
        pen = pen_flat = 0.0
        for y in years:
            b = by_year.get(y)
            lawY = b[0] / laws_per_year if b else 0
            taxY = b[1] / b[2] if b and b[2] else 0
            cY = share(c_by.get(y, 0) * window_years)
            core = B * (1 + W_L * lawY + W_T * taxY + W_C * cY)
            acc = RATE * fr[y] * core * scale
            pen_flat += acc
            pen += acc * series_get(inc, inc['lastYear']) / series_get(inc, y)
        return dict(w=w, immediate=immediate, matured=matured, locked=locked, total=immediate + matured, pension=pen, pension_flat=pen_flat)

    main = run(income_main)
    cmp_ = {k: run(income_cmp[k]) for k in income_cmp}
    return dict(law_f=law_f, tax_s=tax_s, cpts=cpts, cshare=cshare, main=main, cmp=cmp_)

GROUPS = ('food', 'housing', 'transport')
BASE, END = cfg['kaufkraft']['baseYear'], cfg['kaufkraft']['endYear']

def felt_series(wage, prices, weights):
    # Gefühlter Reallohn: Lohnindex geteilt durch gewichteten Alltagspreisindex (Basisjahr gleich 100)
    wsum = sum(weights[g] for g in GROUPS)
    ys = [y for y in range(BASE, END + 1) if all(str(y) in m for m in [wage, prices['total']] + [prices[g] for g in GROUPS])]
    out = {}
    for y in ys:
        wi = wage[str(y)] / wage[str(BASE)]
        pf = sum(weights[g] / wsum * prices[g][str(y)] / prices[g][str(BASE)] for g in GROUPS)
        out[str(y)] = {'value': wi / pf * 100}
    return {'firstYear': ys[0], 'lastYear': ys[-1], 'series': out}

def oecd_series(code):
    w = kk['weights']['values'][code]
    yr = max(int(y) for y in w['food'] if all(y in w[g] for g in GROUPS))
    prices = {k: kk['cpi']['values'][code][k] for k in ('total',) + GROUPS}
    return felt_series(kk['wages']['values'][code], prices, {g: w[g][str(yr)] for g in GROUPS})

def chain(yoy):
    lv = {str(BASE): 100.0}
    for y in range(BASE + 1, END + 1):
        if str(y) not in yoy:
            break
        lv[str(y)] = lv[str(y - 1)] * yoy[str(y)]['value'] / 100
    return lv

def cn_series():
    prices = {'total': chain(cn['cpiTotalYoY']['values'])}
    for g in GROUPS:
        prices[g] = chain(cn['cpiGroupsYoY'][g])
    wage = {y: v['value'] for y, v in cn['wage']['values'].items()}
    return felt_series(wage, prices, {g: cn['weights'][g] for g in GROUPS})

de = oecd_series('DEU')
cmp_series = {'DE': de, 'USA': oecd_series('USA'), 'CN': cn_series()}

people = sys.argv[1:] or ['Katrin Zschau', 'Friedrich Merz', 'Alice Weidel']
ok = True
for name in people:
    m = next(m for m in site['members'] if m['name'] == name.split(':')[0])
    pid = int(m['slug'].rsplit('-', 1)[1])
    r = compute(pid, de, cmp_series)
    l = m['leistung']
    checks = [
        ('Gesetzesfaktor', r['law_f'], l['lawFactor']),
        ('Steuerbilanz', r['tax_s'], l['taxScore']),
        ('Beitragspunkte', r['cpts'], l['contributionPoints']),
        ('Beitragsanteil', r['cshare'], l['contributionShare']),
        ('Wohlstand', r['main']['w'], l['wealthGrowth']),
        ('Sofort', r['main']['immediate'], l['immediateMonthly']),
        ('Langzeit gereift', r['main']['matured'], l['deferredMatured']),
        ('Langzeit gesperrt', r['main']['locked'], l['deferredLocked']),
        ('Gesamt', r['main']['total'], l['totalMonthly']),
        ('Rente fortgeschrieben', r['main']['pension'], l['pensionRevaluedMonthly']),
        ('Rente ohne Fortschreibung', r['main']['pension_flat'], l['pensionFlatMonthly']),
    ]
    for k in ('DE', 'USA', 'CN'):
        checks.append((f'Gesamt {k}', r['cmp'][k]['total'], l['comparison'][k]['totalMonthly']))
        checks.append((f'Rente {k}', r['cmp'][k]['pension'], l['comparison'][k]['pensionRevaluedMonthly']))
    print(f'== {name} (ID {pid}) ==')
    for label, py, js in checks:
        good = abs(py - js) <= 0.01 + 1e-9 * abs(js)
        ok &= good
        print(f'  {"OK " if good else "ABWEICHUNG"} {label:28s} python={py:14.4f} js={js:14.4f}')
print('ALLES GLEICH' if ok else 'ABWEICHUNGEN GEFUNDEN')
sys.exit(0 if ok else 1)
