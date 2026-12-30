"""Offline checks for privacy boundaries, map totals, bundled links and consistency."""
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlsplit

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build import private_site,shared
from tools.catalog import GUIDE,REPORT,SITE,csv_rows,read
from tools.overview import public_site,validate_public
from tools.company import CITED,PHOTOS
from tools import america,domestic,kaiti

class Document(HTMLParser):
    def __init__(self,text):
        super().__init__()
        self.ids=Counter()
        self.links=[]
        self.downloads=[]
        self.icons=set()
        self.external=set()
        self.feed(text)
        self.close()

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a: self.ids[a['id']]+=1
        if tag=='use': self.icons.add(a['href'][1:])
        if 'download' in a and 'href' in a: self.downloads.append(a['href'])
        for key in ('href','src'):
            url=a.get(key)
            if not url or url.startswith('data:'):continue
            if url.startswith(('https://','http://')):
                assert tag=='a', ('non-local resource',url)
                self.external.add(urlsplit(url).hostname)
            elif url.startswith(('tel:', 'mailto:')):
                assert url in ('tel:+8618200475850','mailto:info@cdlishengmetal.com'),url
            else: self.links.append(url)


def context_hosts():
    return {urlsplit(part.split('|')[0]).hostname for row in domestic.rows('context.csv')
            for part in row['sources'].split(' ;; ')}


def america_hosts():
    # The duty bench writes its rate lookups with a script, so they are not links in the page itself.
    lookups={urlsplit(row['url']).hostname for row in america.rows('duties')}
    return {urlsplit(url).hostname for url in america.urls()}-lookups


def check_america(public,members):
    # Rebuild the figures people quote straight from the tables, without the compiler's helpers.
    rows=lambda name:csv_rows(america.FOLDER/f'data/{name}.csv')
    html=public['index.html']
    data=json.loads(re.search(r'id="us-data">([^<]+)',html)[1])
    assert set(data)=={'duties','remedies','spend','imports','goods','rules','states'}
    duties=[round(sum(item['parts']),2) for item in data['duties']]
    assert len(duties)==len(rows('duties'))==12 and duties==sorted(duties)
    by={item['key']:round(sum(item['parts']),2) for item in data['duties']}
    assert by['window']==63.2 and by['curtain']==80.7
    assert all(item['remedy'] in ('none','finished') or item['remedy'] in data['remedies'] for item in data['duties'])
    months=rows('imports-monthly')
    share=100*sum(int(r['china']) for r in months)/sum(int(r['world']) for r in months)
    total=int(rows('construction')[0]['ytd_2026'])
    for text in (f'{share:.1f}%',f'{total/1e6:.2f}','63.2%','80.7%'):
        assert text in html and text in members['index.html'],text
    for row in rows('imports-2024'):
        assert float(row['world'])>=sum(float(row[k]) for k in ('china','canada','mexico')),row
    # Both languages are present in every cell, and no Chinese text is left in the English one.
    for name in ('context','remedies','dates','duties','states','companies','comparison','construction','imports-2024'):
        for row in rows(name):
            for key in [k for k in row if k.endswith('_en')]:
                assert bool(row[key[:-3]])==bool(row[key]) and not re.search('[\u4e00-\u9fff]',row[key]),(name,key,row)
    # Company names belong to the offline package. The public page shows how many there are.
    names=[row['name'] for row in rows('companies')]
    page=''.join(v for k,v in public.items() if k.endswith(('.html','.js')) and not k.startswith('company/'))
    assert len(names)==21 and not [n for n in names if re.search(r'\b'+re.escape(n)+r'\b',page)]
    assert all(n.replace('&','&amp;') in members['index.html'] for n in names)
    # Every view can be reached from the two navigation rows.
    for package in (public,members):
        page=package['index.html']
        for view in re.findall(r'<div class="view" id="[^"]+"(.*?)(?=<div class="view" id=|<nav id="pager")',page,re.S):
            assert 'data-group="home"' in view or any(f'href="#{key}"' in page for key in re.findall(r'<section[^>]* id="([^"]+)"',view)),view[:200]
    print('OK',len(duties),'US duty items and',len(names),'US companies kept to the offline package')


