"""Compile the checked list of projects in China for the research page."""
from base64 import b64encode
import csv
from collections import Counter
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parents[1]
FOLDER = SITE.parent / 'research/china-projects-20261229'
DATA = FOLDER / 'data'
# One list per language, so that a visitor only downloads the text on screen.
FILES = {'zh': 'assets/china-projects.js', 'en': 'assets/china-projects-en.js'}
AS_OF = '2026-12-29'

FAMILIES = {
    'rail': (('栏杆与扶手', 'Railings and handrails'), 'R1 R2 R13 R14'),
    'door': (('门与出入口', 'Doors and entrances'), 'R4 R5 R15 R16 R17 R20 D1 D2 D3 D4 D5 M6'),
    'facade': (('幕墙与铝门窗', 'Façades and aluminium windows'), 'CW M3 M4 M5 M7'),
    'desk': (('客服与站务设施', 'Service desks and fittings'), 'R3 R8 R9 R10'),
    'fence': (('隔离栏与围界', 'Barriers and fencing'), 'R6 R7 R21 W'),
    'floor': (('防汛与地面', 'Flood and floor items'), 'R11 R12 R18 R19'),
    'metal': (('金属构件与装饰', 'Fabricated and decorative metal'), 'C1 C2 C3 C4 M1 M2'),
}
OWNERS = {
    'gov': ('政府与事业单位', 'Government'),
    'soe': ('国有企业', 'State-owned'),
    'private': ('民营与外资', 'Private'),
}
STAGES = ('open', 'framework', 'evaluated', 'awarded', 'closed', 'building', 'plan')
EXTRA_PRODUCTS = {'CW': ('幕墙', 'Curtain walls'), 'W': ('隔离网与围界', 'Mesh and perimeter fencing')}
# Text fields that exist in both languages, with their short key in the shipped file.
PAIRS = {'name': 'n', 'package': 'k', 'buyer': 'b', 'city': 'c', 'scope': 'r', 'entry': 'e', 'restriction': 'q',
         'winner': 'w', 'expected': 'x', 'amount_what': 'mw', 'caveat': 'v'}
DATE = re.compile(r'20\d\d-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?')


def rows(name):
    with (DATA/name).open(encoding='utf-8-sig', newline='') as handle:
        return list(csv.DictReader(handle))


def catalogue():
    from .guides import products
    names = {item['id']: tuple(item['label']) for item in products()}
    return names, {**names, **EXTRA_PRODUCTS}


def family_of(code):
    return next(key for key, (_, codes) in FAMILIES.items() if code in codes.split())


def compact(record):
    return {k: v for k, v in record.items() if v not in (None, '', [], ['', ''])}


def load():
    sold, names = catalogue()
    listed = [code for _, codes in FAMILIES.values() for code in codes.split()]
    if sorted(listed) != sorted(names):
        raise ValueError('Assign every product to one family: '+str(set(listed) ^ set(names)))
    english = {row['id']: row for row in rows('projects-en.csv')}
    links = {}
    for row in rows('sources.csv'):
        if urlsplit(row['url']).scheme not in ('http', 'https') or row['access'] not in ('page', 'snippet'):
            raise ValueError('Check source '+row['url'])
        links.setdefault(row['project'], []).append(
            [row['url'], row['title'], row['publisher'], row['date'], row['access']])
    projects, regions = [], {}
    for row in rows('projects.csv'):
        key, other = row['id'], english[row['id']]
        codes = row['products'].split()
        if (row['owner'] not in OWNERS or row['stage'] not in STAGES or not codes or set(codes)-set(names)
                or not links.get(key) or any(row[f] and not DATE.fullmatch(row[f]) for f in ('published', 'deadline'))):
            raise ValueError('Check project '+key)
        named = row['named_products'].split()
        if set(named)-set(codes):
            raise ValueError('Named products must be among the matches: '+key)
        if row['stage'] == 'open' and row['deadline'] and row['deadline'] < AS_OF:
            raise ValueError('Closed tender listed as open: '+key)
        regions[row['region']] = (row['province'], other['province'])
        item = {'id': key, 'o': row['owner'], 's': row['stage'], 'a': row['region'], 'p': codes,
                'f': [f for f in FAMILIES if any(family_of(c) == f for c in codes)],
                'l': named, 'no': row['notice_no'], 't': row['published'], 'd': row['deadline'],
                'm': float(row['amount_wan']) if row['amount_wan'] else None, 'u': links[key]}
        for field, short in PAIRS.items():
            if bool(row[field]) != bool(other[field]):
                raise ValueError(f'Translate {field} of {key}')
            item[short] = [row[field], other[field]]
        projects.append(compact(item))
    ids = [p['id'] for p in projects]
    if len(set(ids)) != len(ids) or set(ids) != set(english) or set(ids) != set(links):
        raise ValueError('Project, translation and source tables disagree')
    return projects, regions, sold, names


