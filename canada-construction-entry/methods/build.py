"""Build the offline index from local source material. Python 3.10+, standard library."""
import csv
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
def read(name):
    return (HERE/name).read_text('utf-8-sig')
def dataset(name):
    with (ROOT/'data'/name).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))
def icon(k):
    return f'<svg class="glyph {k}" aria-hidden="true"><use href="#ico-{k}"/></svg>'
def texts(s):
    return escape(s,quote=False)

titles=['进入方式和判断','全程步骤与时间','公司注册与跨省','股权、开户和治理','中国出资与派出','招投标与采购','合同与担保','实际雇主与 LMIA','工签与入境','焊工经验如何认定','各省考试与费用','安全、保险与施工','税务与跨境支付','报价与盈亏线','周转资金与压力','付款与留置权','收尾及待确认事项']
blocks={1:'立项与公司',6:'采购与签约',8:'人员与现场',13:'财务与收款'}
groups={'C':'公司设立与治理','Z':'中国投资与派出','P':'招投标、合同与采购','M':'雇主、LMIA 与工签','D':'工资及劳动力统计','W':'焊工资格和工艺','R':'工程款、工伤及安全','T':'加拿大税务及工资'}
checks=[list(r.values()) for r in dataset('checklist.csv')]
sources={r['编号']:r for r in dataset('sources.csv')}
cases=dataset('scenarios.csv')
limited=set('C28 C34 C51 M14 M15 R10 P21 P25 P30 R04 R31 R34 R38 T30 T33 Z28 Z30'.split())
refs={k:set() for k in sources}
def cite(k,i):
    refs[k].add(i)
    return f'<a href="#ref-{k}" class="ref" data-ref="{k}" title="{escape(sources[k]["资料及用途"])}">{k}</a>'
def md(text,i):
    s=re.sub(r'\*\*(.+?)\*\*',r'<strong>\1</strong>',texts(text))
    return re.sub(r'\[([A-Z]\d\d)\]',lambda m:cite(m[1],i),s)
def render_body(doc,i):
    html=[]
    sub=0
    table_number=0
    lines=doc.strip().splitlines()
    j=0
    while j<len(lines):
        raw=lines[j].strip()
        j+=1
        if not raw or re.match(r'^\[[A-Z]\d\d\]: ',raw): continue
        body=md(raw,i)
        if raw.startswith('## '):
            sub+=1
            html.append(f'<h3 id="c{i}-s{sub}">{body[3:]}</h3>')
        elif raw.startswith('> '):
            html.append(f'<aside class="note">{body[5:]}</aside>')
        elif raw.startswith('|'):
            rows=[raw]
            while j<len(lines) and lines[j].startswith('|'):
                rows.append(lines[j])
                j+=1
            heads=rows[0][1:-1].split('|')
            aligned=[d.endswith(':') for d in rows[1][1:-1].split('|')]
            count=len(heads)
            cls='numeric' if any(aligned) else 'general'
            ths=''.join(f'<th scope="col">{md(h,i)}</th>' for h in heads)
            tr=[]
            for row in rows[2:]:
                cells=[]
                for idx,t in enumerate(row[1:-1].split('|')):
                    tag='td' if idx else 'th scope="row"'
                    cells.append(f'<{tag}>{md(t,i)}</{tag[:2]}>')
                tr.append('<tr>'+''.join(cells)+'</tr>')
            table_number+=1
            html.append(f'<div class="tablewrap" role="region" aria-label="表 {i}-{table_number} · {escape(heads[0])}，可横向滚动" tabindex="0"><table class="{cls} cols{count}"><thead><tr>{ths}</tr></thead><tbody>{"".join(tr)}</tbody></table></div>')
        elif re.match(r'^(\d+\. |- )',raw):
            typ='ul' if raw.startswith('- ') else 'ol'
            pat=r'^- ' if typ=='ul' else r'^\d+\. '
            li=['<li>'+re.sub(pat,'',body)+'</li>']
            while j<len(lines) and re.match(pat,lines[j]):
                li.append('<li>'+re.sub(pat,'',md(lines[j],i))+'</li>')
                j+=1
            html.append(f'<{typ}>'+''.join(li)+f'</{typ}>')
        else: html.append(f'<p>{body}</p>')
    return '\n'.join(html)