def check_domestic(package):
    lists={lang:json.loads(package[name].split('=',1)[1].rstrip(';\n')) for lang,name in domestic.FILES.items()}
    projects=lists['zh']
    plain=set(domestic.PAIRS.values())
    for zh,en in zip(lists['zh'],lists['en'],strict=True):
        assert set(zh)==set(en) and all(zh[k]==en[k] for k in set(zh)-plain),zh['id']
        for key in plain & set(zh):
            assert zh[key] and en[key] and not re.search('[\u4e00-\u9fff]',en[key]),(zh['id'],key)
    info=json.loads(re.search(r'id="china-data">([^<]+)',package['index.html'])[1])
    assert info['size']==len(projects)==domestic.total()
    names=[re.sub(r'\W','',p['n']) for p in projects]
    assert len(set(names))==len(names),Counter(names).most_common(3)
    # Recount from the shipped list, independently of the compiler's own totals.
    for family in (*info['families'],'all'):
        chosen=[p for p in projects if family=='all' or family in p['f']]
        assert info['counts'][family]=={**{o:sum(p['o']==o for p in chosen) for o in info['owners']},'all':len(chosen)}
    assert {p['a'] for p in projects}==set(info['areas'])
    assert {code for p in projects for code in p['p']}<=set(info['products'])
    for p in projects:
        assert all(url.startswith(('http://','https://')) and title and publisher and access in ('page','snippet')
                   for url,title,publisher,_,access in p['u']),p['id']
        assert p['s']!='open' or p['d']>=domestic.AS_OF,p['id']
        assert set(p.get('l',[]))<=set(p['p']),p['id']
    soon=[p['d'] for p in info['soon']]
    assert soon==sorted(soon)
    return projects


def check_links(package,is_private):
    docs={key:Document(value) for key,value in package.items() if key.endswith('.html')}
    for path,doc in docs.items():
        duplicates=[key for key,v in doc.ids.items() if v!=1]
        assert not duplicates,(path,'duplicate IDs',duplicates)
        assert doc.icons<=set(doc.ids),(path,'icons',doc.icons-set(doc.ids))
        if not is_private:assert not doc.downloads
        for link in doc.links:
            url=urlsplit(urljoin('https://local.test/project/'+path,link))
            assert url.path.startswith('/project/')
            name=url.path[9:]
            if name.endswith('/'):name+='index.html'
            assert name in package,(path,link,'missing file',name)
            anchor=url.fragment.split('?')[0]
            # app.js opens the product catalogue at #catalogue; there is no element with that ID.
            if anchor and anchor not in ('mix','catalogue') and not re.fullmatch(r'(ON|QC|PE|NB|NS|NL)-\d{3}',anchor):
                assert anchor in docs[name].ids,(path,name,anchor,'unknown anchor')
    for path,css in [(k,v) for k,v in package.items() if k.endswith('.css')]:
        for ref in re.findall(r'url\(([^)]+)\)',css):
            assert (Path(path).parent / ref.strip('"\'').split('?')[0]).as_posix() in package,(path,ref)
    if is_private:
        assert len(docs['index.html'].downloads)==26
        objects=json.loads(package['assets/search-index.js'].split('=',1)[1].rstrip(';\n'))
        kinds=Counter(obj[0] for obj in objects if obj[-1]!='tasks')
        assert kinds['国内项目']==domestic.total() and kinds['企业']==400 and kinds['检查项']==208 and kinds['来源']==1636,kinds
        companies={r['id'] for r in json.loads(read(REPORT/'data/research.json'))['rows']}
        for kind,_,_,link,*_ in objects:
            dest=urlsplit(link)
            assert dest.path in docs
            token=dest.fragment.split('?')[0]
            assert not token or token in docs[dest.path].ids or token in companies,(kind,link)
    else:
        assert set(docs)=={'index.html','market-brief.html','market-brief-en.html','company/index.html'}
        assert docs['index.html'].external=={'github.com','www.naturalearthdata.com','www.statcan.gc.ca',
                                             'www150.statcan.gc.ca','www23.statcan.gc.ca','open.canada.ca'} | context_hosts() | america_hosts()
        assert docs['company/index.html'].external=={'www.gsxt.gov.cn','www.crccep.cn','zbcg.sdhsg.com','www.cr8gc.com','beijing.tianditu.gov.cn','wa.me','u.wechat.com'}
    print('Verified',len(docs),'pages and',sum(len(d.links) for d in docs.values()),'internal references')


def check_aggregates(package):
    stats=json.loads(re.search(r'id="regional-data" type="application/json">([^<]+)|type="application/json" id="regional-data">([^<]+)',package['index.html']).group(1) or
                     re.search(r'type="application/json" id="regional-data">([^<]+)',package['index.html'])[1])
    assert set(stats)=={'','G','P','W','T'}
    totals=stats['']
    assert totals['count']==400 and totals['groups']==357
    assert totals['provinces']==dict(ON=189,QC=125,NS=30,NB=27,PE=11,NL=18)
    for key,stat in stats.items():
        assert set(stat)=={'count','groups','provinces'}
        assert sum(stat['provinces'].values())==stat['count']
        assert all(type(n) is int and n>=0 for n in stat['provinces'].values())
    for p,count in totals['provinces'].items():
        assert sum(stats[k]['provinces'][p] for k in 'GPWT')==count


