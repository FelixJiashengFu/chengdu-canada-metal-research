"""Offline release gate for the exact web root that is published to Pages."""
from collections import Counter
from base64 import b64encode
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree
import json
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build import shared
from tools.catalog import SITE
from tools.guides import products
from tools.chapters import ROUTES, CHAPTER_PATHS
from tools.overview import public_map, validate_public
from tools.production import BAIDU_FILE, BAIDU_ID, HOST, ORIGIN, PATHS, RESEARCH_PATHS, production_site


class Page(HTMLParser):
    def __init__(self, html, research=False):
        super().__init__()
        self.research = research
        self.ids = set()
        self.refs = []
        self.links = []
        self.tags = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        if 'id' in a:
            assert a['id'] not in self.ids, a['id']
            self.ids.add(a['id'])
        for key in ('aria-labelledby','aria-describedby','aria-controls','for'):
            self.refs += a.get(key,'').split()
        for key in ('href','src','srcset'):
            if key in a:
                self.links.append(a[key])
        if tag == 'img':
            assert 'alt' in a, a
        if tag == 'script' and a.get('type') != 'application/ld+json':
            if self.research and a.get('type') == 'application/json':
                assert a.get('id') in {'market-data','official-links','regional-data','insight-data','china-data','us-data'} and 'src' not in a
            elif self.research:
                assert re.fullmatch(r'/assets/portal\.js\?v=[0-9a-f]{12}',a.get('src','')), a
            else:
                assert a.get('src', '').startswith('/company/'), a

    def select(self, tag, **attrs):
        return [a for name, a in self.tags
                if name == tag and all(a.get(k) == v for k, v in attrs.items())]


def map_segments(html):
    """Expand compressed zero-length steps to compare the full vertex sequence."""
    atlas = re.search(r'<svg class="atlas".*?</svg>',html,re.S)[0]
    paths = []
    for d in re.findall(r'<path\b[^>]* d="([^"]+)"', atlas):
        steps = []
        for command in re.findall(r'[a-zA-Z][^a-zA-Z]*',d):
            if command == 'h0' and steps and steps[-1].startswith('L'):
                command = steps[-1]
            steps.append(command)
        paths.append(steps)
    assert paths
    return paths


