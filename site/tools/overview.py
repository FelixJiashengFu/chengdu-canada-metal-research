"""Public pages have no dependence on private report files at runtime."""
from html import escape
from hashlib import sha256
import json
import re
from .markets import assets, market_sections
from .brief import brief
from .chapters import ROUTES
from . import america, domestic, kaiti
from pathlib import Path
from .catalog import SITE, GUIDE, REPORT, icon, read, region_stats, csv_rows, encoded, get_atlas, insights, sections
from .company import ROOT as COMPANY, PHOTOS, PREVIEWS, CARDS, SHEETS, SCRIPTS, STOREFRONT, CHINA_MAP, MAP_DIGEST, LEGACY_PHOTOS, without_references

REPO = 'https://github.com/FelixJiashengFu/chengdu-canada-metal-research'
COMPANY_FILES = ('mark.svg',*(name+'.css' for name in SHEETS),'station.js',*(name+'.js' for name in SCRIPTS),'submit.js','submit.css','assets/materials.webp',
                 *(f'assets/{key}.png' for key in CARDS),
                 *PHOTOS.values(),*PREVIEWS,STOREFRONT,CHINA_MAP,
                 # Preserve old photo links already shared with customers.
                 *(f'assets/station/{name}.webp' for name in LEGACY_PHOTOS if name!='canopy'))
PUBLIC_PATHS = frozenset({
    '.nojekyll','index.html','market-brief.html','market-brief-en.html','assets/portal.js','assets/portal.css','assets/brand.svg',
    'assets/toronto.webp','assets/profiles.webp','assets/welding.webp',
    'assets/toronto-small.avif','assets/toronto-wide.avif', 'assets/station.webp',
    'assets/america.webp','assets/america-small.avif','assets/america-wide.avif', 'assets/china.webp','assets/china.avif',
    'assets/station-card.avif','assets/toronto-card.avif','assets/america-card.avif', *domestic.FILES.values(),
    *map(kaiti.path, kaiti.ONLINE), 'company/index.html',*('company/'+name for name in COMPANY_FILES),
})


RESEARCH_PAGES = ('index.html', 'research.html', 'en/research.html')


def public_map():
    raw=get_atlas(read(REPORT/'index.html'))
    svg=re.sub(r'href="research/index.html#directory\?province=[A-Z]+"',
               'href="#mix" role="button" aria-expanded="false"',raw)
    svg=svg.replace('aria-label="加拿大东部各省分布，可按省查看公司"',
                    'aria-label="加拿大东部六省档案分布" data-label="Profile counts in six eastern Canadian provinces"')
    if 'research/' in svg or '<script' in svg or svg.count('<a ')!=6:
        raise ValueError('Unexpected map links or missing regions')
    return svg


def public_bars(stats, data):
    counts=stats['']['provinces']
    highest=max(counts.values())
    return ''.join(
        f'<button type="button" class="region-link" data-prov="{p}" '
        f'data-english="{escape(data["regions"][p])}" aria-expanded="false" '
        f'style="--width:{100*n/highest:.2f}%;--shade:#275c82">'
        f'<small>{p}</small><strong>{escape(data["prov"][p])}</strong>'
        f'<span class="track"><i></i></span><b>{n}</b>{icon("next")}</button>'
        for p,n in sorted(counts.items(),key=lambda e:-e[1]))


