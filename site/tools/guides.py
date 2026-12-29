"""Indexable, script-free product guides, backed by the same data as the RFQ."""
from html import escape
import json
from .company import ROOT

# Slugs are public URLs. Keep published paths stable when a category label changes.
GUIDES = {
    'railings': (
        ('rail',), '20',
        ('玻璃护栏与不锈钢扶手', 'Glass railings and stainless steel handrails'),
        ('楼梯与扶梯之间的玻璃护栏', 'Glass railing between stairs and escalator'),
        ('按楼梯、坡道、站厅或中庭分段列出长度。请标出转角、端部和固定位置，并注明玻璃、立柱及扶手的材质要求。',
         'List lengths by stair, ramp, concourse or atrium. Mark corners, ends and fixing points. Specify the glass, posts and handrail finish.')),
    'doors': (
        ('door',), 'grid',
        ('不锈钢门窗与玻璃门系统', 'Stainless steel doors, windows and glass entrances'),
        ('室内格栅玻璃门实拍', 'Black-framed interior glass doors'),
        ('将洞口宽高、门扇数量和开启方式按楼层列出。自动门请补充电源与控制接口，玻璃门请注明五金和玻璃规格。',
         'Group openings by floor. Include width, height, leaf count and opening direction. For automatic doors, add power and control interfaces. For glazed doors, include hardware and glass specifications.')),
    'transit': (
        ('desk', 'barrier', 'amenity', 'floor', 'canopy'), '33',
        ('轨道交通车站设施与构件', 'Transit station fittings and equipment'),
        ('站务客服中心实拍', 'Station service counter'),
        ('把站厅、站台和出入口分开统计。固定设施请说明安装基面与设备接口，移动设施请注明数量和收纳条件。',
         'List concourse, platform and entrance items separately. For fixed equipment, describe the mounting surface and interfaces. For movable items, include counts and storage needs.')),
    'custom': (
        ('custom','decor'), '49',
        ('钣金加工与金属装饰定制', 'Sheet metal and decorative metalwork'),
        ('不锈钢折弯件实拍', 'Bent stainless steel profiles'),
        ('按零件图号列出材质、板厚、折弯、开孔与表面处理。展柜还需说明陈列物尺寸、照明和运输通道。',
         'Use a drawing reference for each part. Specify grade, thickness, bends, holes and finish. For cabinets, include display dimensions, lighting and delivery access.')),
    'materials': (
        ('steel', 'aluminium', 'glass', 'openings'), '10',
        ('建筑钢材、铝型材与玻璃', 'Architectural steel, aluminium and glass'),
        ('站厅玻璃栏杆的转角与收口', 'Glass railing corner in a station concourse'),
        ('可按钢材、铝材、玻璃和成品门窗分项询价。请区分原料、加工件和安装服务，注明数量单位、交货地点和图纸版本。',
         'Separate raw materials, fabricated pieces and installation services. Include quantity units, delivery location and drawing revision for each line.')),
}


# Each example is a deliberate, editable starting point for a buyer.
COMPARISONS = {
    'railings': (('R1','R13','R14'), ('对比三种栏杆与扶手', 'Compare railings and handrails')),
    'doors': (('D1','D2','D3'), ('对比平开门、地弹门与感应门', 'Compare three door systems')),
    'transit': (('R6','R7'), ('对比分流隔离栏与伸缩带栏杆', 'Compare queue barriers')),
    'custom': (('C1','C2'), ('对比定制构件与钣金件', 'Compare custom parts and sheet metal')),
    'materials': (('M3','M5'), ('对比铝型材与铝单板', 'Compare aluminium profiles and panels')),
}


# Same outline as mark.svg. The second path follows the text colour on the navy header.
LOGO = ('<svg viewBox="0 0 60 54" width="44" height="40" aria-hidden="true">'
        '<path fill="#f0803c" d="M2 40 19 4h11L14 38h18l-5 11H2z"/>'
        '<path fill="currentColor" d="M34 4h24l-5.1 11H37.3l-2.9 6h15.8l-13 28H31l4.8-10.6 3.2-7H19.6l4.8-10.3Z"/></svg>')


def products():
    source = (ROOT / 'products.js').read_text('utf-8')
    data = json.loads(source.split('const productData = ', 1)[1].rstrip(' ;\n'))
    ids = [p['id'] for p in data]
    if not ids or len(ids) != len(set(ids)):
        raise ValueError('Empty or duplicate catalogue IDs')
    for p in data:
        if sum(p['group'] in groups for groups, *_ in GUIDES.values()) != 1:
            raise ValueError('Assign each product to exactly one guide: ' + p['id'])
        if not p.get('types') or any(len(pair)!=2 or not all(pair) for pair in p['types']):
            raise ValueError('Missing bilingual options: '+p['id'])
        for key in ('label', 'hint', 'what', 'use', 'tip'):
            if len(p[key]) != 2 or not all(p[key]):
                raise ValueError(f'Missing bilingual {key} for {p["id"]}')
    return data


def guide_path(slug, en):
    return ('/en/' if en else '/') + 'products/' + slug + '/'


def lead_image(photo):
    return f'company/assets/previews/{photo}-guide.webp'


