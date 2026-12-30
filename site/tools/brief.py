"""A bilingual, print-ready six-page brief. Values use the same snapshot as the charts."""
from html import escape
import json
from urllib.parse import urlencode
from . import kaiti
from .catalog import SITE, REPORT, read
from .compact import stylesheet
from .markets import official_data, PROVINCES, LINKS

ORIGIN = "https://www.cdlishengmetal.com"
REPO = "https://github.com/FelixJiashengFu/chengdu-canada-metal-research"
STUDY = REPO + "/tree/main/research/lisheng-eastern-canada-20261227"
METHOD = REPO + "/tree/main/research/eastern-markets-20261229"
NAICS_SHORT = ["Metal windows and doors", "Glazing contractors", "Other architectural metal", "Structural steel and precast",
               "Fabrication of purchased glass", "Aluminium processing", "Prefab metal buildings", "Other structural metal",
               "Other wire products", "Glass manufacturing", "Commercial and institutional builders", "Industrial builders"]
HS_SHORT = ["Aluminium doors and windows", "Other aluminium structures", "Hollow alloy profiles", "Other alloy profiles and bars",
            "Alloy plate, sheet and strip", "Other tempered glass", "Other laminated glass", "Insulating glass units",
            "Welded square and rectangular tubes", "Other iron and steel structures", "Building fittings", "Automatic door closers",
            "Heavy welded mesh", "Zinc-coated welded mesh", "Other welded mesh", "Other zinc-coated mesh",
            "Plastic-coated mesh", "Other wire mesh"]
PRODUCTS = ["Curtain walls","Galvanized plates","Steel tubes","Extrusions","Safety glass","Aluminium panels",
            "Floor-spring doors","Windows and doors","Mesh","Kiosks"]


def anchor(label, url):
    return f'<a href="{escape(url,quote=True)}">{escape(label)}</a>'


def table(headers, rows, title):
    head = "".join(f'<th scope="col">{c}</th>' for c in headers)
    cells = "".join('<tr><th scope="row">'+row[0]+'</th>'+''.join('<td>'+v+'</td>' for v in row[1:])+'</tr>' for row in rows)
    return f'<div class="scroll" role="region" aria-label="{escape(title)}" tabindex="0"><table><caption>{title}</caption><thead><tr>{head}</tr></thead><tbody>{cells}</tbody></table></div>'


def points(items):
    return '<div class="points">'+''.join(f'<section><h3>{title}</h3><p>{body}</p></section>' for title,body in items)+'</div>'


def fmt(n, divisor=1):
    if n is None:
        return '—'
    return f"{n:,}" if divisor==1 else f"{n/divisor:,.2f}"


def pct(n, base, change=False):
    if n is None or not base:
        return '—'
    return f'{100*(n-base)/base:+.2f}%' if change else f'{100*n/base:.2f}%'


