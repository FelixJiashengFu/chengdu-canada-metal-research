"""Public pages have no dependence on private report files at runtime."""
from html import escape
from hashlib import sha256
import json
import re
from pathlib import Path
from .catalog import SITE, GUIDE, REPORT, icon, read, region_stats, csv_rows, encoded, get_atlas
from .company import ROOT as COMPANY, PHOTOS, CARDS

REPO = 'https://github.com/FelixJiashengFu/chengdu-canada-metal-research'
COMPANY_FILES = ('mark.svg','style.css','station.css','station.js','app.js','assets/materials.webp',
                 *(f'assets/{key}.png' for key in CARDS),
                 *(f'assets/station/{name}.webp' for name in PHOTOS))
PUBLIC_PATHS = frozenset({
    '.nojekyll','index.html','assets/portal.js','assets/portal.css','assets/brand.svg',
    'assets/toronto.webp','assets/profiles.webp','assets/welding.webp',
    'company/index.html',*('company/'+name for name in COMPANY_FILES),
})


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


def validate_public(out):
    if set(out)!=PUBLIC_PATHS:
        raise ValueError('Pages file list mismatch: '+str(set(out)^PUBLIC_PATHS))
    forbidden=re.compile(
        r'(?:[A-Z]:[\\/]Users[\\/]|wxid_|xwechat_files|codex-clipboard|\.rar\b|\.xlsx?\b|\.pdf\b|\.csv\b|'
        r'身份证|银行卡|开户许可|个人身份|(?:\b(?:QC|ON|NB|NS|PE|NL)-\d{3}\b)|'
        r'(?<![0-9])\d{17}[\dXx](?!\d)|research\.json|search-index|[<>]script[^>]*\bsrc="https?://)',re.I)
    for name,body in out.items():
        if name.endswith('.png'):
            if sha256(body).hexdigest()!=CARDS[Path(name).stem]:
                raise ValueError('Unapproved contact card')
            continue
        if name.endswith('.webp'):
            if body[:4]!=b'RIFF' or body[8:12]!=b'WEBP' or (body[12:16]==b'VP8X' and body[20]&0x2c):
                raise ValueError('Invalid image or unexpected metadata: '+name)
            continue
        if isinstance(body,bytes): body=body.decode('utf-8')
        # Only the two exact public procurement links (C14 and C15) use 18-digit notice IDs.
        if name=='company/index.html':
            for url in ('https://www.crccep.cn/findNotices?columnId=InquiryAnnouncement&amp;noticeId=548240645081313280',
                        'https://www.crccep.cn/findNotices?columnId=LetterOfAcceptance&amp;noticeId=552203783128485888'):
                body=body.replace(url,'public-notice')
        # CSV is a locally generated customer request, never an uploaded research file.
        if name=='company/app.js':body=body.replace("name()+'.csv'","name()+'.export'")
        if forbidden.search(body):
            raise ValueError('Unexpected reference in public page: '+name)
    return True


def public_site(out):
    data=json.loads(read(REPORT/'data/research.json'))
    stats=region_stats(data)
    args={
        'ICONS':read(SITE/'icons.svg'),'DATE':data['date'],'DISPLAY_DATE':data['date'].replace('-','.'),
        'REPO':REPO,'MAP':public_map(),'BARS':public_bars(stats,data),'REGIONS':encoded(stats),
        'RECORDS':stats['']['count'],'GROUPS':stats['']['groups'],
        'CHECKS':len(csv_rows(GUIDE/'data/checklist.csv')),
        'REFERENCES':format(len(data['sources'])+len(csv_rows(GUIDE/'data/sources.csv')),','),
    }
    def expand(match):
        key=match[1]
        return icon(key[5:].lower()) if key.startswith('ICON_') else str(args[key])
    out['index.html']=re.sub(r'@([A-Z_]+)@',expand,read(SITE/'overview.html'))
    common=read(SITE/'portal.css')
    # The public overview has no private library, report, or search dialogs.
    shared=common[:common.index('.procurement{grid-template-columns:')]+common[common.index('footer{background:'):]
    responsive=read(SITE/'responsive.css')
    out['assets/portal.css']=shared+responsive[responsive.index('@media(max-width:1190px)'):]+'\n'+read(SITE/'public.css')
    out['assets/portal.js']=read(SITE/'feature.js')+'\n'+read(SITE/'public.js')
    for name in COMPANY_FILES:
        path=COMPANY/name
        out['company/'+name]=path.read_bytes() if name.endswith(('.webp','.png')) else read(path)
    out['company/index.html']=read(COMPANY/'index.html').replace(
        '<meta name="robots" content="noindex,nofollow">','<meta property="og:title" content="成都立圣金属结构有限公司">')
    validate_public(out)
    return out