def verify_site(site):
    assert site['CNAME'].decode().strip() == HOST
    assert re.fullmatch(b'[0-9a-f]{32}', site[BAIDU_FILE])
    assert site['company/index.html'] == site['index.html']
    assert 'http-equiv="refresh"' not in site['index.html']
    assert 'Sitemap: '+ORIGIN+'/sitemap.xml' in site['robots.txt']
    assert ORIGIN in (SITE.parent/'orders/cloudflare.config.ts').read_text(encoding='utf8')
    urls = [entry.text for entry in ElementTree.fromstring(site['sitemap.xml']).findall('.//{*}loc')]
    assert sorted(urls) == sorted(ORIGIN+path for path in (*PATHS,*RESEARCH_PATHS))
    assert len(set(urls)) == len(urls)
    pages = {}
    titles = set()
    catalogue = {item['id'] for item in products()}
    printed = {True:Counter(), False:Counter()}
    atlas = map_segments(public_map())
    guide_style = site['company/guide.css']
    guide_hash = b64encode(sha256(guide_style.encode()).digest()).decode()
    for route in [*PATHS, *RESEARCH_PATHS, '/company/', '/404.html']:
        filename = route[1:] + ('index.html' if route.endswith('/') else '')
        html = site[filename]
        page = pages[filename] = Page(html,route in RESEARCH_PATHS)
        assert set(page.refs) <= page.ids, (route, set(page.refs)-page.ids)
        assert len(page.select('main')) == len(page.select('h1')) == 1, route
        if ('/products/' in route and route not in ROUTES) or route == '/404.html':
            assert not page.select('link',rel='stylesheet')
            assert html.count('<style>'+guide_style+'</style>') == 1
        for script in page.select('script'):
            if 'src' in script:
                url = urlsplit(script['src'])
                assert url.query == 'v='+sha256(site[url.path[1:]].encode()).hexdigest()[:12]
        if route not in PATHS and route not in RESEARCH_PATHS:
            continue
        en = route.startswith('/en/')
        assert page.select('html', lang='en' if en else 'zh-Hans'), route
        assert page.select('link', rel='canonical', href=ORIGIN+route), route
        assert len(page.select('link', rel='alternate')) == 3
        if not route.endswith('market-brief.html'):
            assert page.select('meta', name='baidu-site-verification', content=BAIDU_ID)
        assert page.select('meta', name='description')[0]['content']
        assert 'noindex' not in html
        title = re.search(r'<title>([^<]+)</title>',html)[1]
        assert title not in titles
        titles.add(title)
        if route in RESEARCH_PATHS:
            assert not page.select('script',src='/company/website.js')
            assert not page.select('form')
            if route.endswith('market-brief.html'):
                assert len(page.select('article'))==6
                schema=json.loads(re.search(r'<script type="application/ld\+json">([^<]+)</script>',html)[1])
                assert schema['@type']=='Report' and schema['url']==ORIGIN+route
                assert len(page.select('script'))==1
            else:
                assert {'china','china-context','us','us-duty','us-rules','us-states','compare','market','match',
                        'provinces','calls','facade','journey','terms','members'} <= page.ids
                assert sum(a.get('class')=='view' for a in page.select('div'))==16
                assert map_segments(html) == atlas
                assert len(page.select('title'))==7  # document title plus six provinces in the SVG
                assert page.select('link',rel='icon',href='/assets/brand.svg')
                assert page.select('img',src='/assets/brand.svg')
                assert len(page.select('script',type='application/json'))==6
                listing=json.loads(re.search(r'id="china-data">([^<]+)',html)[1])
                for lang,file in listing['files'].items():
                    name='assets/china-projects'+('-en' if lang=='en' else '')+'.js'
                    body=site[name].encode()
                    assert file['url']=='/'+name+'?v='+sha256(body).hexdigest()[:12]
                    assert file['integrity']=='sha256-'+b64encode(sha256(body).digest()).decode()
                assert sum('src' in a for a in page.select('script'))==1
                assert len(page.select('link',rel='preload',type='image/avif'))==2
                assert len(page.select('style'))==1 and 'url(/assets/toronto.webp)' in html
                for ref in re.findall(r'url\(/(assets/[^)]+)\)',html):
                    name,_,digest=ref.partition('?v=')
                    assert name in site,name
                    assert name.endswith('.woff2')==bool(digest) and sha256(site[name]).hexdigest().startswith(digest),ref
                # The Chinese page asks for its first characters at once. The English page has none to wait for.
                early=page.select('link',rel='preload',type='font/woff2')
                assert [a['href'].split('?')[0] for a in early]==([] if en else ['/assets/kai-home.woff2'])
            continue
        data = json.loads(re.search(r'<script type="application/ld\+json">([^<]+)</script>',html)[1])
        assert data['@graph'][1]['url'] == ORIGIN + route
        assert data['@graph'][0]['@type'] == 'Organization'
        org = data['@graph'][0]
        assert {x['telephone'] for x in org['contactPoint']} == {
            a[4:] for a in page.links if a.startswith('tel:')} == {'+8618200475850'}
        assert {x['email'] for x in org['contactPoint']} == {
            a[7:] for a in page.links if a.startswith('mailto:')} == {org['email']} == {'info@cdlishengmetal.com'}
        if route in ROUTES:
            key = route.strip('/').split('/')[-1]
            assert page.select('body',**{'data-page':key})
            assert page.select('div',id='home-flow')[0].get('hidden','absent') is None
            assert page.select('div',id='chapters') and 'chapter-fallback' in html
            assert page.select('a', **{'aria-current':'page','data-page':key,'href':route})
            assert any(a.get('src','').startswith('/company/chapters.js?v=') for a in page.select('script'))
            assert 'id="continue-submit"' in html
        elif '/products/' in route:
            policy = page.select('meta', **{'http-equiv':'Content-Security-Policy'})[0]['content']
            assert f"style-src 'self' 'sha256-{guide_hash}';" in policy
            assert "'unsafe-inline'" not in policy
            printed[en].update(a['id'] for a in page.select('article'))
            assert len(page.select('a', **{'class':'guide-compare'})) == 1
        else:
            assert len(page.select('a', **{'data-guide':'railings'})) == 1
            for key, pair in CHAPTER_PATHS.items():
                assert len(page.select('a',href=pair[en],**{'data-page':key}))==(3 if key=='about' else 1)
            assert 'data-chapter-script=' in html and 'data-chapter-style=' in html
            assert page.select('img', fetchpriority='high')
            assert 'id="continue-submit"' in html
            assert sum('defer' in attrs for attrs in page.select('script')) == 1
    for lang, rows in printed.items():
        assert rows == Counter(catalogue), (lang, rows)
    for filename, page in pages.items():
        for link in page.links:
            url = urlsplit(urljoin(ORIGIN+'/'+filename, link))
            if url.hostname != HOST:
                continue
            target = url.path[1:] + ('index.html' if url.path.endswith('/') else '')
            assert target in site, (filename, link, target)
            if not url.fragment:
                continue
            if url.fragment.startswith('product-'):
                assert url.fragment[8:] in catalogue
            elif url.fragment.startswith('compare-'):
                codes = url.fragment[8:].split(',')
                assert 2 <= len(codes) <= 3 and len(set(codes)) == len(codes)
                assert set(codes) <= page.ids & catalogue, (filename, link)
            else:
                assert url.fragment in pages[target].ids, (filename, link)
    assert len(site['company/assets/previews/hero.webp']) < 65000
    assert len(site['assets/toronto-small.avif']) < 40000
    assert len(site['assets/toronto-wide.avif']) < 110000
    assert len(site['assets/america-small.avif']) < 48000
    assert len(site['assets/america-wide.avif']) < 125000
    for name in ('station', 'toronto', 'america'):
        assert len(site[f'assets/{name}-card.avif']) < 27000
    assert len(site['company/assets/previews/banner-small.avif']) < 40000
    assert len(site['company/assets/previews/banner.avif']) < 110000
    assert 'url(/company/assets/materials.webp)' in site['index.html']
    assert 'data-home data-assets="/company/"' in site['en/index.html']
    assert len(site['company/website.js']) < 205000
    # The deployment-specific extras must pass the same privacy checks as public_site.
    for filename, sample in [('en/index.html', 'ON-001'),('company/website.js','TURNSTILE_SECRET'),
                             ('company/guide.css','file.xlsx'),('orders/admin/app.js','test')]:
        try:
            validate_public({**site, filename:sample},production=True)
        except ValueError:
            continue
        raise AssertionError('Production guard failed at '+filename)
    print('PASS',len(urls),'canonical URLs, bilingual catalogue, metadata, deep links and release isolation')


def compare_directory(site, folder):
    files = [p for p in folder.rglob('*') if p.is_file() and '.git' not in p.parts]
    assert not any(p.is_symlink() for p in files)
    names = {p.relative_to(folder).as_posix() for p in files}
    assert names == set(site), ('unexpected or missing paths', names ^ set(site))
    for name, body in site.items():
        expected = body if isinstance(body, bytes) else body.encode('utf-8')
        assert (folder/name).read_bytes() == expected, ('different content', name)
    print('PASS exact production tree', len(site), 'files')


if __name__ == '__main__':
    build = production_site(shared())
    verify_site(build)
    if len(sys.argv)>1:
        compare_directory(build,Path(sys.argv[1]))
