"""Make a self-contained, bilingual company page with an explicit image inventory."""
import base64
from hashlib import sha256
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'company'
CARDS = {
    'contact':'d334141c896daa905422f3d81225c89bf899753dbb8ef0a281a7e1340a73162f',
    'contact-en':'6dfe3c69d6d293a9c82d8e290364a2b3388114a5802c795f4a618a3bb6a561f3',
    'qr-wechat':'ee40954763911ac0902e4fdf185866cfa7b92a413a38592210827c05aa1cf0fa',
    'qr-whatsapp':'c3d8de4977c48a6da4d1cd6312a2dc74770ff00c3f1cf216e6c35992505f7411',
}
LEGACY_PHOTOS = (
    'rail-joint canopy portal-face portal seat seat-front guard flood storage threshold '
    'stairs braille steps queue bins ticket desk desk-inside belt belt-hall service-door '
    'outdoor ramp floor'
).split()
PHOTOS = {
    str(n): f'assets/station/detail-{n:02}.webp'
    for n in range(3,50) if n not in (4,9,21)
}
PHOTOS['canopy'] = 'assets/station/canopy.webp'
PHOTOS.update({key:f'assets/works/{key}.webp' for key in (
    'grid','folding','pair','retail','atrium','arch','column','partition','fins','lattice')})
STOREFRONT = 'assets/works/storefront.webp'
# Keep the public standard map intact, including its inset, credit and approval number.
CHINA_MAP = 'assets/china-gs2016-2923.jpg'
MAP_DIGEST = '6e1619e6dae6d297b05db8233c0bca6d8b5aa37125b82415ffc54a148d373ac0'
# The first photograph in the home page banner. Regenerate previews/banner* when it changes.
BANNER = '41'
DETAIL_VIEWS = {name:f'assets/views/{name}.webp' for name in ('fins','lattice','11','39')}
SHEETS = ('style','home','station','works','details','catalogue','chapters')
SCRIPTS = ('products','interface','drafts','inquiry','portfolio','notes','catalogue','details','chapters','pages','app')
PREVIEWS = tuple(f'assets/previews/{name}{suffix}.webp'
                 for name in PHOTOS for suffix in ('', '-small')) + tuple(
    f'assets/previews/banner{size}.{ext}' for size in ('', '-small') for ext in ('avif', 'webp')) + (
    'assets/previews/20-guide.webp', 'assets/previews/33-guide.webp', 'assets/previews/grid-guide.webp',
    *DETAIL_VIEWS.values())


# Public pages cited by the detail sheets. Anything else that looks like a document link is rejected.
STANDARDS = (
    'https://ghzrzyw.beijing.gov.cn/biaozhunguanli/bzzl/202209/P020220929592779805981.pdf',
    'https://ghzrzyw.beijing.gov.cn/biaozhunguanli/bzzl/202112/P020211228345970190464.pdf',
)
CITED = STANDARDS + (
    'https://nrc.canada.ca/en/certifications-evaluations-standards/codes-canada/codes-development-process/public-review/2022/pcfs/nbc20_divb_03.04.06.06._000361.html',
    'https://accessible.canada.ca/node/454',
    'http://zbcg.sdhsg.com/article/92933',
    'http://zbcg.sdhsg.com/article/94599',
    'https://www.nbd.com.cn/articles/2025-12-16/4183337.html',
    'https://news.ifeng.com/c/8oBzI84miAN',
    'https://m.gmw.cn/toutiao/2024-12/18/content_1303926103.htm',
    'https://c.m.163.com/news/a/L2UIVVLT0514FD4Q.html',
    'https://www.peopleapp.com/column/30053686634-500007813366',
    'https://finance.sina.cn/2023-03-02/detail-imyinyii7765765.d.html',
    'https://finance.sina.cn/2026-04-10/detail-inhtyrvy1370076.d.html?vt=4',
    'https://www.gz.gov.cn/zwfw/zxfw/jtfw/content/post_11159360.html',
    'https://www.chinanews.com.cn/cj/2021/06-27/9508223.shtml',
    'https://hznews.hangzhou.com.cn/jingji/content/2026-11/15/content_9371886.htm',
    'https://jzsc.mohurd.gov.cn/',
    'https://cx.cnca.cn/CertECloud/index/index/page',
)


