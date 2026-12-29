"""Real entry points for the two horizontal views, with a script-free reading path."""
from html import escape
import re

from .guides import GUIDES, guide_path

CHAPTERS = {
    'products': (
        ('产品体系', 'Products'),
        ('产品体系 | 成都立圣金属结构有限公司', 'Products | Lisheng Metal'),
        ('浏览护栏与扶手、门窗系统、车站设施、工程材料和钣金定制五类产品，查看图例、选型和询价信息。',
         'Explore railings, doors, station fittings, construction materials and custom metalwork. Compare products and prepare a quote request.'),
        '20',
    ),
    'about': (
        ('关于立圣', 'About Lisheng'),
        ('关于立圣 · 发展历程 | 成都立圣金属结构有限公司', 'About Lisheng | Company history'),
        ('了解成都立圣金属结构有限公司自 2007 年成立以来的发展历程、工商登记、工程业务及管理体系认证。',
         'Discover Chengdu Lisheng’s history since 2007, from company registration to material supply, certifications and project work.'),
        '13',
    ),
}
CHAPTER_PATHS = {key: ('/'+key+'/', '/en/'+key+'/') for key in CHAPTERS}
ROUTES = tuple(url for pair in CHAPTER_PATHS.values() for url in pair)


def navigation(html, en):
    for key, paths in CHAPTER_PATHS.items():
        html, count = re.subn(r'href="#(?:applications|about)" data-page="'+key+'"',
                              f'href="{paths[en]}" data-page="{key}"',html)
        if count != (3 if key == 'about' else 1):
            raise ValueError('Missing page entry: '+key)
    return html


def entry(html, key, en):
    heading, _, descriptions, _ = CHAPTERS[key]
    home = '/en/' if en else '/'
    if key == 'products':
        links = [(guide_path(slug, en), GUIDES[slug][2][en])
                 for slug in ('railings','doors','transit','materials','custom')]
    else:
        links = [
            (home+'#about', ('2007 · 公司成立与工商登记', '2007 · Foundation and registration')[en]),
            (home+'#projects', ('2022 · 西江河项目材料采购成交', '2022 · Xijiang River supply award')[en]),
            (home+'#qualifications', ('2025 · 许可与管理体系认证', '2025 · Licences and certificates')[en]),
            (home+'#portfolio', ('工程与服务', 'Project portfolio')[en])
        ]
    links += [(home+'#contact', ('联系我们', 'Contact us')[en]), (home, ('返回首页', 'Back to home')[en])]
    summary = ''.join(f'<a href="{url}">{escape(text)}</a>' for url,text in links)
    fallback = (f'<div id="chapters"><div class="wrap chapter-fallback"><h1>{heading[en]}</h1>'
                f'<p>{descriptions[en]}</p>{summary}</div></div>')
    html = html.replace('<div id="home-flow">','<div id="home-flow" hidden>')
    html = html.replace('<div id="chapters" hidden></div>',fallback)
    html = html.replace('<h1 id="main-title"', '<h2 id="main-title"').replace('</h1>\n        <p id="hero-text"', '</h2>\n        <p id="hero-text"')
    html = html.replace('data-home data-assets=',f'data-page="{key}" data-home data-assets=')
    html = html.replace(' aria-current="location"','').replace(f'data-page="{key}" data-en=', f'data-page="{key}" aria-current="page" data-en=',1)
    html = html.replace('alt="" fetchpriority="high"', 'alt="" loading="lazy" fetchpriority="low"')
    # True home anchors also work on a hard refresh, in a new tab and without scripting.
    def home_links(m):
        return m[0].replace('<a href="#',f'<a href="{home}#').replace('class="brand" href="#', f'class="brand" href="{home}#')
    return re.sub(r'<header class="mast">.*?</header>|<footer>.*?</footer>',home_links,html,flags=re.S)
