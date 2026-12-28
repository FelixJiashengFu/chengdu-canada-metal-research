"""Make a self-contained, bilingual company page with an explicit image inventory."""
import base64
from hashlib import sha256
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'company'
CARDS = {
    'contact':'890bf2cb2eea96742b618aa518e7a782b8fa793acb46b6642cf3e3af9d6f5b76',
    'contact-en':'69f4525caca6df47920f191b20fe7fc2f5c44c425a13cc9a2cdbaecee800a493',
}
LEGACY_PHOTOS = (
    'rail-joint canopy portal-face portal seat seat-front guard flood storage threshold '
    'stairs braille steps queue bins ticket desk desk-inside belt belt-hall service-door '
    'outdoor ramp floor'
).split()
PHOTOS = {
    str(n): f'assets/station/detail-{n:02}.webp'
    for n in range(3,47) if n not in (4,9,21)
}
PHOTOS['canopy'] = 'assets/station/canopy.webp'
PHOTOS.update({key:f'assets/works/{key}.webp' for key in ('grid','folding','pair','retail','atrium')})
STOREFRONT = 'assets/works/storefront.webp'
SHEETS = ('style','station','profile','works')


def data_uri(path):
    mime = {'.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png'}[path.suffix]
    raw = path.read_bytes()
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
    for sheet in SHEETS:
        css = (ROOT / f'{sheet}.css').read_text('utf-8')
        if 'url(assets/materials.webp)' in css:
            css = css.replace('url(assets/materials.webp)', 'url(' + data_uri(ROOT / 'assets/materials.webp') + ')')
        html = html.replace(f'<link rel="stylesheet" href="{sheet}.css">', f'<style>{css}</style>')
    html = html.replace('"mark.svg"', '"' + data_uri(ROOT / 'mark.svg') + '"')
    html = html.replace('"'+STOREFRONT+'"', '"'+data_uri(ROOT / STOREFRONT)+'"')
    files = {name:data_uri(ROOT / path) for name,path in PHOTOS.items()}
    station = (ROOT / 'station.js').read_text('utf-8')
    shots=re.findall(r"""^\s*\[['"]?(\w+)['"]?,['"][0-9 ]+['"],['"][RD]\d+['"]""", station,re.M)
    if sorted(shots)!=sorted(files):
        raise ValueError('Photo inventory does not match station gallery')
    station += '\nstationPhotos.files=' + json.dumps(files, separators=(',', ':')) + ';'
    cards = {name:data_uri(ROOT/'assets'/f'{name}.png') for name in CARDS}
    station += '\nstationPhotos.cards=' + json.dumps(cards, separators=(',', ':')) + ';'
    app = (ROOT / 'app.js').read_text('utf-8')
    for key, script in [('station', station),('portfolio', (ROOT/'portfolio.js').read_text('utf-8')),('app', app)]:
        html = html.replace(f'<script src="{key}.js"></script>', f'<script>{script}</script>')
    if re.search(r'<script src=|<link rel="stylesheet"|[a-zA-Z]:[\\/]Users[\\/]|\.rar\b|\.pdf\b', html):
        raise ValueError('Unbundled script, stylesheet, or unexpected file reference')
    return html


if __name__ == '__main__':
    import sys
    with Path(sys.argv[1]).open('x', encoding='utf-8', newline='\n') as output:
        output.write(standalone())
