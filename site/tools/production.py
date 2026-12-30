"""Build the company-home branch. Only reviewed public inputs may reach this tree."""
from base64 import b64encode
from hashlib import sha256
from html import escape, unescape
import json
import re

from .catalog import SITE, read
from . import compact, chapters
from .company import ROOT, PHOTOS, BANNER, SHEETS, SCRIPTS
from .guides import GUIDES, products, link_guides, guide_path, guide_body, lead_image
from .overview import PUBLIC_PATHS, public_site, validate_public
from .brief import brief
from . import domestic

DOMAIN = SITE / 'domain'
HOST = read(DOMAIN / 'CNAME').strip()
ORIGIN = 'https://' + HOST
BAIDU_ID = 'codeva-HpXCIIpHGM'
BAIDU_FILE = f'baidu_verify_{BAIDU_ID}.html'
NAMES = ('成都立圣金属结构有限公司', 'Chengdu Lisheng Metal Structure Co., Ltd.')
TITLES = ('成都立圣金属结构有限公司 | 不锈钢工程、玻璃护栏与门窗系统',
          'Lisheng Metal | Stainless Steelwork, Railings, Doors and Windows')
DESCRIPTIONS = (
    '成都立圣金属结构有限公司成立于 2007 年，提供不锈钢构件、玻璃护栏、门窗系统与轨道交通设施的供货及安装。查看工程实拍、产品规格和询价方式。',
    'Chengdu Lisheng supplies and installs stainless steel components, glass railings, doors, windows and transit fittings. Browse site photos, product guides and request a quote.')
HOMES = ('/', '/en/')
PATHS = (*HOMES, *chapters.ROUTES, *(guide_path(slug, en) for slug in GUIDES for en in (False, True)))
RESEARCH_PATHS = ('/research.html','/en/research.html','/market-brief.html','/en/market-brief.html')
IMAGES = {lead_image(item[1]) for item in GUIDES.values()} | {
    'company/assets/previews/storefront.webp',
    # No longer shown, but earlier pages and shared links still point here.
    'company/assets/previews/hero.webp', 'company/assets/previews/hero.avif'}
MONTHLY = 'assets/market-monthly.js'
EXTRAS = {'CNAME', BAIDU_FILE, 'research.html', '404.html', 'robots.txt', 'sitemap.xml', MONTHLY,
          'company/guide.css', 'company/website.css', 'company/website.js',
          *IMAGES}
PRODUCTION_PATHS = ((PUBLIC_PATHS - {'market-brief-en.html'}) | EXTRAS
                    | {url[1:]+'index.html' for url in PATHS} | {url[1:] for url in RESEARCH_PATHS})


def version(name, body):
    return f'/{name}?v={sha256(body.encode()).hexdigest()[:12]}'