def without_references(text):
    for url in STANDARDS:
        text = text.replace(url, 'public-standard')
    return text


def data_uri(path):
    mime = {'.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png'}[path.suffix]
    raw = path.read_bytes()
    if path.suffix == '.jpg' and (path != ROOT/CHINA_MAP or sha256(raw).hexdigest() != MAP_DIGEST):
        raise ValueError('Unapproved map image')
    if path.suffix == '.png' and sha256(raw).hexdigest()!=CARDS[path.stem]:
        raise ValueError('Check card contents and QR before updating the approved digest')
    if path.suffix == '.webp':
        if raw[0:4] != b'RIFF' or raw[8:12] != b'WEBP':
            raise ValueError(f'Expected WebP asset: {path.name}')
        if raw[12:16] == b'VP8X' and raw[20] & 0x2c:
            raise ValueError(f'Remove image metadata before packaging: {path.name}')
    return f'data:{mime};base64,' + base64.b64encode(raw).decode('ascii')


def standalone():
    html = (ROOT / 'index.html').read_text('utf-8')
    # Keep one copy of each large data URI, even if it appears in several views.
    material = data_uri(ROOT / 'assets/materials.webp')
    html = html.replace('</head>', '<style>:root{--sheet-image:url('+material+')}</style>\n</head>')
    for sheet in SHEETS:
        css = (ROOT / f'{sheet}.css').read_text('utf-8')
        css = css.replace('url(assets/materials.webp)', 'var(--sheet-image)')
        html = html.replace(f'<link rel="stylesheet" href="{sheet}.css">', f'<style>{css}</style>')
    html = html.replace('"mark.svg"', '"' + data_uri(ROOT / 'mark.svg') + '"')
    html = html.replace('"'+STOREFRONT+'"', '"'+data_uri(ROOT / STOREFRONT)+'"')
    html = html.replace('"'+CHINA_MAP+'"', '"'+data_uri(ROOT / CHINA_MAP)+'"')
    files = {name:data_uri(ROOT / path) for name,path in PHOTOS.items()}
    html, count = re.subn(r'<picture>\s*<source [^<]+(?:<source [^<]+)*<img [^>]*src="assets/previews/banner.webp"[^>]*>\s*</picture>',
                          '<img width="1500" height="1000" src="'+files.pop(BANNER)+'" alt="" fetchpriority="high">', html)
    if count != 1 or 'srcset=' in html:
        raise ValueError('Expected the single self-contained banner')
    station = (ROOT / 'station.js').read_text('utf-8')
    shots=re.findall(r"""\[\s*['"]?(\w+)['"]?,\s*['"][0-9 ]+['"],\s*['"][RDC]\d+['"]""", station)
    if sorted(shots)!=sorted(PHOTOS):
        raise ValueError('Photo inventory does not match station gallery')
    station += '\nstationPhotos.files=' + json.dumps(files, separators=(',', ':')) + ';'
    views = {name:data_uri(ROOT / path) for name,path in DETAIL_VIEWS.items()}
    station += '\nstationPhotos.views=' + json.dumps(views,separators=(',',':')) + ';'
    station += f'\nstationPhotos.files["{BANNER}"]=document.querySelector("#hero-frame img").src;'
    for code in ('qr-wechat', 'qr-whatsapp'):
        img = f'assets/{code}.png'
        html = html.replace('src="'+img+'"', 'src="'+data_uri(ROOT / img)+'"')
    cards = {name:data_uri(ROOT/'assets'/f'{name}.png') for name in ('contact', 'contact-en')}
    station += '\nstationPhotos.cards=' + json.dumps(cards, separators=(',', ':')) + ';'
    for key, script in [('station', station),*((name,(ROOT/f'{name}.js').read_text('utf-8')) for name in SCRIPTS)]:
        html = html.replace(f'<script src="{key}.js" defer></script>', f'<script>{script}</script>')
    if re.search(r'<script src=|<link rel="stylesheet"|[a-zA-Z]:[\\/]Users[\\/]|\.rar\b|\.pdf\b', without_references(html)):
        raise ValueError('Unbundled script, stylesheet, or unexpected file reference')
    return html


if __name__ == '__main__':
    import sys
    with Path(sys.argv[1]).open('x', encoding='utf-8', newline='\n') as output:
        output.write(standalone())
