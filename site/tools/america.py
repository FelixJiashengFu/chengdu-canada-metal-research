"""Compile the United States tables and the three-market comparison for the research page."""
import csv
from collections import Counter
from html import escape
import json
from pathlib import Path
import re

from . import domestic

SITE = Path(__file__).resolve().parents[1]
FOLDER = SITE.parent / 'research/us-market-20261230'
DATA = FOLDER / 'data'
AS_OF = '2026-12-30'
DUTY_DATE = '2026-12-29'
PARTS = ('base', 's232', 's301', 's301_labour')
RULES = {
    'buy': ('国货要求', 'Local content'), 'people': ('派人与执照', 'People and licences'),
    'pay': ('付款与担保', 'Payment and bonds'), 'trade': ('供应链审查', 'Supply chain'),
    'code': ('产品规范', 'Building code'), 'tax': ('税与公司', 'Tax and company'),
}
KINDS = {
    'contractor': (('幕墙承包商', 'Façade contractors'), ('谈护栏、门和定制金属件的分包供货，不谈整单元幕墙。', 'Offer railings, doors and custom metalwork as sub-supply. Leave out finished curtain wall units.')),
    'system': (('门窗与系统厂', 'Window and system makers'), ('既是同行也是买家，配件和五金有机会，整窗会直接撞上。', 'Peers as much as buyers. Hardware and accessories have a chance, finished windows compete head-on.')),
    'glass': (('玻璃加工', 'Glass processors'), ('双反令生效后，玻璃应在当地买，再配我们的金属件。', 'With the new orders in force, buy the glass locally and pair it with our metalwork.')),
    'aluminium': (('铝型材与金属板', 'Extrusions and panels'), ('用来做本地供料的备选，也用来核对当地成本。', 'Useful as local suppliers and as a check on local cost.')),
    'steel': (('钢管与镀锌', 'Tube and galvanizing'), ('现场焊接件要用当地管材和镀锌时找它们。', 'For site-welded parts that need local tube and galvanizing.')),
    'railing': (('栏杆系统', 'Railing systems'), ('最接近立圣的主业，先看它们的目录和计算书怎么写。', 'Closest to Lisheng’s main line. Start with how their catalogues and calculations are written.')),
    'fence': (('隔离网与围栏', 'Fencing'), ('分销为主，适合谈标准件批量供货。', 'Mostly distributors, suited to volume supply of standard parts.')),
    'booth': (('岗亭与售票亭', 'Booths and kiosks'), ('整亭在当地生产，窗口和不锈钢台面可以分包。', 'Whole booths are built locally. Windows and stainless counters could be subcontracted.')),
}


def rows(name):
    with (DATA/(name+'.csv')).open(encoding='utf-8-sig', newline='') as handle:
        return list(csv.DictReader(handle))


def tag(name, zh, en, extra=''):
    return f'<{name}{extra} data-en="{escape(en)}">{escape(zh)}</{name}>'


def links(text, cls=''):
    out = []
    for part in filter(None, text.split(' ;; ')):
        url, zh, en = part.split('|')
        if not url.startswith('https://'):
            raise ValueError('Check source '+url)
        out.append(f'<a{cls} href="{escape(url)}" target="_blank" rel="noopener noreferrer" data-en="{escape(en)} ↗">{escape(zh)} ↗</a>')
    return ''.join(out)


def pct(value, digits=1):
    return f'{value:.{digits}f}%'


def signed(new, old):
    value = 100*(new/old-1)
    return ('+' if value > 0 else '−' if value < 0 else '')+f'{abs(value):.1f}%'


def total_rate(row):
    return round(sum(float(row[p]) for p in PARTS), 2)


def rate(value):
    return f'{value:g}%'


