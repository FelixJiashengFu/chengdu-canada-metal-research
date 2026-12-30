"""Only files named in this list are part of the offline research library."""
from hashlib import sha256
from pathlib import Path
from .catalog import REPORT, GUIDE, icon, read
from .america import FOLDER as US
from .domestic import FOLDER as CHINA

PREFIX = {REPORT: 'study-', GUIDE: 'guide-', CHINA: 'china-', US: 'us-'}

MAIN = [
    (CHINA, 'data/projects.csv', '国内项目名单', '业主、进度、金额与对应产品'),
    (US, 'data/duties.csv', '美国关税测算表', '12 类产品的税号与逐项税率'),
    (REPORT, 'pdf/report.pdf', '立圣与六省研究报告', '43 页 · 正文与证据索引'),
    (REPORT, 'pdf/complete-checklist.pdf', '完整企业核查册', '592 页 · 含可勾选的公司档案'),
    (REPORT, 'research.xlsx', '企业研究工作簿', '按档案编号切换企业'),
    (REPORT, 'data/companies.csv', '六省企业名录', '分省记录与证据状态'),
    (REPORT, 'data/matrix-wide.csv', '十项产品对照表', '每家一行 · 同类、部分、未核'),
    (GUIDE, 'data/checklist.csv', '工程执行检查表', '责任方、材料与放行凭证'),
]
EXTRA = [
    (CHINA, 'data/sources.csv', '国内项目来源表', '公告、媒体与查阅方式'),
    (US, 'data/companies.csv', '美国企业样本', '21 家企业的产品与官网'),
    (US, 'data/context.csv', '美国市场与规则', '规定、影响与出处'),
    (US, 'data/remedies.csv', '美国双反令', '范围、税率与案号'),
    (US, 'data/construction.csv', '美国建筑投资', '2025 与 2026 年 1 至 10 月'),
    (US, 'data/imports-monthly.csv', '美国铝门窗月度进口', '全球与中国原产'),
    (REPORT, 'data/chengdu.csv', '成都采购核对表', '企业身份与三项采购'),
    (REPORT, 'data/checklist.csv', '企业逐题核查表', '每份档案 25 个问题'),
    (REPORT, 'data/sources.csv', '企业调查来源表', '企业、公告与数据入口'),
    (GUIDE, 'data/sources.csv', '工程手册来源表', '文件名称、日期与链接'),
    (GUIDE, 'data/scenarios.csv', '测算假设', '三档项目条件'),
    (GUIDE, 'data/baseline.csv', '测算结果', '九种回款情景'),
    (GUIDE, 'data/cashflows.csv', '模拟现金流水', '收支与留置金额'),
    (GUIDE, 'data/lmia-72106.csv', '焊工 LMIA 统计', '2026 年第一、二季度'),
    (GUIDE, 'templates/project.csv', '项目放行台账', '空白模板'),
    (GUIDE, 'templates/worker.csv', '人员资格台账', '空白模板'),
    (GUIDE, 'templates/variation.csv', '变更索赔台账', '空白模板'),
    (GUIDE, 'templates/collection.csv', '收款追踪台账', '空白模板'),
]


def build_library(out):
    checksums={k:val for val,k in (line.split() for line in read(REPORT/'pdf/SHA256SUMS').splitlines())}
    def file_link(package,rel,title,description):
        path=package/rel
        ext=path.suffix[1:]
        name=PREFIX[package] + path.name
        data=path.read_bytes()
        if ext=='pdf' and sha256(data).hexdigest()!=checksums[path.name]:
            raise ValueError('PDF checksum failed for '+path.name)
        if 'library/'+name in out:
            raise ValueError('Duplicate library name '+name)
        out['library/'+name]=data
        size=f'{len(data)/1048576:.1f} MB' if len(data)>1048576 else f'{max(1,round(len(data)/1024))} KB'
        return (f'<a class="file" href="library/{name}" download="{title}.{ext}">'
                f'<span class="type {ext}">{ext.upper()}</span><span><strong>{title}</strong>'
                f'<em>{description} · {size}</em></span>{icon("download")}</a>')
    return [''.join(file_link(*item) for item in group) for group in (MAIN,EXTRA)]
