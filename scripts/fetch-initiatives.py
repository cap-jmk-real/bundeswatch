#!/usr/bin/env python3
"""
Holt aus dem DIP-API des Bundestags die Aktivitäten (Person <-> Drucksache) für Gesetzentwürfe,
Anträge und Änderungsanträge der 20. und 21. Wahlperiode sowie alle Vorgänge dieser Wahlperioden
(für Initiative und Beratungsstand). Öffentlicher API-Schlüssel per Umgebungsvariable DIP_API_KEY.
Ergebnis: data/raw/dip/initiativen/*.jsonl und data/raw/dip/vorgaenge-initiativen.json
"""
import json, os, sys, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'data', 'raw', 'dip')
KEY = os.environ.get('DIP_API_KEY')
if not KEY:
    sys.exit('DIP_API_KEY fehlt')

def get(endpoint, params):
    url = f'https://search.dip.bundestag.de/api/v1/{endpoint}?' + urllib.parse.urlencode(params) + '&apikey=' + KEY
    for a in range(6):
        try:
            with urllib.request.urlopen(url, timeout=90) as r:
                return json.load(r)
        except Exception:
            time.sleep(2 * (a + 1))
    raise SystemExit('DIP nicht erreichbar')

def pages(endpoint, params):
    cur = None
    while True:
        p = dict(params)
        if cur:
            p['cursor'] = cur
        d = get(endpoint, p)
        docs = d.get('documents', [])
        for x in docs:
            yield x
        c = d.get('cursor')
        if not docs or not c or c == cur:
            break
        cur = c

os.makedirs(os.path.join(OUT, 'initiativen'), exist_ok=True)
for wp in (20, 21):
    for t in ('Gesetzentwurf', 'Antrag', 'Änderungsantrag'):
        n = 0
        with open(os.path.join(OUT, 'initiativen', f'aktivitaeten-{wp}-{t}.jsonl'), 'w') as f:
            for x in pages('aktivitaet', {'f.wahlperiode': wp, 'f.drucksachetyp': t}):
                f.write(json.dumps({
                    'person_id': x.get('person_id'), 'titel': x.get('titel'), 'art': x.get('aktivitaetsart'),
                    'nr': (x.get('fundstelle') or {}).get('dokumentnummer'), 'datum': x.get('datum'),
                    'urheber': (x.get('fundstelle') or {}).get('urheber'),
                    'vorgang': [{'id': v['id'], 'typ': v.get('vorgangstyp')} for v in x.get('vorgangsbezug', [])],
                }, ensure_ascii=False) + '\n')
                n += 1
        print(wp, t, n, flush=True)

vorg = {}
for wp in (20, 21):
    for x in pages('vorgang', {'f.wahlperiode': wp}):
        vorg[x['id']] = {
            'id': x['id'], 'titel': x.get('titel'), 'typ': x.get('vorgangstyp'),
            'beratungsstand': x.get('beratungsstand'), 'initiative': x.get('initiative', []),
            'datum': x.get('datum'), 'wahlperiode': x.get('wahlperiode'),
        }
# Nur die Vorgänge behalten, auf die eine Aktivität verweist (hält das Repository klein)
ids = set()
for fn in os.listdir(os.path.join(OUT, 'initiativen')):
    if fn.endswith('.jsonl'):
        with open(os.path.join(OUT, 'initiativen', fn)) as f:
            for line in f:
                for v in json.loads(line).get('vorgang', []):
                    ids.add(v['id'])
vorg = {i: vorg[i] for i in ids if i in vorg}
json.dump(vorg, open(os.path.join(OUT, 'vorgaenge-initiativen.json'), 'w'), ensure_ascii=False)
print('Vorgänge', len(vorg))