def facts():
    """Every figure quoted in running text comes from the tables, never from the template."""
    spend = {r['key']: (int(r['ytd_2025']), int(r['ytd_2026'])) for r in rows('construction')}
    for whole, pair in (('total', ('residential', 'nonresidential')), ('nonresidential', ('private', 'public'))):
        # Published figures are rounded one by one.
        if any(abs(sum(spend[k][i] for k in pair)-spend[whole][i]) > 2 for i in (0, 1)):
            raise ValueError('Construction totals do not add up: '+whole)
    annual = {r['year']: (int(r['world']), int(r['china'])) for r in rows('imports-annual')}
    months = [(r['period'], int(r['world']), int(r['china'])) for r in rows('imports-monthly')]
    if [m[0] for m in months] != [f'2026-{i:02}' for i in range(1, 11)]:
        raise ValueError('Expected ten consecutive months of imports')
    world, china = (sum(m[i] for m in months) for i in (1, 2))
    duty = {r['key']: total_rate(r) for r in rows('duties')}
    six = canada_share()
    projects = domestic.load()[0]

    def figure(key, millions):
        # The large print sets the unit smaller than the number, running text keeps them together.
        n = f'{millions/1e6:.2f}'
        return {key: n+' 万亿美元', key+'_EN': f'${n} trillion', key+'_NUMBER': n, key+'_UNIT': '万亿美元',
                key+'_EN_NUMBER': '$'+n, key+'_EN_UNIT': 'trillion'}

    return {
        **figure('TOTAL', spend['total'][1]), **figure('NONRES', spend['nonresidential'][1]),
        'TOTAL_CHANGE': signed(*spend['total'][::-1]),
        'NONRES_CHANGE': signed(*spend['nonresidential'][::-1]),
        'US_SHARE': pct(100*china/world), 'US_SHARE_2024': pct(100*annual['2024'][1]/annual['2024'][0]),
        'IMPORTS': f'{world/1e8:.2f} 亿美元', 'IMPORTS_EN': f'${world/1e6:.0f} million',
        'WINDOW': rate(duty['window']), 'CURTAIN': rate(duty['curtain']),
        'CA_SHARE': pct(six[2026]), 'CA_SHARE_2025': pct(six[2025]),
        'CN_OPEN': str(sum(p['s'] == 'open' for p in projects)), 'CN_TOTAL': str(len(projects)),
        'FIRMS': str(len(rows('companies'))), 'DUTY_COUNT': str(len(duty)),
    }


def canada_share():
    """China's share of HS 761010 cleared in the six provinces, same ten months of each year."""
    with (SITE.parent/'research/eastern-markets-20261229/data/imports.csv').open(encoding='utf-8-sig', newline='') as handle:
        table = [r for r in csv.DictReader(handle) if r['HS6'] == '761010' and r['province'] != 'CA']
    result = {}
    for year in (2025, 2026):
        sums = Counter()
        for r in table:
            sums[r['origin']] += sum(int(r[f'{year}-{m:02}'] or 0) for m in range(1, 11))
        result[year] = 100*sums['CN']/sums['world']
    return result


# ---- market view
def types():
    chosen = [r for r in rows('construction') if r['level'] == 'type']
    peak = max(max(int(r['ytd_2025']), int(r['ytd_2026'])) for r in chosen)
    swing = max(abs(int(r['ytd_2026'])/int(r['ytd_2025'])-1) for r in chosen)
    out = []
    for r in sorted(chosen, key=lambda r: -int(r['ytd_2026'])):
        old, new = int(r['ytd_2025']), int(r['ytd_2026'])
        change = new/old-1
        out.append(
            f'<div class="us-type{" up" if change > 0 else ""}" data-amount="{new}" data-change="{100*change:.2f}" '
            f'style="--now:{100*new/peak:.1f}%;--then:{100*old/peak:.1f}%;--swing:{50*abs(change)/swing:.1f}%">'
            f'{tag("span", r["label"], r["label_en"])}<i aria-hidden="true"></i>'
            f'{tag("b", format(new/100, ",.0f"), format(new/1000, ".1f"))}<em>{signed(new, old)}</em></div>')
    return ''.join(out)


def years():
    found = [(r['year'], r['year'], 100*int(r['china'])/int(r['world'])) for r in rows('imports-annual')]
    months = rows('imports-monthly')
    found.append(('2026 年 1–10 月', 'Jan–Oct 2026', 100*sum(int(m['china']) for m in months)/sum(int(m['world']) for m in months)))
    peak = max(v for *_, v in found)
    return ''.join(f'<div style="--h:{v/peak:.3f}"><b>{pct(v)}</b><i aria-hidden="true"></i>{tag("span", zh, en)}</div>'
                   for zh, en, v in found)


def months():
    names = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct'.split()
    found = [100*int(m['china'])/int(m['world']) for m in rows('imports-monthly')]
    peak = max(found)
    return ''.join(f'<div style="--h:{v/peak:.3f}"><b>{v:.1f}</b><i aria-hidden="true"></i>{tag("span", f"{i+1} 月", names[i])}</div>'
                   for i, v in enumerate(found))