def guide_picture(photo, alt):
    # 49 is a landscape crop of a portrait photo. Keep the approved crop on phones.
    height = {'grid':841, '49':788}.get(photo, 747)
    source = '' if photo == '49' else (
        f'<source media="(max-width: 480px)" srcset="/company/assets/previews/{photo}.webp">')
    return (f'<picture>{source}<img src="/{lead_image(photo)}" width="1120" height="{height}" '
            f'alt="{escape(alt)}" fetchpriority="high"></picture>')


def guide_links(en, active=None):
    links = []
    for slug, (_, _, titles, *_) in GUIDES.items():
        if slug == active:
            continue
        links.append(f'<a href="{guide_path(slug, en)}" data-guide="{slug}">'
                     f'<span data-en="{escape(titles[1])}">{escape(titles[en])}</span>'
                     '<span aria-hidden="true">↗</span></a>')
    return '\n'.join(links)


def link_guides(html):
    """Point the product family cards at their guides. Offline editions keep the catalogue link."""
    for slug in GUIDES:
        card = f'href="#catalogue" data-system="{slug}"'
        if html.count(card) != 1:
            raise ValueError('Expected one product family card for ' + slug)
        html = html.replace(card, f'href="{guide_path(slug, False)}" data-guide="{slug}"')
    return html


def guide_body(slug, en, data):
    groups, photo, title, alt, intro = GUIDES[slug]
    home = '/en/' if en else '/'
    other = guide_path(slug, not en)
    def t(zh, english):
        return english if en else zh

    items = [p for p in data if p['group'] in groups]
    if not items:
        raise ValueError('No products in ' + slug)
    compare, compare_label = COMPARISONS[slug]
    if not 2 <= len(set(compare)) == len(compare) <= 3 or not set(compare) <= {p['id'] for p in items}:
        raise ValueError('Guide comparison must use two or three different products from ' + slug)
    jumps, rows = [], []
    for item in items:
        code = item['id']
        label, what, use, hint, tip = [escape(item[key][en]) for key in ('label','what','use','hint','tip')]
        jumps.append(f'<a href="#{code}">{label}</a>')
        rows.append(f'''<article id="{code}" aria-labelledby="name-{code}">
  <div><h2 id="name-{code}">{label}</h2><p>{what}</p>
    <a class="request-link" href="{home}#product-{code}">{t('查看详情并询价','Details and quote')}<span class="sr"> · {label}</span><span aria-hidden="true"> →</span></a>
  </div>
  <dl>
    <div><dt>{t('适用位置','Typical uses')}</dt><dd>{use}</dd></div>
    <div><dt>{t('询价信息','What to include')}</dt><dd>{hint}</dd></div>
    <div><dt>{t('量尺提示','Measuring tip')}</dt><dd>{tip}</dd></div>
  </dl>
</article>''')
    title_text = escape(title[en])
    return f'''<body id="top">
<a class="skip" href="#main">{t('跳到正文','Skip to content')}</a>
<header><div class="wrap">
  <a class="brand" href="{home}">{LOGO}{t('立圣金属','Lisheng Metal')}</a>
  <a href="{other}" hreflang="{t('en','zh-Hans')}" lang="{t('en','zh-Hans')}">{t('English','中文')}</a>
  <a class="quote" href="{home}#inquiry">{t('询价清单','RFQ list')}</a>
  <noscript><a class="quote" href="{home}#contact">{t('联系我们','Contact')}</a></noscript>
</div></header>
<main id="main" tabindex="-1">
  <div class="wrap">
    <nav class="crumb" aria-label="{t('当前位置','Breadcrumb')}"><a href="{home}">{t('首页','Home')}</a><span aria-hidden="true">/</span>
      <a href="{home}#guides-title">{t('产品体系','Product families')}</a></nav>
    <div class="lead">
      <div><h1>{title_text}</h1><p>{escape(intro[en])}</p>
        <a class="guide-compare" href="{home}#compare-{','.join(compare)}">{escape(compare_label[en])} <span aria-hidden="true">→</span></a>
      </div>
      {guide_picture(photo, alt[en])}
    </div>
    <nav class="jump" aria-label="{t('本页产品','On this page')}">{''.join(jumps)}</nav>
    {''.join(rows)}
    <p class="scope">{t('以上内容供准备询价使用。具体规格、供货与安装范围以项目图纸和双方确认为准。','Use this guide to prepare an enquiry. Confirm the specification, supply and installation scope against your project drawings.')}</p>
    <section class="more"><h2>{t('其他产品指南','More product guides')}</h2><div>{guide_links(en, slug)}</div></section>
  </div>
</main>
<footer><div class="wrap">
  <div><b>{t('联系付经理','Contact Mr. Fu')}</b><p>{t('微信','WeChat')} 18200475850</p></div>
  <div><a href="tel:+8618200475850">{t('电话','Phone')} +86 182 0047 5850</a>
  <a href="mailto:info@cdlishengmetal.com">info@cdlishengmetal.com</a></div>
  <a href="#top">{t('返回顶部','Back to top')} ↑</a>
</div></footer>
</body></html>'''
