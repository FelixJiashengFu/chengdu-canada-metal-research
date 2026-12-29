"""Offline release gate for the exact web root that is published to Pages."""
from collections import Counter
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
from tools.overview import validate_public
from tools.production import BAIDU_FILE, BAIDU_ID, HOST, ORIGIN, PATHS, production_site


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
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
            assert a.get('src', '').startswith('/company/'), a

    def select(self, tag, **attrs):
        return [a for name, a in self.tags
                if name == tag and all(a.get(k) == v for k, v in attrs.items())]


def verify_site(site):
    assert site['CNAME'].decode().strip() == HOST
    assert re.fullmatch(b'[0-9a-f]{32}', site[BAIDU_FILE])
    assert site['company/index.html'] == site['index.html']
    assert 'http-equiv="refresh"' not in site['index.html']
    assert 'Sitemap: '+ORIGIN+'/sitemap.xml' in site['robots.txt']
    assert ORIGIN in (SITE.parent/'orders/cloudflare.config.ts').read_text(encoding='utf8')
    urls = [entry.text for entry in ElementTree.fromstring(site['sitemap.xml']).findall('.//{*}loc')]
    assert sorted(urls) == sorted(ORIGIN+path for path in PATHS)
    assert len(set(urls)) == len(urls)
    pages = {}
    titles = set()
    catalogue = {item['id'] for item in products()}
    printed = {True:Counter(), False:Counter()}
    for route in [*PATHS, '/company/', '/404.html']:
        filename = route[1:] + ('index.html' if route.endswith('/') else '')
        html = site[filename]
        page = pages[filename] = Page(html)
        assert set(page.refs) <= page.ids, (route, set(page.refs)-page.ids)
        assert len(page.select('main')) == len(page.select('h1')) == 1, route
        if route not in PATHS:
            continue
        en = route.startswith('/en/')
        assert page.select('html', lang='en' if en else 'zh-Hans'), route
        assert page.select('link', rel='canonical', href=ORIGIN+route), route
        assert len(page.select('link', rel='alternate')) == 3
        assert page.select('meta', name='baidu-site-verification', content=BAIDU_ID)
        assert page.select('meta', name='description')[0]['content']
        assert 'noindex' not in html
        title = re.search(r'<title>([^<]+)</title>',html)[1]
        assert title not in titles
        titles.add(title)
        data = json.loads(re.search(r'<script type="application/ld\+json">([^<]+)</script>',html)[1])
        assert data['@graph'][1]['url'] == ORIGIN + route
        assert data['@graph'][0]['@type'] == 'Organization'
        assert {x['telephone'] for x in data['@graph'][0]['contactPoint']} == {
            a[4:] for a in page.links if a.startswith('tel:')}
        if '/products/' in route:
            printed[en].update(a['id'] for a in page.select('article'))
            assert len(page.select('a', **{'class':'guide-compare'})) == 1
        else:
            assert len(page.select('a', **{'data-guide':'railings'})) == 1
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