def goods():
    out = []
    for r in sorted(rows('imports-2024'), key=lambda r: -float(r['china'])/float(r['world'])):
        world = float(r['world'])
        share = {k: 100*float(r[k])/world for k in ('china', 'canada', 'mexico')}
        if sum(share.values()) > 100:
            raise ValueError('Origins exceed the total: '+r['hs6'])
        out.append(
            f'<div class="us-stack" '+' '.join(f'data-{k}="{v:.2f}"' for k, v in share.items())+'>'
            f'<span>{tag("strong", r["label"], r["label_en"])}<small>HS {r["hs6"]}</small></span>'
            f'<i aria-hidden="true">'+''.join(f'<s class="{k}" style="width:{v:.2f}%"></s>' for k, v in share.items())+'</i>'
            f'<b>{pct(share["china"])}</b></div>')
    return ''.join(out)


def notes(group):
    return ''.join(
        f'<article>{tag("h4", r["topic"], r["topic_en"])}{tag("p", r["text"], r["text_en"])}'
        f'{tag("p", r["meaning"], r["meaning_en"], " class=meaning")}<p class="refs">{links(r["sources"], " class=ref-link")}</p></article>'
        .replace('class=meaning', 'class="meaning"').replace('class=ref-link', 'class="ref-link"')
        for r in rows('context') if r['group'] == group)


def table(caption, caption_en, head, body):
    cells = ''.join(tag('th', zh, en, ' scope="col"') for zh, en in head)
    lines = ''.join('<tr>'+tag('th', *line[0], ' scope="row"')+''.join(f'<td>{v}</td>' for v in line[1:])+'</tr>' for line in body)
    return (f'<div class="us-table" tabindex="0" role="region" aria-label="{escape(caption)}" data-label="{escape(caption_en)}"><table>'
            f'{tag("caption", caption, caption_en)}<thead><tr>{cells}</tr></thead><tbody>{lines}</tbody></table></div>')


def tables():
    money = lambda v: f'{int(v):,}'
    spend = table('建筑投资，1 至 10 月，百万美元', 'Construction spending, January to October, US$ million',
                  [('类别', 'Category'), ('2025', '2025'), ('2026', '2026'), ('同比', 'Change')],
                  [((r['label'], r['label_en']), money(r['ytd_2025']), money(r['ytd_2026']), signed(int(r['ytd_2026']), int(r['ytd_2025'])))
                   for r in rows('construction')])
    monthly = table('铝门窗进口，HS 761010，美元', 'Aluminium window imports, HS 761010, US$',
                    [('时段', 'Period'), ('全球', 'World'), ('中国原产', 'China'), ('占比', 'Share')],
                    [((r[key], r[key]), money(r['world']), money(r['china']), pct(100*int(r['china'])/int(r['world']), 2))
                     for name, key in (('imports-annual', 'year'), ('imports-monthly', 'period')) for r in rows(name)])
    origin = table('2024 年进口额，千美元', '2024 imports, US$ thousand',
                   [('货品', 'Product'), ('全球', 'World'), ('中国', 'China'), ('加拿大', 'Canada'), ('墨西哥', 'Mexico')],
                   [((r['hs6']+' '+r['label'], r['hs6']+' '+r['label_en']), *(f'{float(r[k]):,.0f}' for k in ('world', 'china', 'canada', 'mexico')))
                    for r in rows('imports-2024')])
    return spend+monthly+origin


def method():
    return '<dl class="cn-facts">'+''.join(
        f'<div>{tag("dt", r["topic"], r["topic_en"])}<dd>{tag("span", r["text"], r["text_en"])}<br>{links(r["sources"])}</dd></div>'
        for r in rows('context') if r['group'] == 'method')+'</dl>'


# ---- duty view
def duties():
    found = sorted(rows('duties'), key=total_rate)
    peak = max(map(total_rate, found))
    orders = {r['key'] for r in rows('remedies')}
    out = []
    for r in found:
        if r['remedy'] not in orders | {'finished', 'none'}:
            raise ValueError('Unknown trade remedy for '+r['key'])
        bars = ''.join(f'<s class="{cls}" style="width:{100*float(r[p])/peak:.2f}%"></s>'
                       for p, cls in zip(PARTS, ('mfn', 's232', 's301', 'labour')) if float(r[p]))
        flag = tag('em', '另有双反', '+ AD/CVD') if r['remedy'] in orders else ''
        out.append(f'<button type="button" data-duty="{r["key"]}" aria-pressed="{str(r["key"] == "window").lower()}">'
                   f'<span>{tag("strong", r["label"], r["label_en"])}<small>{r["hts"]}</small>{flag}</span>'
                   f'<i aria-hidden="true">{bars}</i><b>{rate(total_rate(r))}</b></button>')
    return ''.join(out)