def validate_public(out, *, production=False):
    expected = PUBLIC_PATHS
    if production:
        from .production import PRODUCTION_PATHS
        expected = PRODUCTION_PATHS
    if set(out)!=expected:
        raise ValueError('Pages file list mismatch: '+str(set(out)^expected))
    forbidden=re.compile(
        r'(?:[A-Z]:[\\/]Users[\\/]|wxid_|xwechat_files|codex-clipboard|\.rar\b|\.xlsx?\b|\.pdf\b|\.csv\b|'
        r'SCT\d{1,16}TA-|TURNSTILE_SECRET|DATA_KEY|SETUP_HASH|RATE_KEY|#setup=|/api/admin/|'
        r'身份证|银行卡|开户许可|个人身份|内部审阅|内部预览|原片对照|不合格|esa_er_token|invite\.dpapi|inspection-original|(?:\b(?:QC|ON|NB|NS|PE|NL)-\d{3}\b)|\bUS-\d{2}\b|'
        r'(?<![0-9])\d{17}[\dXx](?!\d)|research\.json|search-index|[<>]script[^>]*\bsrc="https?://)',re.I)
    company_pages = {'company/index.html'}
    if production:
        company_pages.update({'index.html','en/index.html',*(url[1:]+'index.html' for url in ROUTES)})
    for name,body in out.items():
        if name == 'company/'+CHINA_MAP:
            if not isinstance(body,bytes) or sha256(body).hexdigest()!=MAP_DIGEST:
                raise ValueError('Unapproved map image')
            continue
        if name.endswith('.png'):
            if sha256(body).hexdigest()!=CARDS[Path(name).stem]:
                raise ValueError('Unapproved contact card')
            continue
        if name.endswith('.webp'):
            if body[:4]!=b'RIFF' or body[8:12]!=b'WEBP' or (body[12:16]==b'VP8X' and body[20]&0x2c):
                raise ValueError('Invalid image or unexpected metadata: '+name)
            continue
        if name.endswith('.avif'):
            if body[4:12]!=b'ftypavif' or b'Exif' in body or b'http://ns.adobe.com/xap/' in body:
                raise ValueError('Invalid AVIF or unexpected metadata: '+name)
            continue
        if name.endswith('.woff2'):
            if body[:4]!=b'wOF2':
                raise ValueError('Invalid font: '+name)
            continue
        if isinstance(body,bytes): body=body.decode('utf-8')
        # Only the two exact public procurement links (C14 and C15) use 18-digit notice IDs.
        if name in company_pages:
            for url in ('https://www.crccep.cn/findNotices?columnId=InquiryAnnouncement&amp;noticeId=548240645081313280',
                        'https://www.crccep.cn/findNotices?columnId=LetterOfAcceptance&amp;noticeId=552203783128485888'):
                body=body.replace(url,'public-notice')
        # CSV is a locally generated customer request, never an uploaded research file.
        if name in ('company/inquiry.js','company/website.js'):
            body=re.sub(r"name\(\)\s*\+\s*'\.csv'", "name()+'.export'", body)
        if name=='assets/portal.js':
            # Only the local export filename may mention CSV. Never publish a raw CSV asset.
            body=body.replace("a.download = name + '.csv';", "a.download = name + '.export';")
        if name in ('company/notes.js','company/website.js'):body=without_references(body)
        if name in domestic.FILES.values():
            # Reviewed notice links may end in .pdf or carry long record numbers. Check everything else.
            body=domestic.without_sources(body)
            if re.search(r'(?<!\d)1[3-9]\d{9}(?!\d)|[\w.+-]+@[\w-]+\.',body):
                raise ValueError('Contact details do not belong in the project list')
        if name in RESEARCH_PAGES:body=america.without_sources(domestic.without_context(body))
        if forbidden.search(body):
            raise ValueError('Unexpected reference in public page: '+name)
    return True