def render_tasks(i,name,rows):
    result=[f'<section class="task-set" id="tasks-{i}"><h2><span>{i}</span>{texts(name)}<a class="minor" href="#c{i}">回看正文</a></h2>']
    for code,title,owner,timing,material,proof,ids in rows:
        citations=' '.join(cite(s,i) for s in ids.split())
        result.append(f'''<article class="task" id="t{code}" data-step="{i}" data-flag="new">
<div class="task-name"><label><input type="checkbox" class="tick"><span class="tasknum">{code}</span><strong>{texts(title)}</strong></label>
<select class="state js" aria-label="{code} 核查状态"><option value="new">待核实</option><option value="doing">办理中</option><option value="block">暂停</option><option value="done">已完成</option><option value="na">不适用</option></select><span class="printstate">□ 待核实</span></div>
<dl><dt>责任与受理</dt><dd>{texts(owner)}</dd><dt>时间与费用</dt><dd>{texts(timing)}</dd><dt>行动与材料</dt><dd>{texts(material)}</dd><dt>放行条件</dt><dd>{texts(proof)}</dd><dt>查阅依据</dt><dd>{citations}</dd></dl>
<label class="evidence js"><span>核查记录</span><input class="memo" maxlength="240" aria-label="{code} 证据或不适用理由" placeholder="填内部凭证代号、负责人、日期或不适用原因，不填个人资料"></label><p class="printmemo"></p></article>''')
    return '\n'.join(result)+'\n</section>'

def render_ref(k):
    r=sources[k]
    address=escape(r['链接'])
    title=texts(r['资料及用途'])
    domain=escape(urlsplit(r['链接']).hostname.removeprefix('www.'))
    back=''.join(f'<a class="back-ref" href="#c{i}">§ {i}</a>' for i in sorted(refs[k]))
    warning='<span class="limited">直连待复核</span>' if k in limited else ''
    return f'''<li class="source" id="ref-{k}"><span class="code">{k}</span><div><a href="{address}" class="external" target="_blank" rel="noreferrer noopener">{title} ↗</a>
<div class="srcline"><span>{domain}</span><span>{texts(r["文件时间或查阅日"])}</span>{warning}{back}</div><span class="paper-url">{address}</span></div></li>'''

def build():
    parts={k.upper():icon(k) for k in ['menu','brand','find','print','next','close','up']}
    parts.update(DRAWING=read('bridge.svg'),NREF=str(len(sources)),FINANCE=read('finance.html'))
    nav=[];chapterlist=[];checklist=[];opts=[];printed=[]
    for n,path in enumerate(sorted((ROOT/'chapters').glob('*.md')),1):
        i=f'{n:02}'
        assert path.name.startswith(i+'-')
        label=titles[n-1]
        title,doc=path.read_text('utf-8-sig').strip().split('\n',1)
        title=title.removeprefix('# ')
        rows=[row for row in checks if row[0].startswith(i+'-')]
        if n in blocks:nav.append(f'<div class="sectiontitle">{blocks[n]}</div>')
        nav.append(f'<a href="#c{i}"><span>{i}</span>{label}</a>')
        printed.append(f'<a href="#c{i}"><span>{i}</span> {texts(title)}</a>')
        opts.append(f'<option value="{i}">{i}　{label}</option>')
        body=render_body(doc,i)
        chapterlist.append(f'''<article id="c{i}" class="chapter">
<div class="chapter-top"><span>第 {i} 章</span><a class="goto" href="#tasks-{i}">本章 {len(rows)} 项检查 {icon('next')}</a></div>
<h2>{texts(title)}</h2>
{body}
<a class="endlink" href="#tasks-{i}">逐项核对第 {i} 章的 {len(rows)} 项手续 {icon('next')}</a></article>''')
        checklist.append(render_tasks(i,label,rows))
    sourcegroups=[];groupopts=[]
    for k,label in groups.items():
        ids=sorted(v for v in sources if v.startswith(k))
        groupopts.append(f'<option value="{k}">{label}</option>')
        sourcegroups.append(f'<section class="srcgroup" data-group="{k}"><h2>{label}<small>{len(ids)}</small></h2><ul>'+''.join(render_ref(v) for v in ids)+'</ul></section>')
    cases_text=json.dumps(cases,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    templates={p.stem:p.read_text('utf-8-sig') for p in (ROOT/'templates').glob('*.csv')}
    blank_text=json.dumps(templates,ensure_ascii=False,sort_keys=True).replace('<','\\u003c')
    app=read('ui.js').replace('@BLANKS@',blank_text)+'\n'+read('finance.js').replace('@PRESETS@',cases_text)
    parts.update(STYLE='\n'.join(read(name+'.css') for name in ('design','controls','media')),APP=app,TOC='\n'.join(nav),PAPERINDEX='\n'.join(printed),CHAPTERS='\n'.join(chapterlist),STEP_OPTIONS=''.join(opts),TASKS='\n'.join(checklist),GROUP_OPTIONS=''.join(groupopts),SOURCES='\n'.join(sourcegroups))
    output=re.sub(r'@([A-Z_]+)@',lambda m:parts[m[1]],read('page.html'))
    assert not re.search(r'@[A-Z_]+@',output)
    assert len(re.findall(r'class="task"',output))==len(checks)
    with (ROOT/'index.html').open('w',encoding='utf8',newline='\n') as h:
        h.write(output)
    print('HTML',len(output.encode()),'bytes;',len(checks),'checks;',len(sources),'source IDs')
if __name__=='__main__':
    build()