def brief(en=False, edition='production'):
    # All website builds use the reviewed publication set. Reader links carry only enumerated views.
    data = official_data()
    survey = json.loads(read(REPORT/'data/research.json'))
    t = lambda zh,eng: eng if en else zh
    routes=('/market-brief.html','/en/market-brief.html')
    live = edition=='production'
    prefix = ('../' if en else '') if live else ''
    home = (prefix+('en/' if en else '')+'research.html') if live else 'index.html'
    locale = 'en' if en else 'zh-Hans'
    names = {p:t(survey["prov"][p],survey["regions"][p]) for p in PROVINCES}
    def jump(label, mode, item, basis=None, area=None):
        fields=dict(mode=mode,item=item)
        if basis:fields["basis"]=basis
        if area:fields["area"]=area
        if en and not live:fields["lang"]="en"
        return anchor(label,home+'?'+urlencode(fields)+'#market')
    def match(label, items):
        return anchor(label,home+'?'+('lang=en&' if en and not live else '')+urlencode({"items":items})+'#match')
    def source(key,label):
        return anchor(label+' ↗',LINKS[key])
    def number(group,key,area="E",year=2026):
        start=(year-2023)*12
        values=[v for p in (PROVINCES if area=="E" else [area])
                for v in data[group][key][p][start:start+10] if v is not None]
        return sum(values) if values else None
    def change(group,key,area="E"):
        return pct(number(group,key,area),number(group,key,area,2025),True)
    p6 = t('六省合计','Six provinces')
    title = t('加拿大东部六省金属与幕墙市场简报','Metals and façades in Eastern Canada')
    label = t('中美加金属研究','China, US and Canada Metal Research')
    subtitle = t('建筑投资、18 类进口商品、12 个行业与七项材料采购对照。','Building investment, 18 import categories, 12 industries and seven tender items.')
    periods = t('2026 年 1-10 月，与上年同期比较','January to October 2026 versus the same months in 2025')
    pages = []
    def sheet(key, section, headline, intro, body, citation):
        n = len(pages)+1
        tag='h1' if n==1 else 'h2'
        pages.append(f'''<article class="sheet" id="{key}" aria-labelledby="h-{key}">
          <div class="running"><span>{label}</span><span>{section}</span><span>2026.12.29</span></div>
          <div class="cap"><{tag} id="h-{key}">{headline}</{tag}><p>{intro}</p></div>
          <div class="copy">{body}</div>
          <footer><div>{citation}</div><b>{n:02} / 06</b></footer></article>''')
    def callout(head, text):
        return f'<aside><h3>{head}</h3><p>{text}</p></aside>'
    def metric(value, text):
        return f'<div><strong>{value}</strong><span>{text}</span></div>'
    invest='nonres-nominal'
    windows='761010-CN'
    total=number("invest",invest)
    real=change('invest','nonres-real')
    kpis=metric(fmt(total,1e9 if en else 1e8),t('亿加元 · 非住宅投资','B CAD · non-residential investment'))
    kpis+=metric(real,t('不变价投资同比','Real investment, YoY'))
    kpis+=metric(change('trade',windows),t('中国原产铝门窗类进口同比','China-origin imports, HS 761010'))
    first = '<div class="keyfigures">'+kpis+'</div>'
    trend=[(y,number('invest','nonres-real',year=y)) for y in range(2023,2027)]
    peak=max(v for _,v in trend)
    first+='<div class="series"><b>'+t('非住宅投资 · 各年 1-10 月，2023 年不变价，亿加元','Non-residential · Jan-Oct, billions of 2023 CAD')+'</b>'
    for year,value in trend:
        first+=f'<div><span>{year}</span><i aria-hidden="true"><s style="width:{100*value/peak:.3f}%"></s></i><span>{fmt(value,1e9 if en else 1e8)}</span></div>'
    first+='</div><h2>'+t('先从三个问题看市场','Three questions for a first review')+'</h2>'
    first += points([
        (t('非住宅投资增长了吗？','Did building activity grow?'),
         t('按现价增长 1.85%，按 2023 年不变价下降 1.89%。医疗设施与医院、仓库的实际投资上升，工业建筑合计走弱。先分建筑用途，再看项目清单。',
           'Nominal investment rose 1.85%, while investment at 2023 prices fell 1.89%. Healthcare and warehouse investment grew in real terms, while industrial construction declined. Screen projects by use.')+' '+jump(t('对比价格口径','Compare prices'),'invest','nonres','real')),
        (t('铝门窗类进口的增量来自哪里？','Which origins gained in doors and windows?'),
         t('六省清关的铝门窗、框架及门槛进口总额下降 0.57%，其中中国原产额增加约 413 万加元，占比上升 3.91 个百分点。金额变化不能区分价格和数量。',
           'Imports of aluminium doors, windows, frames and thresholds fell 0.57% overall. Imports from China rose by CAD 4.13 million, lifting their share by 3.91 percentage points. Values alone cannot separate volume and price.')+' '+jump(t('查看月度进口','Inspect imports'),'trade','761010','CN')),
        (t('一份档案能覆盖几项采购？','How much can one profile document?'),
         t('400 份档案里有 69 份同时列出幕墙与成品铝门窗。再要求钢化或夹层玻璃，只剩 8 份。七项材料没有单份档案全部覆盖，宜分开核对系统、玻璃与金属加工。','Of 400 profiles, 69 list both curtain walls and finished aluminium doors or windows. Adding tempered or laminated glass leaves eight. None cover all seven items. Review system, glazing and metalwork separately.')+' '+match(t('重现三项筛选','Reproduce the filter'),'CW,M4,M7'))])
    first += callout(t('如何用这份简报','How to use this brief'),
       t('表内蓝色链接可打开相应图表与筛选条件。建筑投资按工程所在地统计，进口额按清关地统计，企业资料按经营组合分省整理。三者不能直接相除来估算市场占有率。',
       'Blue links open the corresponding charts and filters. Investment is tied to construction activity, imports to customs clearance and profiles to business groups by province. Do not divide these measures to estimate market share.'))
    sheet('summary',t('市场简报','Market brief'),title,periods,first,
          t('资料来源　','Sources  ')+source('investment','StatCan 34-10-0293-01')+' · '+source('trade','CIMT')+' · '+anchor(t('企业调查','Survey'),STUDY))
    province=[]
    for p in [*PROVINCES,'E']:
        n=number('invest',invest,p)
        province.append([jump(names.get(p,p6),'invest','nonres','nominal',p),fmt(n,1e6),change('invest',invest,p),
                         change('invest','nonres-real',p),f'<span class="share" style="--ratio:{100*n/total:.3f}%">{pct(n,total)}</span>'])
    demand=table([t('地区','Region'),t('现价金额','Current'),t('现价同比','Nominal YoY'),t('不变价同比','Real YoY'),t('占六省','Share')],
       province,t('非住宅投资 · 百万加元，未季调','Non-residential investment · CAD millions, unadjusted'))
    demand+=points([
        (t('安大略与魁北克的走势不同','Diverging trends in Ontario and Québec'),
         t('安省非住宅实际投资增长 1.17%，其中医疗设施与医院增长 56.65%。魁省非住宅实际投资下降 9.19%，商业建筑下降 1.34%。建议分别核实在建项目和改造工程，避免把两省当成一个周期。',
           'Real non-residential investment rose 1.17% in Ontario, with healthcare up 56.65%. In Québec the total fell 9.19%, while commercial work fell 1.34%. Verify the local project pipeline separately.')),
        (t('新斯科舍与新不伦瑞克的机构项目值得单列','Separate institutional work in Nova Scotia and New Brunswick'),
         t('两省机构与政府建筑实际投资分别增长 13.16% 和 20.14%。新不伦瑞克商业建筑实际投资下降 11.44%。优先查项目阶段、承包商资质预审及材料报审窗口。','Real institutional and government investment rose 13.16% in Nova Scotia and 20.14% in New Brunswick. Commercial work in New Brunswick declined 11.44%. Check project phases and prequalification windows.')),
        (t('纽芬兰与拉布拉多、爱德华王子岛要看金额基数','Read the base values in Newfoundland and Labrador and Prince Edward Island'),
         t('两省非住宅现价投资均不足 2.5 亿加元。爱岛工业建筑实际投资增长 68.51%，但现价金额只有约 3,892 万加元。个别大项目可能左右增速，先查具体标段。','Both provinces report less than CAD 250 million in non-residential work. PEI industrial investment grew 68.51% in real terms on just CAD 38.92 million in current spending. Assess individual tenders.'))])
    demand+='<p class="tip">'+t('细分走势按 2023 年不变价同比计算。','Real change by building type at 2023 prices. ')+' · '.join(
        jump(data['structures'][key][en]+' '+change('invest',key+'-real'),'invest',key,'real') for key in ('office','warehouse','health','industrial'))+'</p>'
    sheet('regions',t('建筑投资','Investment'),t('增长集中在哪些工程','Where construction grew'),
          t('六省占加拿大非住宅现价投资的 63.48%。建筑总投资还包括与幕墙无关的工程支出。','Six provinces accounted for 63.48% of Canadian non-residential investment in current dollars. These totals include work unrelated to façades.'),demand,
          source('investment','Statistics Canada · 34-10-0293-01')+' · '+source('release',t('不变价说明','Constant prices')))
    trade=[]
    for i,(code,pair) in enumerate(data["products"].items()):
        world=number("trade",code+"-world")
        cn=number("trade",code+"-CN")
        trade.append([jump(code,'trade',code),escape(t(pair[0],HS_SHORT[i])),fmt(world,1e6),fmt(cn,1e6),
                      pct(cn,world),change("trade",code+"-CN")])
    imports=table(["HS6",t("商品简称","Product"),t("全球","World"),t("中国原产","China"),t("中国占比","CN share"),t("中国原产同比","CN YoY")],
                  trade,t('按六省清关金额汇总 · 百万加元','Imports cleared in the six provinces · CAD millions'))
    imports+=callout(t('不要把金额当订单数','Why a value is not an order count'),
          t('HS 700800 中空玻璃单元进口总额同比下降 9.15%，中国原产额却增长 26.84%。原产地结构、单价和数量都可能改变金额。商品编码还可能包含其他用途，不能把整类金额都归给建筑幕墙。',
            'Insulating glass units (HS 700800) fell 9.15% across all origins, while China-origin imports rose 26.84%. Origin mix, unit values and volumes can all shift. HS categories also include other end uses.'))
    sheet('imports',t('进口贸易','Imports'),t('18 类商品的进口结构','Imports across 18 product groups'),
          t('比较 2026 年和 2025 年 1-10 月。全球包含中国，省份指清关地。按原始加元汇总，金额保留两位小数。','January to October 2026 versus 2025. World includes China. Clearance province can differ from destination. Percentages use unrounded CAD.'),
          imports,source('trade','Statistics Canada · CIMT')+' · '+source('definition',t('清关地定义','Trade definitions')))
    business=[]
    for i,(code,pair) in enumerate(data["industries"].items()):
        row=data["locations"][code]
        values=[row[p][0] for p in PROVINCES]
        count=sum(v for v in values if v is not None)
        short=t(pair[0],NAICS_SHORT[i])
        business.append([jump(code,'locations',code),escape(short),*[fmt(v) for v in values],fmt(count),pct(count,row['CA'][0])])
    locations=table(['NAICS',t('行业简称','Industry'),*PROVINCES,t('合计','Total'),t('占全国','Canada %')],business,
                    t('有雇员的活跃经营地点 · 按 NAICS 2022 分类','Active locations with employees · NAICS Canada 2022'))
    locations+=points([
        (t('金属门窗制造集中在安省和魁省','Most metal window and door locations are in Ontario and Québec'),
         t('六省已列 274 个经营地点，其中安省 161 个、魁省 104 个。这一分类只包括金属门窗制造，未包括所有幕墙承包商。优先寻找产品目录、厂家授权与近期项目三者一致的线索。',
           'Of 274 reported locations in the six provinces, Ontario has 161 and Québec 104. This industry does not encompass every curtain wall contractor. Cross-check catalogues, manufacturer authorizations and recent work.')),
        (t('把玻璃安装与玻璃制造分开','Separate glass installation from manufacturing'),
         t('六省玻璃及安装承包类有 812 个经营地点，新斯科舍有 32 个。面对安装需求，先查现场覆盖和安装责任。面对加工需求，另查供货厂别、玻璃构造和当前证书。','Glazing contractors have 812 locations in the region, including 32 in Nova Scotia. For installation, check service areas and site responsibilities. For processing, check the plant, glass build-up and current certificates.'))])
    locations+='<p class="tip">'+t('横线表示原表没有列值。全国占比只比较同一行业、同一雇员口径的地点数。一家企业可有多个经营地点。','A dash means no value is listed. National shares use the same industry and size band. A business may have multiple locations.')+'</p>'
    sheet('industry',t('行业结构','Industry'),t('制造商和安装商分布在哪里','Where makers and installers work'),
          t('2026 年 6 月单期快照。点击行业编码可按雇员规模分档查看，不能由档位倒推总雇员人数。','June 2026 snapshot. Follow an industry code to inspect size bands. The bands cannot be used to calculate employee totals.'),
          locations,source('business','Statistics Canada · 33-10-1174-01'))
    matched=[]
    for i,(code,desc) in enumerate(survey['tags'].items()):
        rows=survey['rows']
        direct=[sum(r['p']==p and r['matrix'][code]==2 for r in rows) for p in PROVINCES]
        partial=sum(r['matrix'][code]==1 for r in rows)
        matched.append([match(code+' · '+t(desc[1],PRODUCTS[i]),code),*map(str,direct),str(sum(direct)),str(partial)])
    coverage=table([t('对照项','Product'),*PROVINCES,t('同类合计','Direct'),t('另有部分相关','Partial')],matched,
                   t('分省同类档案数 · 最后一列为六省部分相关数','Direct matches by province · partial matches in the last column'))
    coverage+=points([
        (t('先核幕墙和铝门窗，再看玻璃','Start from systems, then narrow the scope'),
         t('幕墙与成品铝门窗的 69 份共同档案去重后为 65 个经营组合。加上钢化或夹层玻璃变为 8 份、7 组。相同品牌在不同省出现，未必由同一法人签约。',
           'Curtain walls plus doors or windows yield 69 profiles across 65 business groups. With safety glass, this falls to eight profiles and seven groups. A shared brand need not imply the same contracting entity.')+' '+match(t('复查两项','Check two items'),'CW,M7')),
        (t('七项材料至少要查四份档案','Covering seven lines takes at least four profiles'),
         t('一种拆法是把钢化或夹层玻璃、地弹门与成品铝门窗作为一组，把钢矩管和铝型材作为一组，再分查热镀锌钢板件、铝单板。若限定安省，至少要查五份。','One option groups safety glass with entrance doors and finished windows, pairs steel tubes with extrusions, and checks galvanized plates and aluminium panels separately. Ontario alone takes at least five profiles.')+' '+match(t('查看七项','Check all seven'),'M1,M2,M3,M4,M5,M6,M7'))])
    coverage+=callout(t('最少档案数的含义','What a minimum means'),
        t('把有同类依据的项目逐项做并集，取覆盖全部七项的最少档案数。未把部分相关算进来。集团成员、项目规格、安装与保修仍需逐一核实。','The minimum counts profiles whose documented items together span all seven lines. Partial matches are excluded. Confirm each legal entity, exact specification, installation and warranty separately.'))
    sheet('coverage',t('产品对照','Product evidence'),t('从一张清单拆出核查顺序','From a tender to a shortlist'),
          t('企业调查截至 2026 年 12 月 27 日，400 份分省档案、357 个经营组合。M1 到 M7 是同一份采购单中的材料。','The 27 December survey covers 400 profiles across 357 groups. M1 through M7 belong to one tender.'),
          coverage,anchor(t('企业调查与资料出处','Survey and sources'),STUDY)+' · '+anchor(t('复核记录与计算方法','Review log and method'),METHOD))
    checks=points([
        (t('01　先确认拿到的是什么产品','01   Identify the actual product'),
         t('核对图纸编号、断面、装配状态、填充材料、表面处理、制造商和出口商。铝型材、装配完成的幕墙单元、独立玻璃和五金可能有不同的适用范围。','Collect drawings, cross-sections, assembly state, infill, finish, manufacturer and exporter. Extrusions, assembled modules, loose glass and hardware require distinct reviews.')),
        (t('02　分开查铝挤压材和单元式墙体','02   Review extrusions and unitized modules separately'),
         t('加拿大边境服务局对涉华铝挤压材和单元式墙体分别列有贸易救济措施。铝材看合金、截面、单位重量和排除项。墙体看出运时是否已构成单元、框架及连接方式。相同六位码不能直接确定是否适用。','The CBSA lists separate measures for certain extrusions and unitized wall modules from China. Check alloy, dimensions, weight and exclusions for extrusions. Review assembly and connection details for modules. A shared HS6 prefix cannot establish scope.')+' '+source('AE','AE')+' · '+source('UWM','UWM')),
        (t('03　报价前按进口日期复核','03   Check the rules for the import date'),
         t('向进口方核对完整税号、原产地、钢材熔炼浇铸地或铝材冶炼铸造地的证明。分别查当期附加税、配额、例外及贸易救济。范围有疑问时查阅正式裁定程序，留存适用依据和查询日期。','With the importer, check full tariff classification, origin and metal production records. Examine current surtaxes, quotas, exceptions and trade remedies. Keep dated records and review the scope ruling procedure when uncertain.')+' '+source('SIMA','SIMA')+' · '+source('scope',t('范围裁定','Scope'))+' · '+source('finance',t('财政部','Finance Canada')))])
    checks+=callout(t('交接时附上五项资料','Five items for the next reviewer'),
        t('产品图纸及版本、生产和原产地证明、供装与保修界面、进口方复核记录、项目所需测试及证书。此处为研究提示，不提供具体货物的税率或准入裁定。','Include drawing revisions, production and origin evidence, installation and warranty boundaries, importer review and project-specific testing. This brief provides no ruling on a shipment or duty rate.'))
    checks+='<h3 class="sub">'+t('数据与复算','Sources and calculations')+'</h3>'
    checks+='<p class="small">'+t('投资和进口采用未季调月度数据，按相同月份求和后计算同比。行业为单期统计。六省合计只累加已列值，原表未列时保留空缺。表内百分比使用未舍入的原值。数据版本截至 2026 年 12 月 29 日。','Compare sums of the same unadjusted months. Industry counts refer to one period. Regional sums use reported values. Missing cells remain blank. Percentages use unrounded data. Snapshot prepared 29 December 2026.')+'</p>'
    checks+='<p class="small" lang="en">Adapted from Statistics Canada, Investment in Building Construction and Canadian International Merchandise Trade (Jan 2023-Oct 2026), Canadian Business Counts, with employees (June 2026). This does not constitute an endorsement by Statistics Canada of this product. '+source('licence','Open Licence')+'</p>'
    checks+='<p class="small">'+anchor(t('复算代码及原表指纹','Reproduction code and checksums'),METHOD)+' · '+anchor(t('企业资料署名和再利用条件','Survey attribution and reuse'),STUDY.replace("/tree/","/blob/")+"/ATTRIBUTION.md")+'</p>'
    sheet('checks',t('核查与来源','Checks and sources'),t('把进口统计和准入判断分开','Before quoting a shipment'),
          t('以拟进口的具体产品、来源与日期为准。审核时须同时查阅最新商品定义、排除项和适用裁定。','Review the specific product, origin and shipment date. Always consult current definitions, exclusions and applicable orders.'),checks,
          anchor(t('回到六省市场对比','Back to the market explorer'),home+'#market'))
    style=kaiti.css(('core',) if en else kaiti.BRIEF, '/assets/' if live else 'assets/')+read(SITE/'markets/brief.css')
    brand=read(SITE/'brand.svg').replace('<svg ', '<svg aria-hidden="true" ',1)
    if live:
        style=stylesheet(style)
        other=prefix+routes[not en].lstrip('/')
        seo=metadata(routes,en,title,subtitle)
    else:
        other='market-brief.html' if en else 'market-brief-en.html'
        seo='<meta name="robots" content="noindex,nofollow">'
    top=[anchor(t('研究首页','Research'),home)]
    if live or edition=='public':
        top.append(anchor(t('English','中文'),other))
    intro=t('点击表中蓝色文字回到相应图表，也可以用浏览器打印完整简报。','Blue links reopen the data. Use your browser to print the complete brief.')
    nav=''.join(anchor(t(zh,eng),'#'+key) for key,zh,eng in [
        ('summary','摘要','Summary'),('regions','六省','Provinces'),('imports','进口','Imports'),
        ('industry','行业','Industries'),('coverage','采购','Sourcing'),('checks','核查','Checks')])
    return f'''<!doctype html>
<html lang="{locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; font-src 'self'; style-src 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'">
  <title>{title} · 2026.12</title>
  <meta name="description" content="{subtitle}">
  {seo}
  <style>{style}</style>
</head>
<body>
  <header><div><span>{brand}{label}</span>{''.join(top)}</div></header>
  <nav aria-label="{t('简报章节','Chapters')}">{nav}</nav>
  <main><p class="intro">{intro}</p>{''.join(pages)}</main>
</body></html>
'''


def metadata(routes,en,title,desc):
    current=ORIGIN+routes[en]
    schema = json.dumps({"@context":"https://schema.org","@type":"Report","url":current,
                         "headline":title,"datePublished":"2026-12-29","description":desc,
                         "inLanguage":"en" if en else "zh-Hans"},ensure_ascii=False)
    return f'''<link rel="canonical" href="{current}">
  <link rel="alternate" hreflang="zh-Hans" href="{ORIGIN}{routes[0]}">
  <link rel="alternate" hreflang="en" href="{ORIGIN}{routes[1]}">
  <link rel="alternate" hreflang="x-default" href="{ORIGIN}{routes[0]}">
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:description" content="{escape(desc)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="{current}">
  <meta property="og:image" content="{ORIGIN}/assets/toronto.webp">
  <script type="application/ld+json">{schema}</script>'''