def tally(projects):
    def line(family):
        chosen = [p for p in projects if family == 'all' or family in p['f']]
        owners = Counter(p['o'] for p in chosen)
        return {**{o: owners[o] for o in OWNERS}, 'all': len(chosen)}
    return {f: line(f) for f in (*FAMILIES, 'all')}


def facts(group):
    """Context rows are written in both languages next to the project tables."""
    out = []
    for row in rows('context.csv'):
        if row['group'] != group:
            continue
        refs = ''.join(
            f'<a href="{escape(url)}" target="_blank" rel="noopener noreferrer" data-en="{escape(en)} ↗">{escape(zh)} ↗</a>'
            for url, zh, en in (part.split('|') for part in row['sources'].split(' ;; ')))
        out.append(f'<div><dt data-en="{escape(row["topic_en"])}">{escape(row["topic"])}</dt>'
                   f'<dd><span data-en="{escape(row["text_en"])}">{escape(row["text"])}</span><br>{refs}</dd></div>')
    if not out:
        raise ValueError('No context rows for '+group)
    return '<dl class="cn-facts">'+''.join(out)+'</dl>'


def script(projects, lang):
    side = list(FILES).index(lang)
    rows_ = [{k: v[side] if k in PAIRS.values() else v for k, v in p.items()} for p in projects]
    body = json.dumps(rows_, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    return 'window.chinaProjects='+body+';\n'


def hosted(html, out):
    """Give the hosted list a versioned address and a content hash. Local editions keep the plain path."""
    for name in FILES.values():
        digest = sha256(out[name].encode())
        old = '"url":"'+name+'"'
        if html.count(old) != 1:
            raise ValueError('Expected one reference to '+name)
        html = html.replace(old, f'"url":"/{name}?v={digest.hexdigest()[:12]}",'
                                 f'"integrity":"sha256-{b64encode(digest.digest()).decode()}"')
    return html


def without_sources(text):
    for row in rows('sources.csv'):
        text = text.replace(json.dumps(row['url'], ensure_ascii=False)[1:-1], 'public-notice')
    for row in rows('projects.csv'):
        if row['notice_no']:
            text = text.replace(row['notice_no'], 'notice-number')
    return text


def without_context(text):
    for row in rows('context.csv'):
        for part in row['sources'].split(' ;; '):
            text = text.replace(escape(part.split('|')[0]), 'public-source')
    return text


def index():
    projects, regions, _, names = load()
    for p in projects:
        yield (p['n'][0], ' · '.join([p['b'][0], p['c'][0], OWNERS[p['o']][0]]), f'index.html?cn={p["id"]}#china',
               ' '.join([p['r'][0], p.get('k', [''])[0], p.get('w', [''])[0], regions[p['a']][0], *(names[c][0] for c in p['p'])]), p['id'])


def total():
    return len(rows('projects.csv'))


def sections(repo):
    projects, regions, sold, names = load()
    regional = Counter(p['a'] for p in projects)
    used = sorted({c for p in projects for c in p['p']} | set(sold))
    info = {
        'files': {lang: {'url': url} for lang, url in FILES.items()}, 'size': len(projects),
        'families': {k: v[0] for k, v in FAMILIES.items()}, 'owners': OWNERS,
        'products': {c: names[c] for c in used}, 'sold': sorted(sold),
        'areas': {k: regions[k] for k, _ in sorted(regional.items(), key=lambda kv: (kv[0] != 'SC', -kv[1], kv[0]))},
        'counts': tally(projects),
        'soon': [{'id': p['id'], 'd': p['d'], 'n': p['n'], 'c': p['c']}
                 for p in sorted((p for p in projects if p['s'] == 'open' and p.get('d') and p.get('l')), key=lambda p: p['d'])[:24]],
    }
    template = (SITE/'sections/domestic.html').read_text(encoding='utf-8')
    parts = {'REPO': repo, 'CHINA_MARKET': facts('market'), 'CHINA_RULES': facts('rules'), 'CHINA_METHOD': facts('method'),
             'CHINA_DATA': json.dumps(info, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')}
    return re.sub(r'@([A-Z_]+)@', lambda m: parts[m[1]], template), {url: script(projects, lang) for lang, url in FILES.items()}


def assets(ext):
    return '\n'+(SITE/'domestic'/('projects.'+ext)).read_text(encoding='utf-8')