def remedies():
    return ''.join(
        f'<article><p class="order-rate"><b>{rate(float(r["rate"]))}</b>{tag("span", r["kind"], r["kind_en"])}</p>'
        f'{tag("h4", r["name"], r["name_en"])}{tag("p", r["text"], r["text_en"])}<p class="refs">'
        + links(r['sources'], ' class="ref-link"')+'</p></article>' for r in rows('remedies'))


def dates():
    def shown(value):
        parts = value.split('-')
        zh = f'{parts[0]} 年 {int(parts[1])} 月'+(f' {int(parts[2])} 日' if len(parts) > 2 else '')
        month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()[int(parts[1])-1]
        return zh, (f'{int(parts[2])} ' if len(parts) > 2 else '')+month+' '+parts[0]
    return ''.join(f'<li{" class=past" if r["date"] < AS_OF else ""}>'.replace('class=past', 'class="past"')
                   + tag('time', *shown(r['date']), f' datetime="{r["date"]}"')
                   + tag('b', r['title'], r['title_en'])+tag('p', r['text'], r['text_en'])+'</li>'
                   for r in sorted(rows('dates'), key=lambda r: r['date']))


# ---- rules, states and companies
def rule_tabs():
    items = [('', ('全部', 'All')), *RULES.items()]
    return ''.join(tag('button', *pair, f' type="button" class="tab" data-kind="{key}" aria-pressed="{str(not key).lower()}"')
                   for key, pair in items)


def rules():
    found = [r for r in rows('context') if r['group'] in RULES]
    if {r['group'] for r in found} != set(RULES):
        raise ValueError('A rule group has no entries')
    return ''.join(
        f'<article data-kind="{r["group"]}"><header>{tag("small", *RULES[r["group"]])}{tag("h3", r["topic"], r["topic_en"])}</header>'
        f'<div>{tag("p", r["text"], r["text_en"])}<p class="refs">'+links(r['sources'], ' class="ref-link"')+'</p></div>'
        f'<div class="meaning">{tag("h4", "对立圣", "For Lisheng")}{tag("p", r["meaning"], r["meaning_en"])}</div></article>'
        for key in RULES for r in found if r['group'] == key)


def states():
    found = rows('states')
    peak = max(abs(int(r['change'])) for r in found)
    return ''.join(
        f'<div class="us-job{"" if int(r["change"]) > 0 else " down"}" style="--w:{100*abs(int(r["change"]))/peak:.1f}%">'
        f'<span><b>{r["code"]}</b>{tag("span", r["name"], r["name_en"])}</span><i aria-hidden="true"></i>'
        f'<strong>{"+" if int(r["change"]) > 0 else "−"}{abs(int(r["change"])):,}</strong><em>{"+" if float(r["percent"]) > 0 else "−"}{abs(float(r["percent"])):.1f}%</em></div>'
        for r in sorted(found, key=lambda r: -int(r['change'])))


def kinds():
    count = Counter(r['kind'] for r in rows('companies'))
    if set(count) != set(KINDS):
        raise ValueError('Describe every kind of company')
    return ''.join(f'<article><b>{count[k]}</b><div>{tag("h4", *name)}{tag("p", *text)}</div></article>' for k, (name, text) in KINDS.items())


def directory():
    body = ''.join(
        f'<tr><th scope="row"><a href="{escape(r["url"])}" target="_blank" rel="noopener noreferrer">{escape(r["name"])} ↗</a></th>'
        f'<td>{escape(KINDS[r["kind"]][0][0])}</td><td>{escape(", ".join(filter(None, (r["city"], r["state"]))) or "官网未列")}</td><td>{escape(r["what"])}</td></tr>'
        for r in rows('companies'))
    return ('        <div class="us-table us-directory" tabindex="0" role="region" aria-label="美国企业样本名单"><table><caption>企业样本名单，按类别排列</caption>'
            '<thead><tr><th scope="col">企业</th><th scope="col">类别</th><th scope="col">总部或主要工厂</th><th scope="col">官网所列产品</th></tr></thead>'
            f'<tbody>{body}</tbody></table></div>\n')