def public_site(out):
    data=json.loads(read(REPORT/'data/research.json'))
    stats=region_stats(data)
    checks=csv_rows(GUIDE/'data/checklist.csv')
    china, lists = domestic.sections(REPO)
    out.update(lists)
    args={
        **sections(), **market_sections(data), 'CHINA':china, **america.sections(),
        'CHINA_COUNT':domestic.total(),
        'INSIGHTS':encoded(insights(data,checks,sorted((GUIDE/'chapters').glob('*.md')))),
        'ICONS':read(SITE/'icons.svg'),'DATE':data['date'],'DISPLAY_DATE':data['date'].replace('-','.'),
        'REPO':REPO,'MAP':public_map(),'BARS':public_bars(stats,data),'REGIONS':encoded(stats),
        'RECORDS':stats['']['count'],'GROUPS':stats['']['groups'],
        'CHECKS':len(checks),
        'REFERENCES':format(len(data['sources'])+len(csv_rows(GUIDE/'data/sources.csv')),','),
    }
    def expand(match):
        key=match[1]
        return icon(key[5:].lower()) if key.startswith('ICON_') else str(args[key])
    out['index.html']=re.sub(r'@([A-Z_]+)@',expand,read(SITE/'overview.html'))
    out['market-brief.html']=brief(edition='public')
    out['market-brief-en.html']=brief(True, edition='public')
    common=read(SITE/'portal.css')
    # The public overview has no private library, report, or search dialogs.
    shared=common[:common.index('.procurement{grid-template-columns:')]+common[common.index('footer{background:'):]
    responsive=read(SITE/'responsive.css')
    out.update(kaiti.files())
    out['assets/portal.css']=kaiti.css()+shared+responsive[responsive.index('@media(max-width:1190px)'):]+'\n'+read(SITE/'public.css')+'\n'+read(SITE/'explore.css')
    out['assets/portal.js']='\n'.join(read(SITE/name) for name in ('views.js','feature.js','public.js','explore-data.js','explore.js'))
    for ext in ('css', 'js'):
        out['assets/portal.'+ext] += assets(ext, public=True) + domestic.assets(ext) + america.assets(ext)
    out['assets/portal.css'] += '\n'+read(SITE/'views.css')
    for name in COMPANY_FILES:
        path=COMPANY/name
        out['company/'+name]=path.read_bytes() if name.endswith(('.webp','.png','.jpg','.avif')) else read(path)
    out['company/index.html']=online_company()
    validate_public(out)
    return out


def online_company():
    html=read(COMPANY/'index.html')
    replacements={
        '<meta name="robots" content="noindex,nofollow">':'<meta property="og:title" content="成都立圣金属结构有限公司">',
        "script-src 'self' 'unsafe-inline';":"script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com;",
        "connect-src 'none'":"connect-src 'self' https://lisheng-rfq.molastria.workers.dev https://challenges.cloudflare.com",
        '<link rel="stylesheet" href="works.css">':'<link rel="stylesheet" href="works.css">\n  <link rel="stylesheet" href="submit.css">',
        '<!-- ONLINE_INTRO -->':'<p class="live-intro" data-en="Review your list, then add contact details. Nothing is sent until you confirm. You can also copy your list to WeChat.">核对清单后再填写联系方式，确认提交前不会发送。也可复制清单发微信。</p>',
        '<!-- ONLINE_BUTTON -->':'<button id="continue-submit" type="button" class="primary" aria-haspopup="dialog" disabled><span data-en="Next · Contact details">下一步 · 提交询价</span><svg class="ic" aria-hidden="true"><use href="#arrow"/></svg></button>',
        '<!-- ONLINE_CONFIRM -->':read(COMPANY/'submit.html'),
        '<!-- ONLINE_QUICK -->':read(COMPANY/'quick.html'),
        'id="contact-card"':f'id="contact-card" data-version="{CARDS["contact"][:8]}{CARDS["contact-en"][:8]}"',
        '<!-- ONLINE_SCRIPT -->':'<script src="submit.js" defer></script>',
    }
    for token,value in replacements.items():
        if html.count(token)!=1:
            raise ValueError('Company page template changed at '+token)
        html=html.replace(token,value)
    def version(m):
        digest=sha256((COMPANY/m[2]).read_bytes().replace(b'\r\n',b'\n')).hexdigest()[:10]
        return f'{m[1]}="{m[2]}?v={digest}"'
    return re.sub(r'(src|href)="([a-z]+\.(?:js|css))"',version,html)
