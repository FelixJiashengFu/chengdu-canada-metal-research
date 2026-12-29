"""Bundle the offline review site. No external services are used."""
from pathlib import Path
import re,base64,json,hashlib
from html.parser import HTMLParser

root=Path(__file__).resolve().parent/'company'
works=['grid','folding','pair','retail','atrium']
def read(name):
    return (root/name).read_text('utf8')

def uri(name):
    p=root/name
    blob=p.read_bytes()
    if p.suffix=='.webp':
        assert blob[:4]==b'RIFF' and blob[8:12]==b'WEBP' and not (blob[12:16]==b'VP8X' and blob[20]&0x2c)
    if p.suffix=='.png':
        assert hashlib.sha256(blob).hexdigest() in ('d334141c896daa905422f3d81225c89bf899753dbb8ef0a281a7e1340a73162f','6dfe3c69d6d293a9c82d8e290364a2b3388114a5802c795f4a618a3bb6a561f3')
    mime={'.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}[p.suffix]
    return 'data:'+mime+';base64,'+base64.b64encode(blob).decode('ascii')

def swap(body,left,right):
    assert body.count(left)==1, left[:80]
    return body.replace(left,right)
def inventory():
    nums=tuple(n for n in range(3,47) if n not in (4,9,21))
    files={str(n):f'assets/station/detail-{n:02}.webp' for n in nums}
    files['canopy']='assets/station/canopy.webp'
    assert set(files.values())=={p.relative_to(root).as_posix() for p in (root/'assets/station').glob('*.webp')}
    dimensions=json.loads(re.search(r'images:(\{.+\}),\n',read('station.js')).group(1))
    assert set(files)==set(dimensions) and len(files)==42
    assert len(re.findall(r'^\s+\[(?:"canopy"|\d+),"[0-9 ]+","R\d+"',read('station.js'),re.M))==42
    return files

class Inspector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set();self.links=[]
    def handle_starttag(self,tag,attrs):
        data=dict(attrs)
        if 'id' in data:
            assert data['id'] not in self.ids,f"Duplicate identifier {data['id']}"
            self.ids.add(data['id'])
        for key in ('src','href'):
            if key not in data:continue
            link=data[key]
            if link.startswith('#'):self.links.append(link[1:])
            elif not link.startswith('data:'):
                assert tag=='a' and link.startswith(('https://www.gsxt.gov.cn/','https://www.crccep.cn/','http://zbcg.sdhsg.com/','http://www.cr8gc.com/','tel:+8618200475850','mailto:info@cdlishengmetal.com')),link[:40]

def check(html):
    for key in ['<script src=','<link rel="stylesheet"','turnstile','/api/inquiries','/api/admin','workers.dev','xwechat_files','codex-clipboard','docs.google.com','drive.google.com','file://','C:\\Users\\','SETUP_HASH','DATA_KEY','#setup=','/research/','search-index.js','<iframe','fetch(']:
        assert key not in html,key
    assert "connect-src 'none'" in html
    inspect=Inspector();inspect.feed(html);inspect.close()
    assert not set(inspect.links)-inspect.ids
    assert html.count('data:image/webp;base64,')==49
    assert 'data:image/jpeg;base64,' not in html
    assert 'id="sign-plaque"' in html and 'id="proof"' not in html
    assert len(re.findall(r"^  \['[a-zA-Z0-9]+','(?:rail|doors|guards|more)'",read('portfolio.js'),re.M))==17
    print('Private preview verified: 17 entries, 47 views, storefront detail,',len(inspect.ids),'unique element IDs, no submission links.')

def local():
    html=read('index.html')
    html=swap(html,'  <link rel="preload" as="image" fetchpriority="high" href="assets/station/detail-03.webp">\n','')
    for name in ['style','station','profile','works']:
        css=read(name+'.css').replace('url(assets/materials.webp)','url('+uri('assets/materials.webp')+')')
        html=swap(html,f'<link rel="stylesheet" href="{name}.css">','<style>\n'+css+'</style>')
    html=html.replace('"mark.svg"','"'+uri('mark.svg')+'"')
    html=swap(html,'"assets/works/storefront.webp"','"'+uri('assets/works/storefront.webp')+'"')
    for key in ['station','portfolio','app']:
        script=read(key+'.js')
        if key=='station':
            inventory_all={**inventory(),**{k:'assets/works/'+k+'.webp' for k in works}}
            script+='\nstationPhotos.files='+json.dumps({i:uri(n) for i,n in inventory_all.items()},separators=(',',':'))+';\n'
            script+='stationPhotos.cards='+json.dumps({i:uri('assets/'+i+'.png') for i in ('contact','contact-en')},separators=(',',':'))+';\n'
        html=swap(html,f'<script src="{key}.js" defer></script>',f'<script>\n{script}\n</script>')
    check(html)
    return html


if __name__=='__main__':
    (root.parent/'preview.html').write_text(local(),encoding='utf-8',newline='\n')