def schema(en, path, title, image):
    company = {
        '@type':'Organization', '@id':ORIGIN+'/#organization',
        'name':NAMES[en], 'alternateName':NAMES[not en], 'url':ORIGIN + '/',
        'logo':ORIGIN + '/company/mark.svg', 'foundingDate':'2007-10-22',
        'address':{
            '@type':'PostalAddress', 'addressCountry':'CN', 'addressRegion':'Sichuan' if en else '四川省',
            'addressLocality':'Chengdu' if en else '成都市',
            'streetAddress':'Room 501, Building 3, 133 West Section 3, Second Ring Road, Jinniu District'
                            if en else '金牛区二环路西三段 133 号 3 幢 501 室'
        },
        'email':'info@cdlishengmetal.com',
        'contactPoint':[{'@type':'ContactPoint','contactType':'sales','telephone':'+8618200475850',
                         'email':'info@cdlishengmetal.com'}]
    }
    page = {'@type':'WebPage', '@id':ORIGIN+path+'#page', 'url':ORIGIN+path, 'name':title,
            'image':ORIGIN+image, 'inLanguage':'en' if en else 'zh-Hans',
            'about':{'@id':company['@id']}}
    return json.dumps({'@context':'https://schema.org','@graph':[company,page]},
                      ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')


def meta(en, paths, title, description, photo):
    path = paths[en]
    image = '/company/' + PHOTOS[photo]
    title_attr = escape(title)
    text = escape(description)
    return f'''<title>{title_attr}</title>
  <meta name="description" content="{text}">
  <meta name="baidu-site-verification" content="{BAIDU_ID}">
  <link rel="canonical" href="{ORIGIN}{path}">
  <link rel="alternate" hreflang="zh-Hans" href="{ORIGIN}{paths[0]}">
  <link rel="alternate" hreflang="en" href="{ORIGIN}{paths[1]}">
  <link rel="alternate" hreflang="x-default" href="{ORIGIN}{paths[0]}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="{'en_CA' if en else 'zh_CN'}">
  <meta property="og:site_name" content="{NAMES[en]}">
  <meta property="og:title" content="{title_attr}">
  <meta property="og:description" content="{text}">
  <meta property="og:url" content="{ORIGIN}{path}">
  <meta property="og:image" content="{ORIGIN}{image}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">{schema(en,path,title,image)}</script>'''


def english_html(html):
    """Render translated leaves for crawlers; retain Chinese for in-place toggling."""
    def leaf(m):
        zh = escape(unescape(m['zh']))
        return f'{m["open"]} data-zh-en="{zh}">{m["en"]}'
    translated, count = re.subn(
        r'(?P<open><[\w-]+\b[^<>]*? data-en="(?P<en>[^"]*)"[^<>]*)>(?P<zh>[^<]*)(?=</)', leaf, html)
    if count != html.count(' data-en='):
        raise ValueError('Only translate leaf text. Keep markup outside data-en elements.')
    for field, attr in [('ph','placeholder'),('label','aria-label'),('alt','alt')]:
        pattern = rf' {attr}="([^"]*)" data-{field}="([^"]*)"'
        translated, count = re.subn(pattern, rf' {attr}="\2" data-{field}="\2" data-zh-{field}="\1"', translated)
        if count != html.count(' data-'+field+'='):
            raise ValueError(f'Place {attr} immediately before data-{field}')
    translated = translated.replace('<html lang="zh-Hans">','<html lang="en">')
    translated = translated.replace('lang="en" aria-label="中 · 切换为中文"', 'lang="zh-Hans" aria-label="中 · 切换为中文"')
    return translated.replace('href="/products/', 'href="/en/products/')


def join_assets(out):
    # Keep existing asset URLs working for older clients. The landing page uses
    # the same CSS inline and loads the script with defer.
    js = ['station', *SCRIPTS[:-1], 'submit', SCRIPTS[-1]]
    css = [*SHEETS, 'submit']
    for names, ext, separator in [(css, 'css', '\n'), (js, 'js', '\n;\n')]:
        body = separator.join(out[f'company/{key}.{ext}'] for key in names if key != 'chapters')
        out['company/website.'+ext] = compact.script(body) if ext == 'js' else compact.stylesheet(body)
    out['company/guide.css'] = compact.stylesheet(read(ROOT/'guide.css'))
    out['assets/portal.css'] = compact.stylesheet(out['assets/portal.css'])
    out['assets/portal.js'] = compact.script(out['assets/portal.js'])


def home(template, out, en, page=None):
    html = link_guides(template)
    # These two asset URLs must also work on /en/ and the historical /company/ URL.
    html = html.replace('src="assets/', 'src="/company/assets/').replace('"mark.svg"', '"/company/mark.svg"')
    # Announce the correct candidate before the blocking stylesheet and the app.
    wide, small = ('/company/assets/previews/banner' + size for size in ('', '-small'))
    narrow = 'media="(max-width: 850px)"'
    preload = (f'<link rel="preload" as="image" type="image/avif" fetchpriority="high" href="{small}.avif" {narrow}>\n'
               f'  <link rel="preload" as="image" type="image/avif" fetchpriority="high" href="{wide}.avif" media="(min-width: 851px)">')
    if not page:
        html = html.replace('<meta name="theme-color"',preload+'\n  <meta name="theme-color"')
    html = html.replace('srcset="assets/', 'srcset="/company/assets/')
    if html.count(f'src="{wide}.webp"') != 1 or any(f'srcset="{path}.avif"' not in html for path in (wide,small)):
        raise ValueError('Check the lead image and preload links')
    # A native lazy image may be requested while the interactive sections above
    # it are still empty. Reserve its box, and load the sign only as it nears view.
    def storefront(match):
        # Keep old public filenames, but invalidate the two sizes as a pair.
        def photo(folder):
            name = 'company/assets/'+folder+'/storefront.webp'
            return '/'+name+'?v='+sha256(out[name]).hexdigest()[:12]
        image = match[0].replace('/company/assets/works/storefront.webp',photo('works'))
        image = image.replace(' width=', f' srcset="{photo("previews")}" width=', 1)
        return ('<div class="store-view"><template id="store-template">' + image
                + '</template><noscript>' + image + '</noscript></div>')
    html, stores = re.subn(r'<img src="/company/assets/works/storefront\.webp"[^>]+>', storefront, html)
    if stores != 1:
        raise ValueError('Expected one storefront photograph')
    html = html.replace('<body id="top">','<body id="top" data-home data-assets="/company/">')
    html = re.sub(r'  <meta (?:name="description"|property="og:[^"]+")[^>]+>\n', '', html)
    paths, titles, descriptions, photo = HOMES, TITLES, DESCRIPTIONS, BANNER
    if page:
        _, titles, descriptions, photo = chapters.CHAPTERS[page]
        paths = chapters.CHAPTER_PATHS[page]
    html = re.sub(r'<title>[^<]+</title>', lambda _:meta(en,paths,titles[en],descriptions[en],photo), html)
    html, nstyles = re.subn(r'  <link rel="stylesheet" href="[^"]+">\n','',html)
    html, nscripts = re.subn(r'<script src="[^"]+" defer></script>\n','',html)
    if nstyles != len(SHEETS)+1 or nscripts != len(SCRIPTS)+2:
        raise ValueError('Keep the asset inventory and company template in sync')
    sheet = out['company/website.css'].replace('url(assets/', 'url(/company/assets/')
    if '</style' in sheet.lower():
        raise ValueError('Unexpected HTML in stylesheet')
    script = version('company/website.js',out['company/website.js'])
    if en:
        html = english_html(html)
    html = chapters.navigation(html,en)
    chapter_script = version('company/chapters.js',out['company/chapters.js'])
    chapter_style = version('company/chapters.css',out['company/chapters.css'])
    if page:
        html = chapters.entry(html,page,en)
        sheet += compact.stylesheet(out['company/chapters.css'])
        html = html.replace('</head>',f'<script src="{chapter_script}" defer></script>\n</head>')
    else:
        html = html.replace('data-assets="/company/"', 'data-assets="/company/" '
                            f'data-chapter-script="{chapter_script}" data-chapter-style="{chapter_style}"')
    html = html.replace('</head>', f'  <style>{sheet}</style>\n</head>')
    # Discover the photo before the larger deferred bundle competes for bandwidth.
    html = html.replace('</body>', f'<script src="{script}" defer></script>\n</body>')
    other = f'<a href="{paths[0]}" lang="zh-Hans">中文</a>' if en else f'<a href="{paths[1]}" lang="en">English</a>'
    return html.replace('<!-- LOCALE_LINK -->', '<noscript>'+other+'</noscript>')


def guide(out, slug, en, data):
    _, photo, names, _, descriptions = GUIDES[slug]
    paths = tuple(guide_path(slug, lang) for lang in (False, True))
    title = names[en] + (' | Lisheng Metal' if en else ' | 成都立圣金属结构有限公司')
    # Avoid a render-blocking request on these small standalone pages. Allow
    # only this exact inline style, including on browsers that enforce CSP.
    sheet = out['company/guide.css']
    digest = b64encode(sha256(sheet.encode()).digest()).decode()
    return f'''<!doctype html>
<html lang="{'en' if en else 'zh-Hans'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self' 'sha256-{digest}'; connect-src 'self'; base-uri 'none'; form-action 'none'">
  {meta(en, paths, title, descriptions[en], photo)}
  <link rel="icon" href="/company/mark.svg" type="image/svg+xml">
  <style>{sheet}</style>
</head>
{guide_body(slug, en, data)}'''


def split_series(template, out):
    """Ship the two default series and all employment bands in the page.

    Other series share one versioned local file across both languages. The
    private, checkout and generic preview editions stay fully self-contained.
    """
    pattern = r'(<script type="application/json" id="market-data">)([^<]+)(</script>)'
    def split(m):
        data = json.loads(m[2])
        extra = {}
        for kind, default in [('invest', 'nonres'), ('trade', '761010')]:
            source = data[kind]
            extra[kind] = {k:v for k,v in source.items() if not k.startswith(default+'-')}
            data[kind] = {k:v for k,v in source.items() if k not in extra[kind]}
            if len(data[kind]) != 2:
                raise ValueError('Invalid default series for '+kind)
        script = 'window.marketMonthly='+json.dumps(extra, separators=(',', ':'))+';\n'
        out[MONTHLY] = script
        data['monthly'] = {
            'url':version(MONTHLY,script),
            'integrity':'sha256-'+b64encode(sha256(script.encode()).digest()).decode()
        }
        return m[1]+json.dumps(data,ensure_ascii=False,separators=(',', ':')).replace('<',r'\u003c')+m[3]
    html,n = re.subn(pattern,split,template)
    if n!=1:
        raise ValueError('Expected one market data block')
    return html


def research_page(template,out,en):
    """Pre-render translated text and preserve in-place switching and legacy query links."""
    path=RESEARCH_PATHS[en]
    title=('中美加金属研究 · 国内工程项目、美国关税与加拿大东部六省市场',
           'China, US and Canada Metal Research · Projects, Duty and Eastern Canada')[en]
    description=('中国、美国、加拿大三地的金属与幕墙市场研究。按产品查国内工程项目，测算 12 类产品到美国口岸的关税，对比加拿大东部六省的建筑投资与进口，筛选 400 份企业档案。',
                 'Metals and façades in China, the United States and Canada. Browse projects in China, work out US duty on 12 products, and compare investment, imports and 400 business profiles in six Canadian provinces.')[en]
    html=re.sub(r'  <meta (?:name="description"|property="og:[^"]+")[^>]+>\n','',template)
    metadata=f'''<title>{title}</title>
  <meta name="description" content="{description}">
  <meta name="baidu-site-verification" content="{BAIDU_ID}">
  <link rel="canonical" href="{ORIGIN}{path}">
  <link rel="alternate" hreflang="zh-Hans" href="{ORIGIN}/research.html">
  <link rel="alternate" hreflang="en" href="{ORIGIN}/en/research.html">
  <link rel="alternate" hreflang="x-default" href="{ORIGIN}/research.html">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{description}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{ORIGIN}{path}">
  <meta property="og:image" content="{ORIGIN}/assets/toronto.webp">
  <meta name="twitter:card" content="summary_large_image">'''
    # The inline province map also has six SVG titles used as accessible names.
    html=re.sub(r'<title>[^<]+</title>',lambda _:metadata,html,count=1)
    html=html.replace('class="public" id="home"','class="public" id="home" data-live')
    # Same local source and WebP fallback, with a smaller first transfer on mobile.
    css=out['assets/portal.css'].replace('url(', 'url(/assets/')
    if '</style' in css.lower():
        raise ValueError('Unexpected markup in research stylesheet')
    if en:
        html=english_html(html.replace('<br class="wide">',''))
        html=html.replace('aria-roledescription="轮播"', 'aria-roledescription="carousel"')
        html=html.replace('href="company/', 'href="../en/')
        html=html.replace('共 400 条记录 · 357 个经营组合','400 profiles · 357 business groups')
        html=html.replace('>建筑类型</span>', '>Building type</span>').replace('>价格口径</span>','>Prices</span>')
        html=html.replace('>拆开看</button>', '>Pull apart</button>')
        html=re.sub(r'<noscript><p>[^<]+</p></noscript>',
                    '<noscript><p>Real non-residential investment in the six provinces fell 1.89% year over year in January to October 2026. Enable JavaScript for charts.</p></noscript>',html)
    other = '<a href="/research.html" lang="zh-Hans">中文</a>' if en else '<a href="/en/research.html" lang="en">English</a>'
    html=html.replace('<!-- RESEARCH_LOCALE -->','<noscript>'+other+'</noscript>')
    if not en:
        # The first screen is Chinese, so its characters should not wait for the layout.
        kai=re.search(r'/assets/kai-home\.woff2\?v=[0-9a-f]{12}',css)[0]
        metadata_end='<meta name="twitter:card" content="summary_large_image">'
        html=html.replace(metadata_end,metadata_end+f'\n  <link rel="preload" href="{kai}" as="font" type="font/woff2" crossorigin>',1)
    sheet='assets/portal.css'
    html=html.replace(f'<link rel="stylesheet" href="{sheet}">',f'<style>{css}</style>')
    # Switching language updates the base path in-place. Favicons and images
    # must resolve identically on both paths even when a browser requests them again.
    html=html.replace('href="assets/', 'href="/assets/').replace('src="assets/', 'src="/assets/')
    html=html.replace('/assets/portal.js"',version('assets/portal.js',out['assets/portal.js'])+'"')
    return html


def production_site(shared):
    if HOST != 'www.cdlishengmetal.com' or ORIGIN not in read(ROOT/'submit.js'):
        raise ValueError('Confirm the production host and RFQ integration')
    out = public_site(shared)
    for name in IMAGES - out.keys():
        out[name] = (SITE/name).read_bytes()
    join_assets(out)
    overview = domestic.hosted(compact.atlas(split_series(out.pop('index.html'), out)), out)
    del out['market-brief-en.html']
    for en in (False,True):
        out[RESEARCH_PATHS[en][1:]]=research_page(overview,out,en)
        out[RESEARCH_PATHS[2+int(en)][1:]]=brief(en)
    out['CNAME'] = (DOMAIN/'CNAME').read_bytes()
    out[BAIDU_FILE] = (DOMAIN/BAIDU_FILE).read_bytes()
    template = out['company/index.html']
    data = products()
    for en in (False, True):
        out[HOMES[en][1:]+'index.html'] = home(template, out, en)
        for page, paths in chapters.CHAPTER_PATHS.items():
            out[paths[en][1:]+'index.html'] = home(template, out, en, page)
        for slug in GUIDES:
            out[guide_path(slug, en)[1:]+'index.html'] = guide(out, slug, en, data)
    out['company/index.html'] = out['index.html']
    out['robots.txt'] = f'User-agent: *\nAllow: /\n\nSitemap: {ORIGIN}/sitemap.xml\n'
    urls = '\n'.join(f'  <url><loc>{ORIGIN}{path}</loc></url>' for path in (*PATHS,*RESEARCH_PATHS))
    out['sitemap.xml'] = ('<?xml version="1.0" encoding="UTF-8"?>\n'
                          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                          + urls + '\n</urlset>\n')
    out['404.html'] = read(DOMAIN/'404.html').replace(
        '<link rel="stylesheet" href="/company/guide.css">', '<style>'+out['company/guide.css']+'</style>')
    validate_public(out, production=True)
    return out