# ---- comparison
def comparison(known):
    fill = lambda text: re.sub(r'@([A-Z_\d]+)@', lambda m: known[m[1]], text)
    out = []
    for r in rows('comparison'):
        r = {k: v if k == 'sources' else fill(v) for k, v in r.items()}
        cells = ''.join(f'<div role="cell" class="{k}">{tag("small", *name)}{tag("p", r[k], r[k+"_en"])}</div>'
                        for k, name in (('china', ('中国', 'China')), ('us', ('美国', 'United States')), ('canada', ('加拿大', 'Canada'))))
        topic = tag('div', r['topic'], r['topic_en'], ' class="tri-topic" role="rowheader"')
        out.append(f'        <div class="tri-row" role="row">{topic}{cells}'
                   f'<div role="cell" class="tri-note">{tag("p", r["note"], r["note_en"])}<p class="refs">'+links(r['sources'], ' class="ref-link"')+'</p></div></div>')
    return '\n'.join(out)


def payload():
    named = {r['key']: r for r in rows('remedies')}
    return {
        'duties': [{'key': r['key'], 'name': [r['label'], r['label_en']], 'hts': r['hts'], 'products': r['products'].split(),
                    'parts': [float(r[p]) for p in PARTS], 'remedy': r['remedy'], 'note': [r['note'], r['note_en']], 'url': r['url']}
                   for r in sorted(rows('duties'), key=total_rate)],
        'remedies': {k: {'name': [r['name'], r['name_en']], 'rate': float(r['rate']), 'kind': [r['kind'], r['kind_en']]} for k, r in named.items()},
        'spend': [[r['label'], r['label_en'], int(r['ytd_2025']), int(r['ytd_2026'])] for r in rows('construction')],
        'imports': [[r.get('year') or r['period'], int(r['world']), int(r['china'])] for n in ('imports-annual', 'imports-monthly') for r in rows(n)],
        'goods': [[r['hs6'], r['label'], r['label_en'], *(float(r[k]) for k in ('world', 'china', 'canada', 'mexico'))] for r in rows('imports-2024')],
        'rules': [[r['group'], r['topic'], r['topic_en']] for r in rows('context') if r['group'] in RULES],
        'states': [[r['name'], r['name_en'], r['code']] for r in rows('states')],
    }


def sections(private=False):
    known = facts()
    read = lambda name: (SITE/'sections'/name).read_text(encoding='utf-8')
    parts = {**known, 'TYPES': types(), 'YEARS': years(), 'MONTHS': months(), 'GOODS': goods(), 'MARKET': notes('market'),
             'TABLES': tables(), 'METHOD': method(), 'DUTIES': duties(), 'REMEDIES': remedies(), 'DATES': dates(),
             'RULE_TABS': rule_tabs(), 'RULES': rules(), 'STATES': states(), 'KINDS': kinds(),
             'DIRECTORY': directory() if private else '', 'COMPARISON': comparison(known),
             'DATA': json.dumps(payload(), ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')}
    from .catalog import icon
    expand = lambda text: re.sub(r'@([A-Z_\d]+)@', lambda m: icon(m[1][5:].lower()) if m[1].startswith('ICON_') else parts[m[1]], text)
    return {'AMERICA': expand(read('america.html')), 'COMPARE': expand(read('compare.html')),
            'THREE': expand(read('markets3.html')), **known}


def urls():
    for name in ('context', 'remedies', 'comparison'):
        for r in rows(name):
            yield from (part.split('|')[0] for part in filter(None, r['sources'].split(' ;; ')))
    yield from (r['url'] for r in rows('duties'))


def without_sources(text):
    """Reviewed source links may point at PDF files. Check everything else."""
    for url in sorted(set(urls()), key=len, reverse=True):
        for form in (escape(url), json.dumps(url, ensure_ascii=False)[1:-1]):
            text = text.replace(form, 'public-source')
    return text


def index():
    for r in rows('duties'):
        yield (r['label']+'进美国的关税', f'HTS {r["hts"]} · 法定合计 {rate(total_rate(r))}', 'index.html?duty='+r['key']+'#us-duty',
               ' '.join([r['label_en'], r['note'], '232 301 双反 关税']), r['hts'])
    for r in rows('context'):
        if r['group'] in RULES:
            yield (r['topic'], '美国 · '+RULES[r['group']][0], 'index.html#us-rules', ' '.join([r['topic_en'], r['text'], r['meaning']]), '')
    for r in rows('companies'):
        yield (r['name'], '美国 · '+KINDS[r['kind']][0][0], 'index.html#us-states', ' '.join([r['what'], r['what_en'], r['city'], r['state']]), r['id'])


def assets(ext):
    return '\n'+(SITE/'america'/('us.'+ext)).read_text(encoding='utf-8')