def check_reference_copy(public):
    # Links written into scripts are invisible to the HTML parser, so compare them with the reviewed lists.
    urls=lambda text:set(re.findall(r"https?://[^'\s]+",text))
    company=urls(public['company/notes.js'])
    assert company==set(CITED),company^set(CITED)
    known={row['链接'] for row in csv_rows(GUIDE/'data/sources.csv')}
    portal=urls(read(SITE/'explore-data.js'))
    known|=set(america.urls())|{'https://hts.usitc.gov/','https://www.cbsa-asfc.gc.ca/sima-lmsi/mif-mev/'}
    assert portal<=known,portal-known
    # The public page carries totals only.
    facts=json.loads(re.search(r'id="insight-data">([^<]+)',public['index.html'])[1])
    assert set(facts)=={'names','sectors','matrix','places','checks','chapters','sources'}
    assert sum(facts['checks'])==208 and len(facts['chapters'])==17 and sum(facts['sources'])==1636
    rows=json.loads(read(REPORT/'data/research.json'))['rows']
    page=''.join(public[name] for name in ('index.html','assets/portal.js','market-brief.html','market-brief-en.html'))
    named={r['co'] for r in rows if len(r['co'])>5 and r['co'] in page}
    assert not named,named
    for tag,provinces in facts['matrix'].items():
        for p,(same,part) in provinces.items():
            assert same==sum(r['p']==p and r['matrix'][tag]==2 for r in rows)
            assert part==sum(r['p']==p and r['matrix'][tag]==1 for r in rows)
    print('OK',len(company)+len(portal),'cited links, provincial product totals, no company names on the public page')


def check_kaiti(public,members):
    """Every Chinese character has its place in one of the font files, and in one only."""
    listed=kaiti.characters()
    held=''.join(''.join(set(part)-set(kaiti.MARKS)) for part in listed.values())
    assert len(held)==len(set(held)) and set(kaiti.MARKS)<=set(listed['home'])
    for site,names in [(public,kaiti.ONLINE),(members,kaiti.OFFLINE)]:
        for name,body in site.items():
            # The company pages keep their own type.
            if name.endswith(('.html','.js')) and not name.startswith('company/'):
                new=kaiti.missing(body if isinstance(body,str) else body.decode('utf-8'),names)
                assert not new,('Run tools/make_kaiti.py for',name,''.join(sorted(new)))
        for name in names:
            assert site[kaiti.path(name)]
    assert len(public[kaiti.path('home')])<70000


def main():
    public=public_site(shared())
    members=private_site()
    check_kaiti(public,members)
    check_links(public,False)
    check_links(members,True)
    check_aggregates(public)
    check_reference_copy(public)
    assert check_domestic(public)==check_domestic(members)
    check_america(public,members)
    check_aggregates(members)
    assert 'company/submit.js' in public and 'company/submit.css' in public
    assert 'id="consent" required type="checkbox"' in public['company/index.html']
    assert 'id="send-inquiry"' in public['company/index.html']
    assert '/api/inquiries' in public['company/submit.js']
    assert not any('/submit.' in name or name.startswith('orders/') for name in members)
    for token in ('/api/inquiries','/api/admin/','id="send-inquiry"','challenges.cloudflare.com'):
        assert token not in members['company/index.html'],token
    assert len(PHOTOS)==55
    assert all('company/'+file in public for file in PHOTOS.values())
    assert 'company/assets/works/storefront.webp' in public
    assert 'id="copy-final"' in public['company/index.html']
    assert 'id="wechat-route"' in public['company/index.html']
    assert not (set(public) & {'library','research','guide','assets/search-index.js'})
    for key,payload in [('company/assets/china-gs2016-2923.jpg',b'altered map'),
                        ('library/study-report.pdf',b'test'),('assets/search-index.js','test'),
                        ('orders/admin/index.html','test'),('company/submit.js','SCT123TA-demo'),
                        ('company/index.html','#setup=demo'),('company/submit.js','/api/admin/status'),
                        ('company/submit.js','TURNSTILE_SECRET'),('orders/schema.sql','test'),
                        ('company/draft.json','test'),('company/index.html','<a href="private.xlsx">File</a>'),
                        ('assets/portal.js','const raw = "profiles.csv"'),
                        (domestic.FILES['zh'],'13900000000'),(domestic.FILES['en'],'name@example.com'),
                        ('index.html','ON-001'),('index.html','US-01'),('index.html','123456789012345678')]:
        check={**public,key:payload}
        try:validate_public(check)
        except ValueError:continue
        raise AssertionError('Publication guard failed at '+key)
    print('OK inventory, isolation, public data shape, province totals and member search targets')


if __name__=='__main__':main()
