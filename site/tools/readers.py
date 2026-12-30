"""Enhance the two single-file readers without changing archived originals or their hashes."""
from itertools import count
import re
import json
from . import kaiti
from .catalog import SITE, REPORT, read, encoded
from .markets import DATA
from .company import data_uri


def change(doc, snippet, replacement):
    if doc.count(snippet) != 1:
        raise ValueError('Reader template changed at '+snippet[:70])
    return doc.replace(snippet, replacement, 1)


def common(doc):
    mark = data_uri(SITE/'brand.svg')
    head = '<meta name="robots" content="noindex,nofollow">\n<link rel="icon" href="'+mark+'">\n'
    doc = change(doc, '</head>', head+'</head>')
    doc = change(doc, 'img-src data:;', "img-src data:; font-src 'self';")
    doc = change(doc, '</style>', '\n'+kaiti.css(kaiti.OFFLINE, '../assets/')+read(SITE/'readers.css')+'\n</style>')
    home = ('<a class="portal-home" href="../index.html">'
            f'<img width="39" height="39" alt="" src="{mark}">'
            '<span>中美加金属研究<small>← 返回研究首页</small></span></a>')
    return doc, home


def study_reader(doc):
    doc,home = common(doc)
    # Repeated table headings need distinct names in the region navigation list.
    tables=count(1)
    doc=re.sub(r'role="region" aria-label="([^"]+对照表)"',
               lambda m:f'role="region" aria-label="表 {next(tables)} · {m[1]}"',doc)
    # Retain the archive's exact match rules. Build its normalized full-text maps
    # on the first text query, never for an empty or purely categorical filter.
    for var in ('keywords', 'sourceKey'):
        declaration=re.search(rf'^const {var}=(new Map\(.+\));$',doc,re.M)
        if not declaration:
            raise ValueError('Check the archived search index: '+var)
        doc=change(doc,declaration[0],f'let {var};\nfunction load_{var}(){{return {var}??={declaration[1]};}}')
        doc=change(doc,f'{var}.get(',f'load_{var}().get(')
    doc=change(doc,"tokens=norm(el('query').value).split(' ')", "tokens=norm(el('query').value).split(' ').filter(Boolean)")
    doc=change(doc,"tokens=norm(raw).split(' ')", "tokens=norm(raw).split(' ').filter(Boolean)")
    old = re.search(r'<a href="#top" class="brand".*?</a>',doc,re.S)[0]
    doc=change(doc,old,home)
    # Keep the dated public-source snapshot distinct from later first-party material.
    note = ('<div class="supplement"><b>企业补充资料</b>　'
            '正文沿用公开来源调查。公司后续提供的营业执照、认证范围与现场照片，'
            '请查阅<a href="../company/index.html#about" target="_blank" rel="noopener">立圣金属企业页 ↗</a>。</div>')
    doc=change(doc,'<section class="findings">',note+'\n<section class="findings">')
    doc=change(doc,'<div id="companyRows"></div>',
               '<section id="list-mix" aria-label="当前名单概况"><div class="mix-top"><b>这组名单里有什么</b>'
               '<button type="button" id="lucky-firm">随便打开一家</button></div><div id="mix-bars"></div>'
               '<div id="mix-cities" role="group" aria-label="按城市查找"></div></section>'
               '<div id="companyRows"></div><div class="selection-tray" id="selection-tray" hidden>'
               '<a href="#directory">↑ 返回筛选</a><button id="tray-clear" type="button">取消选择</button>'
               '<button type="button" class="btn deep" id="tray-compare" disabled>并排对照</button></div>')
    doc=change(doc,'<div class="pages" id="companyPages"></div>',
               '<div class="pages" id="companyPages"></div><p class="return-filter">'
               '<a href="#directory">返回筛选 ↑</a></p>')
    doc=change(doc,'function renderSel(){','function renderSel(){\n updateTray();dossierNav();')
    doc=change(doc,"el('export').disabled=shown.length===0;", "el('export').disabled=shown.length===0;drawMix();")
    doc=change(doc,'<div class="filterbottom">',read(SITE/'sections/multi.html')+'<div class="filterbottom">')
    doc=change(doc,'function clearFilters(){','function clearFilters(){\n clearBundle();')
    doc=change(doc,'shown=rows.filter(v=>','shown=rows.filter(v=>matchesBundle(v)&&')
    doc=change(doc,'function filter(keep=false){','function filter(keep=false){\n syncBundle();')
    notes = json.loads(read(DATA.parent/'reviews.json'))
    rows = {r["id"]:r for r in json.loads(read(REPORT/'data/research.json'))["rows"]}
    for pid, products, status, url, note in notes:
        assert all(rows[pid]['matrix'][k] == 2 for k in products.split(',')), (pid,products)
        assert status in ('产品页','补充出处','检索摘要') and url.startswith('https://') and note
    extension = read(SITE/'study-bundle.js').replace('/* REVIEW_DATA */[]',encoded(notes))
    doc=change(doc,'function init(){',extension+'\nfunction init(){')
    doc=change(doc,'dossier(v));','reviewBlock(v)+dossier(v));')
    doc=change(doc,'function init(){','function init(){\n'+read(SITE/'study-init.js'))
    doc=change(doc,'\ninit();\n})();','\n'+read(SITE/'study-extension.js')+'\n'+read(SITE/'study-extension-list.js')+'\ninit();\n})();')
    doc=change(doc,'window.addEventListener(\'hashchange\',byhash);byhash();',
               'window.addEventListener("hashchange",byhash);byhash();\n setupLinks();')
    return doc


def guide_reader(doc):
    doc,home=common(doc)
    original=re.search(r'<a class="logo".*?</a>',doc,re.S)[0]
    doc=change(doc,original,home)
    extension = '\n'.join([read(SITE/'guide-extension.js'),read(SITE/'explore-data.js').replace("'use strict';\n",''),
                           read(SITE/'guide-extension-tools.js')])
    doc=change(doc,'</script>\n</body>', '\n'+extension+'\n</script>\n</body>')
    return doc
