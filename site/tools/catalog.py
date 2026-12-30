"""Derive the home page, maps and search pointers from the checked-in research snapshot."""
from collections import Counter
import csv
from html import escape, unescape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from .markets import DATA, market_sections
from . import america, domestic

SITE = Path(__file__).resolve().parents[1]
ROOT = SITE.parent
REPORT = ROOT / 'research/lisheng-eastern-canada-20261227'
GUIDE = ROOT / 'canada-construction-entry'
R = 'research/index.html#'
G = 'guide/index.html#'


def read(path):
    return path.read_text(encoding='utf-8-sig')


def csv_rows(path):
    with path.open(encoding='utf-8-sig', newline='') as handle:
        return list(csv.DictReader(handle))


def encoded(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def icon(key):
    ref = key+'-icon' if key in ('menu','next') else key
    return f'<svg class="ic" aria-hidden="true"><use href="#{ref}"/></svg>'


def clean(s):
    return ' '.join(unescape(re.sub('<[^>]*>', ' ', s)).split())


def get_atlas(study):
    svg = re.search(r'<svg class="atlas".*?</svg>', study, re.S)[0]
    return re.sub(r'data-prov="([A-Z]+)" href="#directory"',
                  r'data-prov="\1" href="research/index.html#directory?province=\1"', svg)


def groups(rows):
    return len({row['group'] for row in rows})


def region_stats(data):
    results = {}
    for sector in ['', *data['areas']]:
        rows = [r for r in data['rows'] if not sector or r['sector'] == sector]
        counts = Counter(r['p'] for r in rows)
        results[sector] = dict(count=len(rows), groups=groups(rows),
                               provinces={code: counts[code] for code in data['prov']})
    return results


def insights(data, checks, chapters):
    """Totals only: no company names, profile numbers or source records leave this function."""
    matrix = {tag:{p:[sum(r['p'] == p and r['matrix'][tag] == level for r in data['rows']) for level in (2, 1)]
                   for p in data['prov']} for tag in data['tags']}
    places = {}
    for p in data['prov']:
        cities = Counter(r['city'] for r in data['rows'] if r['p'] == p)
        ranked = sorted(cities.items(), key=lambda item: (-item[1], item[0]))
        places[p] = dict(count=len(cities), top=[[name, n] for name, n in ranked[:4] if n >= 3])
    per_chapter = Counter(row['编号'][:2] for row in checks)
    english = {'G':'Façades & windows','P':'Specialty materials','W':'Fencing & barriers','T':'Kiosks & counters'}
    return dict(
        names={p:[data['prov'][p], data['regions'][p]] for p in data['prov']},
        sectors={key:[name, english[key]] for key, name in data['areas'].items()},
        matrix=matrix, places=places,
        checks=[per_chapter[f'{i:02}'] for i in range(1, len(chapters)+1)],
        chapters=[read(path).splitlines()[0].removeprefix('# ') for path in chapters],
        sources=[len(data['sources']), len(csv_rows(GUIDE/'data/sources.csv'))])


def bars(data, stats):
    counts = stats['']['provinces']
    maximum = max(counts.values())
    return ''.join(
        f'<a class="region-link" data-prov="{p}" href="{R}directory?province={p}" '
        f'style="--width:{100*n/maximum:.3f}%;--shade:#275c82">'
        f'<small>{p}</small><strong>{escape(data["prov"][p])}</strong>'
        f'<span class="track"><i></i></span><b>{n}</b>{icon("next")}</a>'
        for p, n in sorted(counts.items(), key=lambda item: -item[1]))


def product_rows(data):
    raw = csv_rows(REPORT / 'data/chengdu.csv')
    demands = {r['核对项目']:r['证据边界及原文标识'] for r in raw
               if re.fullmatch('M[1-7]', r['核对项目'])}
    labels = ['热镀锌钢板件', '钢矩管', '铝型材', '钢化玻璃类', '铝单板', '铝合金地弹门', '成品铝门窗与气窗']
    result = []
    for i, label in enumerate(labels, 1):
        tag = f'M{i}'
        count = sum(row['matrix'][tag] == 2 for row in data['rows'])
        quantity = demands[tag].replace('平方米', 'm²')
        result.append(
            f'<tr><th scope="row">{label}</th><td>{escape(quantity)}</td><td>'
            f'<a href="{R}directory?product={tag}&amp;level=2" aria-label="查阅{label}同类档案 {count} 条">'
            f'{count}{icon("ne")}</a></td></tr>')
    return ''.join(result)


def table_previews():
    """Header and first rows of the member tables."""
    from .library import MAIN, EXTRA, PREFIX
    result = []
    for package, rel, title, _ in MAIN + EXTRA:
        if not rel.endswith('.csv'):
            continue
        with (package/rel).open(encoding='utf-8-sig', newline='') as handle:
            rows = list(csv.reader(handle))
        short = lambda s: s if len(s) <= 46 else s[:45] + '…'
        name = PREFIX[package] + Path(rel).name
        blank = rel.startswith('templates/')
        result.append(dict(title=title, file='library/'+name, total=0 if blank else len(rows)-1, head=rows[0],
                           rows=[[short(c) for c in row] for row in ([] if blank else rows[1:6])]))
    return result


def sections():
    return {key:read(SITE/'sections'/f'{key.lower()}.html') for key in ('CLOCKS','FACADE','TERMS','TOPICS')}


def chapter_rows(chapters, counts):
    blocks = [(1,5,'立项与公司设立'),(6,7,'采购、投标与合同'),(8,12,'用工、焊工与现场'),(13,17,'税务、报价与收款')]
    result = []
    for start, end, label in blocks:
        result.append('<details'+(' open' if start == 1 else '')+'><summary>'
                      f'<b>{start:02}–{end:02}</b>{label}{icon("plus")}</summary><div>')
        for i in range(start, end+1):
            title = read(chapters[i-1]).splitlines()[0].removeprefix('# ')
            result.append(f'<div class="chapter-row"><a href="{G}c{i:02}"><span>{i:02}</span>{escape(title)}</a>'
                          f'<a href="{G}tasks-{i:02}" aria-label="检查 {counts[i-1]} 项 · 第 {i} 章">检查 {counts[i-1]} 项</a></div>')
        result.append('</div></details>')
    return ''.join(result)


def index_records(data, study, chapters, checks, guide_sources):
    # All search results stay inside this bundle. External URLs are only shown on source pages.
    info=json.loads(read(DATA/'sources.json'))
    yield ['研究','加拿大东部六省金属与幕墙市场简报','2026 年 12 月 · 6 页','market-brief.html','市场调研 趋势 复核 清关 SIMA','brief']
    for title, detail, url, words, code in domestic.index():
        yield ['国内项目',title,detail,url,words,code]
    for title, detail, url, words, code in america.index():
        yield ['美国',title,detail,url,words,code]
    yield ['研究','多项产品对照与拆分采购','10 项产品与交集筛选','index.html#match','组合 采购清单 拆包 证据 产品矩阵','match']
    for mode, category, text in [('trade','products','进口额 HS6 中国原产 全球 清关'),
                                 ('invest','structures','建筑投资 现价 不变价'),
                                 ('locations','industries','行业经营地点 NAICS 雇员')]:
        for key,(zh,en) in info[category].items():
            yield ['研究',zh, text+' · '+key, f'index.html?mode={mode}&item={key}#market',en+' '+text,key]
    yield ['手册','项目资金测算','报价、回款压力与资金缺口',G+'finance','现金流 计算器 成本 垫资 融资','finance']
    yield ['检查项','执行检查单','按章节导入、导出核查进度',G+'tasks','项目清单 放行 进度','tasks']
    yield ['研究','成都立圣金属结构有限公司','企业实景、资质与业务联系','company/index.html','公司 企业 网站 产品 询价 资质 联系','立圣']
    for i, path in enumerate(chapters, 1):
        raw = read(path).splitlines()
        title = raw[0].removeprefix('# ')
        short = f'第 {i:02} 章'
        yield ['手册',title,short+' · 工程承包与焊工准入',G+f'c{i:02}','',f'c{i:02}']
        body = '\n'.join(s for s in raw[1:] if not re.match(r'^\[[A-Z]\d+\]:',s))
        for j, block in enumerate(re.split(r'^## ', body, flags=re.M)[1:],1):
            subtitle, _, text = block.partition('\n')
            yield ['手册',subtitle,short+' · '+title,G+f'c{i:02}-s{j}',text,'']
    for row in checks:
        key = row['编号']
        yield ['检查项',row['检查事项'],key+' · '+row['负责人与受理方'],G+'t'+key,' '.join(row.values()),key]
    for start, section in re.findall(r'<section class="chapter" id="([^"]+)">(.*?)</article>',study,re.S):
        title = clean(re.search(r'<h2>(.*?)</h2>',section,re.S)[1])
        yield ['研究',title,'立圣与加拿大东部六省',R+start,'',start]
        for key, name, details in re.findall(r'<h3 id="([^"]+)">(.*?)</h3>(.*?)(?=<h3 id=|$)',section,re.S):
            yield ['研究',clean(name),title,R+key,clean(details),key]
    for row in data['rows']:
        reg = row['r']
        tags = [term for k,v in row['matrix'].items() if v==2 for term in data['tags'][k][:2]]
        other = [row['group'],row['branch'],row['role'],row['products'],data['regions'][row['p']],
                 data['areas'][row['sector']],reg['name'],reg['f'],reg['q'],reg['lic'],*reg['aliases'],*tags]
        other.extend(' '.join([c['agency'],c['no'],c['plant']]) for c in row['certs'])
        yield ['企业',row['co'],' · '.join([row['id'],data['prov'][row['p']],row['city'],row['branch']]),
               R+row['id'],' '.join(map(str,other)),row['id']]
    for key,s in data['sources'].items():
        yield ['来源',s['title'],f'企业调查 · {key} · '+s['site'], R+'sources?ref='+key,
               ' '.join([s['kind'],s['note'],s['typ'],*s['rows']]),key]
    for row in guide_sources:
        key = row['编号']
        yield ['来源',row['资料及用途'],f'工程手册 · {key} · '+urlsplit(row['链接']).netloc,
               G+'ref-'+key,row['文件时间或查阅日'],key]


def pages(study,downloads,more,china):
    data=json.loads(read(REPORT/'data/research.json'))
    checks=csv_rows(GUIDE/'data/checklist.csv')
    sources=csv_rows(GUIDE/'data/sources.csv')
    chapters=sorted((GUIDE/'chapters').glob('*.md'))
    stats=region_stats(data)
    facts=insights(data, checks, chapters)
    count=len(data['sources'])
    args={
        'ICONS':read(SITE/'icons.svg'), 'DATE':data['date'], 'DISPLAY_DATE':data['date'].replace('-','.'),
        'PROVINCES':len(data['prov']), 'RECORDS':len(data['rows']), 'GROUPS':groups(data['rows']),
        'CHECKS':len(checks), 'REFERENCES':f'{count+len(sources):,}',
        'STUDY_COUNT':f'{count:,}', 'GUIDE_COUNT':len(sources), 'MAP':get_atlas(study),
        'SECTORS':''.join(f'<option value="{k}">{escape(v)}</option>' for k,v in data['areas'].items()),
        'BARS':bars(data,stats), 'REGIONS':encoded(stats), 'PRODUCTS':product_rows(data),
        'INSIGHTS':encoded(facts), 'PEEK':encoded(table_previews()), **sections(), **market_sections(data),
        'CHINA':china, 'CHINA_COUNT':domestic.total(), **america.sections(private=True),
        'CHAPTERS':chapter_rows(chapters, facts['checks']), 'DOWNLOADS':downloads, 'MORE':more,
    }
    def expand(match):
        key=match[1]
        if key.startswith('ICON_'):
            return icon(key[5:].lower())
        return str(args[key])
    html=re.sub(r'@([A-Z_]+)@',expand,read(SITE/'portal.html'))
    index=list(index_records(data,study,chapters,checks,sources))
    print(f'{len(index)} search targets, {len(data["rows"])} company records, {len(checks)} tasks')
    return html,'window.portalIndex='+encoded(index)+';\n'
